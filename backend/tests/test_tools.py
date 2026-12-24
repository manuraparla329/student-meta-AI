"""Unit tests for StudentMate AI backend CSV tools."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from backend.tools import (
    DatasetError,
    get_attendance,
    get_student,
    list_below_attendance,
    load_students_df,
)


class TestStudentTools(unittest.TestCase):
    def test_existing_student(self) -> None:
        result = get_student("DS101")
        self.assertEqual(result["status"], "found")
        self.assertEqual(result["student"]["roll_no"], "DS101")
        self.assertEqual(result["student"]["total_marks"], 428.0)

    def test_unknown_student(self) -> None:
        result = get_student("DS999")
        self.assertEqual(result, {"status": "not_found", "message": "Student record not found."})

    def test_existing_attendance(self) -> None:
        result = get_attendance("DS101")
        self.assertEqual(result["status"], "found")
        self.assertEqual(result["attendance_percentage"], 92.0)

    def test_unknown_attendance(self) -> None:
        result = get_attendance("DS999")
        self.assertEqual(result, {"status": "not_found", "message": "Student record not found."})

    def test_below_75_excludes_exact_75(self) -> None:
        result = list_below_attendance(75)
        self.assertEqual(result["status"], "ok")
        rolls = [s["roll_no"] for s in result["students"]]
        self.assertEqual(rolls, ["DS119", "DS111", "DS103", "DS107", "DS115"])
        self.assertNotIn("DS105", rolls)
        self.assertNotIn("DS114", rolls)
        excluded_rolls = [s["roll_no"] for s in result["excluded_at_boundary"]]
        self.assertEqual(excluded_rolls, ["DS105", "DS114"])

    def test_below_75_includes_marks(self) -> None:
        result = list_below_attendance(75)
        for student in result["students"]:
            self.assertIn("total_marks", student)
            self.assertIn("attendance_percentage", student)
            self.assertLess(student["attendance_percentage"], 75)

    def test_empty_and_invalid_csv(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            empty_path = Path(tmpdir) / "empty.csv"
            empty_path.write_text("", encoding="utf-8")
            with self.assertRaises(DatasetError):
                load_students_df(empty_path)

            invalid_path = Path(tmpdir) / "invalid.csv"
            invalid_path.write_text("roll_no,student_name\nDS101,Bad Row\n", encoding="utf-8")
            with self.assertRaises(DatasetError):
                load_students_df(invalid_path)

            missing_path = Path(tmpdir) / "missing.csv"
            with self.assertRaises(DatasetError):
                load_students_df(missing_path)


if __name__ == "__main__":
    unittest.main()
