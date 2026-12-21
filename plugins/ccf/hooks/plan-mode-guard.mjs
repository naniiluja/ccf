#!/usr/bin/env node
// CCF plan-mode guard — a typed /ccf:plan only runs when the session is in plan mode.
// Event: UserPromptExpansion, matcher "ccf:plan". It fires for a typed command only, so a prompt that
// merely mentions /ccf:plan never reaches this hook, and neither does a Skill call the model makes.

import { readStdinJson, blockUserPrompt } from "./lib/io.mjs";

const input = await readStdinJson();

if (String(input.command_name ?? "") !== "ccf:plan" || input.permission_mode === "plan") {
  process.exit(0);
}

blockUserPrompt(
  "CCF: /ccf:plan requires plan mode. Enter plan mode (press Shift+Tab to cycle to 'plan', " +
    "or start with --permission-mode plan) and re-run /ccf:plan. " +
    "Planning must be read-only and reviewed before execution.",
);
