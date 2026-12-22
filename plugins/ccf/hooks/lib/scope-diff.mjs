import { expandBraces, extractFiles, pathsClash } from "./slice-check.mjs";
import { LEDGER_PATH } from "./cook-ledger.mjs";

const INLINE_SCOPE = /^\s*(?:[-*]\s+)?\**files to touch\**\s*:\**\s*(.+)$/i;

const ASSERTION_LINE = /(^|[^\w$])(assert\w*!?\s*[.(]|XCTAssert\w*\s*\(|Assert\.\w+\s*\(|expect\s*[.(]|should\.\w|require\.\w+\s*[.(])|(^|[^\w$.])((it|test|describe)\s*\(\s*['"`]|t\.(Error|Errorf|Fatal|Fatalf|Fail|FailNow)\s*\()|^\s*assert\s/;

const normalize = (path = "") => String(path).replace(/\\/g, "/").replace(/^\.\//, "");

export function declaredScope(taskText = "") {
  if (typeof taskText !== "string") return [];
  const fromSection = extractFiles(taskText);
  if (fromSection.length > 0) return fromSection;
  const inline = taskText
    .split(/\r?\n/)
    .filter((line) => !/^\s*[-*]\s+\[[ xX]\]/.test(line))
    .map((line) => INLINE_SCOPE.exec(line))
    .find(Boolean);
  return inline ? extractFiles(`## Files to touch\n${inline[1]}`) : [];
}

export function isTestPath(p = "") {
  const path = String(p ?? "").replace(/\\/g, "/");
  return /(^|\/)(tests?|__tests__|spec)\//.test(path) ||
    /\.(test|spec)\.[\w]+$/.test(path) ||
    /_(test|spec)\.[\w]+$/.test(path) ||
    /(^|\/)test_[^/]+\.py$/.test(path);
}

export function unparseableDeclared(declared = [""]) {
  return Array.isArray(declared) ? declared.map(String).filter((d) => expandBraces(d) === null) : [];
}

export function outOfScope(actual = [""], declared = [""]) {
  if (!Array.isArray(actual)) return [];
  const bad = new Set(unparseableDeclared(declared));
  const usable = (Array.isArray(declared) ? declared.map(String) : []).filter((d) => !bad.has(d));
  return actual.map(String).filter((f) => !isTestPath(f) && !usable.some((d) => pathsClash(d, f)));
}

export function assertionBalance(diffText = "") {
  const balance = { removed: 0, added: 0 };
  if (typeof diffText !== "string") return balance;
  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith("---") || line.startsWith("+++")) continue;
    const sign = line[0];
    if ((sign === "-" || sign === "+") && ASSERTION_LINE.test(line.slice(1))) balance[sign === "-" ? "removed" : "added"]++;
  }
  return balance;
}

export function assessScope({ changed = [""], tasks = [{ file: "", text: "" }] } = {}) {
  const usable = (Array.isArray(tasks) ? tasks : []).filter((t) => t && typeof t === "object");
  const scopes = usable.map((t) => ({ file: normalize(t.file ?? ""), declared: declaredScope(t.text) }));
  const declared = [...new Set(scopes.flatMap((s) => s.declared))];
  const bookkeeping = new Set([".claude/plan/PLAN.md", LEDGER_PATH, ...scopes.map((s) => s.file)]);
  const files = (Array.isArray(changed) ? changed : [])
    .map(normalize)
    .filter((file) => file !== "" && !bookkeeping.has(file));
  return {
    declared,
    unparseable: unparseableDeclared(declared),
    undeclaredTasks: scopes.filter((s) => s.declared.length === 0).map((s) => s.file),
    outOfScope: declared.length === 0 ? [] : outOfScope(files, declared),
  };
}
