import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  LEDGER_PATH,
  LEDGER_MAX_AGE_MS,
  parseLedger,
  ledgerProgress,
  isBuildCommand,
  readLedger,
  shouldDenyVerification,
  buildDenyReason,
  buildCookBreadcrumb,
} from "./cook-ledger.mjs";

const ledgerText = (rows = [["101", "coded"]]) =>
  [
    "# CCF cook ledger",
    `Tasks: ${rows.map((r) => r[0]).join(", ")}`,
    "",
    "| Task | State | Note |",
    "| --- | --- | --- |",
    ...rows.map(([id, state]) => `| ${id} | ${state} | |`),
    "",
    "## Rulings",
    "- 101: kept the old flag; why: callers; cost if wrong: one rename",
  ].join("\n");

test("parseLedger reads the Task and State columns, wherever they sit and however they are decorated", () => {
  assert.deepEqual(parseLedger(ledgerText([["101", "coded"], ["102", "todo"]])).tasks, [
    { id: "101", state: "coded" },
    { id: "102", state: "todo" },
  ]);
  const reordered = "| Note | State | Task |\n|---|---|---|\n| x | **Coded** | 7 |";
  assert.deepEqual(parseLedger(reordered).tasks, [{ id: "7", state: "coded" }]);
});

test("parseLedger ignores tables without Task and State, and survives bad input", () => {
  assert.deepEqual(parseLedger("| Id | Status |\n|---|---|\n| 1 | todo |").tasks, []);
  assert.deepEqual(parseLedger(/** @type {any} */ (null)).tasks, []);
  assert.deepEqual(parseLedger("").tasks, []);
});

test("ledgerProgress: pending means neither coded nor verified; verified needs every row", () => {
  const mixed = ledgerProgress(parseLedger(ledgerText([["1", "coded"], ["2", "todo"], ["3", "in-progress"]])));
  assert.deepEqual(mixed, { total: 3, pending: ["2", "3"], verified: false });
  assert.equal(ledgerProgress(parseLedger(ledgerText([["1", "verified"], ["2", "verified"]]))).verified, true);
  assert.equal(ledgerProgress(parseLedger(ledgerText([["1", "verified"], ["2", "coded"]]))).verified, false);
  assert.deepEqual(ledgerProgress({ tasks: [] }), { total: 0, pending: [], verified: false });
});

test("isBuildCommand catches tests, type-checks and builds across common toolchains", () => {
  for (const cmd of [
    "npm test",
    "node --test plugins/ccf/hooks/lib/*.test.mjs",
    "npx -p typescript tsc --noEmit",
    "npm run build",
    "pnpm typecheck",
    "yarn build",
    "cargo build --release",
    "go vet ./...",
    "dotnet build",
    "xcodebuild -scheme App test",
    "cd app && npm run build",
    "NODE_ENV=production npm run build",
  ]) assert.equal(isBuildCommand(cmd), true, cmd);
});

test("isBuildCommand leaves reading, git and app-running commands alone", () => {
  for (const cmd of ["git status", "ls -la", "cat build.log", "npm install", "npm run dev", "echo 'npm test'", "go run .", ""]) {
    assert.equal(isBuildCommand(cmd), false, cmd);
  }
});

test("shouldDenyVerification: only a build command, only while a row is not coded", () => {
  const open = parseLedger(ledgerText([["1", "coded"], ["2", "todo"]]));
  const coded = parseLedger(ledgerText([["1", "coded"], ["2", "coded"]]));
  assert.equal(shouldDenyVerification({ command: "npm test", ledger: open }), true);
  assert.equal(shouldDenyVerification({ command: "git diff", ledger: open }), false);
  assert.equal(shouldDenyVerification({ command: "npm test", ledger: coded }), false);
  assert.equal(shouldDenyVerification({ command: "npm test", ledger: { tasks: [] } }), false);
});

test("buildDenyReason names the uncoded tasks and the way out", () => {
  const reason = buildDenyReason(parseLedger(ledgerText([["1", "coded"], ["2", "todo"], ["3", "todo"]])));
  assert.match(reason, /2 of 3 selected tasks are not coded yet \(2, 3\)/);
  assert.match(reason, /cook-ledger\.md/);
  assert.match(reason, /abandoned/);
});

test("buildCookBreadcrumb: progress while coding, a run-now line when all coded, silence when verified", () => {
  assert.match(buildCookBreadcrumb(parseLedger(ledgerText([["1", "coded"], ["2", "todo"]]))), /1 of 2 tasks coded, next 2/);
  assert.match(buildCookBreadcrumb(parseLedger(ledgerText([["1", "coded"], ["2", "coded"]]))), /all 2 tasks are coded\. Run the final/);
  assert.equal(buildCookBreadcrumb(parseLedger(ledgerText([["1", "verified"]]))), "");
  assert.equal(buildCookBreadcrumb({ tasks: [] }), "");
});

test("readLedger: missing file and a ledger older than six hours both read as no ledger", () => {
  const dir = mkdtempSync(join(tmpdir(), "ccf-ledger-"));
  try {
    assert.equal(readLedger(dir), null);
    mkdirSync(join(dir, ".claude", "plan"), { recursive: true });
    const file = join(dir, LEDGER_PATH);
    writeFileSync(file, ledgerText([["1", "todo"]]));
    assert.deepEqual(readLedger(dir)?.tasks, [{ id: "1", state: "todo" }]);
    const old = (Date.now() - LEDGER_MAX_AGE_MS - 60_000) / 1000;
    utimesSync(file, old, old);
    assert.equal(readLedger(dir), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
