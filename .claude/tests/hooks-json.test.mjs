import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const hooksJson = JSON.parse(readFileSync(join(repoRoot, "plugins", "ccf", "hooks", "hooks.json"), "utf8"));

function commandHooks() {
  return Object.values(hooksJson.hooks).flatMap((groups) => groups.flatMap((group) => group.hooks));
}

function hookRunning(script) {
  const found = commandHooks().filter((hook) => String(hook.command ?? "").includes(`/hooks/${script}`));
  assert.equal(found.length, 1, `hooks.json must run ${script} exactly once`);
  return found[0];
}

test("plan-mode-guard fails closed: onFailure is block", () => {
  assert.equal(hookRunning("plan-mode-guard.mjs").onFailure, "block");
});

test("plan-mode-guard runs on UserPromptExpansion, matched to ccf:plan only", () => {
  const groups = hooksJson.hooks.UserPromptExpansion;
  assert.equal(groups.length, 1);
  assert.equal(groups[0].matcher, "ccf:plan");
  assert.ok(String(groups[0].hooks[0].command).includes("/hooks/plan-mode-guard.mjs"));
});

for (const script of [
  "plan-skill-inject.mjs",
  "session-start.mjs",
  "updatespec-nudge.mjs",
  "auto-verify.mjs",
  "completion-evidence.mjs",
  "explore-guide-inject.mjs",
]) {
  test(`${script} stays fail-open: no onFailure block`, () => {
    assert.notEqual(hookRunning(script).onFailure, "block");
  });
}

test("cook-guard runs on PreToolUse for the shell tools and on UserPromptSubmit, fail-open on both", () => {
  const guards = (event) =>
    hooksJson.hooks[event].filter((group) => group.hooks.some((h) => String(h.command).includes("/hooks/cook-guard.mjs")));
  const pre = guards("PreToolUse");
  assert.equal(pre.length, 1);
  assert.equal(pre[0].matcher, "Bash|PowerShell");
  assert.equal(guards("UserPromptSubmit").length, 1);
  const all = commandHooks().filter((h) => String(h.command).includes("/hooks/cook-guard.mjs"));
  assert.equal(all.length, 2);
  for (const hook of all) assert.notEqual(hook.onFailure, "block");
});
