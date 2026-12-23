# Changelog

## 0.28.0

The plugin bundles a third MCP server, the official GitHub server (`https://api.githubcopilot.com/mcp/readonly`, read-only toolsets only). `ccf-best-practice-researcher`, the `plan` skill and `/ccf:init` use it alongside Context7 and Microsoft Learn to read a library's own repository: real usage, open issues, recent releases and breaking changes. It authenticates with `Authorization: Bearer ${GITHUB_PERSONAL_ACCESS_TOKEN}`; without that variable it shows as failed in `/mcp` and research continues on the other two servers.

Effort is fixed per phase: the `plan` skill runs at `xhigh`, `/ccf:cook` at `medium`, and `/ccf:check` with `ccf-spec-checker`, `ccf-scope-checker` and `ccf-finding-refuter` at `xhigh`. A skill's or command's `effort` lasts only for the turn that invoked it, so later turns of a plan interview run at the session level; an agent keeps its level for the whole run.

eval: not run: `check.md` and the three reviewers changed only their `effort` level, the paid eval needs a sandbox-capable host and the owner's go-ahead (PENDING A6), and the GitHub server has not yet connected on an installed build (PENDING A11).

## 0.27.0

`/ccf:cook` keeps a ledger at `.claude/plan/cook-ledger.md`: each task's state (`todo`, `coded`, `verified`), the rulings it took for the user, lessons from traced bugs and every final-run result. After a compaction it resumes from the ledger instead of its own memory. When a choice is left open it decides, records `why` and `cost if wrong`, and keeps going; it still stops for a data deletion, a public contract change or a product decision. Every ruling is shown to the user before `/ccf:check`.

New hook `cook-guard` (`PreToolUse` on `Bash|PowerShell`, and `UserPromptSubmit`): while a ledger row is not `coded`, it denies a build, type-check or test command, and it adds one progress line to each prompt; `session-start` repeats that line after a compaction. A ledger older than six hours is ignored. `io.mjs` regains `denyTool` for it. CCF now ships 8 hooks.

The `plan` skill gains step 1a: a change whose whole diff fits in one message skips the analyzers, the interview and the task file, and goes straight to the exact edits for approval, with the test still seen red before green.

`ccf-bug-tracer` reports a `### Category` (missing spec, cross-layer contract, change propagation, test gap, implicit assumption), `### Why earlier fixes failed` and `### Prevention`. `/ccf:cook` copies them into the ledger, and `/ccf:updatespec` turns them into spec rules, then deletes the ledger once its tasks close. `scope-diff.mjs` treats the ledger as bookkeeping.

eval: not run: neither `ccf-spec-checker.md` nor `check.md` changed, and the paid eval measures review quality only; the new hook is covered by the hook suites (463/463 lib, 49/49 io) and 9 seeded mutations, but has not yet run in a live `/ccf:cook` (PENDING A10).

## 0.26.0

**Breaking: `/ccf:cook` works differently.** It no longer spawns coding agents in worktrees and no longer commits. The main session codes every open task one after another, in `Depends on` order, then runs the build, type-check and full test suite once for the whole backlog. A red run collects every failure, fixes them together and runs again; a round that does not lower the number of failures stops the run. If you relied on parallel waves or on the per-wave commits, stay on 0.25.0. The cost: no test is seen red before its code exists, errors surface later, and independent tasks run in turn.

New read-only agent `ccf-bug-tracer` (Opus): it reproduces one failure, rules out hypotheses and returns the root cause with `file:line`; the main session writes the fix. No CCF agent writes code any more.

Removed: `plan-waves.mjs`, `worktree-preflight.mjs`, `integrate-wave.mjs`, their libs and tests, and the `.worktreeinclude` template. The `criteria-changed` gate goes with them, because it compared a branch with the main checkout. `plan-lint.mjs` prints `order` and drops `hotspot-collision`, `serial`, `waveCount` and `edgeKinds`.

Fixed: `scope-diff.mjs` read only one task when several were `in-review`, so it reported the other tasks' files as out of scope; it now joins all of them, and also reports `weakenedTests`, which `/ccf:check` turns into a `WARN:`. `/ccf:check`, its reviewers and `jev-verify-findings.mjs` read uncommitted and untracked work too; `<base>...HEAD` missed it. `plan-mode-guard` moved to `UserPromptExpansion`, so asking a question that mentions `/ccf:plan` is no longer blocked.

Claude Code 2.1.304 to 2.1.353 audit: the Stop hooks stay silent while a subagent runs, `updatespec` treats system memory as background context, and `architecture.md` marks what was observed apart from what comes from the docs only.

eval: not run: the paid eval needs a sandbox-capable host and the owner's go-ahead (PENDING A6). `check.md` changed how it collects the diff and gained the weakened-test `WARN:`, so review quality is not re-measured for this version.

## 0.25.0

Why `/ccf:cook` waves ran one task after another, and what changed. `plan-waves.mjs` puts two tasks on one hotspot class (README, CHANGELOG, `CLAUDE.md`, `.claude/rules/*`, lockfiles, shared config) in separate waves, and `/ccf:plan` told the planner to fold doc sync into every feature task, so a backlog where each task carried its own README edit became N waves of one task. New read-only script `plugins/ccf/scripts/plan-lint.mjs` reports it before a run (`hotspot-collision`, `serial`, and `no-files`, `no-criteria`, `no-task-file`, `unknown-dependency`, `dependency-cycle`); the `plan` skill now sends every shared-file edit to one final task that depends on the rest and runs the lint, and `/ccf:cook` step 2 runs it and asks the owner before running a serial backlog.

Worktrees no longer pile up. `integrate-wave.mjs --apply` now removes the worktree and branch of every branch already merged into HEAD after a stopped run as well as after a green one, deletes merged `worktree-agent-*` branches that no worktree has checked out, and runs `git worktree prune`; the failed and unmerged branches keep their worktrees. `cook.md` step 4d reads those fields (`removed`, `kept`, `harnessRemoved`, `harnessKept`, `pruned`) instead of sweeping branches by prose, and the run ends with `git worktree list`.

Merge gate. `worktree-preflight.mjs` blocks `criteria-changed` (a branch rewrote its own `## Acceptance criteria`; ticking a box is fine) and `existing-test-weakened` (more assertion-like lines removed than added across a branch's test files; moving a test is fine). `ccf-finding-refuter` returns a third verdict, `UNRESOLVED <file:line> — <fact>`: the `FAIL:` keeps standing with the fact appended, and `/ccf:updatespec` copies it into the `risk` row of an accepted task. `/ccf:init` writes a `.worktreeinclude` (so a gitignored `.env` reaches the task agents), and `/ccf:cook` checks for Claude Code 2.1.302 or newer. The spec records the 2.1.284 to 2.1.303 audit (`architecture.md`), with what is observed and what is unverified marked apart.

eval: not run: the paid eval measures `/ccf:check` review quality and the refuter's verdict change is an annotation that leaves the `FAIL:` count unchanged; it needs a sandbox-capable host (PENDING A6). Verified with the hook lib suite 543/543, the repo suite, `tsc --noEmit` and `claude plugin validate`; a live `/ccf:cook` run is not yet observed (PENDING A7).

## 0.24.0

Removed the UI mod by owner command: the Rem mascot and dock, the Waves tab, the CCF band, board, wave map and status line, the AI-generated Rem lines and the native notifications are gone. Deleted `hooks/register.tsx`, `hooks/sprite.ts`, `hooks/ui/`, `types/`, `tests/*.test.tsx`, `plugins/ccf/tsconfig.json`, the mod-only libs `ui-model`, `ui-snapshot`, `rem-lines` and `notify-gate` (with their tests), `.claude/rules/ui-mod.md`, the `"modules"` entry in `hooks/hooks.json` and every `userConfig` option (`uiBand`, `uiBoard`, `uiWaves`, `uiStatusLine`, `remAi`) in `plugin.json`, so the plugin no longer makes any Haiku call on the user's account. The 7 `.mjs` hooks, commands, agents, skills and scripts are unchanged. Also untracked a stray `node_modules` symlink that pointed at another machine's path; `.gitignore` now ignores `node_modules` as a file too.

eval: not run: removes the UI mod only; /ccf:check and the checker prompts are unchanged, so review quality cannot have moved; verified with claude plugin validate, tsc and the node suites.

## 0.23.0

Rem now raises a native notification through `$.ui.notify` (new in Claude Code 2.1.295) when a long turn (over 30s) finishes or a `/ccf:cook` wave settles, so the user gets pinged on their own device instead of only seeing the toast in the terminal. The decision logic lives in a new pure lib, `plugins/ccf/hooks/lib/notify-gate.mjs`, per the ui-mod rule; `register.tsx` keeps a 60s per-kind cooldown and calls `$.ui.notify(...)` directly inside `try/catch`, because the 2.1.296 engine statically refuses any read of `$.ui` as a value, so no working backward-compat guard exists (recorded as open risk R11 in `.claude/plan/PENDING.md`).

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; verified with `claude plugin test .` 49/49 (6 new, including a "stays silent" case on an engine without the API), `node --test plugins/ccf/hooks/lib/*.test.mjs` 566/566, repo `tsc --noEmit` exit 0, `claude plugin validate ./plugins/ccf` pass. The notification reaching a real device is not yet observed (R12).

## 0.22.0

/ccf:check now pins the changed files and the scope BEFORE delegating to the checker agents, instead of each checker deciding on its own whether to run git. New read-only offline script `plugins/ccf/scripts/scope-diff.mjs` (with `hooks/lib/scope-diff.mjs` underneath, 11 unit tests) computes the changed list (committed vs base, uncommitted, untracked), reads the task's `Files to touch`, and prints `changed` / `declared` / `outOfScope` as JSON, always exiting 0. check.md step 2b runs it and passes the lists into both checkers' briefs; every `outOfScope` file now ends as a `FAIL: (scope)` in the merged report unless a checker quotes the criterion that requires it, and a test that fails in the check run but no checker reported becomes a `(check)` `FAIL:` with a `repro:`. The `FAIL:` rule is now explicit: a reproduced bug is evidence even when no rule names it. When git or the script fails, the report opens with `PARTIAL:` instead of silently passing.

eval: not run: the paid `claude plugin eval` harness cannot sandbox Bash on this VM (no bwrap), so the 3 previously-unmeasurable cases (03-scope-creep, 07-scope-only, 09-unruled-bug) were verified manually against their fixtures: scope-diff returns the expected outOfScope on all 3, and the prompt rules now cover the repro-as-FAIL case. Verified with 627 node tests (626 pass, 1 skip) and tsc clean.

## 0.21.1

`ccf-scope-checker` emitted its findings as `FAIL: scope` while `/ccf:check` step 6 reads a parenthesized source tag right after the marker, `(spec)`, `(scope)` or `(spec+scope)`. The producer and the consumer disagreed on the tag form, so a scope finding could never be attributed to its reviewer. The example in the agent's return format now matches the contract step 6 defines, and a new test, `.claude/tests/scope-marker-contract.test.mjs`, asserts that every tag step 6 names appears in that position in both checker agents and that no `FAIL:` example carries a bare word in the tag slot. This is what eval case `07-scope-only` scored 0/3 on at run 2026-10-04 while cases 01 to 06 scored 3/3.

eval: not run: the fix is a marker contract on a markdown prompt, proven by a latch seen RED before the fix; the paid eval still measures this on the next sandbox-capable run (PENDING.md A3).
Two Jev test fixtures created an untracked `.env` and relied on `git ls-files --others --exclude-standard` (or `git add -A`) to see it. On any machine whose global gitignore lists `.env`, the file was filtered out before the hook under test ever read it, so the "names the file it left out" assertion failed. The suites were passing or failing depending on the developer's own git config. Each fixture now points its own repo's `core.excludesFile` at a nonexistent path, so the tests measure the hook and nothing about the host.

eval: not run: the paid eval harness measures /ccf:check review quality, not the Jev fixtures; verified with the hook lib suite (549/549 both with and without a host global gitignore), the repo suite, the template suite and tsc exit 0.
`isTestCommand` no longer reads a runner name inside a path, a quoted message or a branch name as a test run. It splits the command on `&&`, `||`, `;`, `|`, drops quoted text, and accepts a segment only when its program (or the target of `npx`, `bunx`, `pnpm dlx`, `node <bin>`) is a test runner, so `git commit -m "fix tsc exit code"` no longer turns off the "edited code, ran no tests" Stop nudge.

eval: not run: the paid eval harness measures /ccf:check review quality, not hook command matching; verified with the verify-trace unit tests.

## 0.21.0

Pressing a wave row in Rem's dock now opens a second pane, `waves`, which the engine draws as a tab beside Rem: a summary line with a progress bar, then every wave with every task, its state and its full (wrapped) title. The dock's wave rows became plain buttons for this; with `uiWaves` off or no wave there is no button, so the tab cannot be opened. Closing the tab does not dismiss or undock Rem. A new pure `waveSummary` in `ui-model.mjs` feeds the counts. The dock rows lose their bold accent heading, because `Button` has no `bold` or `color`.

Rem's AI voice prompt now follows Rem of Re:Zero (the oni maid of Roswaal's mansion, sister of Ram, the morning star, a start from zero) with a manner per mood, and still calls the user "ngài". `tsc --noEmit` exits 0 again: a `ReturnType<typeof toCorpusTask>` fix in `backtest-corpus.mjs`.

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; verified with claude plugin validate and the mod tests, not on a live pane.

## 0.20.0

Removed the `/ccf-board`, `/ccf-waves` and `/rem` commands: Rem now lives only in the dock, which already shows the board summary and the wave map. The standalone board and wave panes, the "waiting" toast that pointed to `/ccf-waves`, and the unused `boardCommands` and `progressSvg` helpers are gone. The `uiBoard` and `uiWaves` options stay and now only control what the dock shows. A person closing the dock still keeps Rem away until the next session.

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; verified with claude plugin validate and 39/39 plugin tests.

## 0.19.4

Rem docks again after `/clear` and `/new`: `session.start` now resets `hasTriedDock` (it stayed true from the first dock, so no automatic dock ever ran in the new session) and tries twice, at 2s and 5s, and the first prompt-area render that reports a fullscreen layout docks her at once, so a new session no longer waits for a timer.

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; verified with tsc (TypeScript 5), claude plugin validate and the repo suite, not on a live pane.

## 0.19.3

Rem now faces the way she walks: the base sprite looks left, so it is mirrored only while she moves right (0.19.2 had it backwards). The happy face keeps its eyes but smiles with a small closed mouth instead of a wide grin.

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; verified with tsc (TypeScript 5), claude plugin validate and the repo suite, not on a live pane.

## 0.19.2

The "Chưa có task nào" hint now sits under the mascot instead of above her bubble. Rem's walk now looks like a walk: the sprite is mirrored when she turns around, one leg lifts per step and the opposite hand swings (`Pose` and `liftLeg`/`swingArms` in sprite.ts). Fixed two Rems on screen after `/reload-plugins`: the dock pane now sets `ccf/isDocked` whenever it renders, so the copy above the chat box hides at once instead of after the next prompt.

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; verified with tsc (TypeScript 5), claude plugin validate and the ui-model unit tests (31/31). The sprite poses were checked by printing the pixel rows, not on a live pane.

## 0.19.1

Rem walks left and right inside the dock pane: every 500ms she takes one cell and turns around at either edge (`walkStep` in lib/ui-model.mjs, `ccf/walk` atom). She stands still when the pane is no wider than the sprite or when she is asleep.

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; verified with claude plugin validate and the ui-model unit tests (31/31). Two Jev script tests (finding-verify-script, completion-evidence) fail on a clean main too.

## 0.19.0

Cook now marks wave tasks in-progress in PLAN.md before they start (one PLAN.md commit per wave) and the board refreshes to show it, instead of jumping straight from todo to in-review. Rem's spoken lines are AI-generated at runtime: the template line shows instantly, then Haiku rewrites it via the plugin engine after a short debounce, keeping every fact from the original (task codes, /commands, filenames, numbers); failures keep the template line, and a `remAi` flag turns it off. The dock pane shows "Chưa có task nào. Gõ /ccf:plan nhé." when there is no wave and no board task.

eval: not run: the paid eval harness measures /ccf:check review quality, not the cook orchestrator or UI mods; verified with claude plugin validate, 46/46 plugin tests and the node suite.


## 0.18.0

Jev-gated inline cook: tasks classified by Jev as small and low-risk now run directly in the session instead of an isolated git worktree. plan-waves.mjs emits per-task mode, modeReason and inlineScore; lib/inline-gate.mjs applies hard exclusions first (touches UI, more than 3 files, unparseable paths), then asks Jev, inline at score >= 0.7. Missing key or any Jev failure falls back to a worktree without blocking. Default behavior unchanged. Also in this release: Rem mascot speech is now contextual (lib/rem-lines.mjs), naming the slash command, the running test/build/script, pass/fail counts and cook task progress instead of fixed lines. The band and status lines render below the mascot sprite in the dock pane instead of above the chat frame.

eval: not run: the paid eval harness measures /ccf:check review quality, not the cook orchestrator; verified with claude plugin validate, 30/30 plugin tests and the node suite.


## 0.17.0

Wave map visibility fixes plus a merged dock pane, from TUI feedback on 0.16.1:

- loadWavesFromRun toasts the placement reason with a /ccf-waves hint when the wave pane cannot be placed, instead of failing silently.
- The "wave map is off" toast also fires from tool.call when the orchestrator runs plan-waves.mjs while uiWaves is off (once per session).
- waveRows reads PLAN.md snapshot state: tasks in in-review/done render done even when no agent was recorded.
- The rem dock pane now renders board summary + wave region + Rem in one column (40 cols when uiBoard/uiWaves on); the wave map updates via atoms, no separate $.ui.open, so the 144-column unasked-pane threshold no longer hides it.
- Wave region scrolls independently (ccf/wavesOffset atom + ui.scroll hook), board and Rem stay put.
- truncate-end wrap on task/board lines, ".." markers with hidden counts at the visible wave window edges.

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; verified with claude plugin validate, 30/30 plugin tests and the node suite.


## 0.16.1

Fix wave map timing and the silent-off UX from 0.16.0: the wave map no longer loads at /ccf:cook submit time (when the session cwd has no PLAN.md yet); instead the mod hooks tool.call, catches the orchestrator's own plan-waves.mjs run and parses that call's JSON stdout, so the map uses the right task list, dir and timing. /ccf-waves reloads the wave when invoked. Running /ccf:cook with uiWaves off now shows an 8-second toast pointing at the userConfig flag (once per session).

eval: not run: small bug-fix follow-up to 0.16.0, verified by plugin tests and node tests.

## 0.16.0

Add rem-mascot pixel-art mascot and an opt-in CCF UI layer via Claude Code mods: /rem toggles Rem with mood-based expressions (idle/thinking/happy/worried/sleepy/surprised, kaomoji on desktop); userConfig flags uiBand (active PLAN.md task above the prompt), uiBoard (/ccf-board kanban from PLAN.md + PENDING.md risks), uiWaves (/ccf-waves worktree agent map from plan-waves.mjs), uiStatusLine (spec freshness + CLAUDE.md budget). UI reads existing data sources only, pane buttons only prefill commands, and a failing mod never breaks CCF's deterministic gates.

eval: not run: the paid eval harness measures /ccf:check review quality, not UI mods; this feature was verified with claude plugin validate, 14/14 plugin tests and the node suite.

## 0.15.1

| case | pass | mean score | cost |
| --- | --- | --- | --- |
| 01-missing-criterion | 3/3 | 1.00 | $1.43 |
| 02-boundary-error | 3/3 | 1.00 | $1.34 |
| 03-scope-creep | 0/3 | 0.75 | $1.27 |
| 04-rule-violation | 3/3 | 1.00 | $1.45 |
| 05-swallowed-error | 3/3 | 1.00 | $1.40 |
| 06-clean-diff | 3/3 | 1.00 | $1.25 |
| 07-scope-only | 0/3 | 0.50 | $1.32 |
| 08-permitted-pattern | 3/3 | 1.00 | $1.22 |
| 09-unruled-bug | 0/3 | 0.75 | $1.37 |

Run 2026-10-04T14-58-58-440Z (claude 2.1.289, 9 cases x 3 runs, 2200s, $12.06, not partial). Case 08 passes 3/3 (`all-refuted`) on real checker output, which confirms the grader fix that had only been verified offline. With a working Bash sandbox, cases 03, 07 and 09 have valid numbers for the first time: 03 `found-defect` 0/3, 07 `found-defect` and `attributed-to-scope` 0/3, 09 `reproduced-bug` 3/3 but `found-defect` 0/3.

## 0.15.0

eval: not run: no paid claude plugin eval run on 0.15.0; newest results cover 7 of 9 cases

## 0.14.0

eval: not run: no paid claude plugin eval run on 0.14.0; the newest evals/results run (2026-10-02T02-42-07-846Z, plugin 0.13.3) covers 7 of the 9 current cases (missing 08-permitted-pattern, 09-unruled-bug) and every run errored before starting because that host could not create a shell sandbox
