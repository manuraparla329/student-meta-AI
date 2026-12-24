"""FastAPI backend for StudentMate AI — Student Information Agent."""

from __future__ import annotations

import os
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .agent import ask_agent
from .tools import (
    DatasetError,
    get_attendance,
    get_dashboard_summary,
    get_student,
    list_below_attendance,
    load_students_df,
)

app = FastAPI(
    title="StudentMate AI — Student Information Agent",
    description="CSV-backed student information portal and tool-calling agent API.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatAskRequest(BaseModel):
    message: str


@app.get("/api/system/status")
def system_status():
    try:
        df = load_students_df()
        return {
            "status": "healthy",
            "service": "StudentMate AI",
            "data_source": "backend/data/students.csv",
            "csv_available": True,
            "csv_error": None,
            "record_count": int(len(df)),
            "is_sample_data": True,
            "agent_mode": "Ollama-ready hybrid agent" if os.getenv("OLLAMA_URL") else "Local rule-based tool agent",
            "ollama_configured": bool(os.getenv("OLLAMA_URL")),
            "tools": ["get_student", "get_attendance", "list_below_attendance"],
        }
    except DatasetError as exc:
        raise HTTPException(status_code=503, detail={"status": "error", "code": exc.code, "message": exc.message})


@app.get("/api/dashboard")
def dashboard():
    try:
        return get_dashboard_summary()
    except DatasetError as exc:
        raise HTTPException(status_code=503, detail={"status": "error", "code": exc.code, "message": exc.message})


@app.get("/api/students")
def list_students(
    search: str = Query(default="", description="Filter by roll number or student name"),
    sort_by: Literal["roll_no", "student_name", "total_marks", "attendance_percentage"] = Query(default="roll_no"),
    order: Literal["asc", "desc"] = Query(default="asc"),
):
    try:
        df = load_students_df()
        if search.strip():
            term = search.strip().lower()
            mask = (
                df["roll_no"].str.lower().str.contains(term, regex=False)
                | df["student_name"].str.lower().str.contains(term, regex=False)
            )
            df = df.loc[mask]

        df = df.sort_values(sort_by, ascending=(order == "asc"))
        students = df.to_dict(orient="records")
        return {
            "status": "ok",
            "is_sample_data": True,
            "count": len(students),
            "students": students,
        }
    except DatasetError as exc:
        raise HTTPException(status_code=503, detail={"status": "error", "code": exc.code, "message": exc.message})


@app.get("/api/students/below-attendance")
def students_below_attendance(
    percent: float = Query(default=75.0, ge=0.0, le=100.0, description="Strict upper bound threshold"),
):
    try:
        return list_below_attendance(percent)
    except DatasetError as exc:
        raise HTTPException(status_code=503, detail={"status": "error", "code": exc.code, "message": exc.message})


@app.get("/api/students/{roll_no}/attendance")
def student_attendance(roll_no: str):
    try:
        result = get_attendance(roll_no)
        if result["status"] == "not_found":
            raise HTTPException(status_code=404, detail=result)
        return result
    except DatasetError as exc:
        raise HTTPException(status_code=503, detail={"status": "error", "code": exc.code, "message": exc.message})


@app.get("/api/students/{roll_no}")
def student_detail(roll_no: str):
    try:
        result = get_student(roll_no)
        if result["status"] == "not_found":
            raise HTTPException(status_code=404, detail=result)
        return result
    except DatasetError as exc:
        raise HTTPException(status_code=503, detail={"status": "error", "code": exc.code, "message": exc.message})


@app.post("/api/chat/ask")
def chat_ask(payload: ChatAskRequest):
    try:
        return ask_agent(payload.message)
    except DatasetError as exc:
        raise HTTPException(status_code=503, detail={"status": "error", "code": exc.code, "message": exc.message})
