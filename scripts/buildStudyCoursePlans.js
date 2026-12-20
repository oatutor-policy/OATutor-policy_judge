/**
 * Build the policy study's course plan from the Tooling output.
 *
 * Port of OATutor-Prolific-Study scripts/buildStudyCoursePlans.js (c10a0b3f8c),
 * rewritten for the policy study (experiment_engineering.org Q5, Q14, Q18,
 * Q19b, Q22; G2-Q9, G2-Q12, G2-Q13). Config: scripts/studyArms.json.
 *
 * Input:  content-files/coursePlans.tooling.json  (copied there by
 *         scripts/pipe_content.sh; never edited by hand)
 * Output: src/content-sources/oatutor/coursePlans.json
 *         src/content-sources/oatutor/bkt-params/{default,experimental}BKTParams.json
 *
 * The three Tooling courses (CollegeAlgebra, Stats, Study) are merged into ONE
 * study course, because meta-lessons live inside a course (META_LESSONS.md).
 * Problems attach to lessons by lessonId only (Platform.js:658-660), so moving
 * a lesson between courses does not detach its problems.
 *
 * Each study lesson gets a metaId; the course contains ONLY those lessons, so
 * the Tooling base lessons and every *_spare lesson are unreachable.
 *
 *   study (random, choose 1) -> 6 branches, arm-major: index // 2 = arm
 *     branch-<arm>-<order> (sequence, all), subjects blocked (G2-Q9):
 *       pre A, policy <arm>, practice A <arm>, post A,
 *       pre B, reminder <arm>, practice B <arm>, post B,
 *       recall
 *
 * policy = rule page before the first practice; reminder = the same rule with
 * a reminder line before the second (G2-Q12, G2-Q13).
 *
 * Pinned here (the Tooling writes other values or does not know the field):
 *   - learningObjectives -> masteryThreshold (Tooling writes 0.85, lesson.py)
 *   - BKT params of every study KC -> config.bkt (both BKT files)
 *   - practice: chat_penalty_mode per arm, chat_prompt + chat_model identical
 *   - policy / reminder lessons renamed to drop the arm from the name
 *   - course-level prolificCompletionCode, hideNavigation, requireConsent
 *
 * Idempotent: the output depends only on the input file and the config.
 *
 * Usage: node scripts/buildStudyCoursePlans.js [--check]
 *   --check  exit non-zero if any output file would change, without writing.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const config = JSON.parse(
  fs.readFileSync(path.join(__dirname, "studyArms.json"), "utf8")
);
const dest = path.join(root, "src", "content-sources", "oatutor");
const outPaths = {
  coursePlans: path.join(dest, "coursePlans.json"),
  defaultBKT: path.join(dest, "bkt-params", "defaultBKTParams.json"),
  experimentalBKT: path.join(dest, "bkt-params", "experimentalBKTParams.json"),
};
const promptDir = path.join(root, "aws", "aiAgentGeneration", "prompts");

const json = (x) => JSON.stringify(x, null, 4) + "\n";

function findCourse(courses, name) {
  const c = courses.find((x) => x.courseName === name);
  if (!c) throw new Error(`Tooling output has no course "${name}"`);
  return c;
}

// The Tooling names a lesson "Lesson <tab name>" (lesson.py).
function findLesson(course, tab) {
  const want = `Lesson ${tab}`;
  const m = (course.lessons || []).filter((l) => l.name === want);
  if (m.length !== 1) {
    throw new Error(
      `${course.courseName}: expected one lesson "${want}", found ${m.length} ` +
      `(did the Tooling validator reject the tab? see its Validator Check column)`
    );
  }
  return m[0];
}

function pinObjectives(lesson) {
  const lo = {};
  for (const kc of Object.keys(lesson.learningObjectives || {})) {
    lo[kc] = config.masteryThreshold;
  }
  if (Object.keys(lo).length === 0) {
    throw new Error(`${lesson.name}: no learningObjectives`);
  }
  return lo;
}

function variant(base, metaId, displayName, extra = {}) {
  return {
    ...base,
    metaId,
    displayName,
    learningObjectives: pinObjectives(base),
    ...extra,
  };
}

function build(tooling) {
  const arms = Object.keys(config.arms);
  const subjects = Object.keys(config.subjects);
  const dn = config.displayNames;
  const lessons = [];
  const add = (l) => (lessons.push(l), l.metaId);

  // shared (arm-independent) lessons, one entry each
  const pre = {}, post = {};
  for (const s of subjects) {
    const c = findCourse(tooling, s);
    pre[s] = add(variant(findLesson(c, `${s}_pretest`), `pre-${s}`, dn.pretest));
    post[s] = add(variant(findLesson(c, `${s}_posttest`), `post-${s}`, dn.posttest));
  }
  const pc = findCourse(tooling, config.policyCourse);
  const recall = add(variant(findLesson(pc, "Recall"), "recall", dn.recall,
    { name: "Lesson Recall" }));

  // arm-specific lessons
  const policy = {}, reminder = {}, practice = {};
  for (const a of arms) {
    policy[a] = add(variant(findLesson(pc, `Policy_${a}`), `policy-${a}`,
      dn.policy, { name: "Lesson Policy" }));
    reminder[a] = add(variant(findLesson(pc, `Reminder_${a}`), `reminder-${a}`,
      dn.reminder, { name: "Lesson Reminder" }));
    for (const s of subjects) {
      const base = findLesson(findCourse(tooling, s), `${s}_practice`);
      practice[`${s}-${a}`] = add(variant(base, `practice-${s}-${a}`,
        dn.practice, {
          chat_penalty_mode: config.arms[a],
          chat_prompt: config.practice.chat_prompt,
          chat_model: config.practice.chat_model,
          shadowJudge: config.practice.shadowJudge, // DECISIONS #9
          waitForJudgeOnSubmit: config.practice.waitForJudgeOnSubmit, // DECISIONS #10
          judgeTimeoutMs: config.practice.judgeTimeoutMs,
        }));
    }
  }

  // paste length (DECISIONS #15): same value on every lesson, pre/post
  // included -- outside help matters most on the tests
  for (const l of lessons) l.logPasteLength = config.logPasteLength === true;

  const branches = [];
  for (const a of arms) {
    for (const order of config.orders) {
      const tag = order.map((s) => config.subjects[s]).join("");
      branches.push({
        id: `branch-${a}-${tag}`,
        type: "meta_lesson",
        name: "Study", // neutral: may be shown in the meta-lesson sidebar

        order: "sequence",
        choose: "all",
        lessons: [
          ...order.flatMap((s, i) => [
            pre[s],
            i === 0 ? policy[a] : reminder[a],
            practice[`${s}-${a}`],
            post[s],
          ]),
          recall,
        ],
      });
    }
  }
  const rootMeta = {
    id: config.rootMetaLessonId,
    type: "meta_lesson",
    name: "Study",
    order: "random",
    choose: "1",
    lessons: branches.map((b) => b.id),
  };

  const first = findCourse(tooling, subjects[0]);
  const course = {
    courseName: config.studyCourseName,
    language: first.language,
    courseOER: first.courseOER,
    courseLicense: first.courseLicense,
    prolificCompletionCode: config.prolificCompletionCode,
    // no way out of the study, no lesson names (Platform.hidesNavigation, Q8/Q14)
    hideNavigation: config.hideNavigation === true,
    // consent gate before any study lesson (ConsentGate, Q7)
    requireConsent: config.requireConsent === true,
    lessons,
    metaLessons: [rootMeta, ...branches],
  };
  return course;
}

function pinBKT(bkt, kcs) {
  const out = { ...bkt };
  for (const kc of kcs) {
    if (!(kc in out)) throw new Error(`BKT params have no entry for KC "${kc}"`);
    out[kc] = { ...config.bkt };
  }
  return out;
}

function main() {
  const check = process.argv.includes("--check");
  const tooling = JSON.parse(
    fs.readFileSync(path.join(root, config.source), "utf8")
  );
  const warnings = [];

  const course = build(tooling);
  const kcs = [...new Set(
    course.lessons.flatMap((l) => Object.keys(l.learningObjectives))
  )].sort();

  const prompt = config.practice.chat_prompt;
  if (!fs.existsSync(path.join(promptDir, prompt))) {
    warnings.push(`prompt "${prompt}" is not in aws/aiAgentGeneration/prompts/ ` +
      `-- verify it is in the deployed Lambda bundle (unknown prompt = chatbot error)`);
  }
  if (/^TEST-/.test(config.prolificCompletionCode)) {
    warnings.push(`prolificCompletionCode is the placeholder ` +
      `"${config.prolificCompletionCode}" -- replace before launch`);
  }

  const out = {
    coursePlans: json([course]),
  };
  for (const k of ["defaultBKT", "experimentalBKT"]) {
    const cur = JSON.parse(fs.readFileSync(outPaths[k], "utf8"));
    out[k] = json(pinBKT(cur, kcs));
  }

  for (const w of warnings) console.warn("warning:", w);
  console.log(
    `${course.courseName}: ${course.lessons.length} lessons, ` +
    `${course.metaLessons.length} meta-lessons ` +
    `(root "${config.rootMetaLessonId}" -> ${course.metaLessons.length - 1} branches), ` +
    `${kcs.length} KCs pinned`
  );

  let changed = [];
  for (const [k, text] of Object.entries(out)) {
    const before = fs.existsSync(outPaths[k]) ? fs.readFileSync(outPaths[k], "utf8") : "";
    if (before !== text) changed.push(k);
    if (!check && before !== text) fs.writeFileSync(outPaths[k], text, "utf8");
  }

  if (check) {
    if (changed.length) {
      console.error(`out of date: ${changed.join(", ")} -- run without --check`);
      process.exit(1);
    }
    console.log("up to date");
    return;
  }
  console.log(changed.length ? `wrote ${changed.join(", ")}` : "no change");
}

main();
