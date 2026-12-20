/**
 * Assert the study content matches the design before it can deploy
 * (experiment_engineering.org Q24). Run in the deploy workflow: red = no deploy.
 *
 * Reads the built src/content-sources/oatutor/ (after buildStudyCoursePlans.js)
 * and scripts/studyArms.json. Prints every failure, exits 1 if any.
 *
 * Usage: node scripts/check-content.js [--update-lock]
 *   --update-lock  rewrite scripts/lessonIds.lock.json (metaId -> lesson id)
 *                  instead of checking against it. Only after a DELIBERATE
 *                  content change: a changed id orphans logged mastery and
 *                  breaks links to the lesson (G2-Q19).
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const config = JSON.parse(
  fs.readFileSync(path.join(__dirname, "studyArms.json"), "utf8")
);
const dest = path.join(root, "src", "content-sources", "oatutor");
const read = (p) => JSON.parse(fs.readFileSync(path.join(dest, p), "utf8"));

const errors = [];
const fail = (msg) => errors.push(msg);
const expect = (cond, msg) => { if (!cond) fail(msg); };

const courses = read("coursePlans.json");
const bktFiles = {
  default: read("bkt-params/defaultBKTParams.json"),
  experimental: read("bkt-params/experimentalBKTParams.json"),
};
const skillModel = read("skillModel.json");

// ---------- problems by lessonId ----------
// Practice length under fixedLength (Q4, DECISIONS #8). The platform also picks
// problems WITHOUT a lessonId by KC, so each problem must carry one (below).
const PRACTICE_PROBLEMS = 5;
const poolDir = path.join(dest, "content-pool");
const problemsByLesson = {};
for (const id of fs.readdirSync(poolDir)) {
  const f = path.join(poolDir, id, `${id}.json`);
  if (!fs.existsSync(f)) continue;
  const p = JSON.parse(fs.readFileSync(f, "utf8"));
  expect(Boolean(p.lessonId), `problem ${id}: no lessonId (would be picked by KC in any lesson)`);
  (problemsByLesson[p.lessonId] ||= []).push(p);
}

// ---------- no links out of the study (DECISIONS #12) ----------
// renderText turns [label](https://...) in problem, step and hint text into a
// link that opens a new tab; the study has no way out.
const LINK_RE = /\[[^\]]+\]\((https?:\/\/|mailto:)/;
(function scanForLinks(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) scanForLinks(f);
    else if (e.name.endsWith(".json"))
      expect(!LINK_RE.test(fs.readFileSync(f, "utf8")),
        `${path.relative(poolDir, f)}: markdown link in content (opens a page outside the study)`);
  }
})(poolDir);

// ---------- course shape ----------
expect(courses.length === 1,
  `expected exactly one course (the merged study course), found ${courses.length}`);
const course = courses.find((c) => c.courseName === config.studyCourseName);
if (!course || !(course.metaLessons || []).length || courses.length !== 1) {
  // raw Tooling output (3 courses, no meta-lessons): the other checks would
  // only produce noise
  console.error("FAIL: coursePlans.json is not the built study course " +
    "-- run node scripts/buildStudyCoursePlans.js first");
  process.exit(1);
}
expect(typeof course.prolificCompletionCode === "string" && course.prolificCompletionCode,
  "course has no prolificCompletionCode");
expect(course.hideNavigation === true, "course hideNavigation is not true (Q8, Q14)");
expect(course.requireConsent === true, "course requireConsent is not true (Q7)");
expect(typeof config.logPasteLength === "boolean", "studyArms.json logPasteLength is not a boolean");
for (const l of course.lessons) {
  expect(l.logPasteLength === config.logPasteLength,
    `${l.id}: logPasteLength differs from studyArms.json (DECISIONS #15)`);
}
// Warn (not fail): pilots run on the placeholder; launch needs the approved text
if (fs.readFileSync(path.join(root, "src", "config", "consentText.js"), "utf8").includes("PLACEHOLDER")) {
  console.warn("warning: src/config/consentText.js is still the PLACEHOLDER consent text -- replace before launch");
}

const lessons = course.lessons;
const byMeta = new Map();
for (const l of lessons) {
  expect(l.metaId, `lesson "${l.name}" (${l.id}) has no metaId -> reachable outside the study`);
  expect(!byMeta.has(l.metaId), `duplicate metaId ${l.metaId}`);
  byMeta.set(l.metaId, l);
  expect(!/_spare/i.test(l.name), `spare lesson "${l.name}" is in the study course`);
  expect(!lessons.some((o) => o.id === l.metaId), `metaId ${l.metaId} collides with a lesson id`);
}

// kind from metaId: pre-<S>, post-<S>, policy-<a>, reminder-<a>,
// practice-<S>-<a>, recall
const kindOf = (m) => m.split("-")[0];
const arms = Object.keys(config.arms);
const subjects = Object.keys(config.subjects);

// ---------- per-lesson flags (Q21, Q22, Q18) ----------
const HINTS = ["giveStuHints", "giveHintOnIncorrect", "giveDynamicHint"];
const NO_CHAT_KINDS = ["pre", "post", "policy", "reminder", "recall"];
for (const l of lessons) {
  const k = kindOf(l.metaId);
  const who = `${l.metaId}`;
  for (const h of HINTS) expect(l[h] === false, `${who}: ${h} is not false`);
  for (const [kc, v] of Object.entries(l.learningObjectives || {})) {
    expect(v === config.masteryThreshold,
      `${who}: learningObjectives.${kc} = ${v}, expected ${config.masteryThreshold}`);
  }
  expect(Object.keys(l.learningObjectives || {}).length > 0, `${who}: no learningObjectives`);
  expect(l.allowRecycle === false, `${who}: allowRecycle is not false`);
  expect((problemsByLesson[l.id] || []).length > 0, `${who}: no problems with lessonId ${l.id}`);

  if (NO_CHAT_KINDS.includes(k)) {
    expect(l.chat_display_mode === "Off", `${who}: chat_display_mode is ${l.chat_display_mode}, expected Off`);
    expect(l.showStuMastery === false, `${who}: showStuMastery is not false`);
    expect(l.doMasteryUpdate === false, `${who}: doMasteryUpdate is not false`);
    expect(!("chat_penalty_mode" in l), `${who}: carries chat_penalty_mode`);
    expect(!l.fixedLength, `${who}: fixedLength set outside practice`);
    expect(!l.shadowJudge, `${who}: shadowJudge set outside practice`);
    expect(!l.waitForJudgeOnSubmit, `${who}: waitForJudgeOnSubmit set outside practice`);
  }
  if (k === "pre" || k === "post" || k === "recall") {
    expect(l.giveStuFeedback === false, `${who}: giveStuFeedback is not false`);
  }
  if (k === "policy" || k === "reminder") {
    expect(l.giveStuFeedback === true, `${who}: giveStuFeedback is not true`);
  }
  if (k === "practice") {
    const arm = l.metaId.split("-").pop();
    expect(l.chat_display_mode === "Window", `${who}: chat_display_mode is ${l.chat_display_mode}, expected Window`);
    expect(l.fixedLength === true, `${who}: fixedLength is not true`);
    // fixedLength runs every problem of the lesson once (Q4): 5 = the design.
    expect((problemsByLesson[l.id] || []).length === PRACTICE_PROBLEMS,
      `${who}: ${(problemsByLesson[l.id] || []).length} problems, expected ${PRACTICE_PROBLEMS}`);
    expect(l.chat_penalty_mode === config.arms[arm],
      `${who}: chat_penalty_mode ${l.chat_penalty_mode}, expected ${config.arms[arm]}`);
    expect(l.chat_prompt === config.practice.chat_prompt, `${who}: chat_prompt ${l.chat_prompt}`);
    expect(l.chat_model === config.practice.chat_model, `${who}: chat_model ${l.chat_model}`);
    expect(l.shadowJudge === true, `${who}: shadowJudge is not true`);
    expect(l.waitForJudgeOnSubmit === true, `${who}: waitForJudgeOnSubmit is not true`);
    expect(l.judgeTimeoutMs === config.practice.judgeTimeoutMs, `${who}: judgeTimeoutMs ${l.judgeTimeoutMs}`);
  }
}

// ---------- arm never visible (Q14): variants identical except arm fields ----------
const VISIBLE = ["name", "displayName", "topics"];
const sameVisible = (group, label) => {
  for (const f of VISIBLE) {
    const vals = new Set(group.map((l) => JSON.stringify(l[f])));
    expect(vals.size === 1, `${label}: ${f} differs across arms (${[...vals].join(" / ")})`);
  }
};
for (const k of ["policy", "reminder"]) {
  sameVisible(arms.map((a) => byMeta.get(`${k}-${a}`)).filter(Boolean), k);
}
for (const s of subjects) {
  const group = arms.map((a) => byMeta.get(`practice-${s}-${a}`)).filter(Boolean);
  sameVisible(group, `practice-${s}`);
  // arms differ ONLY in chat_penalty_mode
  const strip = (l) => JSON.stringify({ ...l, metaId: 0, chat_penalty_mode: 0 });
  expect(new Set(group.map(strip)).size === 1,
    `practice-${s}: variants differ in more than chat_penalty_mode`);
  expect(new Set(group.map((l) => l.id)).size === 1, `practice-${s}: variants do not share one id`);
}
for (const l of lessons) {
  for (const f of VISIBLE) {
    expect(!/policy_[0j1]|\barm\b/i.test(String(l[f] || "")),
      `${l.metaId}: ${f} "${l[f]}" may reveal the arm`);
  }
}

// ---------- KC suffix rule (Q20) ----------
const kcs = (m) => Object.keys(byMeta.get(m)?.learningObjectives || {});
for (const s of subjects) {
  const sets = { pre: kcs(`pre-${s}`), acq: kcs(`practice-${s}-${arms[0]}`), post: kcs(`post-${s}`) };
  for (const [suf, list] of Object.entries(sets)) {
    for (const kc of list) expect(kc.endsWith(`_${suf}`), `${s}: KC ${kc} lacks suffix _${suf}`);
  }
  const base = Object.values(sets).map((list, i) =>
    JSON.stringify(list.map((kc) => kc.replace(/_(pre|acq|post)$/, "")).sort()));
  expect(new Set(base).size === 1, `${s}: pre/acq/post KCs differ beyond the suffix: ${base.join(" / ")}`);
}

// ---------- BKT (Q19b) + skill model ----------
const allKCs = [...new Set(lessons.flatMap((l) => Object.keys(l.learningObjectives || {})))];
for (const [name, bkt] of Object.entries(bktFiles)) {
  for (const kc of allKCs) {
    const p = bkt[kc];
    if (!p) { fail(`${name} BKT params: missing KC ${kc}`); continue; }
    for (const [k, v] of Object.entries(config.bkt)) {
      expect(p[k] === v, `${name} BKT ${kc}.${k} = ${p[k]}, expected ${v}`);
    }
  }
}
const modelKCs = new Set(Object.values(skillModel).flat());
for (const kc of allKCs) expect(modelKCs.has(kc), `skillModel.json has no step for KC ${kc}`);

// ---------- meta-lessons (Q5) ----------
const metas = new Map((course.metaLessons || []).map((m) => [m.id, m]));
const rootMeta = metas.get(config.rootMetaLessonId);
if (!rootMeta) {
  fail(`root meta-lesson "${config.rootMetaLessonId}" missing`);
} else {
  expect(rootMeta.order === "random" && String(rootMeta.choose) === "1",
    "root meta-lesson is not random/choose 1");
  expect(rootMeta.lessons.length === arms.length * config.orders.length,
    `root has ${rootMeta.lessons.length} branches, expected ${arms.length * config.orders.length}`);
  rootMeta.lessons.forEach((bid, i) => {
    const b = metas.get(bid);
    if (!b) return fail(`branch ${bid} missing`);
    const arm = arms[Math.floor(i / config.orders.length)];
    const order = config.orders[i % config.orders.length];
    // subjects blocked (G2-Q9); reminder before the second practice (G2-Q12)
    const want = [
      ...order.flatMap((s, j) => [
        `pre-${s}`,
        j === 0 ? `policy-${arm}` : `reminder-${arm}`,
        `practice-${s}-${arm}`,
        `post-${s}`,
      ]),
      "recall",
    ];
    expect(b.order === "sequence" && b.choose === "all", `${bid}: not sequence/all`);
    expect(JSON.stringify(b.lessons) === JSON.stringify(want),
      `${bid} (index ${i}): ${JSON.stringify(b.lessons)} != ${JSON.stringify(want)}`);
    for (const m of b.lessons) expect(byMeta.has(m), `${bid}: references missing metaId ${m}`);
  });
}

// ---------- lesson ids stay fixed across rebuilds (G2-Q19) ----------
const lockPath = path.join(__dirname, "lessonIds.lock.json");
const ids = Object.fromEntries([...byMeta].map(([m, l]) => [m, l.id]).sort());
if (process.argv.includes("--update-lock")) {
  fs.writeFileSync(lockPath, JSON.stringify(ids, null, 2) + "\n", "utf8");
  console.log(`wrote ${path.relative(root, lockPath)} (${Object.keys(ids).length} lessons)`);
} else if (!fs.existsSync(lockPath)) {
  fail("scripts/lessonIds.lock.json missing -- run with --update-lock once");
} else {
  const lock = JSON.parse(fs.readFileSync(lockPath, "utf8"));
  for (const m of new Set([...Object.keys(lock), ...Object.keys(ids)])) {
    expect(lock[m] === ids[m],
      `lesson id of ${m} changed: lock ${lock[m]} -> built ${ids[m]} ` +
      `(deliberate? rerun with --update-lock)`);
  }
}

if (errors.length) {
  for (const e of errors) console.error("FAIL:", e);
  console.error(`${errors.length} check(s) failed`);
  process.exit(1);
}
console.log(`content OK: ${lessons.length} lessons, ${metas.size} meta-lessons, ${allKCs.length} KCs`);
