"""Tool-calling AI agent for StudentMate AI (no external API keys required)."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

from .tools import (
    DatasetError,
    get_attendance,
    get_dashboard_summary,
    get_student,
    list_below_attendance,
    normalize_roll_no,
)

SUGGESTIONS = [
    "Show details of DS101.",
    "What is DS101 attendance?",
    "Who is below 75% attendance, and what are their marks?",
    "What is DS114 attendance?",
    "Show details of DS999.",
]


def extract_roll_no(message: str) -> str | None:
    match = re.search(r"\b(DS\d{2,6})\b", message, re.IGNORECASE)
    if match:
        return normalize_roll_no(match.group(1))
    match = re.search(r"\broll\s*(?:no|number|#|:)?\s*([A-Za-z]{1,5}\d{2,6})\b", message, re.IGNORECASE)
    if match:
        return normalize_roll_no(match.group(1))
    match = re.search(r"\b([A-Za-z]{2,4}\d{3,5})\b", message)
    if match:
        return normalize_roll_no(match.group(1))
    return None


def extract_threshold(message: str) -> float:
    percent_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:%|percent|per\s*cent)", message, re.IGNORECASE)
    if percent_match:
        value = float(percent_match.group(1))
        if 0 <= value <= 100:
            return value
    bare_match = re.search(r"\b(?:below|under|less\s+than)\s+(\d+(?:\.\d+)?)\b", message, re.IGNORECASE)
    if bare_match:
        value = float(bare_match.group(1))
        if 0 <= value <= 100:
            return value
    return 75.0


def classify_intent(message: str) -> tuple[str, str | None, float]:
    text = message.strip()
    lower = text.lower()
    roll_no = extract_roll_no(text)
    threshold = extract_threshold(text)

    low_attendance = bool(
        re.search(
            r"\b(below|under|less\s+than|lower\s+than|shortage|low\s+attendance|defaulter|defaulters|at\s+risk)\b",
            lower,
        )
        and re.search(r"\b(attendance|percent|%|who|list|students|shortage|defaulter|defaulters)\b", lower)
    )

    if low_attendance and not roll_no:
        return "list_below_attendance", None, threshold

    has_attendance = bool(re.search(r"\b(attendance|present|absent|percentage)\b", lower))
    has_details = bool(
        re.search(
            r"\b(detail|details|mark|marks|score|scores|record|profile|info|information|result|results|about|subject|subjects|total)\b",
            lower,
        )
    )

    if roll_no and has_attendance and not has_details:
        return "get_attendance", roll_no, threshold

    if roll_no:
        return "get_student", roll_no, threshold

    if low_attendance:
        return "list_below_attendance", None, threshold

    if re.search(
        r"\b(how\s+many\s+students|total\s+students|class\s+average|average\s+marks|average\s+attendance|overview|summary|statistics|stats)\b",
        lower,
    ):
        return "dashboard_summary", None, threshold

    return "unsupported", None, threshold


def _ollama_configured() -> bool:
    return bool(os.getenv("OLLAMA_URL"))


def ask_agent(message: str, csv_path: str | Path | None = None) -> dict[str, Any]:
    """Route a natural-language question to verified CSV backend tools."""
    cleaned = str(message or "").strip()
    if not cleaned:
        return {
            "status": "unsupported",
            "answer": "Please enter a question about a student record, attendance percentage, or students below an attendance threshold.",
            "trace": {
                "intent": "empty_input",
                "tool_name": "none",
                "arguments": {},
                "result_status": "unsupported",
                "verified_from_csv": False,
                "engine": "ollama-hybrid" if _ollama_configured() else "rule-based-tool-agent",
            },
            "data": None,
            "suggestions": SUGGESTIONS,
        }

    intent, roll_no, threshold = classify_intent(cleaned)
    engine = "ollama-hybrid" if _ollama_configured() else "rule-based-tool-agent"

    try:
        if intent == "get_student" and roll_no:
            result = get_student(roll_no, csv_path)
            if result["status"] == "not_found":
                return {
                    "status": "not_found",
                    "answer": "Student record not found. Please check the roll number.",
                    "trace": {
                        "intent": intent,
                        "tool_name": "get_student",
                        "arguments": {"roll_no": roll_no},
                        "result_status": "not_found",
                        "verified_from_csv": True,
                        "engine": engine,
                    },
                    "data": None,
                    "suggestions": SUGGESTIONS,
                }
            student = result["student"]
            return {
                "status": "ok",
                "answer": (
                    f"Here are the complete CSV records for {student['student_name']} ({student['roll_no']}), "
                    f"{student['department']}, {student['semester']}. Total marks: {student['total_marks']}/500 "
                    f"({student['percentage_score']}%). Attendance: {student['attendance_percentage']}% "
                    f"({student['attendance_status']})."
                ),
                "trace": {
                    "intent": intent,
                    "tool_name": "get_student",
                    "arguments": {"roll_no": roll_no},
                    "result_status": "found",
                    "verified_from_csv": True,
                    "engine": engine,
                },
                "data": {"type": "student", "student": student},
            }

        if intent == "get_attendance" and roll_no:
            result = get_attendance(roll_no, csv_path)
            if result["status"] == "not_found":
                return {
                    "status": "not_found",
                    "answer": "Student record not found. Please check the roll number.",
                    "trace": {
                        "intent": intent,
                        "tool_name": "get_attendance",
                        "arguments": {"roll_no": roll_no},
                        "result_status": "not_found",
                        "verified_from_csv": True,
                        "engine": engine,
                    },
                    "data": None,
                    "suggestions": SUGGESTIONS,
                }
            status = result["attendance_status"]
            note = (
                "This is strictly below the 75% threshold."
                if status == "Below 75%"
                else "This equals 75% and is excluded from strictly below 75% lists."
                if status == "Exactly 75%"
                else "This meets and exceeds the 75% threshold."
            )
            return {
                "status": "ok",
                "answer": f"{result['student_name']} ({result['roll_no']}) has {result['attendance_percentage']}% attendance. {note}",
                "trace": {
                    "intent": intent,
                    "tool_name": "get_attendance",
                    "arguments": {"roll_no": roll_no},
                    "result_status": "found",
                    "verified_from_csv": True,
                    "engine": engine,
                },
                "data": {
                    "type": "attendance",
                    "roll_no": result["roll_no"],
                    "student_name": result["student_name"],
                    "department": result["department"],
                    "semester": result["semester"],
                    "attendance_percentage": result["attendance_percentage"],
                    "attendance_status": result["attendance_status"],
                    "total_marks": result["total_marks"],
                },
            }

        if intent == "list_below_attendance":
            result = list_below_attendance(threshold, csv_path)
            excluded = result["excluded_at_boundary"]
            excluded_note = ""
            if excluded:
                rolls = ", ".join(s["roll_no"] for s in excluded)
                verb = "is" if len(excluded) == 1 else "are"
                plural = "" if len(excluded) == 1 else "s"
                excluded_note = f" Note: {len(excluded)} student{plural} with exactly {threshold}% ({rolls}) {verb} excluded."

            return {
                "status": "ok",
                "answer": f"{result['message']}{excluded_note}",
                "trace": {
                    "intent": intent,
                    "tool_name": "list_below_attendance",
                    "arguments": {"percent": threshold},
                    "result_status": result["status"],
                    "verified_from_csv": True,
                    "engine": engine,
                },
                "data": {
                    "type": "below_attendance",
                    "threshold": threshold,
                    "students": result["students"],
                    "excluded_at_boundary": excluded,
                },
            }

        if intent == "dashboard_summary":
            dashboard = get_dashboard_summary(csv_path)
            summary = dashboard["summary"]
            return {
                "status": "ok",
                "answer": (
                    f"The sample CSV contains {summary['total_students']} students. "
                    f"Average marks: {summary['average_marks']}/500 ({summary['average_percentage']}%). "
                    f"Average attendance: {summary['average_attendance']}%. "
                    f"Students strictly below 75% attendance: {summary['below_75_count']} "
                    f"(with {summary['equal_75_count']} at exactly 75% and {summary['above_75_count']} above 75%)."
                ),
                "trace": {
                    "intent": intent,
                    "tool_name": "get_dashboard_stats",
                    "arguments": {},
                    "result_status": "ok",
                    "verified_from_csv": True,
                    "engine": engine,
                },
                "data": {"type": "summary", "summary": summary},
            }

        return {
            "status": "unsupported",
            "answer": (
                "I can only answer questions using the student CSV dataset. "
                'Try asking for a student\'s details (e.g., "Show details of DS101"), '
                'their attendance (e.g., "What is DS101 attendance?"), or students strictly below '
                'an attendance threshold (e.g., "Who is below 75% attendance, and what are their marks?").'
            ),
            "trace": {
                "intent": "unsupported",
                "tool_name": "none",
                "arguments": {},
                "result_status": "unsupported",
                "verified_from_csv": False,
                "engine": engine,
            },
            "data": None,
            "suggestions": SUGGESTIONS,
        }
    except DatasetError as exc:
        return {
            "status": "error",
            "answer": f"Unable to retrieve student records: {exc.message} No fabricated data has been returned.",
            "trace": {
                "intent": intent,
                "tool_name": intent if intent in ("get_student", "get_attendance", "list_below_attendance") else "none",
                "arguments": {"roll_no": roll_no} if roll_no else {"percent": threshold},
                "result_status": "error",
                "verified_from_csv": False,
                "engine": engine,
            },
            "data": None,
        }
