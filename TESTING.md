# TESTING

Manual checklist for the policy study (grill Q24: no Prolific pilot, so the
`TEST_` runs are the only end-to-end test). Run it after every deploy that
touches study behaviour or content. The automatic part runs in CI before
every deploy: `buildStudyCoursePlans.js --check`, `check-content.js`,
`check-assignment.js`. A red CI run means no deploy.

Decision numbers (#n) refer to `DECISIONS.md`.

## Links

One link per branch: arm (0 / J / 1) × subject order (CS = College Algebra
first, SC = Stats first). `scripts/check-assignment.js` prints this table, so
re-run it if the assignment code changes.

| Branch | PID | Link |
|---|---|---|
| 0-CS | `TEST_3` | <https://oatutor-policy.github.io/OATutor-policy_judge/?PROLIFIC_PID=TEST_3&STUDY_ID=TEST&SESSION_ID=TEST_3&do_not_restore=1#/lessons/study> |
| 0-SC | `TEST_2` | <https://oatutor-policy.github.io/OATutor-policy_judge/?PROLIFIC_PID=TEST_2&STUDY_ID=TEST&SESSION_ID=TEST_2&do_not_restore=1#/lessons/study> |
| 1-CS | `TEST_1` | <https://oatutor-policy.github.io/OATutor-policy_judge/?PROLIFIC_PID=TEST_1&STUDY_ID=TEST&SESSION_ID=TEST_1&do_not_restore=1#/lessons/study> |
| 1-SC | `TEST_6` | <https://oatutor-policy.github.io/OATutor-policy_judge/?PROLIFIC_PID=TEST_6&STUDY_ID=TEST&SESSION_ID=TEST_6&do_not_restore=1#/lessons/study> |
| J-CS | `TEST_5` | <https://oatutor-policy.github.io/OATutor-policy_judge/?PROLIFIC_PID=TEST_5&STUDY_ID=TEST&SESSION_ID=TEST_5&do_not_restore=1#/lessons/study> |
| J-SC | `TEST_4` | <https://oatutor-policy.github.io/OATutor-policy_judge/?PROLIFIC_PID=TEST_4&STUDY_ID=TEST&SESSION_ID=TEST_4&do_not_restore=1#/lessons/study> |

Test links carry `do_not_restore=1`, the real Prolific link does not (#14).
Progress is stored per browser, not per PID, and branches with the same
subject order share their pre and post lessons, so a second `TEST_` PID in
the same browser would skip them. Use a fresh private window for every link,
or keep `do_not_restore=1`. Section 9 runs one link without it.

Records are in the lab Firestore. Filter on `prolific_pid == "TEST_n"`.

## 1. Consent (#14)

- [ ] The consent page comes first, before any lesson. While the text is the
      placeholder it says PLACEHOLDER (CI warns about it too).
- [ ] "I do not agree" shows the decline page with the Prolific link.
      `siteLogs` gets a record with `logType "consent"` and
      `logMessage "declined"`.
- [ ] In a new window, "Accept" leads into the first lesson. `siteLogs` gets
      `logMessage "accepted"` with `consentVersion`.
- [ ] A reload after accepting does not ask again.
- [ ] Upstream pages such as `#/` never show the gate.

## 2. Assignment and logging (#2, #23)

- [ ] The branch matches the table: the subject order and the rule text for
      the arm.
- [ ] Every record (`problemStartLogs`, `problemSubmissions`, `siteLogs`,
      `chatHistory`, `chatSessions`) carries `prolific_pid`,
      `prolific_study_id`, `prolific_session_id`,
      `meta_lesson_id "study"` and `meta_lesson_arm` = the branch id.
- [ ] The same link in a new window gives the same branch.

## 3. Navigation and screens (#12, #13)

- [ ] Nothing leads out of the study: no top bar at all (no logo, back
      arrow, course name, "?", user icon or "Report a problem"), no table of
      contents, no sidebar with lesson names. The progress bar sits at the
      very top of the page.
- [ ] Footer of each problem: the OER and license attribution is plain
      text, not a link.
- [ ] Still visible: the mastery bar in practice and the badge under the AI
      tutor.
- [ ] After each sub-lesson the screen says "Part x of 9 complete" with one
      "Continue" button, and x counts up 1 to 8.
- [ ] Order: Pre A → Instructions → Practice A → Post A → Pre B →
      Instructions (reminder) → Practice B → Post B → Last question (#16).
- [ ] Not covered: a link the AI tutor writes into its reply. Content
      links are excluded by `check-content`.

## 4. Pre / post tests (#6, #7)

- [ ] Three items each, and items are never mixed across subjects.
- [ ] No hints (#3). Also check what currently shows for feedback, the
      mastery bar and the chat. #6 (no feedback, no bar, chat off) is still
      pending, so note what you see.

## 5. Practice (#4, #8, #9, #10)

- [ ] Always exactly 5 items, even when the bar reaches 100 % earlier: the
      bar stays full and the next item comes (#8).
- [ ] Bar label: note how the KC name with the `_acq` suffix is shown (G2-Q9),
      and that there is one bar per KC.
- [ ] Badge under the AI tutor matches the arm. 0: "Using AI tutor will not
      increase mastery credit". J: "Affects mastery only if the answer is
      revealed". 1: "Won't affect your mastery score".
- [ ] Penalty per arm, first attempt after opening the chat:
  - 0: the chat open → the first attempt counts as wrong for BKT, and the bar
    does not rise.
  - J: counts as wrong only if the judge said "revealed". Ask the tutor for
    the answer outright once, and once only for a hint.
  - 1: never.
- [ ] Judge in all arms: `chatHistory` has one record with
      `eventType "judgeVerdict"` per tutor reply (step, verdict, latency),
      in arms 0 and 1 too.
- [ ] Submit right after a tutor reply: correctness shows at once, and Next
      waits for the verdict. `chatHistory` gets `eventType "judgeWait"`
      with the mastery after the update.
- [ ] Latency: note the judge latencies from `judgeVerdict` and how often
      the 10 s timeout hit (#10, G2-Q4).

## 6. Hidden skip (upstream, G2-Q2): gone in the study

- [ ] With the study link there is no "Report a problem", so Next stays
      disabled until the step is solved. Participants report problems
      through Prolific. Without the flag (any upstream course) the skip
      still works.

## 7. Last question and end (#11, #13)

- [ ] Last question: one MC, the same in every arm, logged in
      `problemSubmissions`. Its `isCorrect` is meaningless, the analysis
      scores it.
- [ ] End screen: "Thank you for participating", a link to
      `https://app.prolific.com/submissions/complete?cc=<code>`, and the raw
      code below it. The code is still `TEST-POLICY` (placeholder).

## 8. Outside help (#15)

- [ ] Switch the tab for a few seconds: `focusStatus` (document = the
      oats_user_id, partition per day) gets `focusStatus false`, then
      `true`. This is upstream and always on.
- [ ] Only when `logPasteLength` is on (in `studyArms.json`, then rebuild):
      paste into an answer field and into the chat. `siteLogs` gets
      `logType "paste"` with `logMessage "answer"` / `"chat"` and `length`,
      and never the text.

## 9. Reload (real link, without `do_not_restore`)

Use one link without `&do_not_restore=1` in a fresh private window.

- [ ] Reload in the middle of a practice: the same sub-lesson continues, and
      the bar and earlier sub-lessons are kept.
- [ ] Reload on a "Part x of 9" screen: the next sub-lesson.
- [ ] Reload on the end screen: the end screen with the code again, not the
      first pretest (fix `f4363e2b0d`).

## 10. Analysis end to end

- [ ] Export the `TEST_` records and run them through the analysis
      scripts before launch. Without a pilot, the first real dataset would
      otherwise be the first test.
