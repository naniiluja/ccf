import { readFileSync } from "node:fs";
import { join } from "node:path";
import { untrackedAsDiff } from "./completion-evidence.mjs";

export function untrackedDiff(dir = "", files = [""]) {
  const unreadable = [""].slice(1);
  let diff = "";
  for (const file of files) {
    try {
      diff += untrackedAsDiff(file, readFileSync(join(dir, file), "utf8"));
    } catch {
      unreadable.push(file);
    }
  }
  return { diff, unreadable };
}
