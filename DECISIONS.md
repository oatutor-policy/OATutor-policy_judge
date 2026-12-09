# Study decisions

The policy study fork of [CAHLR/OATutor](https://github.com/CAHLR/OATutor). This page is for colleagues reviewing the study set-up; it lists each design decision and the commit that carries it, so the git log doesn't have to be read.

- **Base:** `upstream/main` @ `66a4ed6d493ab374e39b75e28138802725642055` (2026-12-02, "Updated content submodule").
- **Rule:** the fork behaves like upstream OATutor unless the design needs otherwise. Study behaviour sits behind lesson flags (Meta tags) that are off by default. Without the flag, a lesson behaves exactly as upstream.
- **Commit prefixes:** `fix:` upstream bug (could go back to CAHLR as a PR) · `infra:` plumbing that doesn't depend on the study · `study:` design decision (each can be reverted) · `content:` pipeline output (the message records the Tooling commit).
- **Grill notes:** `Qn` refers to the decisions in `~/BERKELEY/04_policy_research/experiment_engineering.org`.
- **Deployed versions:** git tags (`pilot-1`, `launch-1`, …); each Prolific batch maps to one tag.

## Decisions

| # | Decision | Flag / where | Commit | Grill |
|---|----------|--------------|--------|-------|
| 1 | Three arms differ only in `chat_penalty_mode`: 0 = `OnOpen`, J = `AnswerReveal`, 1 = `Never` | `chat_penalty_mode` (upstream) | `5c014a0253` | Q3, Q5 |
| 2 | 6 branches = arm × subject order, seeded from the Prolific PID (fallback `oats_user_id`); simple randomisation | meta-lesson `choose: 1` | pending | Q3, Q5 |
| 3 | Hints off on every lesson | `giveStuHints`, `giveHintOnIncorrect`, `giveDynamicHint` = false | pending | Q11 |
| 4 | Mastery threshold 0.95, BKT 0.1/0.1/0.1/0.1 (upstream defaults, pinned) | study build script | `5c014a0253` | Q5, Q19b |
| 5 | Tutor prompt `PROMPTv2b.txt` + model `gpt-4o`, identical across arms | `chat_prompt`, `chat_model` | `5c014a0253` | Q18 |
| 6 | Pre/Post: no feedback, no mastery bar/update, chat off | Meta tags | pending | Q5, Q21 |
| 7 | KC suffix `_pre` / `_acq` / `_post` so pre/practice/post don't share BKT state | `openstax KC` column | pending | Q20 |
| 8 | Practice runs a fixed 5 items; the mastery bar still shows BKT | `fixedLength` (new) | pending | Q4 |
| 9 | Judge runs on every chatbot reply in all arms; counts only in J | `shadowJudge` (new) | pending | Q6 |
| 10 | First-attempt BKT update waits for pending verdicts (~10 s timeout = no penalty) | `waitForJudgeOnSubmit`, `judgeTimeoutMs` (new) | pending | Q6 |
| 11 | Policy statement + comprehension check before practice; recall question after post | Study.xlsx tabs | pending | Q2, Q22 |
| 12 | No lesson names shown; neutral transition screen; navigation hidden | — | pending | Q14 |
| 13 | Completion screen with Prolific code | — | pending | Q8 |
| 14 | Consent gate (placeholder text until the protocol is settled) | — | pending | Q7 |
| 16 | Branch order: Pre A → Pre B → Policy → Practice A → Practice B → Post A → Post B → Recall (pre/post are one tab per subject, so not one mixed lesson as Q5 sketches); arm only in `metaId`; `_spare` unreachable | `scripts/buildStudyCoursePlans.js`, `scripts/studyArms.json` | `5c014a0253` | Q5, Q14 |
| 15 | Outside-help logging (tab switches, paste length) — off until Pardos decides | `logOutsideHelp` (new) | pending | Q13 |
