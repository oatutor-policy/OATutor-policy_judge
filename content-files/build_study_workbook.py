#!/usr/bin/env python3
"""Build Study.xlsx: the subject-independent study tabs (grill Q2, Q17, Q22).

Tabs (one lesson each; the study build script in the app repo sorts them into
the 6 branches):
  Policy_0, Policy_J, Policy_1  policy statement + MC check, feedback ON
                                (= retry until correct; all attempts logged)
  Recall                        one MC after the posttest, feedback OFF
                                (any choice moves on; isCorrect is MEANINGLESS,
                                score = chosen text vs. logged arm, Q17)

ALL TEXT IS PLACEHOLDER. Final wording lives in policy_wording.org and must
say exactly what the code does (penalty = the step's first graded attempt
counts as wrong for mastery; see helpPenaltyMode.js / Problem.js:659-750).

Each tab has its own skill (openstax KC) so it never touches the subject
skills' BKT state. Columns and hint flags are shared with
build_policy_workbooks.py.

Run:  ~/OATutor-Tooling/.venv/bin/python build_study_workbook.py [--dry-run]
"""
import sys

import pandas as pd

from build_policy_workbooks import COLUMNS, HINTS_OFF, OUT

# arm -> (short label used as MC option, PLACEHOLDER policy statement)
POLICIES = {
    "0": ("Opening the AI tutor counts against my mastery",
          "PLACEHOLDER: In the practice part you can use the AI tutor. If you open "
          "the AI tutor on a question before your first answer, that first answer "
          "counts as wrong for your mastery bar."),
    "J": ("Only getting the answer from the AI tutor counts against my mastery",
          "PLACEHOLDER: In the practice part you can use the AI tutor. If the AI "
          "tutor gives you the answer to a question before your first answer, that "
          "first answer counts as wrong for your mastery bar. Asking for help "
          "without getting the answer does not count against you."),
    "1": ("Using the AI tutor never counts against my mastery",
          "PLACEHOLDER: In the practice part you can use the AI tutor as much as "
          "you like. Using it never affects your mastery bar."),
}
DONT_REMEMBER = "I don't remember"

CHECK_Q = "PLACEHOLDER: Which rule applies to the AI tutor in the practice part?"
RECALL_Q = "PLACEHOLDER: Which rule applied to the AI tutor in this study?"

BASE_META = ["showStuMastery: false", "doMasteryUpdate: false", "allowRecycle: false",
             "chat_display_mode: Off", *HINTS_OFF]
META = {
    "policy": BASE_META + ["giveStuFeedback: true"],
    "recall": BASE_META + ["giveStuFeedback: false"],
}

OPTIONS = [POLICIES[a][0] for a in ("0", "J", "1")]


def problem(name, title, body, kc, question, choices, answer, note):
    row = dict.fromkeys(COLUMNS, "")
    # OER src is required on the problem row: without it the Tooling validator
    # rejects the problem ("Problem OER src missing") and drops the lesson.
    # Same attribution OATutor uses for its own authored rows.
    p = dict(row, **{"Problem Name": name, "Row Type": "problem", "Title": title,
                     "Body Text": body, "openstax KC": kc, "Note": note,
                     "OER src": "https://OATutor.io <OATutor>",
                     "License": "https://creativecommons.org/licenses/by/4.0/ <CC BY 4.0>"})
    s = dict(row, **{"Problem Name": name, "Row Type": "step", "Title": question,
                     "Answer": answer, "answerType": "mc",
                     "mcChoices": "|".join(choices)})
    return [p, s]


def sheet(rows, meta):
    # More flags than content rows: pad with blank rows that only carry Meta.
    # Local mode reads blanks as NaN; groupby("Problem Name") drops them
    # (process_sheet.py:465) while the Meta parser reads every row (:582).
    rows = rows + [dict.fromkeys(COLUMNS, "") for _ in range(len(meta) - len(rows))]
    df = pd.DataFrame(rows, columns=COLUMNS)
    df["Meta"] = meta + [""] * (len(df) - len(meta))
    return df


def build():
    tabs = {}
    for arm, (label, statement) in POLICIES.items():
        tabs[f"Policy_{arm}"] = sheet(
            problem(f"policy{arm}", "The rule for this study", statement,
                    f"policy_check_{arm}", CHECK_Q, OPTIONS, label,
                    f"arm {arm}; placeholder wording"),
            META["policy"])
    tabs["Recall"] = sheet(
        problem("recall1", "One last question", "", "policy_recall", RECALL_Q,
                OPTIONS + [DONT_REMEMBER], OPTIONS[0],
                "isCorrect MEANINGLESS (answer only set so checks pass); "
                "score chosen text vs. arm in the analysis"),
        META["recall"])
    return tabs


def main():
    tabs = build()
    for name, df in tabs.items():
        step = df[df["Row Type"] == "step"].iloc[0]
        print(f"{name:10s} KC={df.iloc[0]['openstax KC']:16s} ans={step['Answer']!r}")
        print(f"           choices={step['mcChoices']}")
        print(f"           meta={[m for m in df['Meta'] if m]}")
    if "--dry-run" not in sys.argv:
        path = f"{OUT}/Study.xlsx"
        with pd.ExcelWriter(path, engine="openpyxl") as w:
            for name, df in tabs.items():
                df.to_excel(w, sheet_name=name, index=False)
        print(f"  -> wrote {path}")


if __name__ == "__main__":
    main()
