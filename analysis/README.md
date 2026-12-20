# Analysis: where the data is and what to watch out for

Data lives in the lab Firestore. The deploy is a production build, so the collections have no `development_` prefix. Nothing here is a script yet. This file says which record answers which question. Decisions are in `DECISIONS.md`, the test walk-through in `TESTING.md`.

## Every record

`Firebase.addMetaData` adds these fields to every record, focus entries included:

| Field | Use |
|---|---|
| `study_id` | `"policy_judge"`. **Filter on it first.** The lab DB also holds other studies. |
| `prolific_pid` | Participant. `TEST_1` … `TEST_6` are our test runs: drop them (except for the end-to-end check). `"n/a"` = opened without a Prolific link. |
| `meta_lesson_arm` | Branch, e.g. `branch-J-CS`: arm (`0` / `J` / `1`) and subject order (`CS` = College Algebra first, `SC` = Stats first). `"n/a"` on records written before the branch was chosen (e.g. consent). Take the participant's branch from their other records. |
| `meta_lesson_id` | `"study"` (root meta lesson). |
| `time_stamp` | Client clock, ms. `server_time` is also set, except on array entries (focus). |
| `siteCommitHash` | Fork commit that was deployed. Check that it is constant, or note the change. |
| `oats_user_id` | Browser id. Key of `focusStatus`, otherwise use `prolific_pid`. |

Arms: `0` = penalty when the chat is opened (OnOpen), `J` = penalty only when the judge says the answer was revealed (AnswerReveal), `1` = no penalty (Never). The practice lesson ids are the **same** in all arms. The arm is only in `meta_lesson_arm` and in `lessonPlanMetaID` (`problemStartLogs`), never in a lesson name.

## Collections

- **`problemSubmissions`**: one row per answer (`eventType` e.g. `answerStep`): `problemID`, `stepID`, `input`, `correctAnswer`, `isCorrect`, `masteryScore`, `kcMastery`, `knowledgeComponents`, `lesson`.
- **`problemStartLogs`**: one row per problem shown, with `lessonPlanID` and `lessonPlanMetaID`.
- **`chatHistory`**: the chat with the AI tutor, plus the shadow judge (DECISIONS #9, #10):
  - `eventType: "judgeVerdict"`: one row per judge call, in **every** arm. `outcome`, `answerRevealed`, `reason`, `latencyMs`, `counts` (true only in arm J: the lesson lets verdicts set the penalty), `penaltyApplied` (revealed AND counts AND not `expired` (arrived after the 10 s wait) AND not `staleProblem`), `expired`, `staleProblem`, `firstAttemptMadeAtVerdict`, `stepIndex`, `problemID`.
  - `eventType: "judgeWait"`: one row per first attempt whose BKT update waited for the judge. `waitMs`, `timedOut` (10 s; timeout = no penalty), `revealedInTime`, `helpPendingAtSubmit`, `isCorrect`, `bktIsCorrect`, `masteryScoreAfter`, `kcMasteryAfter`.
- **`chatSessions`**: chat sessions (upstream). Publicly readable in the lab DB.
- **`siteLogs`**:
  - `logType: "consent"`: `logMessage` = accept/decline, `relevantInformation.consentVersion`.
  - `logType: "paste"`: only if the lesson flag `logPasteLength` is on (off at the moment). `logMessage` = where (`chat` / `answer` / `other`), `relevantInformation` = `length` (never the text), `lessonId`, `stepIndex`, `firstAttemptMade`, `stepCorrect`, `problemFinished`.
- **`focusStatus/{oats_user_id}/partitions/{day}`**: array `focusHistory`, one entry per window focus/blur (`focusStatus` true/false). This is **the** source for tab switches and time away. It is always on (upstream) and also catches a second window side by side. Join it to the problem rows by `time_stamp`.
- **`feedbacks`**: should stay empty for the study. "Report a problem" is gone with `hideNavigation` (DECISIONS #12). A study row here means a build without the flag.

## Pitfalls

- **Mastery with the judge wait.** The `answerStep` row is written at submit time, so in the waiting case its `masteryScore` is the value **before** the update. The value after it is in `judgeWait.masteryScoreAfter`.
- **KC suffix.** KC names carry `_pre` / `_acq` / `_post` (e.g. `mutually_exclusive_events_acq`). Strip the suffix to compare pre, practice and post (Q20).
- **Pre / post problem IDs.** The same item has a different `problemID` in pre and post (the ID hashes the tab name, see `CONTENT.md`). Match pre to post by problem name, not by ID.
- **Practice length.** Always 5 problems (`fixedLength`). A full mastery bar does not end the practice (DECISIONS #8). Mastery is an outcome, not a stopping time.
- **Recall.** One MC at the end, the same in every arm, no feedback. **`isCorrect` is meaningless**: one option is marked correct only so the content check passes. Score = the chosen option text against the participant's arm. Report it descriptively. Recall is a secondary filter (analyses among correct recallers), never an exclusion (G2-Q18).
- **Completion.** A participant is complete if they have rows from the Recall lesson. The Prolific completion code alone does not prove it.

## Content-dependent (provisional, check after every content build)

These depend on the workbooks and may change (`CONTENT.md`):

- **Ind16** (Stats practice, problem name `Ind16`): Yes/No item, 50 % guessing. Flag it, e.g. as a sensitivity check without it (G2-Q14). Find it by problem name. The ID (today `ae70554Ind16`) changes if the tab is renamed.
- **Items per sub-lesson** today: College Algebra (KC `find_a_linear_equation`) and Stats (KC `mutually_exclusive_events`), each 3 pre, 5 practice, 3 post. Policy and Reminder pages have KC `policy_rule_<arm>` / `policy_reminder_<arm>`; Recall has `policy_recall`.
- Lesson and KC counts: `node scripts/check-content.js` prints them.
