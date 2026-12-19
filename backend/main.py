"""
FastAPI Application Entry Point.

Backend layout:
  prompts/   — LLM prompt templates
  agents/    — Multi-agent LangGraph pipeline & workers
  routes/    — HTTP endpoint routers (health, schemas, customers)
  services/  — Business logic, schema validation, AI & DB facades
  core/      — Database engine, ORM models, and Pydantic models
"""

import os
from contextlib import asynccontextmanager
from typing import List

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from core.database import close_db, init_db
from routes import customers_router, health_router, schemas_router


# ==================== Lifespan ====================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: startup and shutdown."""
    init_db()
    print("✓ Database initialized successfully!")
    yield
    close_db()
    print("✓ Database connection closed.")


def _get_cors_origins() -> List[str]:
    default_origins = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ]
    env_origins = os.getenv("CORS_ORIGINS", "")
    if not env_origins.strip():
        return default_origins
    parsed = [o.strip().rstrip("/") for o in env_origins.split(",") if o.strip()]
    return list(dict.fromkeys(default_origins + parsed))


app = FastAPI(
    title="Database Architecture Designer Agent",
    description="AI-powered database schema generation with LangGraph pipeline",
    version="2.0.0",
    lifespan=lifespan,
)

# Configure CORS
cors_origin_regex = os.getenv("CORS_ORIGIN_REGEX", r"https://.*\.vercel\.app")
app.add_middleware(
    CORSMiddleware,
    allow_origins=_get_cors_origins(),
    allow_origin_regex=cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(health_router)
app.include_router(schemas_router)
app.include_router(customers_router)


if __name__ == "__main__":
    port = int(os.getenv("PORT", os.getenv("SERVER_PORT", "8000")))
    debug = os.getenv("DEBUG", "false").lower() == "true"
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=debug)
