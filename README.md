# BriefReady — Dynamic Agentic AI Requirement Analysis Platform

BriefReady helps freelancers, developers, and small software teams turn unclear client requests into structured, evidence-verified project requirements before starting development.

Every statistic, project entry, brief, deliverable, clarification question, and activity entry is backed by MongoDB and real user input. AI outputs are generated strictly through a **LangGraph** multi-agent pipeline calling the **Google Gemini API**, validated with **Pydantic**, and verified programmatically and semantically against verbatim quotes from the client's original request.

---

## Architecture Overview

### Multi-Agent Pipeline (LangGraph)

1. **Agent 1 — Requirement Extraction Agent** (`backend/app/agents/extraction_agent.py`)
   Extracts only requirements explicitly stated in the original client request, along with exact verbatim supporting quotes and sentence references.
2. **Agent 2 — Ambiguity Detection Agent** (`backend/app/agents/ambiguity_agent.py`)
   Runs **in parallel** with Agent 1 to identify vague terminology, ambiguous statements, conflicting requirements, unclear deadlines/expectations, and project-specific missing decisions.
3. **Agent 3 — Evidence Verification Agent** (`backend/app/agents/verification_agent.py`)
   Runs two layers of verification:
   - **Programmatic checks**: verbatim quote matching (whitespace/quote normalized), sentence reference derivation, and numeric/date token verification to prevent hallucinated numbers or dates.
   - **Semantic entailment verification (Gemini)**: verifies that each quote genuinely supports the requirement claim rather than merely mentioning a related topic. Unsupported items are rejected; vague or overreaching items are demoted to Unclear Requirements. Triggers controlled retries back to Agent 1 (up to `MAX_VERIFICATION_RETRIES`) when fixable issues are detected.
4. **Agent 4 — Brief Generation Agent** (`backend/app/agents/brief_agent.py`)
   Produces a structured project brief (objective, verified confirmed requirements, scope, known constraints, unresolved decisions) and a deliverables checklist linked strictly to verified confirmed requirements.
5. **Agent 5 — Clarification Agent** (`backend/app/agents/clarification_agent.py`)
   Generates concise, non-redundant client clarification questions classified as **Blocker**, **Important**, or **Later**.

### Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS v4, React Router, Axios, Lucide React
- **Backend**: Python, FastAPI, Uvicorn, Pydantic v2, PyJWT, stdlib `scrypt` password hashing
- **AI Orchestration**: LangGraph, Google GenAI SDK (`google-genai`)
- **Database**: MongoDB via PyMongo (`users`, `projects`, `questions`, `activities` collections)

---

## Project Structure

```text
htf/
├── backend/
│   ├── app/
│   │   ├── agents/          # LangGraph state, 5 agents, and compiled workflow
│   │   ├── core/            # Auth dependencies, scrypt hashing, JWT, exceptions
│   │   ├── models/          # Pydantic API & agent structured output schemas
│   │   ├── routes/          # FastAPI routers (auth, dashboard, projects, questions, settings, health)
│   │   ├── services/        # Business logic & MongoDB persistence + Gemini client
│   │   ├── config.py
│   │   ├── database.py
│   │   └── main.py
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/             # Axios client & modular API helpers
│   │   ├── components/      # Shared UI & analysis section components
│   │   ├── context/         # AuthContext
│   │   ├── pages/           # Login, Register, Dashboard, Create, History, Detail, Settings
│   │   ├── utils/           # Date & label formatters
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Prerequisites

- **Python 3.11+** (tested with Python 3.14)
- **Node.js 20+** and **npm**
- **MongoDB** running locally (e.g., `mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI
- **Google Gemini API Key** (from Google AI Studio)

---

## Database Setup

### Option A: Local MongoDB (Windows)
If MongoDB Server is installed (for example `C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe`):
1. Ensure the MongoDB Windows service is running, or start it manually with a data directory:
   ```powershell
   mkdir C:\data\db -Force
   "C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe" --dbpath C:\data\db --bind_ip 127.0.0.1 --port 27017
   ```
2. Default connection string: `mongodb://127.0.0.1:27017`, database name: `briefready`.

Indexes and collections (`users`, `projects`, `questions`, `activities`) are created automatically when the FastAPI server connects.

### Option B: MongoDB Atlas
Set `MONGODB_URI` in `backend/.env` to your Atlas connection string.

---

## Backend Setup & Run

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and fill in:
- `MONGODB_URI` (defaults to `mongodb://127.0.0.1:27017`)
- `GEMINI_API_KEY` (required for running AI analysis; kept strictly server-side)
- `GEMINI_MODEL` (defaults to `gemini-2.5-flash`)
- `JWT_SECRET_KEY` (set to a long random secret string)

Start the FastAPI backend:

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Health endpoint: `http://127.0.0.1:8000/api/health`

---

## Frontend Setup & Run

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`. In development, Vite proxies `/api` requests directly to `http://127.0.0.1:8000`.

To build for production:

```powershell
npm run build
npm run preview
```

---

## Data Integrity Guarantees

- **Original client request preservation**: `originalRequest` is stored verbatim and never overwritten during AI analysis or project edits.
- **Snapshot separation**: Every successful analysis stores an immutable `originalAnalysisSnapshot`. When users edit the project brief, `userEdited: true` is recorded and users can toggle between the edited brief and the original AI snapshot.
- **Question safety**: Unanswered clarification questions are never automatically promoted to confirmed requirements. Reanalysing a project preserves user-added and already-answered questions.
- **Fail-closed verification**: If Gemini API fails, returns malformed JSON, or is unconfigured, the backend returns `analysisStatus: "failed"` with a clear error message and retry option—never fabricated results.
- **User isolation**: All project, question, dashboard, and activity queries are strictly scoped to the authenticated user's `userId`.
