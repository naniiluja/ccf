# CCF Plugin

The Claude Context First plugin. See the [root README](../../README.md) for installation and an overview.

## Layout

```
plugins/ccf/
├─ .claude-plugin/plugin.json   # manifest
├─ .mcp.json                    # microsoft-learn + context7 (key-less) + github (read-only, needs GITHUB_PERSONAL_ACCESS_TOKEN)
├─ commands/                    # 4 slash commands; /ccf:plan is a skill (see skills/)
├─ agents/                      # 7 subagents, ALL read-only (see below)
├─ skills/                      # plan/ (the /ccf:plan workflow), grill-me/ (internal interview engine)
├─ hooks/                       # 8 .mjs hooks + hooks.json + lib/ helpers
├─ scripts/                     # 10 human-run CLIs (nothing invokes them automatically)
└─ templates/                   # {{...}} files that /ccf:init instantiates
```

## Agents (all read-only)

All 7 CCF agents are read-only. All code is written in the main session: `/ccf:cook` codes every open task there, then builds and tests once at the end.

Every agent inherits the host project's tools, MCP servers and skills (no per-agent allowlist to maintain), and carries `disallowedTools: Write, Edit, NotebookEdit, Agent, Task`, so no file writes and no nested spawning.

| Agent | Role |
|---|---|
| `ccf-codebase-analyzer` | Reads one slice of the codebase, reports what exists. Fanned out 5x by `/ccf:init` and `/ccf:plan`. |
| `ccf-best-practice-researcher` | Fetches cited best practices from Context7 / MS Learn / GitHub. |
| `ccf-spec-writer` | Drafts spec text from a decisions summary; the main thread writes the files. |
| `ccf-bug-tracer` | Finds the root cause of one build, test or runtime failure and proves it; the main session writes the fix. |
| `ccf-spec-checker` | Fresh-context reviewer used by `/ccf:check`. |
| `ccf-scope-checker` | Second reviewer in `/ccf:check`: does the diff stay inside the task's files and criteria, and cover all of them. |
| `ccf-finding-refuter` | Runs in `/ccf:check` step 6c when a `FAIL:` exists: tries to disprove each one with quoted evidence and returns REFUTED, STANDS or UNRESOLVED (a fact it could not observe). A refuted or unresolved finding stays `FAIL:` with a note. |

## Hooks

Run directly with `node` (no build, no dependency, Node ≥ 18). The `.mjs` extension keeps Claude Code on Windows from prepending `bash`. Hooks auto-load from `hooks/hooks.json`; do not add a `"hooks"` field to `plugin.json` pointing at that path: it loads the file twice and fails with `Duplicate hooks file detected`.

| Hook | Event | Behavior |
|---|---|---|
| `plan-mode-guard` | `UserPromptExpansion` (`ccf:plan`) | Blocks a typed `/ccf:plan` outside plan mode (exit 2). |
| `cook-guard` | `PreToolUse` (`Bash\|PowerShell`), `UserPromptSubmit` | While `.claude/plan/cook-ledger.md` lists a task not yet coded, denies a build, type-check or test command; on each prompt, adds one line of `/ccf:cook` progress. Ignores a ledger older than six hours. |
| `plan-skill-inject` | `UserPromptSubmit` | In plan mode, nudges the model toward the `ccf:plan` skill, once per session. Never blocks. |
| `session-start` | `SessionStart` | Re-injects the context-first reminder; re-loads the in-progress task after compact/clear; adds a freshness signal when code is newer than the spec. |
| `updatespec-nudge` | `Stop` | Advisory only. Silent while a subagent is still running. Five nudges: verify your work, run check then updatespec, mark done tasks, archive closed iterations, prune old archived task files. |
| `auto-verify` | `Stop` | Opt-in (`--auto-verify`). The only blocking Stop hook: drives one verify step (`/ccf:check`, then `/ccf:updatespec`) via `decision: "block"`. |
| `completion-evidence` | `Stop` | Opt-in (`--completion-evidence` + `TYPESAFE_API_KEY`). Advisory: asks Jev whether the diff meets the task's criteria. The diff leaves your machine. |
| `explore-guide-inject` | `SubagentStart` (`Explore`) | Injects an LSP/Grep/Glob exploration directive into the built-in `Explore` agent. |

Manual test:

```bash
echo '{"command_name":"ccf:plan","permission_mode":"default"}' | node hooks/plan-mode-guard.mjs
# exit 2 + stderr saying plan mode is required
```

## Scripts

Human-run CLIs. File-mutating actions belong here, never in a hook.

| Script | What it does |
|---|---|
| `archive-plan.mjs` | Retire a fully-closed iteration: `PLAN.md` → `ARCHIVE.md` (`--apply` to perform; default previews). |
| `jev-slice-check.mjs` | Advisory: ask Jev which open tasks depend on each other (needs `TYPESAFE_API_KEY`). |
| `jev-backtest.mjs` | Backtest Jev's dependency recall against the archived task corpus (needs `TYPESAFE_API_KEY`). |
| `jev-verify-findings.mjs` | Advisory: ask Jev whether each `FAIL:` in a `/ccf:check` report is really in the diff. Annotates only. |
| `plan-lint.mjs` | Read-only: lint the open task files (missing files or criteria, unknown predecessors, cycles) and print the order `/ccf:cook` codes them in. |
| `scope-diff.mjs` | Read-only: list the changed files outside every in-review task's `Files to touch`, and flag changed tests that lost assertions. |
| `prune-archive.mjs` | Keep the task files of the newest 10 archived iterations; `--apply` stages `git rm` of older ones (default previews; never commits). `ARCHIVE.md` and git history stay the record. |
| `spec-budget.mjs` | Read-only: measure `CLAUDE.md` plus every recursive `@import` (bytes, lines, depth, total); `/ccf:updatespec` prints it before → after. |
| `eval-changelog.mjs` | Write the current version's `CHANGELOG.md` entry from the newest eval results, or `--not-run "<reason>"` (`--apply` to write; default previews; never commits). |
| `memory-audit.mjs` | Read-only: measure a project memory dir and open the consolidation gate for `/ccf:updatespec` step 5b. Opt-in `--jev` + `TYPESAFE_API_KEY` adds an advisory keep/merge/drop label; memory text leaves your machine. |

## Templates

`/ccf:init` reads `templates/`, replaces `{{...}}` placeholders, writes real `CLAUDE.md` + `.claude/`. Target: each `CLAUDE.md` under 200 lines by `@import`-ing rule files (under 50 lines each).
