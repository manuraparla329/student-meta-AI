# StudentMate AI — Student Information Agent

A responsive Student Information Portal backed by a CSV dataset of 20 sample student records (`DS101`–`DS120`), interactive Chart.js analytics, strict attendance reporting, and a tool-calling assistant that never invents student data.

> **Sample Data Notice**: All student names, marks, and attendance percentages in `backend/data/students.csv` are fictional sample records created for demonstration and testing only.

## Project Structure

- `backend/data/students.csv` — 20 verified sample records (`DS101`–`DS120`), including students below 75%, equal to 75% (`DS105`, `DS114`), and above 75%.
- `backend/tools.py` — Pandas-backed tools: `get_student(roll_no)`, `get_attendance(roll_no)`, `list_below_attendance(percent)`.
- `backend/agent.py` — Intent classifier and deterministic tool router (no external API keys required; optional `OLLAMA_URL` support).
- `backend/app.py` — FastAPI server exposing all `/api/*` endpoints.
- `backend/tests/` — Unit tests for tools and agent routing.
- `server.ts`, `server/tools.ts`, `server/agent.ts` — Live full-stack Node/Express + Vite server sharing `backend/data/students.csv` on port 3000.
- `src/` — Responsive green-and-white React + TypeScript + Chart.js dashboard (`Dashboard`, `Student Records`, `AI Assistant`, `Attendance Report`).

## Running the Python FastAPI Backend

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.app:app --reload --port 8000
```

Run the unit tests:

```bash
pytest backend/tests
```

## API Endpoints

- `GET /api/dashboard`
- `GET /api/students`
- `GET /api/students/{roll_no}`
- `GET /api/students/{roll_no}/attendance`
- `GET /api/students/below-attendance?percent=75`
- `POST /api/chat/ask`
- `GET /api/system/status`
