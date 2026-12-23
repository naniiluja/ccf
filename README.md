# CCF — Claude Context First

**English** · [Tiếng Việt](./README.vi.md) · [简体中文](./README.zh-CN.md)

A plugin for [Claude Code](https://code.claude.com) that keeps your AI coding assistant disciplined: plan first, keep the project spec fresh, check work against the spec, and build and test a whole backlog once instead of after every small change.

## Why use it

Plain Claude Code is a sharp assistant with a short memory. Over a long session it forgets your project rules, lets planning slide into editing files, and never reminds you to update the docs. CCF adds three habits that stick:

- **Plan before code.** `/ccf:plan` only runs in plan mode, so planning stays read-only and reviewable. No accidental edits.
- **Spec stays fresh.** Hooks (small scripts that fire on session events) nudge you to update the spec when the code changes. Lessons you learn get saved into system memory, so mistakes stop repeating.
- **Check before done.** `/ccf:check` reviews each finished task against the spec with two independent reviewers. Nothing counts as done until it passes.

## Install

In Claude Code:

```
/plugin marketplace add naniiluja/ccf
/plugin install ccf@ccf
```

Or in one step: `npx @naniiluja/ccf`

Then open Claude Code in your project folder and run `/ccf:init`.

## The 5 commands

| Command | What it does, in plain words |
|---|---|
| `/ccf:init` | Set up CCF in your project. It interviews you, then writes the project spec (`CLAUDE.md`). For an existing project, it reads your real codebase first and mirrors its structure. |
| `/ccf:plan` | Break one feature into small ordered slices (database, then service, then UI), each with its own test. A change small enough to show in one message skips straight to the exact edits for you to approve. Requires plan mode (Shift+Tab). |
| `/ccf:cook` | Write the code for every open slice in your session, one after another, then build and run all tests once at the end. A progress file survives a compact, a hook refuses any build or test until every slice is coded, and decisions it takes for you are listed before review. It commits nothing. |
| `/ccf:check` | Review finished work against the spec. The single mandatory step before a task is marked done. |
| `/ccf:updatespec` | Write this session's lessons back into the spec and the system memory. |

Typical flow: `/ccf:init` → `/ccf:plan` → `/ccf:cook` → `/ccf:check` → `/ccf:updatespec`.

## Under the hood

You don't need this section to use CCF. It's here for the curious.

- **Hooks** are the deterministic layer. Commands and agents are prompts, and a model can ignore a prompt. Hooks are scripts that run on session events no matter what: they block `/ccf:plan` outside plan mode, nudge a spec update when code changed, and re-load your in-progress task after a compact.
- **Agents** are 7 read-only helpers: one reads slices of your codebase, one fetches best practices from official docs, one drafts spec text, two review your work, one tries to disprove each blocking finding before you act on it, and one traces the root cause of a stubborn failure. None of them write code. All code is written in the main session.
- **Scripts** are 10 command-line tools that only run when you (or a command, after asking) start them, because they change files or call an outside API. Among them: `plan-lint.mjs` checks the task files before a run and prints the order the tasks will be coded in, `prune-archive.mjs` clears out task files of old finished iterations (the archive and git history keep the record), and `memory-audit.mjs` tells `/ccf:updatespec` when the system memory has grown enough to need a cleanup, `spec-budget.mjs` measures how many bytes of spec every session pays for, and `eval-changelog.mjs` writes each release's eval scores (or why none ran) into `CHANGELOG.md`.
- **Docs lookup built in.** The plugin ships Context7, Microsoft Learn and a read-only GitHub server (MCP servers; GitHub needs `GITHUB_PERSONAL_ACCESS_TOKEN`), so design advice cites real documentation instead of model memory.

Full internals reference: [plugins/ccf/README.md](./plugins/ccf/README.md). Requires Node ≥ 18 for the hooks.

## License

MIT

## Acknowledgements

First released in the [LINUX DO](https://linux.do/) community. Thanks for the support and feedback.
