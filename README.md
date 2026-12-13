# Database Architect Agent

An AI-powered system that designs complete, production-ready database architectures from natural language descriptions. Powered by a multi-step **LangGraph** pipeline, it generates structured schemas, interactive **Mermaid.js** ER diagrams, and dialect-specific SQL DDL across **PostgreSQL**, **MySQL**, **SQLite**, and **SQL Server**.

## Features

- **Multi-Agent LangGraph Pipeline**: Breaks prompts into bounded-context domain tasks (`Query Decomposer Agent`), dispatches specialized `Domain Architect Agents` in parallel, synthesizes cross-domain relationships/views/triggers, and runs automated validation/repair (`SchemaValidator`) — with a deterministic multi-agent fallback when no LLM key is set.
- **Agent Pipeline Inspector**: Inspect each agent's assigned domain task, role, execution duration, subtasks, and output summary.
- **Day & Night Theme**: Persistent light/dark mode switch across the Landing Page, Login, Studio Workspace, and Mermaid ER diagrams.
- **Interactive AI Refinement**: Toggle between **New** and **Refine** modes in the prompt workspace to iteratively modify an active schema.
- **Multi-Dialect SQL Compiler**: Real-time DDL compilation for **PostgreSQL**, **MySQL**, **SQLite**, and **SQL Server** with syntax highlighting, copy, and download.
- **Interactive ER Diagram & Inspectors**:
  - Zoomable/pannable **Mermaid.js** ER diagram with SVG and `.mmd` export.
  - **Table Inspector** drawer to inspect PK/FK/UK/indexes and add/remove tables and columns.
  - **Relationships** panel to inspect, create, delete, and adjust relationship cardinalities (`1:1`, `1:N`, `N:M`).
  - Live table/column search, saved schema **History** modal (backed by PostgreSQL), and backend health status in **Settings**.
- **Export Options**: Download `.sql`, `.mmd`, or `.json` IR schema files.

## Architecture

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Zustand + Mermaid.js + Prism.js
- **Backend**: Python FastAPI + SQLAlchemy 2 + Pydantic v2 + LangGraph + LangChain (Groq / Google Gemini / OpenRouter / OpenAI)
- **Database**: Neon Serverless PostgreSQL (or SQLite locally if `DATABASE_URL` is omitted)
- **CI/CD**: GitHub Actions ([`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml)) running `pytest`, `vitest`, `eslint`, and `vite build`, plus automated Vercel & Render deployment triggers on `main`

## Local Development

### Prerequisites

- Node.js 20+
- Python 3.11+ (3.9+ supported locally)
- PostgreSQL (Neon) or local SQLite (automatic fallback)
- Optional LLM API key (`GROQ_API_KEY`, `GEMINI_API_KEY`, or `OPENAI_API_KEY` for OpenRouter/OpenAI)

### 1. Backend Setup

```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate

pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env
# Edit backend/.env with your DATABASE_URL and LLM API key (optional)

python main.py
```

The API runs at `http://localhost:8000` (health check at `http://localhost:8000/health`).

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
# VITE_API_URL=http://localhost:8000

npm run dev
```

The app runs at `http://localhost:5173`.

## Running Tests & Checks

### Backend (`pytest`)

```bash
cd backend
pytest -v
```

### Frontend (`vitest`, `eslint`, `tsc` + `vite build`)

```bash
cd frontend
npm test
npm run lint
npm run build
```

## Deployment (Vercel + Render + Neon)

1. **Neon PostgreSQL**: Create a Neon project and copy its pooled `DATABASE_URL` (`postgresql://...?sslmode=require`). Tables are initialized automatically on FastAPI startup via `init_db()`.
2. **Render (Backend)**: Deploy using [`render.yaml`](render.yaml) and [`backend/Dockerfile`](backend/Dockerfile) with `rootDir: backend` and `healthCheckPath: /health`. Configure:
   - `DATABASE_URL`
   - `CORS_ORIGINS` (comma-separated frontend URLs) and/or `CORS_ORIGIN_REGEX` (default `https://.*\.vercel\.app`)
   - One of `GROQ_API_KEY`, `GEMINI_API_KEY`, or `OPENAI_API_KEY` (plus optional `GROQ_MODEL`, `GEMINI_MODEL`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL`)
3. **Vercel (Frontend)**: Deploy `frontend/` using [`frontend/vercel.json`](frontend/vercel.json) (Vite SPA rewrites) and set `VITE_API_URL` to your Render service URL.
4. **GitHub Actions CI/CD**: Add `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, and `RENDER_DEPLOY_HOOK_URL` to repository secrets to enable automated deployments on push to `main`.

## License

MIT License
