# Task 097: read-only agent `ccf-bug-tracer`

- **Vertical slice:** agent, command reference
- **Depends on:** 096
- **Spec refs:** `.claude/rules/architecture.md`, `components.md`, `hooks.md`, `testing.md`
- **MCP to use:** none
- **Gate (must be GREEN in the final run):** the hook lib suite, `.claude/tests`, the template lib suite, `tsc --noEmit`, `claude plugin validate plugins/ccf --strict`
- **Touches UI:** no
- **Runtime evidence:**

## Goal (one sentence)
A failure the main session cannot explain gets a proven root cause from a fresh context, without that agent writing code.

## Acceptance criteria (verifiable)
- [x] `ccf-bug-tracer.md` denies Write, Edit, NotebookEdit, Agent and Task, and sets `maxTurns`
- [x] Its report names the root cause with `file:line`, the evidence, the hypotheses ruled out and a fix direction, never a patch
- [x] `cook.md` step 5 names it and waits for the completion notification
- [x] `claude plugin validate --strict` passes

## Tests (written with the code)
`.claude/tests/cook.test.mjs` (tracer case), `descriptions.test.mjs`.

## Files to touch
- plugins/ccf/agents/ccf-bug-tracer.md
- plugins/ccf/commands/cook.md
- plugins/ccf/templates/root/.claude/rules/tooling.md.tmpl
- plugins/ccf/templates/root/.claude/rules/debugging.md.tmpl

## Notes
Exempt from the style block; the exemption is recorded in `prompt-standard.md`.
