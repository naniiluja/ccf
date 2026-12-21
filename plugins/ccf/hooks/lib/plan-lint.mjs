function usable(tasks = [{ id: "", title: "", taskFile: "", files: [""], criteria: [""], dependsOn: [""] }]) {
  if (!Array.isArray(tasks)) return [];
  return tasks
    .filter((t) => t && typeof t === "object" && String(t.id ?? "").trim())
    .map((t) => ({
      id: String(t.id).trim(),
      taskFile: t.taskFile ? String(t.taskFile) : null,
      files: Array.isArray(t.files) ? t.files.map(String) : [],
      criteria: Array.isArray(t.criteria) ? t.criteria.map(String) : [],
      dependsOn: Array.isArray(t.dependsOn) ? t.dependsOn.map(String) : [],
    }));
}

function reachability(tasks = [{ id: "", dependsOn: [""] }]) {
  const open = new Set(tasks.map((t) => t.id));
  const direct = new Map(tasks.map((t) => [t.id, t.dependsOn.filter((d) => open.has(d))]));
  const reach = new Map();
  for (const t of tasks) {
    const seen = new Set();
    const stack = [...(direct.get(t.id) ?? [])];
    while (stack.length) {
      const id = stack.pop() ?? "";
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...(direct.get(id) ?? []));
    }
    reach.set(t.id, seen);
  }
  return reach;
}

export function executionOrder(tasks = [{ id: "", dependsOn: [""] }]) {
  const waiting = [...tasks];
  const order = [""].slice(1);
  while (waiting.length) {
    const pending = new Set(waiting.map((t) => t.id));
    const next = waiting.findIndex((t) => !t.dependsOn.some((d) => pending.has(d)));
    if (next < 0) break;
    order.push(waiting.splice(next, 1)[0].id);
  }
  return order;
}

export function lintPlan(input = { tasks: [{ id: "", title: "", taskFile: "", files: [""], criteria: [""], dependsOn: [""] }], knownIds: [""] }) {
  const tasks = usable(input?.tasks);
  const known = new Set(Array.isArray(input?.knownIds) ? input.knownIds.map(String) : []);
  for (const t of tasks) known.add(t.id);
  const findings = [];

  for (const t of tasks) {
    if (!t.taskFile) findings.push({ kind: "no-task-file", id: t.id });
    if (t.files.length === 0) findings.push({ kind: "no-files", id: t.id });
    if (t.criteria.length === 0) findings.push({ kind: "no-criteria", id: t.id });
    for (const d of t.dependsOn) if (!known.has(d)) findings.push({ kind: "unknown-dependency", id: t.id, dependsOn: d });
  }

  const reach = reachability(tasks);
  const cyclic = tasks.filter((t) => reach.get(t.id)?.has(t.id)).map((t) => t.id);
  if (cyclic.length) findings.push({ kind: "dependency-cycle", tasks: cyclic });

  return { findings, order: executionOrder(tasks) };
}
