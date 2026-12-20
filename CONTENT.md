# Content: from the workbooks to the app

Content is vendored in `src/content-sources/oatutor/`. It is not a submodule, so one fork commit pins both code and content (Q10). Items are changed in the Excel workbooks in `content-files/` and nowhere else. The pipeline is run by hand, in this order.

## Workbooks (`content-files/`)
| File | Course in the Tooling output | Tabs (= lessons) |
|------|------------------------------|------------------|
| `CollegeAlgebra.xlsx` | `CollegeAlgebra` | `CollegeAlgebra_pretest`, `_practice`, `_posttest`, `_spare` |
| `Stats.xlsx` | `Stats` | `Stats_pretest`, `_practice`, `_posttest`, `_spare` |
| `Study.xlsx` | `Study` | `Policy_0`, `Reminder_0`, `Policy_J`, `Reminder_J`, `Policy_1`, `Reminder_1`, `Recall` |

- **Generators.** `build_policy_workbooks.py` and `build_study_workbook.py` produced these workbooks from the OpenStax source sheets. Re-running them overwrites hand edits and clears the Lesson IDs. After the first real build, edit the sheets directly.
- **KC suffix.** The skill name in `openstax KC` carries a suffix per lesson: `_pre` / `_acq` / `_post` / `_spare` (Q20). The analysis strips it.
- **Problem IDs.** A problem's ID is `a` + sha1(tab name)[:6] + problem name (Tooling `create_dir.py:15`). The same problem name in pre and post therefore gets two IDs, and no renaming is needed.
- **`_spare` tabs** become lessons in the Tooling's course plan. The study builder leaves them out of the study course, so no link reaches them.
- **Branch.** Each of the 6 branches runs 9 sub-lessons: Pre A → Policy → Practice A → Post A → Pre B → Reminder → Practice B → Post B → Recall, where A/B is the branch's subject order (`CS` = College Algebra first, `SC` = Stats first). The order comes from `scripts/buildStudyCoursePlans.js` + `scripts/studyArms.json`, not from the workbooks. Policy and Reminder are the arm's own tab; everything else is shared by all arms. Students link to `#/lessons/study`.
- **OER src** must be set on every problem row, or the Tooling validator drops the problem and its lesson without an error in the run summary.
- **`Recall`.** `isCorrect` is meaningless here. Score the recall answer as the chosen text against the logged arm (Q17). See `analysis/README.md`.
- **Ind16** (Stats practice) is a Yes/No item (50 % guessing), kept in practice only and flagged in the analysis (G2-Q14). Its row note in `build_policy_workbooks.py` says so; keep the note if the item moves.

## Steps
Tooling: `~/OATutor-Tooling`, branch `policy-study`.

```bash
cd ~/OATutor-policy_judge
# 1. copies + problem-bank sheet (local mode rewrites the workbook it reads)
~/OATutor-Tooling/.venv/bin/python content-files/prepare_build.py
# 2. Tooling, full rebuild (cleans its old output, so no leftovers from other projects)
(cd ~/OATutor-Tooling/content_script && \
 ../.venv/bin/python final.py local "$HOME/OATutor-policy_judge/content-files/build/Problem Bank URL.xlsx" full)
# 3. copy the output into the app (Tooling course plan -> content-files/coursePlans.tooling.json)
scripts/pipe_content.sh
# 4. build the one study course + 6 branches (writes coursePlans.json, pins
#    0.95 + BKT 0.1x4; config scripts/studyArms.json), then check
node scripts/buildStudyCoursePlans.js
node scripts/check-content.js
# 5. commit
git add src/content-sources/oatutor content-files
git commit -m "content: <what changed>

Tooling: $(git -C ~/OATutor-Tooling rev-parse HEAD)"
```

`check-content.js` is red → don't commit and don't deploy. It checks the lesson flags as each tab sets them, not what a tab inherits from its course.
