"""Backend CSV data tools for StudentMate AI using Pandas."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

import pandas as pd

REQUIRED_COLUMNS = [
    "roll_no",
    "student_name",
    "department",
    "semester",
    "subject_1_marks",
    "subject_2_marks",
    "subject_3_marks",
    "subject_4_marks",
    "subject_5_marks",
    "total_marks",
    "attendance_percentage",
]

SUBJECT_LABELS = {
    "subject_1_marks": "Data Structures",
    "subject_2_marks": "Machine Learning",
    "subject_3_marks": "Database Systems",
    "subject_4_marks": "Statistics",
    "subject_5_marks": "Python Programming",
}

DEFAULT_CSV_PATH = Path(__file__).resolve().parent / "data" / "students.csv"
ROLL_PATTERN = re.compile(r"^[A-Z]{2,5}\d{2,6}$")


class DatasetError(Exception):
    """Raised when the CSV dataset is missing, empty, or corrupted."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def resolve_csv_path(csv_path: str | Path | None = None) -> Path:
    if csv_path is not None:
        return Path(csv_path)
    env_path = os.getenv("STUDENTS_CSV_PATH")
    if env_path:
        return Path(env_path)
    return DEFAULT_CSV_PATH


def normalize_roll_no(roll_no: str) -> str:
    return str(roll_no or "").strip().upper()


def is_valid_roll_no(roll_no: str) -> bool:
    return bool(ROLL_PATTERN.match(normalize_roll_no(roll_no)))


def attendance_status(percent: float) -> str:
    if percent < 75.0:
        return "Below 75%"
    if percent == 75.0:
        return "Exactly 75%"
    return "Above 75%"


def load_students_df(csv_path: str | Path | None = None) -> pd.DataFrame:
    """Load and strictly validate students.csv into a Pandas DataFrame."""
    path = resolve_csv_path(csv_path)
    if not path.exists():
        raise DatasetError("csv_missing", "Student data file (students.csv) is unavailable.")

    if path.stat().st_size == 0:
        raise DatasetError("csv_empty", "The student CSV file is empty.")

    try:
        df = pd.read_csv(path)
    except pd.errors.EmptyDataError as exc:
        raise DatasetError("csv_empty", "The student CSV file is empty.") from exc
    except Exception as exc:
        raise DatasetError("csv_corrupted", "The student CSV file could not be parsed.") from exc

    df.columns = [str(col).strip().lower() for col in df.columns]
    missing_cols = [col for col in REQUIRED_COLUMNS if col not in df.columns]
    if missing_cols:
        raise DatasetError(
            "csv_corrupted",
            f"The student CSV file is missing required columns: {', '.join(missing_cols)}.",
        )

    if df.empty:
        raise DatasetError("csv_empty", "The student CSV file contains headers but no student records.")

    df["roll_no"] = df["roll_no"].astype(str).str.strip().str.upper()
    if (df["roll_no"] == "").any() or df["roll_no"].isna().any():
        raise DatasetError("csv_corrupted", "One or more rows are missing a roll_no.")
    if df["roll_no"].duplicated().any():
        dupes = df.loc[df["roll_no"].duplicated(), "roll_no"].tolist()
        raise DatasetError("csv_corrupted", f"Duplicate roll numbers found: {', '.join(dupes)}.")

    subject_cols = [
        "subject_1_marks",
        "subject_2_marks",
        "subject_3_marks",
        "subject_4_marks",
        "subject_5_marks",
    ]
    for col in subject_cols + ["total_marks", "attendance_percentage"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
        if df[col].isna().any():
            raise DatasetError("csv_corrupted", f"Column '{col}' contains non-numeric or missing values.")

    for col in subject_cols + ["attendance_percentage"]:
        if ((df[col] < 0) | (df[col] > 100)).any():
            raise DatasetError("csv_corrupted", f"Column '{col}' must be between 0 and 100.")

    computed_total = df[subject_cols].sum(axis=1)
    if (computed_total - df["total_marks"]).abs().gt(0.01).any():
        raise DatasetError("csv_corrupted", "One or more rows have mismatched total_marks.")

    df["total_marks"] = computed_total.round(2)
    df["percentage_score"] = (df["total_marks"] / 5.0).round(1)
    df["attendance_status"] = df["attendance_percentage"].apply(attendance_status)
    return df


def _row_to_student_dict(row: pd.Series) -> dict[str, Any]:
    return {
        "roll_no": str(row["roll_no"]),
        "student_name": str(row["student_name"]),
        "department": str(row["department"]),
        "semester": str(row["semester"]),
        "subject_1_marks": float(row["subject_1_marks"]),
        "subject_2_marks": float(row["subject_2_marks"]),
        "subject_3_marks": float(row["subject_3_marks"]),
        "subject_4_marks": float(row["subject_4_marks"]),
        "subject_5_marks": float(row["subject_5_marks"]),
        "total_marks": float(row["total_marks"]),
        "attendance_percentage": float(row["attendance_percentage"]),
        "percentage_score": float(row["percentage_score"]),
        "attendance_status": str(row["attendance_status"]),
    }


def get_student(roll_no: str, csv_path: str | Path | None = None) -> dict[str, Any]:
    """Tool 1: Search for a student by roll number and return full details and marks."""
    normalized = normalize_roll_no(roll_no)
    if not normalized or not is_valid_roll_no(normalized):
        return {"status": "not_found", "message": "Student record not found."}

    df = load_students_df(csv_path)
    match = df.loc[df["roll_no"] == normalized]
    if match.empty:
        return {"status": "not_found", "message": "Student record not found."}

    return {"status": "found", "student": _row_to_student_dict(match.iloc[0])}


def get_attendance(roll_no: str, csv_path: str | Path | None = None) -> dict[str, Any]:
    """Tool 2: Retrieve attendance percentage for a specified student roll number."""
    normalized = normalize_roll_no(roll_no)
    if not normalized or not is_valid_roll_no(normalized):
        return {"status": "not_found", "message": "Student record not found."}

    df = load_students_df(csv_path)
    match = df.loc[df["roll_no"] == normalized]
    if match.empty:
        return {"status": "not_found", "message": "Student record not found."}

    row = match.iloc[0]
    return {
        "status": "found",
        "roll_no": str(row["roll_no"]),
        "student_name": str(row["student_name"]),
        "department": str(row["department"]),
        "semester": str(row["semester"]),
        "attendance_percentage": float(row["attendance_percentage"]),
        "attendance_status": str(row["attendance_status"]),
        "total_marks": float(row["total_marks"]),
    }


def list_below_attendance(percent: float, csv_path: str | Path | None = None) -> dict[str, Any]:
    """Tool 3: Find all students strictly below the given attendance percentage."""
    if not isinstance(percent, (int, float)) or percent < 0 or percent > 100:
        raise ValueError("Attendance percentage threshold must be between 0 and 100.")

    df = load_students_df(csv_path)
    below_df = df.loc[df["attendance_percentage"] < percent].sort_values("attendance_percentage", ascending=True)
    exact_df = df.loc[df["attendance_percentage"] == percent].sort_values("roll_no", ascending=True)

    students = [
        {
            "roll_no": str(row["roll_no"]),
            "student_name": str(row["student_name"]),
            "department": str(row["department"]),
            "semester": str(row["semester"]),
            "attendance_percentage": float(row["attendance_percentage"]),
            "total_marks": float(row["total_marks"]),
            "percentage_score": float(row["percentage_score"]),
            "deficit_percentage": round(float(percent) - float(row["attendance_percentage"]), 1),
        }
        for _, row in below_df.iterrows()
    ]

    excluded = [
        {
            "roll_no": str(row["roll_no"]),
            "student_name": str(row["student_name"]),
            "department": str(row["department"]),
            "semester": str(row["semester"]),
            "attendance_percentage": float(row["attendance_percentage"]),
            "total_marks": float(row["total_marks"]),
            "percentage_score": float(row["percentage_score"]),
            "deficit_percentage": 0.0,
        }
        for _, row in exact_df.iterrows()
    ]

    if not students:
        return {
            "status": "empty",
            "threshold": float(percent),
            "comparison": "strictly_less_than",
            "count": 0,
            "message": f"No students have attendance strictly below {percent}%.",
            "students": [],
            "excluded_at_boundary": excluded,
        }

    plural = "" if len(students) == 1 else "s"
    return {
        "status": "ok",
        "threshold": float(percent),
        "comparison": "strictly_less_than",
        "count": len(students),
        "message": f"Found {len(students)} student{plural} with attendance strictly below {percent}%.",
        "students": students,
        "excluded_at_boundary": excluded,
    }


def get_dashboard_summary(csv_path: str | Path | None = None) -> dict[str, Any]:
    """Compute live dashboard KPIs and chart series from students.csv."""
    df = load_students_df(csv_path)
    total_students = int(len(df))
    avg_marks = round(float(df["total_marks"].mean()), 1)
    avg_percentage = round(avg_marks / 5.0, 1)
    avg_attendance = round(float(df["attendance_percentage"].mean()), 1)
    below_75 = int((df["attendance_percentage"] < 75.0).sum())
    equal_75 = int((df["attendance_percentage"] == 75.0).sum())
    above_75 = int((df["attendance_percentage"] > 75.0).sum())

    subject_averages = [
        {
            "key": key,
            "label": label,
            "average": round(float(df[key].mean()), 1),
        }
        for key, label in SUBJECT_LABELS.items()
    ]

    records = [_row_to_student_dict(row) for _, row in df.iterrows()]
    recent = list(reversed(records[-6:]))

    return {
        "status": "ok",
        "is_sample_data": True,
        "data_notice": "Sample dataset for demonstration purposes only — not real student records.",
        "summary": {
            "total_students": total_students,
            "average_marks": avg_marks,
            "average_percentage": avg_percentage,
            "average_attendance": avg_attendance,
            "below_75_count": below_75,
            "equal_75_count": equal_75,
            "above_75_count": above_75,
        },
        "subject_averages": subject_averages,
        "students": records,
        "recent_students": recent,
    }
