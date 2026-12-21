# Task 098: delete the worktree code, fix `scope-diff` for several tasks

- **Vertical slice:** scripts, libs, check command
- **Depends on:** 096
- **Spec refs:** `.claude/rules/architecture.md`, `components.md`, `hooks.md`, `testing.md`
- **MCP to use:** none
- **Gate (must be GREEN in the final run):** the hook lib suite, `.claude/tests`, the template lib suite, `tsc --noEmit`, `claude plugin validate plugins/ccf --strict`
- **Touches UI:** no
- **Runtime evidence:**

## Goal (one sentence)
CCF carries no worktree merge code, and the scope check is right when several tasks are in review at once.

## Acceptance criteria (verifiable)
- [x] The three worktree scripts, their four libs, their tests and the env-copy template are gone, and nothing shipped refers to them
- [x] `scope-diff.mjs` joins `Files to touch` of every `in-review` task; `--task` still selects one; a task without a file is named
- [x] `scope-diff.mjs` returns `weakenedTests` when changed tests lost more assertions than they gained, and `check.md` reports it as `WARN:`
- [x] `check.md`, `ccf-scope-checker`, `ccf-finding-refuter` and `jev-verify-findings.mjs` read uncommitted work, untracked files included

## Tests (written with the code)
`scope-diff.test.mjs` (ported and multi-task cases), `scope-diff-script.test.mjs`, `finding-verify-script.test.mjs`, `cook.test.mjs`.

## Files to touch
- plugins/ccf/scripts/plan-waves.mjs
- plugins/ccf/scripts/worktree-preflight.mjs
- plugins/ccf/scripts/integrate-wave.mjs
- plugins/ccf/scripts/scope-diff.mjs
- plugins/ccf/scripts/jev-verify-findings.mjs
- plugins/ccf/scripts/jev-slice-check.mjs
- plugins/ccf/hooks/lib/worktree-wave.mjs
- plugins/ccf/hooks/lib/inline-gate.mjs
- plugins/ccf/hooks/lib/worktree-preflight.mjs
- plugins/ccf/hooks/lib/runtime-evidence.mjs
- plugins/ccf/hooks/lib/scope-diff.mjs
- plugins/ccf/hooks/lib/slice-check.mjs
- plugins/ccf/hooks/lib/plan.mjs
- plugins/ccf/hooks/lib/untracked.mjs
- plugins/ccf/commands/check.md
- plugins/ccf/agents/ccf-scope-checker.md
- plugins/ccf/agents/ccf-finding-refuter.md
- plugins/ccf/templates/root/.worktreeinclude.tmpl

## Notes
Reading uncommitted work was found while coding 096: `/ccf:cook` no longer commits, so `<base>...HEAD` would have reviewed an empty diff. Lost on purpose: the `criteria-changed` gate, which compared a branch with the main checkout.
