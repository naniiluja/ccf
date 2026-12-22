#!/usr/bin/env node
// CCF cook-guard: keeps /ccf:cook to one verification run, read from the cook ledger.
// Events: PreToolUse (matcher Bash) denies a build, type-check or test command while the ledger
// lists a task not yet coded; UserPromptSubmit injects a one-line progress breadcrumb.
// Silent without a ledger, or when the ledger is older than six hours. ANY error exits 0.

import { readStdinJson, emitContext, denyTool } from "./lib/io.mjs";
import { readLedger, shouldDenyVerification, buildDenyReason, buildCookBreadcrumb } from "./lib/cook-ledger.mjs";

try {
  const input = await readStdinJson();
  const ledger = readLedger(String(input.cwd ?? process.cwd()));
  if (ledger) {
    const event = String(input.hook_event_name ?? "");
    if (event === "PreToolUse") {
      const command = String(input.tool_input?.command ?? "");
      if (shouldDenyVerification({ command, ledger })) denyTool(buildDenyReason(ledger));
    } else if (event === "UserPromptSubmit") {
      const crumb = buildCookBreadcrumb(ledger);
      if (crumb) emitContext("UserPromptSubmit", crumb);
    }
  }
} catch {}
process.exit(0);
