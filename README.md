# DBArchitect AI

**Turn plain-English product requirements into production-ready database architectures, interactive ER diagrams, and multi-dialect SQL DDL in seconds.**

DBArchitect AI is an enterprise-grade SaaS platform powered by a **Multi-Agent LangGraph Workflow**. Instead of relying on a single monolithic prompt, DBArchitect decomposes complex application descriptions into bounded domain tasks, dispatches specialized Domain Architect Agents in parallel, and synthesizes normalized, validated schemas ready for immediate deployment.

---

## Key Capabilities

- **Multi-Agent Query Decomposition**:
  - **Query Decomposer Agent** partitions natural-language requirements into disjoint bounded contexts (e.g., *Identity & Access*, *Catalog & Inventory*, *Orders & Payments*, *Audit & Notifications*).
  - **Parallel Domain Architect Agents** design 3NF tables, columns, primary keys, indexes, check constraints, and intra-domain foreign keys concurrently.
  - **Integration & Optimization Agent** synthesizes cross-domain foreign keys, relationships (`1:1`, `1:N`, `N:M`), views, triggers, functions, and stored procedures.
  - **Validation & QA Agent** normalizes dialect types, auto-indexes foreign keys, and verifies referential integrity before compiling.
- **Interactive Agent Pipeline Inspector**: Inspect every decomposed subtask, assigned agent role, execution time, and output summary directly inside the workspace.
- **Multi-Dialect SQL Compilation**: Generate and export production SQL DDL for **PostgreSQL**, **MySQL**, **SQLite**, and **SQL Server**.
- **Visual ER Diagram Studio**: Interactive, zoomable, and pannable **Mermaid.js** ER diagrams with live updates and one-click `.svg` / `.mmd` export.
- **Table & Relationship Inspectors**: Click any entity to inspect PK/FK/UK columns and indexes, add or remove tables and columns, or adjust relationship cardinalities.
- **Iterative AI Refinement**: Switch between **New** and **Refine** modes in the workspace to evolve existing schemas with natural-language instructions.
- **Day & Night Workspace Themes**: Persistent Light and Dark modes across the landing showcase, authentication flow, studio workspace, SQL editor, and Mermaid diagrams.
- **Schema History & Multi-Format Export**: Save generated architectures per workspace user and export `.sql`, `.mmd`, or `.json` Intermediate Representation (IR) files.

---

## Architecture Overview

```
User Prompt
    │
    ▼
┌──────────────────────────┐
│ Query Decomposer Agent   │  Breaks prompt into bounded domain tasks
└────────────┬─────────────┘
             │ (parallel fan-out)
   ┌─────────┼─────────┐
   ▼         ▼         ▼
[Domain]  [Domain]  [Domain]   Specialized Domain Architect Agents
   └─────────┼─────────┘
             ▼
┌──────────────────────────┐
│ Integration & DDL Agent  │  Cross-domain FKs, relationships, views, triggers
└────────────┬─────────────┘
             ▼
┌──────────────────────────┐
│ Validation & QA Agent    │  Type normalization, FK indexing, 3NF checks
└────────────┬─────────────┘
             ▼
  Interactive ER Diagram + Multi-Dialect SQL DDL
```

### Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, Mermaid.js, Prism.js
- **Backend**: Python, FastAPI, SQLAlchemy 2, Pydantic v2, LangGraph, LangChain (Groq, Google Gemini, OpenRouter / OpenAI)
- **Database**: PostgreSQL (production) / SQLite (local development fallback)
- **Quality & Automation**: `pytest`, `vitest`, `eslint`, Docker, and GitHub Actions CI/CD

---

## Local Development

### Prerequisites

- **Node.js** 20+
- **Python** 3.11+ (3.9+ supported locally)
- **PostgreSQL** (optional — falls back to local SQLite when `DATABASE_URL` is omitted)
- **LLM API Key** (optional — `GROQ_API_KEY`, `GEMINI_API_KEY`, or `OPENAI_API_KEY`; runs in deterministic multi-agent fallback mode if unconfigured)

### 1. Backend Setup

```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env
# Configure DATABASE_URL, CORS_ORIGINS, and an LLM API key in backend/.env

python main.py
```

The API server runs at `http://localhost:8000` (health check at `/health`, interactive OpenAPI docs at `/docs`).

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
# Set VITE_API_URL=http://localhost:8000

npm run dev
```

The web studio runs at `http://localhost:5173`.

---

## Testing & Quality Checks

### Backend (`pytest`)

```bash
cd backend
pytest -v
```

### Frontend (`vitest`, `eslint`, `vite build`)

```bash
cd frontend
npm test
npm run lint
npm run build
```

---

## Self-Hosting & Deployment

- **Backend Container**: Build and run [`backend/Dockerfile`](backend/Dockerfile) or deploy via [`render.yaml`](render.yaml) with `DATABASE_URL`, `CORS_ORIGINS`, `CORS_ORIGIN_REGEX`, and your chosen LLM provider key.
- **Frontend Static SPA**: Build `frontend/` (`npm run build`) and deploy `dist/` using [`frontend/vercel.json`](frontend/vercel.json) with `VITE_API_URL` pointing to your backend API origin.
- **Database**: Point `DATABASE_URL` to any PostgreSQL 15+ instance; tables are initialized automatically on application startup.

---

## License

MIT License — see [`LICENSE`](LICENSE) for details.
