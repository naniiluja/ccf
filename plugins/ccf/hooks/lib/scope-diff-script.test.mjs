import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "scripts", "scope-diff.mjs");
const dirs = [];
test.after(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

function git(dir, args) {
  const r = spawnSync("git", args, { cwd: dir, encoding: "utf8", shell: false });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
}

function write(dir, file, text) {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), text);
}

function repo(rows) {
  const dir = mkdtempSync(join(tmpdir(), "ccf-scope-"));
  dirs.push(dir);
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["config", "user.email", "t@example.com"]);
  git(dir, ["config", "user.name", "t"]);
  write(dir, "src/a.js", "a\n");
  write(dir, "src/b.js", "b\n");
  write(dir, "test/a.test.js", "assert.equal(a, 1);\nassert.equal(b, 2);\n");
  const table = rows.map((r) => `| ${r.id} | slice ${r.id} | ${r.status} |`).join("\n");
  write(dir, ".claude/plan/PLAN.md", `## Origin: x\n\n| # | Slice | Status |\n|---|---|---|\n${table}\n`);
  for (const r of rows) if (r.file) write(dir, `.claude/plan/task-${r.id}-x.md`, `# ${r.id}\n\n## Files to touch\n- ${r.file}\n`);
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-q", "-m", "base"]);
  return dir;
}

function run(dir, extra = []) {
  const r = spawnSync(process.execPath, [SCRIPT, "--dir", dir, ...extra], { encoding: "utf8", shell: false });
  assert.equal(r.status, 0);
  return JSON.parse(r.stdout);
}

const TWO = [
  { id: "1", status: "in-review", file: "src/a.js" },
  { id: "2", status: "in-review", file: "src/b.js" },
  { id: "3", status: "todo", file: "src/c.js" },
];

test("scope-diff: two in-review tasks share one scope, and only a file outside both is reported", () => {
  const dir = repo(TWO);
  write(dir, "src/a.js", "a2\n");
  write(dir, "src/b.js", "b2\n");
  write(dir, "src/c.js", "new\n");
  const out = run(dir);
  assert.equal(out.ok, true);
  assert.deepEqual(out.taskFiles, [".claude/plan/task-1-x.md", ".claude/plan/task-2-x.md"]);
  assert.deepEqual(out.outOfScope, ["src/c.js"]);
  assert.equal(out.weakenedTests, null);
});

test("scope-diff: --task narrows the scope to one task", () => {
  const dir = repo(TWO);
  write(dir, "src/b.js", "b2\n");
  assert.deepEqual(run(dir, ["--task", ".claude/plan/task-1-x.md"]).outOfScope, ["src/b.js"]);
});

test("scope-diff: with nothing in review, the active in-progress task is the scope", () => {
  const dir = repo([{ id: "1", status: "in-progress", file: "src/a.js" }]);
  write(dir, "src/b.js", "b2\n");
  assert.deepEqual(run(dir).outOfScope, ["src/b.js"]);
});

test("scope-diff: a changed test that lost assertions is reported, committed or not; an equal swap is not", () => {
  const dir = repo(TWO);
  write(dir, "test/a.test.js", "assert.equal(a, 1);\nassert.equal(b, 3);\n");
  assert.equal(run(dir).weakenedTests, null);
  write(dir, "test/a.test.js", "assert.equal(a, 1);\n");
  assert.deepEqual(run(dir).weakenedTests, { removed: 1, added: 0 });
  git(dir, ["checkout", "-q", "-b", "feature"]);
  git(dir, ["commit", "-qam", "weaken"]);
  assert.deepEqual(run(dir).weakenedTests, { removed: 1, added: 0 });
});

test("scope-diff: an in-review task without a task file is named instead of silently dropped", () => {
  const out = run(repo([...TWO, { id: "4", status: "in-review", file: "" }]));
  assert.equal(out.reason, "no-task-file");
  assert.deepEqual(out.missing, ["4"]);
});

test("scope-diff: no open task is a reason, exit 0", () => {
  assert.equal(run(repo([{ id: "1", status: "done", file: "src/a.js" }])).reason, "no-task");
});

test("scope-diff: a test file renamed but not yet staged keeps its assertions", () => {
  const dir = repo(TWO);
  renameSync(join(dir, "test/a.test.js"), join(dir, "test/moved.test.js"));
  assert.equal(run(dir).weakenedTests, null);
});

test("scope-diff: non-ASCII paths match their declaration and still count as tests", () => {
  const dir = repo([...TWO, { id: "4", status: "in-review", file: "src/mới.js" }]);
  write(dir, "test/đơn.test.js", "assert.ok(1);\nassert.ok(2);\n");
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-qm", "test"]);
  write(dir, "src/mới.js", "x\n");
  write(dir, "test/đơn.test.js", "\n");
  const out = run(dir);
  assert.deepEqual(out.declared, ["src/a.js", "src/b.js", "src/mới.js"]);
  assert.deepEqual(out.outOfScope, []);
  assert.deepEqual(out.weakenedTests, { removed: 2, added: 0 });
});

test("scope-diff: weakened tests are found when the project is a subdirectory of the repo", () => {
  const dir = repo(TWO);
  write(dir, "app/test/a.test.js", "assert.ok(1);\n");
  write(dir, "app/.claude/plan/PLAN.md", "| # | Slice | Status |\n|---|---|---|\n| 1 | x | todo |\n");
  git(dir, ["add", "-A"]);
  git(dir, ["commit", "-qm", "app"]);
  write(dir, "app/test/a.test.js", "\n");
  assert.deepEqual(run(join(dir, "app")).weakenedTests, { removed: 1, added: 0 });
});
