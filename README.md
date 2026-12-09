# InstaFlow AI

A full-stack Instagram marketing workspace built with React, FastAPI, SQLAlchemy, and PostgreSQL.

## Features

- JWT authentication and user-owned data
- Demo/real integration boundary for Instagram and Gemini
- Executive dashboard and engagement charts
- Content Studio with caption alternatives, selectable AI hashtags, and post CRUD
- Content calendar with daily scheduled/published post previews
- Customer inbox and lead CRM
- Gemini/Groq content generation with automatic provider fallback
- Automation rule management
- Reports and CSV export

## Project structure

```text
backend/
  app/
    ai/
    main.py
    config.py
    database.py
    auth.py
    models.py
    schemas.py
frontend/
  src/
    components/
    pages/
    layouts/
    services/
    App.jsx
```

## Backend setup

The backend runs with SQLite by default for local development. For PostgreSQL, set `DATABASE_URL` before starting it.

```powershell
cd backend
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
if (!(Test-Path ..\.env)) { Copy-Item ..\.env.example ..\.env }
uvicorn app.main:app --reload --port 8000
```

The backend reads AI credentials from the project-root `.env` file. Set `GEMINI_API_KEY` and/or `GROQ_API_KEY`; Gemini is tried first and Groq is used if Gemini fails. If only Groq is configured, it is used directly. Model names can be changed with `GEMINI_MODEL` and `GROQ_MODEL`. If both configured providers fail, the API returns HTTP 503 rather than silently presenting a demo response. Never commit `.env`.

PostgreSQL example:

```text
DATABASE_URL=postgresql://postgres:password@localhost:5432/instaflow
```

SQLAlchemy creates tables automatically on startup. A migration tool such as Alembic can be introduced before production use.

API documentation is available at `http://localhost:8000/docs`.

## Frontend setup

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## External integrations

- Leave both `GEMINI_API_KEY` and `GROQ_API_KEY` empty for clearly labeled demo AI responses.
- Leave Meta credentials empty to keep the workspace in Demo Mode.
- Meta access tokens must be stored server-side and are never exposed by the frontend.
- Publishing and live Instagram messaging are not simulated as successful; real calls require official Meta credentials and supported permissions.
