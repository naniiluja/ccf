# Task 100: sync spec, READMEs and version 0.26.0

- **Vertical slice:** spec, docs, manifests
- **Depends on:** 096, 097, 098, 099
- **Spec refs:** `.claude/rules/architecture.md`, `components.md`, `hooks.md`, `testing.md`
- **MCP to use:** none
- **Gate (must be GREEN in the final run):** the hook lib suite, `.claude/tests`, the template lib suite, `tsc --noEmit`, `claude plugin validate plugins/ccf --strict`
- **Touches UI:** no
- **Runtime evidence:**

## Goal (one sentence)
Every document describes 0.26.0 as it is, at a lower per-session cost.

## Acceptance criteria (verifiable)
- [x] Counts read 4 commands, 7 agents, 7 hooks, 2 skills, 10 scripts everywhere
- [x] The audit of 2.1.304 to 2.1.353 marks observed facts apart from docs-only facts
- [x] The per-session spec total is below 113,160 bytes and matches the `ccf-budget` label
- [x] `updatespec.md` treats system memory as background context
- [x] The version is 0.26.0 in all three manifests and `CHANGELOG.md` states the breaking change and an `eval:` line
- [x] PENDING A7, R13, R14 are closed as moot, not as observed; A6 stays open

## Tests (written with the code)
`context-budget.test.mjs`, `changelog.test.mjs`.

## Files to touch
- CLAUDE.md
- .claude/rules/
- README.md
- README.vi.md
- README.zh-CN.md
- plugins/ccf/README.md
- plugins/ccf/commands/updatespec.md
- plugins/ccf/.claude-plugin/plugin.json
- .claude-plugin/marketplace.json
- package.json
- CHANGELOG.md
- .claude/plan/PENDING.md

## Notes
The eval was not run: it is paid and waits for the owner (PENDING A6).
