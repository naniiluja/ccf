// Tests for lib/verify-chain.mjs — node --test, no dependency.
// Covers the three pure helpers that drive the opt-in auto-verify Stop hook:
//   shouldDriveVerify  — full 5-input decision table (each input toggled off blocks the drive).
//   buildVerifyReason  — the single-step verify reason (/ccf:check then /ccf:updatespec); the
//                        matrix-test note is present iff disciplineOn.
//   readDisciplineOn   — reads <rulesDir>/testing.md: discipline on / off / missing file.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hasRunningSubagent, shouldDriveVerify, buildVerifyReason, readDisciplineOn } from "./verify-chain.mjs";

// All five inputs true → the only combination that drives the verify chain.
const ALL_ON = {
  enabled: true,
  stopHookActive: false,
  hasInReviewTask: true,
  editedCodeThisSession: true,
  checkAlreadyRan: false,
};

test("shouldDriveVerify: all signals favorable → true", () => {
  assert.equal(shouldDriveVerify(ALL_ON), true);
});

test("shouldDriveVerify: not enabled (no --auto-verify) → false", () => {
  assert.equal(shouldDriveVerify({ ...ALL_ON, enabled: false }), false);
});

test("shouldDriveVerify: stop_hook_active → false (loop guard)", () => {
  assert.equal(shouldDriveVerify({ ...ALL_ON, stopHookActive: true }), false);
});

test("shouldDriveVerify: no in-review task → false", () => {
  assert.equal(shouldDriveVerify({ ...ALL_ON, hasInReviewTask: false }), false);
});

test("shouldDriveVerify: edited no code this session → false", () => {
  assert.equal(shouldDriveVerify({ ...ALL_ON, editedCodeThisSession: false }), false);
});

test("shouldDriveVerify: check already ran → false (cross-Stop guard)", () => {
  assert.equal(shouldDriveVerify({ ...ALL_ON, checkAlreadyRan: true }), false);
});

test("shouldDriveVerify: undefined/garbage input → false, never throws", () => {
  assert.equal(shouldDriveVerify(undefined), false);
  assert.equal(shouldDriveVerify(null), false);
  assert.equal(shouldDriveVerify({}), false);
});

test("buildVerifyReason: always names the single-step chain (check → updatespec)", () => {
  const r = buildVerifyReason({ disciplineOn: false });
  assert.match(r, /\/ccf:check/);
  assert.match(r, /\/ccf:updatespec/);
  // updatespec must come AFTER check in the ordered chain.
  assert.ok(r.indexOf("/ccf:check") < r.indexOf("/ccf:updatespec"));
  // /code-review is no longer part of the mandatory chain (a single /ccf:check step replaces it).
  assert.doesNotMatch(r, /\/code-review/);
  // The FAIL: token vocabulary is locked in here, at the single machine that builds this reason
  // string, and the old icon markers must never come back (task 049).
  assert.match(r, /FAIL:/);
  assert.doesNotMatch(r, /[\u{274C}\u{2705}]/u);
});

test("buildVerifyReason: a PARTIAL: review is not clean, in both discipline branches (task 060)", () => {
  for (const disciplineOn of [false, true]) {
    const r = buildVerifyReason({ disciplineOn });
    assert.match(r, /PARTIAL:/);
    // Clean must be defined as neither marker, so a cut-off review can never read as a pass.
    assert.match(r, /no FAIL: or PARTIAL:/);
  }
});

test("buildVerifyReason: disciplineOn=false → no matrix-test note", () => {
  const r = buildVerifyReason({ disciplineOn: false });
  assert.doesNotMatch(r, /test discipline/i);
});

test("buildVerifyReason: disciplineOn=true → names the matrix-test requirement inside /ccf:check", () => {
  const r = buildVerifyReason({ disciplineOn: true });
  assert.match(r, /test discipline/i);
  assert.match(r, /matrix/i);
  // Same token-vocabulary lock as the discipline-off case above (task 049): the discipline-on
  // branch must also read FAIL: and must never regress to an icon marker.
  assert.match(r, /FAIL:/);
  assert.doesNotMatch(r, /[\u{274C}\u{2705}]/u);
});

test("buildVerifyReason: garbage input → still a non-empty string, no matrix-test note", () => {
  const r = buildVerifyReason(undefined);
  assert.equal(typeof r, "string");
  assert.ok(r.length > 0);
  assert.doesNotMatch(r, /test discipline/i);
});

/** Create <rulesDir>/testing.md with the given body (null body → no file). */
function writeTesting(body) {
  const dir = mkdtempSync(join(tmpdir(), "ccf-vchain-"));
  const rulesDir = join(dir, "rules");
  mkdirSync(rulesDir, { recursive: true });
  if (body !== null) writeFileSync(join(rulesDir, "testing.md"), body, "utf8");
  return { dir, rulesDir };
}

test("readDisciplineOn: testing.md with the block + Matrix required: yes → true", () => {
  const { dir, rulesDir } = writeTesting(
    "# Testing\n\n## Test design discipline (when adopted)\n- Matrix required: yes.\n",
  );
  try {
    assert.equal(readDisciplineOn(rulesDir), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("readDisciplineOn: testing.md with Matrix required: no → false", () => {
  const { dir, rulesDir } = writeTesting(
    "# Testing\n\n## Test design discipline (when adopted)\n- Matrix required: no.\n",
  );
  try {
    assert.equal(readDisciplineOn(rulesDir), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("readDisciplineOn: testing.md with no discipline block → false", () => {
  const { dir, rulesDir } = writeTesting("# Testing\n\nNo discipline here.\n");
  try {
    assert.equal(readDisciplineOn(rulesDir), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("readDisciplineOn: missing testing.md → false, never throws", () => {
  const { dir, rulesDir } = writeTesting(null);
  try {
    assert.equal(readDisciplineOn(rulesDir), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("readDisciplineOn: garbage rulesDir → false, never throws", () => {
  assert.equal(readDisciplineOn(undefined), false);
  assert.equal(readDisciplineOn(123), false);
});

test("hasRunningSubagent: only a running subagent counts", () => {
  assert.equal(hasRunningSubagent([{ type: "shell", status: "running" }, { type: "subagent", status: "running" }]), true);
  assert.equal(hasRunningSubagent([{ type: "subagent", status: "completed" }]), false);
  assert.equal(hasRunningSubagent([{ type: "shell", status: "running" }]), false);
  assert.equal(hasRunningSubagent([]), false);
});

test("hasRunningSubagent: garbage input → false, never throws", () => {
  for (const g of [undefined, null, 5, "x", {}, [null, 5, {}]]) assert.equal(hasRunningSubagent(g), false);
});
