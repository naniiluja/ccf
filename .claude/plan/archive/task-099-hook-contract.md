# Task 099: hooks follow the 2.1.353 contract

- **Vertical slice:** hooks, libs
- **Depends on:** —
- **Spec refs:** `.claude/rules/architecture.md`, `components.md`, `hooks.md`, `testing.md`
- **MCP to use:** none
- **Gate (must be GREEN in the final run):** the hook lib suite, `.claude/tests`, the template lib suite, `tsc --noEmit`, `claude plugin validate plugins/ccf --strict`
- **Touches UI:** no
- **Runtime evidence:**

## Goal (one sentence)
The plan-mode guard matches the command itself, and the Stop hooks do not act on work that is still running.

## Acceptance criteria (verifiable)
- [x] `plan-mode-guard.mjs` runs on `UserPromptExpansion` with matcher `ccf:plan` and `onFailure: "block"`; a prompt that only mentions the command passes
- [x] A typed `/ccf:plan` outside plan mode exits 2; empty or garbage stdin exits 0
- [x] `updatespec-nudge.mjs` and `auto-verify.mjs` print nothing while `background_tasks` lists a running subagent; a missing field keeps the old behavior
- [x] `emitStopAdvisory` is no longer described as non-blocking

## Tests (written with the code)
`io.test.mjs`, `verify-chain.test.mjs`, `.claude/tests/hooks-json.test.mjs`.

## Files to touch
- plugins/ccf/hooks/hooks.json
- plugins/ccf/hooks/plan-mode-guard.mjs
- plugins/ccf/hooks/updatespec-nudge.mjs
- plugins/ccf/hooks/auto-verify.mjs
- plugins/ccf/hooks/lib/verify-chain.mjs
- plugins/ccf/hooks/lib/io.mjs

## Notes
Source: `code.claude.com/docs/en/hooks` (UserPromptExpansion, Stop input, Stop decision control). Live behavior on an installed build is PENDING A9.
