# Task 096: `/ccf:cook` codes in the main session and verifies once

- **Vertical slice:** command, skill, script, templates
- **Depends on:** —
- **Spec refs:** `.claude/rules/architecture.md`, `components.md`, `hooks.md`, `testing.md`
- **MCP to use:** none
- **Gate (must be GREEN in the final run):** the hook lib suite, `.claude/tests`, the template lib suite, `tsc --noEmit`, `claude plugin validate plugins/ccf --strict`
- **Touches UI:** no
- **Runtime evidence:**

## Goal (one sentence)
A backlog is coded completely in the main session, then built, type-checked and tested once.

## Acceptance criteria (verifiable)
- [x] `cook.md` contains no `isolation`, `general-purpose`, worktree or wave wording, and is under 14KB
- [x] The only build/test step in `cook.md` comes after the coding loop, and the coding loop forbids it
- [x] A fix round that does not lower the number of failures stops the run
- [x] `plan-lint.mjs` prints `order`: predecessors first, ties in `PLAN.md` order, tasks on or behind a cycle left out and the cycle reported
- [x] The `plan` skill, `init.md`, `session-start.mjs` and the templates describe the same rule

## Tests (written with the code)
`.claude/tests/cook.test.mjs`, `skill-plan.test.mjs`, `plan-lint.test.mjs`, `plan-lint-script.test.mjs`, `io.test.mjs`.

## Files to touch
- plugins/ccf/commands/cook.md
- plugins/ccf/commands/init.md
- plugins/ccf/skills/plan/SKILL.md
- plugins/ccf/skills/plan/references/test-discipline.md
- plugins/ccf/scripts/plan-lint.mjs
- plugins/ccf/hooks/lib/plan-lint.mjs
- plugins/ccf/hooks/session-start.mjs
- plugins/ccf/templates/root/CLAUDE.md.tmpl
- plugins/ccf/templates/backend/CLAUDE.md.tmpl
- plugins/ccf/templates/frontend/CLAUDE.md.tmpl
- plugins/ccf/templates/root/.claude/plan/PLAN.md.tmpl
- plugins/ccf/templates/root/.claude/plan/task-template.md.tmpl
- plugins/ccf/templates/root/.claude/rules/testing.md.tmpl

## Notes
Docs skills page: a compaction keeps the first 5,000 tokens of an invoked skill, so both rules sit at the top of `cook.md`.
