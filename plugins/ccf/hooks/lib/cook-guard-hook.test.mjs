import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HOOKS_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const dirs = [];
test.after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const run = (hook = "", input = {}) => {
  const res = spawnSync(process.execPath, [join(HOOKS_DIR, hook)], {
    input: typeof input === "string" ? input : JSON.stringify(input),
    encoding: "utf8",
    shell: false,
  });
  return { stdout: res.stdout ?? "", stderr: res.stderr ?? "", status: res.status };
};

const project = (rows = [["101", "coded"], ["102", "todo"]]) => {
  const dir = mkdtempSync(join(tmpdir(), "ccf-cook-guard-"));
  dirs.push(dir);
  mkdirSync(join(dir, ".claude", "plan"), { recursive: true });
  if (rows.length > 0) {
    writeFileSync(
      join(dir, ".claude", "plan", "cook-ledger.md"),
      ["# CCF cook ledger", "", "| Task | State | Note |", "| --- | --- | --- |", ...rows.map(([id, s]) => `| ${id} | ${s} | |`)].join("\n"),
    );
  }
  return dir;
};

const bash = (cwd = "", command = "") => ({ hook_event_name: "PreToolUse", cwd, tool_name: "Bash", tool_input: { command } });

test("cook-guard denies a test command while a ledger row is not coded", () => {
  const { stdout, status } = run("cook-guard.mjs", bash(project(), "npm test"));
  assert.equal(status, 0);
  const out = JSON.parse(stdout).hookSpecificOutput;
  assert.equal(out.hookEventName, "PreToolUse");
  assert.equal(out.permissionDecision, "deny");
  assert.match(out.permissionDecisionReason, /1 of 2 selected tasks are not coded yet \(102\)/);
});

test("cook-guard lets other commands, a fully coded ledger and a project without a ledger through", () => {
  for (const [cwd, command] of [
    [project(), "git status"],
    [project([["101", "coded"], ["102", "coded"]]), "npm test"],
    [project([]), "npm test"],
  ]) {
    const { stdout, status } = run("cook-guard.mjs", bash(cwd, command));
    assert.equal(status, 0, command);
    assert.equal(stdout, "", command);
  }
});

test("cook-guard injects the progress breadcrumb on UserPromptSubmit", () => {
  const { stdout, status } = run("cook-guard.mjs", { hook_event_name: "UserPromptSubmit", cwd: project(), prompt: "tiếp đi" });
  assert.equal(status, 0);
  const out = JSON.parse(stdout).hookSpecificOutput;
  assert.equal(out.hookEventName, "UserPromptSubmit");
  assert.match(out.additionalContext, /1 of 2 tasks coded, next 102/);
});

test("cook-guard never crashes on empty, malformed or null stdin", () => {
  for (const raw of ["", "{{{", "null"]) {
    const { stdout, status } = run("cook-guard.mjs", raw);
    assert.equal(status, 0, raw);
    assert.equal(stdout, "", raw);
  }
});

test("session-start repeats the cook breadcrumb after a compaction, and only then", () => {
  const dir = project();
  const compact = JSON.parse(run("session-start.mjs", { cwd: dir, source: "compact" }).stdout).hookSpecificOutput.additionalContext;
  assert.match(compact, /<ccf-cook>\/ccf:cook is running: 1 of 2 tasks coded/);
  const startup = JSON.parse(run("session-start.mjs", { cwd: dir, source: "startup" }).stdout).hookSpecificOutput.additionalContext;
  assert.doesNotMatch(startup, /ccf-cook/);
});
