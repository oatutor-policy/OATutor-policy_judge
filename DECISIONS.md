# Study decisions

The policy study fork of [CAHLR/OATutor](https://github.com/CAHLR/OATutor). This page is for colleagues reviewing the study set-up; it lists each design decision and the commit that carries it, so the git log doesn't have to be read.

- **Base:** `upstream/main` @ `66a4ed6d493ab374e39b75e28138802725642055` (2026-12-02, "Updated content submodule").
- **Rule:** the fork behaves like upstream OATutor unless the design needs otherwise. Study behaviour sits behind lesson flags (Meta tags) that are off by default. Without the flag, a lesson behaves exactly as upstream.
- **Commit prefixes:** `fix:` upstream bug (could go back to CAHLR as a PR) · `infra:` plumbing that doesn't depend on the study · `study:` design decision (each can be reverted) · `content:` pipeline output (the message records the Tooling commit).
- **Grill notes:** `Qn` refers to the 2026-12-09 grill, `G2-Qn` to the 2026-12-16 grill (after the colleague meeting), both in `~/BERKELEY/04_policy_research/experiment_engineering.org`.
- **Deployed versions:** git tags (`pilot-1`, `launch-1`, …); each Prolific batch maps to one tag.

## Decisions

| # | Decision | Flag / where | Commit | Grill |
|---|----------|--------------|--------|-------|
| 1 | Three arms differ only in `chat_penalty_mode`: 0 = `OnOpen`, J = `AnswerReveal`, 1 = `Never` | `chat_penalty_mode` (upstream) | `5c014a0253` | Q3, Q5 |
| 2 | 6 branches = arm × subject order, seeded from the Prolific PID (fallback `oats_user_id`); simple randomisation | meta-lesson `choose: 1`, `getAssignmentSeed` | `853cd32a88` | Q3, Q5 |
| 3 | Hints off on every lesson; with `giveStuHints: false` the empty hint panel and mobile hint button are hidden too | `giveStuHints`, `giveHintOnIncorrect`, `giveDynamicHint` = false | panel fix `61ba53c891` + `103fa58407` (column width unchanged, chat window covers the right side); flags pending | Q11 |
| 4 | Mastery threshold 0.95, BKT 0.1/0.1/0.1/0.1 (upstream defaults, pinned) | study build script | `5c014a0253` | Q5, Q19b |
| 5 | Tutor prompt `PROMPTv2b.txt` + model `gpt-4o`, identical across arms; used as is (the mastery value in the prompt judged negligible) | `chat_prompt`, `chat_model` | `5c014a0253` | Q18, G2-Q5 |
| 6 | Pre/Post: no feedback, no mastery bar/update, chat off | Meta tags | pending | Q5, Q21 |
| 7 | KC suffix `_pre` / `_acq` / `_post` so pre/practice/post don't share BKT state | `openstax KC` column | pending | Q20 |
| 8 | Practice runs a fixed 5 items; the mastery bar still shows BKT | `fixedLength` (new) | `d8ecbc2084` | Q4 |
| 9 | Judge runs on chatbot replies in all arms; counts only in J. Per step it stops once it returns "revealed" or once the first attempt is made (a reply finishing after the submit is not judged). No message to the participant about a detected leak | `shadowJudge` (new) | `5159313a59` | Q6, G2-Q3 |
| 10 | Next waits for pending verdicts; correctness shows at once, the first-attempt BKT update waits (~10 s timeout = no penalty, safety net only) | `waitForJudgeOnSubmit`, `judgeTimeoutMs` (new) | `4731ca4a49` | Q6, G2-Q4 |
| 11 | Rule page (text only, one "I have read this rule" step) before EACH practice; it opens with the mastery sentence. No check before practice. One recall MC at the end, the same in every arm; its `isCorrect` is meaningless, scored in the analysis (chosen rule vs. logged arm), never used for exclusion | Study.xlsx tabs | `8c10256014` (wording placeholder) | Q2, Q22, G2-Q1, G2-Q13, G2-Q18 |
| 12 | No lesson names shown; neutral transition screen; no way out of the study: no top bar at all (incl. "Report a problem", which also removes the upstream skip; problems are reported through Prolific, Manuel 2026-12-20), no TOC, no meta-lesson sidebar, OER/license attribution as plain text, no markdown links in content (check-content). Mastery bar and per-arm badge stay | course flag `hideNavigation` (new) | navigation `536df7c032`, transition screen `a610b4f059`, top bar `acae36df87`, links `150ef34d3c` | Q14, G2-Q2 |
| 13 | Completion screen with Prolific link + raw code, same code in every arm; courses without a code keep the upstream text | course field `prolificCompletionCode` | `536df7c032` | Q8 |
| 14 | Consent gate (placeholder text until the protocol is settled; check-content warns). Asks only on lessons of a course with the flag; acceptance logged to siteLogs. Prolific link has no `do_not_restore` (reload keeps progress; reload of the end screen fixed in `f4363e2b0d`); TEST_ links keep it | course flag `requireConsent` (new), `src/config/consentText.js` | `565c2ea6d8` | Q7 |
| 16 | Branch order (as PromptHive): Pre A → Rule → Practice A → Post A → Pre B → Rule (reminder) → Practice B → Post B → Recall; subjects never mixed within a phase; arm only in `metaId`; `_spare` unreachable. Was Pre A → Pre B → Policy → Practice A → Practice B → Post A → Post B → Recall (`5c014a0253`) | `scripts/buildStudyCoursePlans.js`, `scripts/studyArms.json` | `8c10256014`, content `ad4f8a3812` | Q5, Q14, G2-Q9 |
| 15 | Outside-help logging. Paste: length + region (chat / answer / other) + step to siteLogs, never the text; built, off until the consent text covers it. Tab switches: no new code, upstream's always-on window focus/blur log to focusStatus (time away + problem from timestamps in the analysis) | `logPasteLength` (new, every study lesson); upstream `DO_FOCUS_TRACKING` | `52e59403a9` | Q13, G2-Q10 |
| 17 | Retry until correct after a wrong first attempt (upstream); open question for colleagues (option: unlock Next after k wrong attempts) | upstream | — | G2-Q2 |
| 18 | Practice order randomised (upstream heuristic, ties broken at random) | upstream | — | G2-Q7 |
| 19 | Items: College Algebra 2.2 (paper's set); equation items get "Write your answer as a full equation, including the equals sign." (neutral: an example `y = …` would give away the `x=1` item); no extra accepted answers | `content-files/build_policy_workbooks.py` | `9649dac6fe` | G2-Q15–Q17 |
| 20 | Items: Stats 3.2, one KC "Mutually Exclusive Events", 3-5-3: pre/post Ind9, 13, 14; practice Ind10, 11, 12, 24 + Yes/No Ind16 (flagged in the analysis) | `content-files/build_policy_workbooks.py` | `9649dac6fe` | G2-Q14 |
| 21 | Fixed lesson IDs set by the build (Tooling keeps pre-filled IDs); CI fails if an ID differs from `lessonIds.lock` | build scripts, `scripts/check-content.js`, `scripts/lessonIds.lock.json` | `9649dac6fe`, `8c10256014` | G2-Q19 |
| 22 | Assignment check: 10k random PIDs uniform over 6 branches, deterministic, `oats_user_id` fallback; prints the 6 `TEST_` PIDs; runs in CI | `scripts/check-assignment.js` (new), deploy workflow | `450e63a502` | G2-Q6 |
| 23 | Every record carries the Prolific PID / STUDY_ID / SESSION_ID (kept in localStorage after the entry link) and the assigned branch (`meta_lesson_arm`); missing PID logs "n/a", the analysis keeps only 24-char Prolific ids | `Firebase.addMetaData`, `_studyContext` | `1bff21ee9e`, `4bbea1c73b` | Q8 |
