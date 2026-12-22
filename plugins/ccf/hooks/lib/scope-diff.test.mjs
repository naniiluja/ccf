import { test } from "node:test";
import assert from "node:assert/strict";
import { assertionBalance, assessScope, declaredScope, isTestPath, outOfScope } from "./scope-diff.mjs";

const INLINE_TASK = [
  "# Task 001 - greet",
  "Files to touch: src/greet.js, test/greet.test.js only.",
  "## Acceptance criteria",
  "- [ ] No file other than src/greet.js and test/greet.test.js is modified",
].join("\n");

const SECTION_TASK = [
  "# Task 002",
  "## Files to touch",
  "- `plugins/ccf/{commands/check,agents/ccf-scope-checker}.md`",
  "## Acceptance criteria",
  "- [ ] Files to touch: this line is a criterion, not the scope",
].join("\n");

test("declaredScope reads an inline Files to touch line", () => {
  assert.deepEqual(declaredScope(INLINE_TASK), ["src/greet.js", "test/greet.test.js"]);
});

test("declaredScope prefers the Files to touch section and expands braces", () => {
  assert.deepEqual(declaredScope(SECTION_TASK), ["plugins/ccf/commands/check.md", "plugins/ccf/agents/ccf-scope-checker.md"]);
});

test("declaredScope accepts a bold inline label and a list bullet", () => {
  assert.deepEqual(declaredScope("- **Files to touch:** `src/a.js`, `src/b.js`"), ["src/a.js", "src/b.js"]);
});

test("declaredScope returns [] for missing or non-string input", () => {
  assert.deepEqual(declaredScope("# no scope here"), []);
  assert.deepEqual(declaredScope(undefined), []);
  assert.deepEqual(declaredScope(null), []);
});

test("assessScope flags an undeclared source file (scope creep)", () => {
  const result = assessScope({ changed: ["src/greet.js", "test/greet.test.js", "src/logger.js"], tasks: [{ text: INLINE_TASK, file: "" }] });
  assert.deepEqual(result.outOfScope, ["src/logger.js"]);
  assert.deepEqual(result.undeclaredTasks, []);
});

test("assessScope flags an undeclared doc file even when the edit breaks no rule", () => {
  const result = assessScope({ changed: ["README.md", "src/greet.js"], tasks: [{ text: INLINE_TASK, file: "" }] });
  assert.deepEqual(result.outOfScope, ["README.md"]);
});

test("assessScope keeps tests, PLAN.md and the task's own file in scope", () => {
  const result = assessScope({
    changed: ["test/other.test.js", ".claude/plan/PLAN.md", ".claude/plan/task-001-greet.md", "./src/greet.js"],
    tasks: [{ text: INLINE_TASK, file: ".claude/plan/task-001-greet.md" }],
  });
  assert.deepEqual(result.outOfScope, []);
});

test("assessScope does not exempt another task's file", () => {
  const result = assessScope({ changed: [".claude/plan/task-002-other.md"], tasks: [{ text: INLINE_TASK, file: ".claude/plan/task-001-greet.md" }] });
  assert.deepEqual(result.outOfScope, [".claude/plan/task-002-other.md"]);
});

test("assessScope with no declared list flags nothing but says so", () => {
  const result = assessScope({ changed: ["src/x.js"], tasks: [{ text: "# Task\nno list", file: "t.md" }] });
  assert.deepEqual(result.outOfScope, []);
  assert.deepEqual(result.undeclaredTasks, ["t.md"]);
});

test("assessScope reports an unparseable declared entry and lets it cover nothing", () => {
  const result = assessScope({ changed: ["src/a.js"], tasks: [{ text: "## Files to touch\n- src/{a.js", file: "" }] });
  assert.deepEqual(result.unparseable, ["src/{a.js"]);
  assert.deepEqual(result.outOfScope, ["src/a.js"]);
});

test("assessScope tolerates malformed input", () => {
  assert.deepEqual(assessScope(undefined).outOfScope, []);
  assert.deepEqual(assessScope({ changed: "src/a.js", tasks: [{ text: 5, file: "" }] }).outOfScope, []);
});

const task = (id, file) => ({ file: `.claude/plan/task-${id}-x.md`, text: `# ${id}\n## Files to touch\n- ${file}\n` });

test("assessScope joins the scope of every task, so one task's files are not a breach of another", () => {
  const result = assessScope({
    changed: ["src/a.js", "src/b.js", "src/c.js", ".claude/plan/task-1-x.md", ".claude/plan/task-2-x.md"],
    tasks: [task("1", "src/a.js"), task("2", "src/b.js")],
  });
  assert.deepEqual(result.declared, ["src/a.js", "src/b.js"]);
  assert.deepEqual(result.outOfScope, ["src/c.js"]);
});

test("assessScope still flags files when one of several tasks declares none, and names that task", () => {
  const result = assessScope({ changed: ["src/a.js", "src/z.js"], tasks: [task("1", "src/a.js"), { file: "t2.md", text: "# 2" }] });
  assert.deepEqual(result.undeclaredTasks, ["t2.md"]);
  assert.deepEqual(result.outOfScope, ["src/z.js"]);
});

test("isTestPath: common test layouts across languages", () => {
  for (const p of ["test/a.js", "src/__tests__/a.ts", "a.test.mjs", "pkg/a_test.go", "tests/test_a.py", "spec/a_spec.rb", "src/a.spec.ts"]) {
    assert.equal(isTestPath(p), true, p);
  }
  for (const p of ["src/a.js", "src/testing.md", "contest/a.js", "latest.json"]) assert.equal(isTestPath(p), false, p);
});

test("outOfScope: real files neither declared (exact, glob or directory) nor tests", () => {
  const declared = ["src/a.js", "docs/", "lib/*.mjs", "src/{b,c}.js"];
  const actual = ["src/a.js", "docs/deep/x.md", "lib/k.mjs", "src/c.js", "test/a.test.js", "README.md", "lib/deep/k.mjs", ".claude/plan/PLAN.md"];
  assert.deepEqual(outOfScope(actual, declared), ["README.md", "lib/deep/k.mjs", ".claude/plan/PLAN.md"]);
  for (const g of [null, 5]) assert.deepEqual(outOfScope(g, declared), []);
});

test("outOfScope: an unparseable declared path covers nothing", () => {
  assert.deepEqual(outOfScope(["anything/else.mjs", "src/a.js"], ["src/{a,b.mjs", "src/a.js"]), ["anything/else.mjs"]);
});

const DIFF = (...lines) => ["diff --git a/test/a.test.js b/test/a.test.js", "--- a/test/a.test.js", "+++ b/test/a.test.js", "@@ -1,3 +1,3 @@", ...lines].join("\n");

test("assertionBalance: Rust and Go assertions count; a regex .test(name) call and prose with 'it (' do not", () => {
  assert.deepEqual(assertionBalance(DIFF("-    assert_eq!(a, b);", "-    assert!(ok);", "-    require.Equal(t, a, b)", "-    t.Errorf(\"bad %v\", x)", "-    t.Fatal(err)")), { removed: 5, added: 0 });
  assert.deepEqual(assertionBalance(DIFF("-  if (/x/.test(name)) return;", "-  // it (the helper) returns early", "-  const t = test(name);")), { removed: 0, added: 0 });
  assert.deepEqual(assertionBalance(DIFF("-  it('does a thing', () => {", "-  test(\"another\", async () => {")), { removed: 2, added: 0 });
});

test("assertionBalance: counts assertion-like lines removed and added in a unified diff, ignoring file headers", () => {
  assert.deepEqual(assertionBalance(DIFF("-  assert.equal(f(1), 2);", "-  expect(x).toBe(1);", "+  assert.equal(f(1), 3);", "-  const y = 1;")), { removed: 2, added: 1 });
  assert.deepEqual(assertionBalance(DIFF("-test('a', () => {", "+test('a renamed', () => {")), { removed: 1, added: 1 });
  assert.deepEqual(assertionBalance(DIFF("-    assert x == 1")), { removed: 1, added: 0 });
  for (const g of [undefined, null, 5, ""]) assert.deepEqual(assertionBalance(g), { removed: 0, added: 0 });
});

test("assertionBalance: unittest self.assert*, XCTAssert*, JUnit and xUnit Assert.* forms count", () => {
  assert.deepEqual(assertionBalance(DIFF("-        self.assertEqual(total(1, 2), 3)", "-        self.assertRaises(ValueError, parse, \"\")", "-    XCTAssertEqual(a, b)", "-    Assert.assertEquals(1, x);", "-    Assert.Equal(1, x);")), { removed: 5, added: 0 });
});

test("assessScope treats the cook ledger as bookkeeping, not scope creep", () => {
  const result = assessScope({ changed: [".claude/plan/cook-ledger.md", "src/greet.js"], tasks: [{ text: INLINE_TASK, file: "" }] });
  assert.deepEqual(result.outOfScope, []);
});
