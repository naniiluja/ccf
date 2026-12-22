import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isTestCommand } from "./verify-trace.mjs";
import { stripEmphasis } from "./plan.mjs";

export const LEDGER_PATH = ".claude/plan/cook-ledger.md";
export const LEDGER_MAX_AGE_MS = 6 * 60 * 60 * 1000;

const DONE_STATES = new Set(["coded", "verified"]);
const SEGMENT_SEPARATOR = /&&|\|\||[;|&()\n]/;
const QUOTED = /"(?:[^"\\]|\\.)*"|'[^']*'/g;
const BUILD_SCRIPTS = new Set(["build", "typecheck", "type-check", "check-types", "compile"]);
const BUILD_SUBCOMMANDS = {
  cargo: new Set(["build", "check", "test"]),
  go: new Set(["build", "vet", "test"]),
  dotnet: new Set(["build", "test"]),
  swift: new Set(["build", "test"]),
  gradle: new Set(["build", "test", "check"]),
  gradlew: new Set(["build", "test", "check"]),
  mvn: new Set(["compile", "test", "verify", "package"]),
};

const cells = (line = "") => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export function parseLedger(text = "") {
  if (typeof text !== "string") return { tasks: [] };
  const lines = text.split(/\r?\n/);
  const tasks = [];
  let columns = null;
  for (const line of lines) {
    if (!line.trim().startsWith("|")) {
      columns = null;
      continue;
    }
    const row = cells(line);
    if (columns === null) {
      const lower = row.map((c) => c.toLowerCase());
      const task = lower.indexOf("task");
      const state = lower.indexOf("state");
      columns = task >= 0 && state >= 0 ? { task, state } : { task: -1, state: -1 };
      continue;
    }
    if (columns.task < 0 || row.every((c) => /^:?-{3,}:?$/.test(c))) continue;
    const id = row[columns.task] ?? "";
    if (id === "") continue;
    tasks.push({ id, state: stripEmphasis(row[columns.state] ?? "").toLowerCase() });
  }
  return { tasks };
}

export function ledgerProgress(ledger = { tasks: [{ id: "", state: "" }] }) {
  const tasks = Array.isArray(ledger?.tasks) ? ledger.tasks : [];
  const pending = tasks.filter((t) => !DONE_STATES.has(t.state)).map((t) => t.id);
  const verified = tasks.length > 0 && tasks.every((t) => t.state === "verified");
  return { total: tasks.length, pending, verified };
}

export function isBuildCommand(command = "") {
  if (isTestCommand(command)) return true;
  const unquoted = String(command ?? "").replace(QUOTED, '""');
  return unquoted.split(SEGMENT_SEPARATOR).some((segment) => buildsSegment(segment.trim().split(/\s+/).filter(Boolean)));
}

function buildsSegment(tokens = [""]) {
  let rest = tokens;
  while (rest.length > 0 && (/^[A-Za-z_]\w*=/.test(rest[0]) || rest[0] === "env" || rest[0] === "time")) rest = rest.slice(1);
  if (rest.length === 0) return false;
  const program = (rest[0].split(/[\\/]/).pop() ?? "").replace(/\.(?:cmd|exe|bat)$/i, "").toLowerCase();
  const args = rest.slice(1);
  if (program === "npm" || program === "pnpm" || program === "yarn" || program === "bun") {
    const script = args[0] === "run" ? args[1] : args[0];
    return BUILD_SCRIPTS.has(script ?? "");
  }
  if (program === "xcodebuild" || program === "make") return true;
  const subcommands = BUILD_SUBCOMMANDS[/** @type {keyof typeof BUILD_SUBCOMMANDS} */ (program)];
  return subcommands !== undefined && subcommands.has(args[0] ?? "");
}

export function readLedger(cwd = "", now = Date.now()) {
  try {
    const file = join(cwd, LEDGER_PATH);
    const age = now - statSync(file).mtimeMs;
    if (age > LEDGER_MAX_AGE_MS) return null;
    return parseLedger(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

export function shouldDenyVerification({ command = "", ledger = { tasks: [{ id: "", state: "" }] } } = {}) {
  const progress = ledgerProgress(ledger);
  return progress.total > 0 && progress.pending.length > 0 && isBuildCommand(command);
}

export function buildDenyReason(ledger = { tasks: [{ id: "", state: "" }] }) {
  const { total, pending } = ledgerProgress(ledger);
  return (
    `CCF /ccf:cook: ${pending.length} of ${total} selected tasks are not coded yet (${pending.join(", ")}), ` +
    `so no build, type-check or test runs now (cook.md rule 2). Code the remaining tasks, mark each \`coded\` in ${LEDGER_PATH}, ` +
    "then run the final verification once. If the user says this cook run was abandoned, delete that ledger file."
  );
}

export function buildCookBreadcrumb(ledger = { tasks: [{ id: "", state: "" }] }) {
  const { total, pending, verified } = ledgerProgress(ledger);
  if (total === 0 || verified) return "";
  if (pending.length > 0) {
    return (
      `<ccf-cook>/ccf:cook is running: ${total - pending.length} of ${total} tasks coded, next ${pending[0]}. ` +
      `No build, type-check or test until all are coded. Progress and rulings live in ${LEDGER_PATH}.</ccf-cook>`
    );
  }
  return (
    `<ccf-cook>/ccf:cook: all ${total} tasks are coded. Run the final build, type-check and test suite once now ` +
    `(cook.md step 5), then record the result in ${LEDGER_PATH}.</ccf-cook>`
  );
}
