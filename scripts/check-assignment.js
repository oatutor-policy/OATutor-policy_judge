/**
 * Check the study's arm assignment before it can deploy (DECISIONS #22, G2-Q6).
 * Runs the shipped assignment code (src/util/deterministicBranchAssignment.js +
 * metaLessonUtils.js) on the built study meta lesson and asserts:
 *   - 10,000 Prolific-style PIDs spread evenly over the 6 branches
 *     (chi-square, df = 5, p > 0.01). The PIDs are fixed (sha256 of an index),
 *     so the result is the same on every run: CI cannot go red by chance;
 *   - the same PID always gets the same branch;
 *   - the seed order is LMS id > Prolific PID > oats_user_id, and an
 *     oats_user_id alone still gets a branch;
 *   - every branch resolves to the 9 lessons listed in the meta lesson.
 * Prints one TEST_ PID per branch for the test links (TESTING.md). TEST_ ids
 * are not 24-char Prolific ids, so the analysis drops them.
 *
 * Usage: node scripts/check-assignment.js   (exits 1 on any failure)
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const root = path.join(__dirname, "..");
const util = path.join(root, "src", "util");
const STUDY_META_LESSON = "study";
const N_RANDOM = 10000;
// chi-square critical value, df = 5, alpha = 0.01
const CHI2_CRIT = 15.086;
/** The i-th fixed test PID: 24 hex chars, like a Prolific id. */
const fixedPid = (i) => crypto.createHash("sha256").update(`pid-${i}`).digest("hex").slice(0, 24);

const errors = [];
const fail = (msg) => errors.push(msg);
const expect = (cond, msg) => { if (!cond) fail(msg); };

/**
 * The util files are ES modules (the app's bundler reads them); CI runs Node 20,
 * which cannot load them from CommonJS. Strip the module syntax and run both
 * files in one sandbox, so the check exercises exactly the shipped functions.
 * The expected import line is asserted: if the files change shape, this fails
 * loudly instead of testing something else.
 */
function loadAssignmentCode() {
  const branch = fs.readFileSync(path.join(util, "deterministicBranchAssignment.js"), "utf8");
  const meta = fs.readFileSync(path.join(util, "metaLessonUtils.js"), "utf8");
  const importLine = 'import { getDeterministicBranchIndex } from "./deterministicBranchAssignment.js";';
  if (!meta.includes(importLine) || /^import /m.test(meta.replace(importLine, ""))) {
    throw new Error("metaLessonUtils.js imports changed; update loadAssignmentCode()");
  }
  if (/^import /m.test(branch)) {
    throw new Error("deterministicBranchAssignment.js now imports; update loadAssignmentCode()");
  }
  const strip = (src) => src.replace(importLine, "").replace(/^export /gm, "");
  const sandbox = { console: { log() {}, warn() {}, error: console.error } };
  vm.createContext(sandbox);
  vm.runInContext(
    `${strip(branch)}\n${strip(meta)}\n` +
      "this.out = { getAssignmentSeed, getDeterministicBranchIndex, resolveMetaLessonDeterministic, resolveMetaLesson };",
    sandbox
  );
  return sandbox.out;
}

const code = loadAssignmentCode();

// Same lookups as the app: findLessonById (config.js) matches id OR metaId over
// all lessons of non-"!!" courses; findMetaLessonById (Platform.js) looks in
// course.metaLessons, then in lessons with type meta_lesson.
const courses = JSON.parse(
  fs.readFileSync(path.join(root, "src", "content-sources", "oatutor", "coursePlans.json"), "utf8")
);
const allLessons = courses
  .filter((c) => !String(c.courseName).startsWith("!!"))
  .flatMap((c) => c.lessons || []);
const findLessonById = (id) =>
  id == null ? undefined : allLessons.find((l) => l.id === id || l.metaId === id);
const findMetaLessonById = (id) => {
  for (const c of courses) {
    if (c.editor) continue;
    const found =
      (c.metaLessons || []).find((m) => m.id === id) ||
      (c.lessons || []).find((l) => l.id === id && l.type === "meta_lesson");
    if (found) return found;
  }
  return undefined;
};

const study = findMetaLessonById(STUDY_META_LESSON);
if (!study) {
  console.error(`check-assignment: meta lesson "${STUDY_META_LESSON}" not in coursePlans.json`);
  process.exit(1);
}
const branches = study.lessons;
expect(study.order === "random" && study.choose === "1",
  `"${STUDY_META_LESSON}" must be order random, choose 1 (is ${study.order}, ${study.choose})`);
expect(branches.length === 6, `expected 6 branches, found ${branches.length}`);

// Branch paths: what each child resolves to on its own.
const pathOf = Object.fromEntries(
  branches.map((b) => [b, code.resolveMetaLesson(findMetaLessonById(b), findLessonById, findMetaLessonById)])
);
for (const b of branches) {
  const listed = findMetaLessonById(b)?.lessons || [];
  expect(pathOf[b].length === 9 && pathOf[b].join() === listed.join(),
    `branch ${b} resolves to ${pathOf[b].length} lessons, not its 9 listed ones`);
}
const keyToBranch = new Map(branches.map((b) => [pathOf[b].join(), b]));
expect(keyToBranch.size === branches.length, "two branches resolve to the same path");

/** What the app does: seed -> resolver -> path -> branch id. */
const assign = (ids) => {
  const s = code.getAssignmentSeed(ids);
  if (!s) return { branch: null, source: null };
  const p = code.resolveMetaLessonDeterministic(study, s.seed, findLessonById, findMetaLessonById);
  return { branch: keyToBranch.get(p.join()) ?? null, source: s.source };
};

// 1. Even spread over fixed Prolific-style ids (24 hex chars).
const counts = Object.fromEntries(branches.map((b) => [b, 0]));
let unassigned = 0;
for (let i = 0; i < N_RANDOM; i++) {
  const { branch } = assign({ prolificPid: fixedPid(i) });
  if (branch) counts[branch]++; else unassigned++;
}
expect(unassigned === 0, `${unassigned} PIDs got no branch`);
const expected = N_RANDOM / branches.length;
const chi2 = Object.values(counts).reduce((s, n) => s + (n - expected) ** 2 / expected, 0);
expect(chi2 < CHI2_CRIT, `uneven spread: chi2 = ${chi2.toFixed(1)} >= ${CHI2_CRIT}`);

// 2. Deterministic.
for (let i = 0; i < 200; i++) {
  const pid = fixedPid(N_RANDOM + i);
  const a = assign({ prolificPid: pid }).branch;
  expect(a === assign({ prolificPid: pid }).branch, `PID ${pid} changed branch on a second call`);
}

// 3. Seed order and fallback.
const pid = "5f0c1a2b3c4d5e6f7a8b9c0d";
expect(assign({ prolificPid: pid, oatsUserId: "123" }).source === "prolific_pid",
  "a PID must win over oats_user_id");
expect(assign({ prolificPid: pid, oatsUserId: "123" }).branch === assign({ prolificPid: pid, oatsUserId: "999" }).branch,
  "with a PID, oats_user_id must not change the branch");
expect(assign({ lmsUserId: "lms1", prolificPid: pid }).source === "lms_user_id",
  "an LMS id must win (upstream behaviour)");
const fallback = assign({ prolificPid: "", oatsUserId: "1234567" });
expect(fallback.source === "oats_user_id" && fallback.branch,
  "without a PID, oats_user_id must still give a branch");
expect(code.getAssignmentSeed({}) === null, "no id at all must return null");

// 4. One TEST_ PID per branch, for the six test links.
const testPids = {};
for (let i = 1; Object.keys(testPids).length < branches.length && i < 10000; i++) {
  const candidate = `TEST_${i}`;
  const { branch } = assign({ prolificPid: candidate });
  if (branch && !testPids[branch]) testPids[branch] = candidate;
}
expect(Object.keys(testPids).length === branches.length, "could not find a TEST_ PID for every branch");

console.log(`spread over ${N_RANDOM} fixed PIDs (chi2 = ${chi2.toFixed(2)}, df 5, crit ${CHI2_CRIT}):`);
for (const b of branches) console.log(`  ${b.padEnd(12)} ${String(counts[b]).padStart(5)}`);
console.log("TEST_ PIDs:");
for (const b of branches) console.log(`  ${b.padEnd(12)} ${testPids[b] ?? "-"}`);

if (errors.length) {
  console.error(`\ncheck-assignment: ${errors.length} failure(s)`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log("\nassignment OK");
