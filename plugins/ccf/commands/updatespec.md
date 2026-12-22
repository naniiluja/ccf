---
description: Use when a session ends with code or decisions the spec does not reflect yet, or after /ccf:check passes to mark a task done. Refreshes the CCF spec (.claude/rules + CLAUDE.md) AND system memory with what was learned this session, so future sessions start fresh and repeat fewer mistakes. Also records new tools with "when to use".
argument-hint: ""
allowed-tools: Read, Write, Edit, Glob, Grep, Bash, Task, AskUserQuestion
model: opus
---

You are running CCF `/ccf:updatespec`. Distill this session's lessons into **two places** — the project spec (`.claude/`) and Claude Code's system memory — so future sessions start with fresh context and repeat fewer mistakes.

> **Why two places, and what goes where:**
> - **Spec** (`CLAUDE.md` + `.claude/rules/`) holds the instructions Claude must follow in this repo: conventions, architecture, tech stack, tooling, and every STRICT rule.
> - **Memory** (`~/.claude/projects/<path>/memory/`) is background context: since Claude Code 2.1.348 `MEMORY.md` is no longer presented as instructions to follow exactly (changelog). It suits **lessons learned** and **user preferences** across sessions.
> - **No duplication:** anything already in `CLAUDE.md` stays there. When a rule in `CLAUDE.md` keeps getting forgotten, make that rule shorter, more specific and easier to find in the spec, because a memory cannot enforce it.

## 0a. Style for user-facing text (applies to every step below that writes text for the user)
**Scope boundary:** this rule governs CCF-generated text meant for the human reader (the diff explanation, the "why" line, the plan and task sync notes shown to the user). It does NOT apply to the CCF repo's own source, which stays English per `.claude/rules/components.md` (never translate the repo itself).
- Write in the SAME language the user is using in this conversation; never mix two languages inside one sentence.
- Keep identifiers verbatim (file names, function names, variable names, command names, field names, event names) — translating an identifier makes it wrong.
- Translate a concept when the user's language has a natural equivalent; keep a difficult or ambiguous English term verbatim and add a short parenthetical explanation on first use.
- No em dash; use a comma, colon, or parentheses instead.
- One idea per sentence; split a sentence longer than two lines.
- A language that uses diacritics (e.g. Vietnamese) must keep them; never write bare ASCII when the language needs marks.
- Do not invent abbreviations; if one is used, spell it out on first use.
- Open with the point itself; never with generic filler. End when the content ends; never restate what was just said as a summary.
- Cut adjectives that add no information; a claim earns its adjective with a concrete fact, number, or name.
- Use as many bullets as there are real points, never a rounded count; prefer plain prose when ideas are not parallel.
- Prefer a specific example, number, or name over an abstract description; give one clear recommendation instead of an option list with no conclusion; state uncertainty plainly.
- Vary sentence length; do not repeat the same key phrase within a paragraph.
- No icons or emoji in generated text; review markers use the word set FAIL:/WARN:/PASS:.

## Steps

Before step 1, run `node "<plugin-root>/scripts/spec-budget.mjs" --dir <project root>` and keep its `total` as the **before** figure for the Closing. The script is read-only and prints JSON: every file `CLAUDE.md` loads through recursive `@import` (at most four hops), with its bytes, lines and depth, plus `total`, `claudeMdOver` and `missing` imports.

### 1. Reflect & classify
Review this session for lessons, then classify each as **spec** or **memory**. When `.claude/plan/cook-ledger.md` exists, read its `## Lessons` (a bug's category and the mechanism that would prevent it) and `## Rulings` (decisions `/ccf:cook` took for the user) as input too: a prevention that is a written rule belongs in the spec, and a ruling the user corrected is a `feedback` memory.
- → **Spec**: project conventions and patterns, architecture, tech stack, new tooling — anything derivable from the code or belonging to the repo.
- → **Memory (`feedback`)**: mistakes you (Claude) made plus their fixes, AND correct approaches the user confirmed. Record both: a losses-only memory makes future sessions timid, so logging the wins keeps confidence calibrated.
- → **Memory (`user`)**: preferences, habits and working style the user expressed (e.g. "always use X", "don't refactor unprompted").
- → **Memory (`project`)**: project constraints not derivable from code or git (deadlines, freezes). Convert relative dates to absolute ones.
- Keep out of memory anything derivable from code, git history, or already in `CLAUDE.md`, and transient task progress — the latter belongs in the plan.

### 2. Locate the spec
Find every `CLAUDE.md` and `.claude/rules/*` (root + nested). Each lesson belongs to the file closest to cwd; a lesson that applies to one area of the tree goes in a rule with `paths:` frontmatter, which lazy-loads only when a matching file is touched.

### 3. Update modularly
- Write lessons as **specific, verifiable rules**.
- **Separate rules from narrative before writing.** A rule is one sentence a reader can check against the repo or a command's output ("hooks exit 0 on malformed stdin"). Everything else is narrative: how a rule was found, measurements, incident history, "observed in task NNN". Narrative goes to `.claude/plan/ARCHIVE.md` (the iteration's `## Closed` note) when it records what shipped and why, or to a `feedback`/`project` memory (step 5) when it guards against a repeat mistake. Keep it out of `CLAUDE.md` and the `@import`ed rules, because every byte there is paid on every session; leave at most a pointer to where the narrative lives.
- Keep each rule file < 50 lines on one topic; create a new `.claude/rules/<topic>.md` when none fits, and add a `@.claude/rules/<topic>.md` import line to the relevant `CLAUDE.md`.
- Keep every `CLAUDE.md` < 200 lines. You may delegate the drafting to `ccf-spec-writer` via Task **with `run_in_background: false`**, since Claude Code v2.1.198 an omitted `run_in_background` defaults to background and this step needs the draft back before it can write anything.
- **Show a diff plus a one-line "why"** before writing, then Edit/Write.

### 4. Record new tools (with when to use)
If this session added a new **skill / MCP server / subagent / tool** (e.g. the user installed the Supabase MCP), record it in `.claude/rules/tooling.md` **with an explanation of WHEN TO USE it**: the specific trigger, input and output, one example. This is the core of context-first — the spec says not just what exists but when to reach for it.

### 5. Update system memory (cross-session anti-mistake)
Write the lessons classified as **memory** in step 1 into this project's memory directory: `~/.claude/projects/<sanitized-project-path>/memory/`.
> **Auto Memory interplay:** Claude Code's `autoMemoryEnabled` (on by default, v2.1.59+) may already have auto-saved notes from this session. This step is the *deliberate curation* pass: review and dedupe what is there, then write the high-signal lessons explicitly rather than trusting the auto-extractor.
- Each memory is **one file holding one fact**, with frontmatter `name` (kebab-case), `description` (one line, used for recall) and `metadata.type` (`feedback` | `user` | `project` | `reference`).
- For `feedback` and `project`, follow the body with `**Why:**` and `**How to apply:**` lines. The `**Why:**` is mandatory, not decoration: without it Claude obeys rigidly and stalls on edge cases; with it Claude grasps the intent and handles ambiguous cases on its own.
- **Write-time quality gate, before creating a file.** Ask three questions: would forgetting this cause a repeat mistake, is it specific to this project or user, and does it already exist? A memory that fails the first two is not written. Then compare it with the existing files: an exact match is skipped, a partial overlap is merged into the existing file, and a contradiction is resolved in favor of this session's fact by updating the old file. Delete memories that turn out to be wrong.
- After writing the file, add **one line** pointing to it in `MEMORY.md` (`- [Title](file.md) — hook`). **`MEMORY.md` is a pure index loaded every session, and only its first 200 lines OR 25KB (whichever comes first) are read**, so keep it to one line per memory, under ~200 characters, with no memory content in it, and prune as it nears the limit. Link related memories by their `name:` slug — `[[name]]`, not the filename.
- **Memory is point-in-time:** describe a memory by intent or behavior, not by a code location ("auth via middleware in main.go", not "the check at line 42"). A recalled memory reflects what was true when it was written, so verify the file, function or flag still exists before asserting it as fact.

#### 5b. Consolidate (gated)
Memory lives outside the repository's version control, so a wrong deletion cannot be undone; this pass therefore runs only when a deterministic gate opens, and every change goes through one user confirmation.
1. Run `node "<plugin-root>/scripts/memory-audit.mjs" --memory-dir <this session's memory directory>`. The script is read-only and prints JSON. The docs define no rule for deriving the directory name, so pass the path you know from your own memory setup.
2. When `gate` is `false`, say so in one line and end step 5b.
3. When `gate` is `true` (the `reasons` name which threshold opened it), work through four phases:
   - **Orient:** read `MEMORY.md` and every memory file.
   - **Gather signal:** first check each memory against the current code, because a named file, flag or function that no longer exists makes the memory wrong. Then look for duplicates, superseded entries, and the script's `danglingIndex` (index lines pointing at a missing file) and `unindexed` (files the index does not link).
   - **Consolidate:** propose merges of memories that state the same fact.
   - **Prune and index:** propose drops for wrong or stale memories.
4. Print one proposal table with columns file, action (`keep` / `merge into X` / `drop`) and reason. Ask ONCE with `AskUserQuestion`: apply all, choose per row, or skip. Apply only what the user approved, then rewrite `MEMORY.md` to one line per remaining memory.

**Optional Jev column.** When `TYPESAFE_API_KEY` is set, add `--jev` to the step 1 command, and before running it tell the user in one sentence that every memory file, including `user`-type memories, and `MEMORY.md` are sent to api.typesafe.ai. For each file whose JSON entry carries `jev`, add a `jev` column to the table showing `label score` (e.g. `drop 0.82`). The `jev` column never decides an action on its own: your action column stays authoritative, and a Jev label is a hint you may cite or overrule, never by itself a reason to drop. Any top-level `jev` value other than `ok` means no column; continue exactly as without Jev and do not dwell on the status.

### 6. Sync the plan
If `.claude/plan/` changed (tasks finished, reordered, added), update `PLAN.md` and each task's status. **This command is the SOLE writer of `done`:** a task that is `in-review` AND has passed `/ccf:check` cleanly becomes `done` here. Cleanly means the report carries no `FAIL:` finding and no `PARTIAL:` line: a review cut off before it covered the whole diff has not passed, so leave that task `in-review`. Every task is implemented directly in the main session and only ever reaches `in-review` there; `/ccf:check` is read-only and never writes status. If a review surfaced findings, leave the task `in-review` or move it back to `in-progress`.

**`accepted` is the other closed status, and `.claude/plan/PENDING.md` backs it.** `accepted` means the owner accepts closing a task despite a residual risk, so it is never a shortcut around a failed review. Write it only when both hold:
1. At least one `risk` row in `PENDING.md` points to the task (`Task` column). When the risk has no row yet, add it first: `| <next id> | risk | <task id> | <what is unobserved or unproven> | <who can close it> | <the evidence that would close it> | open |`. When the task's `/ccf:check` report carries a `FAIL:` line ending in `Unresolved (ccf-finding-refuter): <fact>`, put each such fact into the row's `What` cell, because it names the one observation that would settle the finding.
2. The user confirms through `AskUserQuestion`, after you name the task and each of its `open` `risk` rows. Without that answer the task stays `in-review`.

A `Touches UI: yes` task whose `Runtime evidence` reads `not run: <reason>` closes only as `accepted`, never `done`, with a `risk` row naming the unrun check, because its runtime behavior is unobserved however clean the review.

When every task the ledger's `Tasks:` line names is now `done` or `accepted`, delete `.claude/plan/cook-ledger.md`: its lessons and rulings are now in the spec or memory, and a leftover file would be read again as fresh input by the next `/ccf:updatespec`.

In the same pass, close an `action` row (`Status` becomes `closed`) only when its closing evidence exists, and write that evidence (a run log, a commit, a captured payload) into its `Closing evidence` cell; close a `risk` row the same way. `PENDING.md` is never archived: its rows outlive the iteration, and the session-start hook reminds the `open` ones every session. With no `PENDING.md`, create it from `templates/root/.claude/plan/PENDING.md.tmpl` before writing the first row.

**Write the status as a BARE word** (`done`, `accepted`, `in-review`) with no markdown emphasis around it. `lib/plan.mjs` strips `**bold**`, `*italic*` and `` `code` `` before matching, so a decorated cell is tolerated — write it plain anyway, because the decoration carries no information and it already caused one real misread: a `**done**` row counted as unfinished by the Stop nudge before that stripping existed.

**Retire a CLOSED iteration out of `PLAN.md` in this same pass.** `PLAN.md` holds the CURRENT iteration only. When every task of an iteration is `done` or `accepted`:
1. **Run the script rather than editing the two files by hand.** `node "<plugin-root>/scripts/archive-plan.mjs"` previews (writes nothing, and names any row still holding an iteration open); add `--apply` to perform it. It moves the iteration's `## Origin` / `## Task backlog` / `## Closed` sections VERBATIM into `.claude/plan/ARCHIVE.md` newest-first, and `git mv`s its `task-NNN-*.md` files into `.claude/plan/archive/`. Verbatim is deliberate: the archive's value is being an auditable record, so a heading that still says `OPEN` next to a `done` row is itself part of the history. Hand-editing risks cutting the wrong section, because an iteration's headings do NOT share a common name — the script groups by position, from one `## Origin` heading to the next. With no shell access, say so plainly and do it by hand following that same positional rule.
2. Then trim `CLAUDE.md`'s `## Current plan` to the iteration now in flight and let the archive carry the rest. The script deliberately leaves this to you: picking the new lead iteration is judgment, not mechanics.
3. Leave committing to the user. The script stages the moved files and nothing more (`git-workflow.md`).

Why this matters in both directions: a closed row left in `PLAN.md` is counted as LIVE work by `lib/plan.mjs` (`findActiveTask` / `findNonDoneTasks`) and by the Stop nudge, while losing the history would lose a real, auditable record of what shipped and why.

**Retention:** `ARCHIVE.md` and git history are permanent; `.claude/plan/archive/` keeps only the task files of the newest 10 iterations in `ARCHIVE.md`. When older ones exist (the Stop nudge's clause E says so), run `node "<plugin-root>/scripts/prune-archive.mjs"` to preview the files to prune and the orphans it keeps, then add `--apply` once the user agrees: it stages a `git rm` per file and never commits. A pruned file comes back with `git log --diff-filter=D --name-only -- .claude/plan/archive/` and then `git show <sha>^:<path>`.

## Closing (mandatory)
- **Report the spec budget, before → after.** Run `node "<plugin-root>/scripts/spec-budget.mjs" --dir <project root>` again and print one line: `spec budget: <before total> → <after total> bytes`, using the `total` you kept before step 1. When `claudeMdOver` is `true` or `missing` is non-empty, say so and name the file, because an over-limit `CLAUDE.md` or a broken import is paid or lost on every session.
- **Check harness-level attribution:** confirm `.claude/settings.json` exists with an `attribution` key set (the deterministic, harness-enforced replacement for the deprecated `includeCoAuthoredBy` and for any "never add Co-Authored-By" prose). If the file is missing or `attribution` is absent, **nudge the user** to set it (`attribution.commit` / `attribution.pr` = the trailer text they want, or `""` to suppress). Leave the writing to them, since it changes how every future commit in the repo is attributed.
- **Re-measure the ccf-budget latch after every spec edit, in the CCF plugin repo itself.** This command always rewrites `CLAUDE.md`, a PAID file (it and every file it `@import`s are loaded every session), yet nothing else in the workflow re-measures it. If this session edited `CLAUDE.md` or any `.claude/rules/*.md` while working ON the CCF plugin repo (not a project `/ccf:init` generated), run `node --test .claude/tests/*.test.mjs` after step 3; when the self-consistency check reports drift, re-derive the true byte count with `measurePaidBytes` (`.claude/tests/context-budget.mjs`) and refill the `<!-- ccf-budget: paid=NNN -->` label in `.claude/rules/prompt-standard.md` as the LAST write of the session, never before — refilling it earlier would race any spec edit still to come and leave the label stale again.
- ASK the user whether to commit and push, and run a git command only after they explicitly agree. If they agree: on the default branch, create a branch first, then use a conventional commit message.
