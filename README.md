# InstaFlow AI

A full-stack Instagram marketing workspace built with React, FastAPI, SQLAlchemy, and PostgreSQL.

## Features

- Responsive public landing page with persisted light/dark theme, cursor spotlight, and interactive motion-driven visuals
- JWT authentication and user-owned data
- Demo/real integration boundary for Instagram and Gemini
- Executive dashboard and engagement charts
- Content Studio with caption alternatives, selectable AI hashtags, and post CRUD
- Content calendar with daily scheduled/published post previews
- Customer inbox and lead CRM
- Demo workspace seeded with 12 customer conversations, leads, and sample comments
- Gemini, Groq, OpenRouter, and Together AI generation with automatic provider fallback
- Sentiment-based comment triage, reply drafts, and management review queue
- Business-aware AI assistant and caption/hashtag quality checks
- Interactive reports, charts, and CSV export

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

The backend reads AI credentials from the project-root `.env` file. Set any of `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, or `TOGETHER_API_KEY`. Configured providers are tried in that order, so a failed provider automatically falls through to the next configured one. Set the corresponding `*_MODEL` variable to override a provider's default model. If none are configured, or all configured providers fail, clearly labeled local demo guidance is used. Never commit `.env`.

For local, unauthenticated demo access, set `DEMO_ACCESS_ENABLED=true` in the project-root `.env` and restart the backend. Requests without a JWT then use one shared demo workspace; anyone who can reach that backend can view and change its sample data. Keep this disabled on public or production deployments.

PostgreSQL example:

```text
DATABASE_URL=postgresql://postgres:password@localhost:5432/instaflow
```

SQLAlchemy creates tables automatically on startup. A migration tool such as Alembic can be introduced before production use.

API documentation is available at `http://localhost:8000/docs`.

## Frontend setup

The Vite frontend uses Tailwind CSS through its Vite plugin and Framer Motion for the interactive landing page. Both are declared in `frontend/package.json` and installed with `npm install`.

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## External integrations

- The frontend opens directly to the workspace; app-level login and signup pages are not included. Meta/Instagram OAuth is not implemented yet. Without demo access enabled, API endpoints still require a backend JWT session.
- Leave AI provider keys empty for local demo AI responses.
- Leave Meta credentials empty to keep the workspace in Demo Mode.
- Meta access tokens must be stored server-side and are never exposed by the frontend.
- Comment triage and reply approval are demo records only; replies are not sent to Instagram. Publishing and live Instagram messaging require official Meta credentials and supported permissions.
