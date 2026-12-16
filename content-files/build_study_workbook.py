#!/usr/bin/env python3
"""Build Study.xlsx: the subject-independent study tabs (grill Q2, Q17, Q22;
G2-Q1, G2-Q12, G2-Q13, G2-Q18).

Tabs (one lesson each; the study build script in the app repo sorts them into
the 6 branches):
  Policy_0, Policy_J, Policy_1  rule page before practice of subject A:
                                mastery sentence + rule, one step with the
                                single choice "I have read this rule" (G2-Q13)
  Reminder_0, _J, _1            same page before practice of subject B,
                                prefixed with a reminder line (G2-Q12)
  Recall                        one MC at the very end, feedback OFF
                                (any choice moves on; isCorrect is MEANINGLESS,
                                score = chosen text vs. logged arm, Q17/G2-Q18)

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

from build_policy_workbooks import COLUMNS, HINTS_OFF, OUT, stable_id

# arm -> (short label used as Recall option, PLACEHOLDER policy statement)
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

# G2-Q1: shown at the top of every rule page.
MASTERY = ("Try to reach mastery (a full bar). You may be asked to answer "
           "additional items even after your bar is full.")
REMINDER = "PLACEHOLDER: Reminder: the same rule applies in this practice part."
READ = "I have read this rule"
READ_Q = "PLACEHOLDER: Please confirm to continue."
RECALL_Q = "PLACEHOLDER: Which rule applied to the AI tutor in this study?"

BASE_META = ["showStuMastery: false", "doMasteryUpdate: false", "allowRecycle: false",
             "chat_display_mode: Off", *HINTS_OFF]
META = {
    "policy": BASE_META + ["giveStuFeedback: true"],
    "reminder": BASE_META + ["giveStuFeedback: true"],
    "recall": BASE_META + ["giveStuFeedback: false"],
}

OPTIONS = [POLICIES[a][0] for a in ("0", "J", "1")]


def problem(tab, name, title, body, kc, question, choices, answer, note):
    row = dict.fromkeys(COLUMNS, "")
    # OER src is required on the problem row: without it the Tooling validator
    # rejects the problem ("Problem OER src missing") and drops the lesson.
    # Same attribution OATutor uses for its own authored rows.
    p = dict(row, **{"Problem Name": name, "Row Type": "problem", "Title": title,
                     "Problem ID": stable_id("Study", tab, name),
                     "Body Text": body, "openstax KC": kc, "Note": note,
                     "OER src": "https://OATutor.io <OATutor>",
                     "License": "https://creativecommons.org/licenses/by/4.0/ <CC BY 4.0>"})
    s = dict(row, **{"Problem Name": name, "Row Type": "step", "Title": question,
                     "Answer": answer, "answerType": "mc",
                     "mcChoices": "|".join(choices)})
    return [p, s]


def sheet(tab, rows, meta):
    # More flags than content rows: pad with blank rows that only carry Meta.
    # Local mode reads blanks as NaN; groupby("Problem Name") drops them
    # (process_sheet.py:465) while the Meta parser reads every row (:582).
    rows = rows + [dict.fromkeys(COLUMNS, "") for _ in range(len(meta) - len(rows))]
    df = pd.DataFrame(rows, columns=COLUMNS)
    df.loc[0, "Lesson ID"] = stable_id("Study", tab)
    df["Meta"] = meta + [""] * (len(df) - len(meta))
    return df


def build():
    tabs = {}
    for arm, (_label, statement) in POLICIES.items():
        tab = f"Policy_{arm}"
        tabs[tab] = sheet(tab,
            problem(tab, f"policy{arm}", "The rule for this study",
                    f"{MASTERY} {statement}", f"policy_rule_{arm}", READ_Q,
                    [READ], READ, f"arm {arm}; placeholder wording"),
            META["policy"])
        tab = f"Reminder_{arm}"
        tabs[tab] = sheet(tab,
            problem(tab, f"reminder{arm}", "The rule for this study",
                    f"{REMINDER} {MASTERY} {statement}", f"policy_reminder_{arm}",
                    READ_Q, [READ], READ, f"arm {arm}; placeholder wording"),
            META["reminder"])
    tab = "Recall"
    tabs[tab] = sheet(tab,
        problem(tab, "recall1", "One last question", "", "policy_recall", RECALL_Q,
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
