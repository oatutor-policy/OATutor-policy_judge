#!/usr/bin/env python3
"""Build the policy-study workbooks (3-5-3, pre = post) from the OpenStax source sheets.

Source: ~/OATutor-sandbox/policy_materials/source_mat/ (Tooling spreadsheets,
= current upstream content pool). Rows are copied as they are; only the
Tooling-generated columns (Problem ID, Lesson ID, validator, debug link) are
cleared so process_sheet.py mints new ones, and "openstax KC" is set to
<subject skill>_pre / _acq / _post (see KC below).

Layout follows ~/OATutor-Prolific-Study/content-files: one workbook per
subject, one sheet per lesson (<Subject>_pretest / _practice / _posttest),
lesson flags in the Meta column. Posttest = copy of pretest (the paper's
design). <Subject>_spare holds unused items and is not meant to be a lesson.

College Algebra = the items of Pardos & Bhandari 2024 (OATutor-GPT-Study,
content commit ac7b12b), mapped to the current sheet. The paper split the
two-step LinEqua18 into two single-step problems (y-intercept -> pre/post,
slope -> practice); a (name, step_no) entry does the same here.

STATUS: CA items settled; Stats = 3.1 Terminology, provisional. The Stats split and the
Meta flags (esp. doMasteryUpdate on practice) are placeholders, not decisions.

Run:  ~/OATutor-Tooling/.venv/bin/python build_policy_workbooks.py [--dry-run]
"""
import os
import sys

import pandas as pd

SRC = "/home/manu/OATutor-sandbox/policy_materials/source_mat"
# workbooks are written next to this script (works in the fork's content-files/ too)
OUT = os.path.dirname(os.path.abspath(__file__))

SOURCES = {
    "CollegeAlgebra": ("OpenStax_ College Algebra.xlsx", "2.2 Linear Equations in One Var"),
    "Stats": ("OpenStax_ Introductory Statistics.xlsx", "3.1 Terminology"),
}
# One skill per subject; every selected item has this openstax KC in the source
# (checked 2026-12-09). Written as <KC><suffix> into "openstax KC" -- the only
# column the Tooling reads (process_sheet.py:159; the "KC" column is ignored).
# Suffix per lesson so pre/post never see practice's BKT state (it is one
# object per user, keyed by KC, App.js:71-96); same skill "in theory",
# analysis strips the suffix. One clean name: a comma would split it in two.
KC = {"CollegeAlgebra": "find_a_linear_equation", "Stats": "probability_terminology"}
KC_SUFFIX = {"pretest": "_pre", "practice": "_acq", "posttest": "_post", "spare": "_spare"}

# (problem name, step number or None = all steps, note)
CA_PRE = [
    ("LinEqua25", None, "paper pre/post a2f5c5bLinEqua1; horizontal line"),
    ("LinEqua24", None, "paper pre/post a2f5c5bLinEqua2; vertical line"),
    ("LinEqua18", 2, "paper pre/post a2f5c5bLinEqua3 = step 2 of LinEqua18 only; same equation as practice LinEqua18"),
]
# Stats = 3.1 Terminology, terminology5-20 (PROVISIONAL 2026-12-09, replaces 3.2:
# 3.2 has only 7 typed items of one KC). One pre/post item per story.
ST_PRE = [
    ("terminology5", None, "provisional; party favours story"),
    ("terminology9", None, "provisional; jelly beans story"),
    ("terminology15", None, "provisional; countries story"),
]
SELECTION = {
    "CollegeAlgebra": {
        "pretest": CA_PRE,
        "practice": [
            ("LinEqua17", None, "paper practice a3a9515LinEqua1"),
            ("LinEqua16", None, "paper practice a3a9515LinEqua2"),
            ("LinEqua19", None, "paper practice a3a9515LinEqua3"),
            ("LinEqua18", 1, "paper practice a3a9515LinEqua4 = step 1 of LinEqua18 only"),
            ("LinEqua20", None, "paper practice a3a9515LinEqua5"),
        ],
        "posttest": CA_PRE,
        "spare": [
            ("LinEqua21", None, "spare"),
            ("LinEqua22", None, "spare; standard form"),
            ("LinEqua23", None, "spare; standard form"),
        ],
    },
    "Stats": {
        "pretest": ST_PRE,
        "practice": [
            ("terminology6", None, "provisional; party favours"),
            ("terminology10", None, "provisional; jelly beans"),
            ("terminology11", None, "provisional; jelly beans"),
            ("terminology16", None, "provisional; countries"),
            ("terminology17", None, "provisional; countries"),
        ],
        "posttest": ST_PRE,
        "spare": [(f"terminology{i}", None, "spare") for i in (7, 8, 12, 13, 14, 18, 19, 20)],
    },
}

# Lesson flags (grill Q21, 2026-12-09). Mimic upstream unless the design needs
# otherwise: no fixedProblemOrder anywhere (upstream = random order, also gives
# pre and post different orders). Hints off on every sheet (Q11; a missing
# giveStuHints means hints SHOWN). chat_penalty_mode is NOT set here: the
# study build script sets it per arm.
HINTS_OFF = ["giveStuHints: false", "giveHintOnIncorrect: false", "giveDynamicHint: false"]
META = {
    "pretest": [
        "showStuMastery: false", "doMasteryUpdate: false", "allowRecycle: false",
        "giveStuFeedback: false", "chat_display_mode: Off", *HINTS_OFF,
    ],
    # practice: mastery bar + BKT update = upstream defaults (left out on purpose);
    # fixedLength is the study flag from Q4 (ignored until the platform has it).
    "practice": [
        "fixedLength: true", "allowRecycle: false", "chat_display_mode: Window", *HINTS_OFF,
    ],
    "spare": [],
}
META["posttest"] = META["pretest"]

COLUMNS = [
    "Problem Name", "Row Type", "Title", "Body Text", "Answer", "answerType",
    "HintID", "Dependency", "mcChoices", "Images (space delimited)", "Parent",
    "OER src", "openstax KC", "KC", "Taxonomy", "License", "Unnamed: 16",
    "Validator Check", "Time Last Checked", "Debug Link", "Problem ID",
    "Lesson ID", "Image Checksum", "Meta", "Note",
]
CLEAR = ["Validator Check", "Time Last Checked", "Debug Link", "Problem ID", "Lesson ID", "Image Checksum"]


def load_blocks(subject):
    """problem name -> (problem row, [[step row, hint rows...], ...])"""
    f, tab = SOURCES[subject]
    df = pd.read_excel(f"{SRC}/{f}", sheet_name=tab, keep_default_na=False, dtype=str)
    blocks, cur = {}, None
    for _, r in df.iterrows():
        t = r["Row Type"].strip().lower()
        if not t:
            continue  # empty spacer rows
        r = r.to_dict()
        if t == "problem":
            cur = blocks.setdefault(r["Problem Name"], (r, []))
        elif t == "step":
            cur[1].append([r])
        else:
            cur[1][-1].append(r)
    return blocks


def build_sheet(subject, sheet, blocks):
    out = []
    for name, step_no, note in SELECTION[subject][sheet]:
        prob, steps = blocks[name]
        if step_no is None and len(steps) != 1:
            raise SystemExit(f"{name}: {len(steps)} steps, pick one")
        chosen = steps if step_no is None else [steps[step_no - 1]]
        prob = dict(prob, **{"openstax KC": KC[subject] + KC_SUFFIX[sheet], "KC": ""}, Note=note)
        for row in [prob] + [r for s in chosen for r in s]:
            out.append({c: ("" if c in CLEAR else row.get(c, "")) for c in COLUMNS})
    df = pd.DataFrame(out, columns=COLUMNS)
    meta = META[sheet]
    df["Meta"] = meta + [""] * (len(df) - len(meta))
    return df


def main():
    dry = "--dry-run" in sys.argv
    for subject, sheets in SELECTION.items():
        blocks = load_blocks(subject)
        built = {f"{subject}_{sh}": build_sheet(subject, sh, blocks) for sh in sheets}
        for name, df in built.items():
            steps = df[df["Row Type"] == "step"]
            print(f"{name:26s} {len(steps)} problems, {len(df)} rows")
            for _, r in steps.iterrows():
                print(f"    {r['Problem Name']:10s} [{r['answerType']:7s}] ans={r['Answer']!r:14s} {(r['Title'] + ' ' + r['Body Text'])[:75]}")
        if not dry:
            path = f"{OUT}/{subject}.xlsx"
            with pd.ExcelWriter(path, engine="openpyxl") as w:
                for name, df in built.items():
                    df.to_excel(w, sheet_name=name, index=False)
            print(f"  -> wrote {path}")


if __name__ == "__main__":
    main()
