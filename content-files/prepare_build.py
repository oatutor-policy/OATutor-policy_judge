#!/usr/bin/env python3
"""Copy the study workbooks into content-files/build/ and write the problem-bank sheet for them.

The Tooling's local mode rewrites the workbook it reads (normalises columns, writes
Validator/Problem ID/Lesson ID, drops the Note column; Q10 safety net 3), so
final.py only ever sees these copies. build/ is gitignored.

One row per workbook = one course in the Tooling output (workbook = course,
tab = lesson). scripts/buildStudyCoursePlans.js later merges the three courses
into the single study course with the meta-lessons.

Run:  ~/OATutor-Tooling/.venv/bin/python content-files/prepare_build.py
Then: cd ~/OATutor-Tooling/content_script && \
      ../.venv/bin/python final.py local "<repo>/content-files/build/Problem Bank URL.xlsx" full
"""
import os
import shutil

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
BUILD = os.path.join(HERE, "build")

# Book = courseName in the Tooling output; OER/License = problem attribution
COURSES = [
    ("CollegeAlgebra", "CollegeAlgebra.xlsx",
     "https://openstax.org/details/books/college-algebra-2e <OpenStax: College Algebra>",
     "https://creativecommons.org/licenses/by/4.0/ <CC BY 4.0>"),
    ("Stats", "Stats.xlsx",
     "https://openstax.org/details/books/introductory-statistics-2e <OpenStax: Introductory Statistics>",
     "https://creativecommons.org/licenses/by/4.0/ <CC BY 4.0>"),
    ("Study", "Study.xlsx",
     "OATutor policy study",
     "https://creativecommons.org/licenses/by/4.0/ <CC BY 4.0>"),
]


def main():
    os.makedirs(BUILD, exist_ok=True)
    rows = []
    for book, fname, oer, lic in COURSES:
        dst = os.path.join(BUILD, fname)
        shutil.copy2(os.path.join(HERE, fname), dst)
        rows.append({"Book": book, "Language": "en", "URL": dst, "OER": oer, "License": lic,
                     "Editor Sheet": "", "Editor OER": "", "Editor License": ""})
        print(f"copied {fname} -> {dst}")
    bank = os.path.join(BUILD, "Problem Bank URL.xlsx")
    with pd.ExcelWriter(bank) as w:
        pd.DataFrame(rows).to_excel(w, sheet_name="URLs", index=False)
    print(f"wrote {bank}")


if __name__ == "__main__":
    main()
