"""Unit tests for StudentMate AI tool-calling agent."""

from __future__ import annotations

import unittest

from backend.agent import ask_agent


class TestStudentAgent(unittest.TestCase):
    def test_show_details_existing_student(self) -> None:
        res = ask_agent("Show details of DS101.")
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["trace"]["tool_name"], "get_student")
        self.assertEqual(res["data"]["student"]["total_marks"], 428.0)

    def test_show_details_unknown_student(self) -> None:
        res = ask_agent("Show details of DS999.")
        self.assertEqual(res["status"], "not_found")
        self.assertEqual(res["trace"]["tool_name"], "get_student")
        self.assertIn("Student record not found", res["answer"])

    def test_attendance_existing_student(self) -> None:
        res = ask_agent("What is DS101 attendance?")
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["trace"]["tool_name"], "get_attendance")
        self.assertEqual(res["data"]["attendance_percentage"], 92.0)

    def test_attendance_exact_75_note(self) -> None:
        res = ask_agent("What is DS114 attendance?")
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["data"]["attendance_percentage"], 75.0)
        self.assertEqual(res["data"]["attendance_status"], "Exactly 75%")

    def test_below_75_query(self) -> None:
        res = ask_agent("Who is below 75% attendance, and what are their marks?")
        self.assertEqual(res["status"], "ok")
        self.assertEqual(res["trace"]["tool_name"], "list_below_attendance")
        rolls = [s["roll_no"] for s in res["data"]["students"]]
        self.assertEqual(len(rolls), 5)
        self.assertNotIn("DS105", rolls)
        self.assertNotIn("DS114", rolls)

    def test_unsupported_question(self) -> None:
        res = ask_agent("What is the weather in Tokyo tomorrow?")
        self.assertEqual(res["status"], "unsupported")
        self.assertEqual(res["trace"]["tool_name"], "none")
        self.assertIsNone(res["data"])


if __name__ == "__main__":
    unittest.main()
