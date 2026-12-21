import { test } from "node:test";
import assert from "node:assert/strict";
import { lintPlan } from "./plan-lint.mjs";

const T = (id, extra = {}) => ({
  id, title: `task ${id}`, taskFile: `task-${id}-x.md`, files: [`src/${id}.js`], criteria: [`${id} works`], dependsOn: [], ...extra,
});
const kinds = (r) => r.findings.map((f) => f.kind).sort();
const order = (tasks) => lintPlan({ tasks, knownIds: tasks.map((t) => t.id) }).order;

test("lintPlan: independent, complete tasks give no finding and keep the PLAN.md order", () => {
  const r = lintPlan({ tasks: [T("3"), T("1"), T("2")], knownIds: ["1", "2", "3"] });
  assert.deepEqual(r.findings, []);
  assert.deepEqual(r.order, ["3", "1", "2"]);
});

test("lintPlan: tasks that each edit README.md are no finding, because one session writes them in turn", () => {
  const tasks = ["1", "2", "3"].map((id) => T(id, { files: [`src/${id}.js`, "README.md"] }));
  assert.deepEqual(lintPlan({ tasks, knownIds: ["1", "2", "3"] }).findings, []);
});

test("order: a chain written backwards runs predecessors first", () => {
  assert.deepEqual(order([T("3", { dependsOn: ["2"] }), T("2", { dependsOn: ["1"] }), T("1")]), ["1", "2", "3"]);
});

test("order: a diamond runs both branches before the join, ties in PLAN.md order", () => {
  const tasks = [T("4", { dependsOn: ["2", "3"] }), T("1"), T("3", { dependsOn: ["1"] }), T("2", { dependsOn: ["1"] })];
  assert.deepEqual(order(tasks), ["1", "3", "2", "4"]);
});

test("order: a predecessor outside the open tasks does not hold a task back", () => {
  assert.deepEqual(order([T("2", { dependsOn: ["050"] })]), ["2"]);
});

test("lintPlan: a cycle is reported once, and its tasks and dependents are left out of the order", () => {
  const tasks = [T("1", { dependsOn: ["2"] }), T("2", { dependsOn: ["1"] }), T("3", { dependsOn: ["2"] }), T("4")];
  const r = lintPlan({ tasks, knownIds: ["1", "2", "3", "4"] });
  assert.deepEqual(kinds(r), ["dependency-cycle"]);
  assert.deepEqual(r.findings[0].tasks, ["1", "2"]);
  assert.deepEqual(r.order, ["4"]);
});

test("lintPlan: no files, no criteria, no task file are findings per task", () => {
  const r = lintPlan({ tasks: [T("1", { files: [] }), T("2", { criteria: [] }), T("3", { taskFile: null })], knownIds: ["1", "2", "3"] });
  assert.deepEqual(r.findings.map((f) => `${f.kind}:${f.id}`).sort(), ["no-criteria:2", "no-files:1", "no-task-file:3"]);
});

test("lintPlan: a Depends on id that is no known task is unknown-dependency; a known closed task is fine", () => {
  const r = lintPlan({ tasks: [T("1", { dependsOn: ["999", "50"] })], knownIds: ["1", "50"] });
  assert.deepEqual(r.findings.map((f) => `${f.kind}:${f.id}:${f.dependsOn}`), ["unknown-dependency:1:999"]);
});

test("lintPlan: garbage input never throws", () => {
  for (const g of [undefined, null, 5, {}, { tasks: "x" }, { tasks: [null, 5, {}] }]) {
    const r = lintPlan(g);
    assert.ok(Array.isArray(r.findings));
    assert.ok(Array.isArray(r.order));
  }
});
