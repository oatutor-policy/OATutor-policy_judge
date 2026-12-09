# OATutor-policy_judge

This is a fork of `CAHLR/OATutor` (remote `upstream`) for the policy study: three arms with a stated chatbot scoring policy (0 / J / 1). It is deployed from org `oatutor-policy` to GitHub Pages.

## Read first
- **Spec and decisions:** `~/BERKELEY/04_policy_research/experiment_engineering.org`. Decisions are filed under the user's points as "grill … (Qn)". The implementation TODOs are in its `HANDOFF` section.
- **Platform facts:** `~/BERKELEY/docs/OATUTOR-PLATFORM.md`. Every claim there cites file:line. Check it against this fork's base commit before relying on it.
- **Decision log:** `DECISIONS.md`. Add one row per study decision, with its commit hash.

## Rules
- **Mimic upstream.** Keep upstream defaults, params, prompts and UI unless the design needs otherwise. Name the design reason for every deviation.
- **Flags.** Study behaviour sits behind lesson flags (Meta tags) that are off by default. Without the flag, a lesson behaves as upstream.
- **Commits.** One decision per commit, with prefix `fix:` / `infra:` / `study:` / `content:`. A `content:` commit records the Tooling commit (`git -C ~/OATutor-Tooling rev-parse HEAD`).
- **Old code.** `~/OATutor-Prolific-Study` is the old chatbot study. Port named commits from it, but never treat it as the policy study's code.
- **Content.** Item changes go in the Excel workbooks (`content-files/`) and run through the Tooling pipeline (branch `policy-study`). Run `final.py local` on a COPY of a workbook only.
- **Off limits.** Never write to `~/BERKELEY/04_policy_research/questions_colleages1209.org`.

## Base
`upstream/main` @ `66a4ed6d493ab374e39b75e28138802725642055` (2026-12-02).
