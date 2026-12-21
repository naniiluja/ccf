#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findInReviewTasks, findActiveTask } from "../hooks/lib/plan.mjs";
import { assertionBalance, assessScope, isTestPath } from "../hooks/lib/scope-diff.mjs";
import { untrackedDiff } from "../hooks/lib/untracked.mjs";

const done = (result = {}) => {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
};

const readFlagValue = (argv = [""], flag = "") => {
  const i = argv.indexOf(flag);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
};

const git = (cwd = "", args = [""]) => {
  const r = spawnSync("git", ["-c", "core.quotePath=false", ...args], { cwd, encoding: "utf8", shell: false, windowsHide: true });
  return { ok: !r.error && r.status === 0, stdout: String(r.stdout ?? ""), stderr: String(r.stderr ?? r.error?.message ?? "").trim() };
};

const lines = (stdout = "") => stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

const findBase = (dir = "", explicit = "") => {
  const candidates = explicit ? [explicit] : ["main", "master", "origin/main", "origin/master"];
  return candidates.find((ref) => git(dir, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).ok) ?? null;
};

const findTaskFiles = (dir = "") => {
  const planDir = join(dir, ".claude", "plan");
  const planFile = join(planDir, "PLAN.md");
  if (!existsSync(planDir)) return [];
  const inReview = findInReviewTasks(planFile);
  const active = findActiveTask(planFile);
  const tasks = inReview.length > 0 ? inReview : active ? [active] : [];
  const names = readdirSync(planDir);
  return tasks.map((task) => ({
    id: task.id,
    name: names.find((f) => f.startsWith(`task-${task.id}-`) && f.endsWith(".md")),
  }));
};

try {
  const argv = process.argv.slice(2);
  const dir = readFlagValue(argv, "--dir") ?? process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const inside = git(dir, ["rev-parse", "--is-inside-work-tree"]);
  if (!inside.ok) done({ ok: false, reason: "git-error", detail: inside.stderr });

  const base = findBase(dir, readFlagValue(argv, "--base") ?? "");
  if (!base) done({ ok: false, reason: "no-base", detail: "none of main, master, origin/main, origin/master resolves; pass --base <ref>" });
  const mergeBase = git(dir, ["merge-base", String(base), "HEAD"]);
  if (!mergeBase.ok) done({ ok: false, reason: "git-error", base, detail: mergeBase.stderr });

  const forkPoint = lines(mergeBase.stdout)[0];
  const committed = git(dir, ["diff", "--name-only", "--no-renames", forkPoint, "HEAD"]);
  const uncommitted = git(dir, ["diff", "--name-only", "--no-renames", "HEAD"]);
  const untracked = git(dir, ["ls-files", "--others", "--exclude-standard"]);
  if (!committed.ok || !uncommitted.ok || !untracked.ok) {
    done({ ok: false, reason: "git-error", base, detail: [committed, uncommitted, untracked].map((r) => r.stderr).filter(Boolean).join("; ") });
  }
  const changed = [...new Set([...lines(committed.stdout), ...lines(uncommitted.stdout), ...lines(untracked.stdout)])];

  const newTests = lines(untracked.stdout).filter(isTestPath);
  const testFiles = changed.filter((file) => isTestPath(file) && !newTests.includes(file)).map((file) => `:(top,literal)${file}`);
  const testDiff = testFiles.length ? git(dir, ["diff", "--no-renames", forkPoint, "--", ...testFiles]) : { ok: true, stdout: "", stderr: "" };
  if (!testDiff.ok) done({ ok: false, reason: "git-error", base, changed, detail: testDiff.stderr });
  const balance = assertionBalance(`${testDiff.stdout}\n${untrackedDiff(dir, newTests).diff}`);
  const weakenedTests = balance.removed > balance.added ? balance : null;

  const explicit = readFlagValue(argv, "--task");
  const found = explicit ? [{ id: explicit, name: explicit }] : findTaskFiles(dir);
  const missing = found.filter((t) => !t.name).map((t) => t.id);
  if (missing.length) done({ ok: false, reason: "no-task-file", base, changed, weakenedTests, missing });
  const taskFiles = found.map((t) => (explicit ? String(explicit) : `.claude/plan/${t.name}`));
  if (taskFiles.length === 0 || taskFiles.some((f) => !existsSync(join(dir, f)))) done({ ok: false, reason: "no-task", base, changed, weakenedTests, taskFiles });

  const tasks = taskFiles.map((file) => ({ file, text: readFileSync(join(dir, file), "utf8") }));
  done({ ok: true, base, taskFiles, changed, ...assessScope({ changed, tasks }), weakenedTests });
} catch (error) {
  done({ ok: false, reason: "error", detail: String(error instanceof Error ? error.message : error) });
}
