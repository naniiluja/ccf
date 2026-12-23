---
description: Use only when the user explicitly asks to run the planned backlog, because it writes application code for every open task. Codes the todo/in-progress backlog one task after another in this session, runs the build, type-check and full test suite once at the end, then /ccf:check once and /ccf:updatespec.
argument-hint: "[optional: task range]"
allowed-tools: Read, Write, Edit, Glob, Grep, Task, SendMessage, Skill, AskUserQuestion, TaskCreate, TaskUpdate, TaskList, Bash
model: opus
effort: medium
---

You are running CCF `/ccf:cook`. Once `/ccf:plan` has produced a backlog, you write the code and tests of EVERY open task yourself, in this session, one task after another. Only when all of them are coded do you run the build, the type-check and the tests, once, for the whole backlog. Agents never write code here: they only analyze, trace bugs and review.

**Mutually exclusive with `auto-verify.mjs --auto-verify`:** you drive the same verify step that hook drives, so only one of the two may be active. Step 8 has the details.

## 0. The two rules to keep after a compaction
1. **All code is written in this session.** Never hand a task to an agent to implement.
2. **No build, test or type-check runs before every selected task is coded** (step 5). Running them after each task costs the user minutes per task.

A compaction keeps only the start of this command. When the conversation was compacted, read this file again (Glob `**/ccf/commands/cook.md`), then resume from the ledger `.claude/plan/cook-ledger.md` (step 2), which you trust over your own memory: a row not yet `coded` means step 4, all rows `coded` means step 5, all `verified` means step 7. Without a ledger, resume from `PLAN.md` the same way.

The `cook-guard` hook enforces rule 2 from that ledger: it denies a build, type-check or test command while any row is not `coded`. Do not route around it; finish coding instead.

## 0a. Style for user-facing text (applies to every step below that writes text for the user)
**Scope boundary:** this rule governs the text you show the user (the task order, the progress lines, the stop-and-report message). It does NOT apply to the CCF repo's own source, which stays English per `.claude/rules/components.md` (never translate the repo itself). Marker words, section headings and identifiers stay verbatim in every language, because the verify step parses them.
- Write in the SAME language the user is using in this conversation; never mix two languages inside one sentence.
- Keep identifiers verbatim (file names, function names, variable names, command names, field names, event names) — translating an identifier makes it wrong.
- Translate a concept when the user's language has a natural equivalent; keep a difficult or ambiguous English term verbatim and add a short parenthetical explanation on first use.
- No em dash; use a comma, colon, or parentheses instead.
- One idea per sentence; split a sentence longer than two lines.
- A language that uses diacritics (e.g. Vietnamese) must keep them; never write bare ASCII when the language needs marks.
- Do not invent abbreviations; if one is used, spell it out on first use.
- Open with the point itself; never with generic filler. End when the content ends; never restate what was just said as a summary.
- Cut adjectives that add no information; a claim earns its adjective with a concrete fact, number, or name.
- Use as many bullets as there are real points, never a rounded count; prefer plain prose when ideas are not parallel.
- Prefer a specific example, number, or name over an abstract description; give one clear recommendation instead of an option list with no conclusion; state uncertainty plainly.
- Vary sentence length; do not repeat the same key phrase within a paragraph.
- No icons or emoji in generated text; review markers use the word set FAIL:/WARN:/PASS:.

## 1. Read the backlog
Read `.claude/plan/PLAN.md` plus the relevant `.claude/plan/task-NNN-*.md` files. `PLAN.md` holds the CURRENT iteration; closed iterations live in `.claude/plan/ARCHIVE.md` and are never eligible. Select the `todo` and `in-progress` tasks; if `$ARGUMENTS` names a task range, restrict to it.

## 2. Lint and order
Locate `scripts/plan-lint.mjs` in the CCF plugin directory with Glob (`**/ccf/scripts/plan-lint.mjs`), because `${CLAUDE_PLUGIN_ROOT}` is not reliable in a command body. Run `node "<that path>" --tasks <selected ids, comma-separated>` from the project root. It is read-only and prints `findings` and `order`, the ids sorted so that every task comes after its `Depends on`, ties in `PLAN.md` order.

Show every finding. Stop on `dependency-cycle` or `no-task-file` and say what to fix with `/ccf:plan`, because such a task has no valid place in the order or nothing to implement from. Also stop when a selected task depends on a `todo`, `in-progress` or `blocked` task outside the selection, because its code does not exist yet; an `in-review` one is coded and fine. Other findings are shown and do not stop the run.

**Mirror the order into the session task list.** Call `TaskList` first to reuse or clean entries an earlier run left, then `TaskCreate` one entry per task, plus one for the final verification.
- The session list is EPHEMERAL. `.claude/plan/PLAN.md` stays the single source of truth across sessions, and only `/ccf:updatespec` may write `done` there.
- `TaskCreate` / `TaskUpdate` / `TaskList` are NOT the `Task` spawn tool despite the shared prefix. If the harness does not expose them, say so in one line and track progress from `PLAN.md` alone. Never fall back to `TodoWrite`.

**Write the ledger** `.claude/plan/cook-ledger.md`, because the session list dies with the session and a compaction erases what you decided. When a ledger exists and its `Tasks:` line names the same ids, keep it and resume; otherwise overwrite it with:

```
# CCF cook ledger
Tasks: <ids in order, comma-separated>

| Task | State | Note |
| --- | --- | --- |
| <id> | todo | |

## Rulings

## Lessons

## Final run
```

`State` is a bare word: `todo`, then `coded` (step 4), then `verified` (step 6). The hook and `scope-diff.mjs` parse this table, so keep the header and the words verbatim.

## 3. One confirmation
Find the commands that build, type-check and test the WHOLE project: the task gates, `.claude/rules/testing.md`, `package.json` scripts. Then ask once with `AskUserQuestion` to confirm the task order and those final commands. Say that nothing is built or tested until every task is coded, and that nothing is committed. If the user already confirmed both in this conversation, or `AskUserQuestion` is unavailable, state them in one line and continue, because this run only edits the working tree.

When `git status --porcelain` already lists changes that belong to no selected task, name them in the same question: they will sit in the diff `/ccf:check` reviews.

## 4. Code every task, one at a time, in order
**Resuming:** skip the rows the ledger marks `coded`. The first row still `todo` may be half-written, so compare its task file with the diff of its files and finish it.

For each task:
1. Write `in-progress` (a bare word) into its `PLAN.md` status cell when it reads `todo`. Never move a task backwards. `TaskUpdate` its entry to `in_progress`.
2. Read the task file (goal, acceptance criteria, `Files to touch`, tests, gate), `CLAUDE.md` and `.claude/rules/*`, then the code it changes.
3. Write the tests AND the code. When the task file records `discipline: on`, design the contract-level EP/BVA/decision-table matrix for the public signature first and write the tests from it. Each test must be able to fail: ask which wrong implementation it would catch, since you will not see it red before the code exists.
4. **Build only what the acceptance criteria require:** no speculative abstraction, no refactor the task did not ask for. Change only the files under `Files to touch` plus their tests. When the code proves the list wrong, correct the list in the task file and tell the user in one line.
5. Read your own diff for this task against its criteria and the coding rules, and fix what you find. Do NOT build, test or type-check here.
6. Set its ledger row to `coded` with a one-line note of what changed, `TaskUpdate` its entry to `completed`, and go straight to the next task. The `PLAN.md` cell stays `in-progress` until step 5 is green.

Do not pause between tasks to ask whether to continue. **Rule, don't stall:** when the task file, the spec and the code leave a choice open (an ambiguity, a conflict, a defect in the plan), decide it yourself and add a line under `## Rulings`: `- <task id>: <what you decided>; why: <reason>; cost if wrong: <what breaks>`. The user reads every ruling before `/ccf:check` (step 7), so a wrong one is caught there instead of blocking the run. Stop and ask only when the choice deletes data, changes a public contract other code depends on, or is a product decision only the user can make.

## 5. Verify once, after the last task
Run the build, the type-check and the full test suite confirmed in step 3, one after another. Let all of them finish even when one fails, and collect EVERY failure before touching any code.
- After every run, append each command to the ledger's `## Final run` as `` `<command>` -> exit <code>, <failure count> failures``.
- **Green** → step 6.
- **Red** → fix all collected failures in this session, then run the same commands again. Fix the code, not the test: change a test only when it contradicts an acceptance criterion, and name that criterion.
- **A failure whose cause you cannot name after reading the code it points at** → spawn `ccf-bug-tracer` via Task with `run_in_background: false`, giving it the failing command, its output and the task file path. A spawn may still return an async ack first, so wait for the completion notification before reading the report. Tell it which fixes you already tried for that failure. It is read-only and returns the root cause; you write the fix, then copy its `### Category` and `### Prevention` into the ledger's `## Lessons` as one line, for `/ccf:updatespec` to turn into a rule. When the report opens with `PARTIAL:` or the harness says it stopped at its turn limit, continue it once with `SendMessage`; if it is still partial, treat the cause as unknown. Unrelated failures may be traced by several tracers at once.
- **A fix round that does not lower the number of failures** → **STOP.** Count per command, and do not count tests that a build or type error had kept from running before. Leave every task `in-progress` and report the commands, the remaining failures and what you tried, because repeating the same guess only burns time.

## 6. Record the result
For each task that records `Touches UI: yes`, run the slice for real (start the app, exercise the changed screen) and fill `Runtime evidence` in its task file as `<command/step> -> <observed result>`, or verbatim `not run: <reason>` when you cannot. A passing test does not show that the screen works. A screen that misbehaves is a failure: go back to step 5 with it.

Then write `in-review` (a bare word, never `done`) into the `PLAN.md` cell of every selected task, and set every ledger row to `verified`.

## 7. A single `/ccf:check`, then `/ccf:updatespec`
First show the user every line under the ledger's `## Rulings`, or say there were none, because those are decisions taken in their place. Then run **`/ccf:check`** once over the whole run's diff (Skill tool). Tell it the final commands and their real output from step 5, so it does not repeat a run on unchanged code. One review over the finished backlog also sees defects that only appear once the tasks are combined.
- **Any `FAIL:` or `PARTIAL:` anywhere → STOP, report to the user, and leave every task at `in-review`.** `PARTIAL:` means the review was cut off before it covered the whole diff, so its silence on the rest proves nothing.
- **Clean** (no `FAIL:` finding and no `PARTIAL:` line) → invoke `/ccf:updatespec` to mark the tasks `done`.
- When a Skill call fails or the tool is absent, tell the user explicitly which step could not be auto-invoked and the order to run by hand (`/ccf:check` → `/ccf:updatespec`).

`/code-review` remains a good optional extra, not part of this mandatory chain. Commit or push only when the user asks.

## 8. Relationship with `auto-verify.mjs`
`/ccf:cook` and the opt-in `auto-verify.mjs` Stop hook drive the SAME verify step, so leave `--auto-verify` out of `hooks.json` when you use `/ccf:cook`. When step 7 did run `/ccf:check`, the hook sees the `ccf-spec-checker` spawn in the transcript and stays quiet. When step 7 could not invoke it, the hook driving the step at Stop is correct: it picks up exactly the work `/ccf:cook` could not finish.

A project may also carry the opt-in `test-gate` Stop hook from `/ccf:init`, which blocks a stop until tests ran. If it fires while you wait for the user in the middle of step 4, tell the user that it conflicts with rule 2 and let them decide; do not run the suite just to satisfy it.

**Optional:** if the official `/goal` command is available, the user may set `/goal all selected tasks are in-review`. A STOP in step 5 or 7 still ends the run, whatever the goal says.
