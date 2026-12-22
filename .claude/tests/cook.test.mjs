import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const COOK = readFileSync(join(ROOT, "plugins", "ccf", "commands", "cook.md"), "utf8");
const INIT = readFileSync(join(ROOT, "plugins", "ccf", "commands", "init.md"), "utf8");
const TRACER = readFileSync(join(ROOT, "plugins", "ccf", "agents", "ccf-bug-tracer.md"), "utf8");
const step = (from = "", to = "") => {
  const start = COOK.indexOf(from);
  const end = COOK.indexOf(to);
  assert.ok(start >= 0 && end > start, `${from} .. ${to}`);
  return COOK.slice(start, end);
};

const templateFiles = (dir = join(ROOT, "plugins", "ccf", "templates")) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? templateFiles(join(dir, e.name)) : e.name.endsWith(".tmpl") ? [join(dir, e.name)] : []);

test("cook.md: the main session writes all code, so no writer agent or worktree is left in the prompt", () => {
  assert.match(COOK, /\*\*All code is written in this session\.\*\*/);
  assert.doesNotMatch(COOK, /isolation|general-purpose|worktree|\bwaves?\b|preflight/i);
  assert.match(COOK, /^allowed-tools: .*\bWrite\b.*\bEdit\b/m);
});

test("cook.md stays under 14KB, and both rules sit in the first 5,000 characters a compaction keeps", () => {
  assert.ok(Buffer.byteLength(COOK) < 14 * 1024, `${Buffer.byteLength(COOK)} bytes`);
  const head = COOK.slice(0, 5000);
  assert.match(head, /Never hand a task to an agent to implement/);
  assert.match(head, /No build, test or type-check runs before every selected task is coded/);
});

test("cook.md: coding a task never verifies; the one verification comes after the loop", () => {
  const loop = step("## 4. Code every task", "## 5. Verify once");
  assert.match(loop, /Do NOT build, test or type-check here/);
  assert.match(loop, /Write the tests AND the code/);
  assert.match(step("## 5. Verify once", "## 6."), /Run the build, the type-check and the full test suite/);
});

test("cook.md step 5 collects every failure, protects the tests, and stops when a round makes no progress", () => {
  const five = step("## 5. Verify once", "## 6.");
  assert.match(five, /collect EVERY failure before touching any code/);
  assert.match(five, /Fix the code, not the test/);
  assert.match(five, /does not lower the number of failures\*\* → \*\*STOP/);
  assert.match(five, /`ccf-bug-tracer` via Task with `run_in_background: false`/);
  assert.match(five, /wait for the completion notification/);
});

test("cook.md: a task is in-progress before it is coded and in-review only after the green run", () => {
  assert.match(step("## 4. Code every task", "## 5. Verify once"), /Write `in-progress`[^\n]*when it reads `todo`\. Never move a task backwards/);
  assert.match(step("## 6. Record the result", "## 7."), /write `in-review` \(a bare word, never `done`\)/);
});

test("cook.md step 2 takes the order from plan-lint and stops on a cycle", () => {
  const two = step("## 2. Lint and order", "## 3.");
  assert.match(two, /plan-lint\.mjs/);
  assert.match(two, /`order`/);
  assert.match(two, /Stop on `dependency-cycle`/);
});

test("cook.md: any FAIL: or PARTIAL: stops before /ccf:updatespec", () => {
  assert.match(COOK, /\*\*Any `FAIL:` or `PARTIAL:` anywhere → STOP/);
});

test("ccf-bug-tracer: read-only leaf that returns a cause, never a patch", () => {
  assert.match(TRACER, /^disallowedTools: Write, Edit, NotebookEdit, Agent, Task$/m);
  assert.match(TRACER, /^maxTurns: \d+$/m);
  assert.match(TRACER, /### Root cause/);
  assert.match(TRACER, /PARTIAL:/);
  assert.match(TRACER, /No patch/);
});

test("check.md reviews uncommitted work and reports weakened tests as WARN:", () => {
  const CHECK = readFileSync(join(ROOT, "plugins", "ccf", "commands", "check.md"), "utf8");
  assert.match(CHECK, /git diff \$\(git merge-base <base> HEAD\)/);
  assert.match(CHECK, /`weakenedTests` is not `null`[\s\S]{0,200}Add a `WARN:`/);
  for (const agent of ["ccf-scope-checker", "ccf-finding-refuter"]) {
    assert.doesNotMatch(readFileSync(join(ROOT, "plugins", "ccf", "agents", `${agent}.md`), "utf8"), /<base>\.\.\.HEAD/, agent);
  }
});

test("cook.md step 6 fills Runtime evidence for UI tasks (083)", () => {
  assert.match(step("## 6. Record the result", "## 7."), /`Touches UI: yes`[\s\S]*`Runtime evidence`[\s\S]*`not run: <reason>`/);
});

test("init.md and the templates carry no worktree or wave wording", () => {
  assert.doesNotMatch(INIT, /worktree|\bwaves?\b/i);
  for (const file of templateFiles()) assert.doesNotMatch(readFileSync(file, "utf8"), /worktree|\bwaves?\b/i, file);
});

test("runtime evidence (083): check.md grades it, updatespec.md caps a not-run UI task at accepted", () => {
  const CHECK = readFileSync(join(ROOT, "plugins", "ccf", "commands", "check.md"), "utf8");
  const UPDATESPEC = readFileSync(join(ROOT, "plugins", "ccf", "commands", "updatespec.md"), "utf8");
  assert.match(CHECK, /an empty `Runtime evidence` is a `FAIL:`/);
  assert.match(CHECK, /`not run: <reason>` is a `WARN:`/);
  assert.match(UPDATESPEC, /`Runtime evidence` reads `not run: <reason>` closes only as `accepted`, never `done`/);
});

test("runtime evidence (083): the task template carries both fields", () => {
  const TEMPLATE = readFileSync(join(ROOT, "plugins", "ccf", "templates", "root", ".claude", "plan", "task-template.md.tmpl"), "utf8");
  assert.match(TEMPLATE, /^- \*\*Touches UI:\*\* \{\{TOUCHES_UI\}\}/m);
  assert.match(TEMPLATE, /^- \*\*Runtime evidence:\*\*/m);
  assert.match(TEMPLATE, /not run: <reason>/);
});

test("templates: no generated project inherits the old strictly-sequential law", () => {
  for (const file of templateFiles()) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /STRICTLY SEQUENTIAL|exactly ONE predecessor|no \*\*writing\*\* agents in parallel/, file);
  }
});

test("cook.md keeps a ledger: created in step 2, rows coded in step 4, verified in step 6, trusted after a compaction", () => {
  assert.match(COOK.slice(0, 5000), /resume from the ledger `\.claude\/plan\/cook-ledger\.md`/);
  const two = step("## 2. Lint and order", "## 3.");
  assert.match(two, /\| Task \| State \| Note \|/);
  for (const heading of ["## Rulings", "## Lessons", "## Final run"]) assert.ok(two.includes(heading), heading);
  assert.match(step("## 4. Code every task", "## 5. Verify once"), /Set its ledger row to `coded`/);
  assert.match(step("## 5. Verify once", "## 6."), /`## Final run`/);
  assert.match(step("## 6. Record the result", "## 7."), /set every ledger row to `verified`/);
});

test("cook.md rules instead of stalling, and shows every ruling before /ccf:check", () => {
  const four = step("## 4. Code every task", "## 5. Verify once");
  assert.match(four, /\*\*Rule, don't stall:\*\*/);
  assert.match(four, /why: <reason>; cost if wrong: <what breaks>/);
  assert.match(four, /Stop and ask only when the choice deletes data, changes a public contract/);
  assert.match(step("## 7.", "## 8."), /show the user every line under the ledger's `## Rulings`[\s\S]*Then run \*\*`\/ccf:check`\*\*/);
});

test("bug tracer lessons flow into the ledger and from there into /ccf:updatespec", () => {
  for (const heading of ["### Category", "### Why earlier fixes failed", "### Prevention"]) assert.ok(TRACER.includes(heading), heading);
  for (const category of ["missing spec", "cross-layer contract", "change propagation", "test gap", "implicit assumption"]) {
    assert.ok(TRACER.includes(`\`${category}\``), category);
  }
  assert.match(step("## 5. Verify once", "## 6."), /copy its `### Category` and `### Prevention` into the ledger's `## Lessons`/);
  const UPDATESPEC = readFileSync(join(ROOT, "plugins", "ccf", "commands", "updatespec.md"), "utf8");
  assert.match(UPDATESPEC, /read its `## Lessons`/);
  assert.match(UPDATESPEC, /delete `\.claude\/plan\/cook-ledger\.md`/);
});
