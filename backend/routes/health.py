"""Health check and service metadata routes."""

from fastapi import APIRouter

from core.database import check_db_connection
from services.ai_service import ai_service

router = APIRouter(tags=["health"])


@router.get("/")
async def root():
    return {
        "service": "Database Architecture Designer Agent",
        "version": "2.0.0",
        "health": "/health",
        "docs": "/docs",
    }


@router.get("/health")
@router.get("/api/health")
async def health_check():
    provider = "mock"
    if ai_service.graph:
        try:
            llm_class = ai_service.llm.__class__.__name__
            provider = f"langgraph ({llm_class})"
        except Exception:
            provider = "langgraph"
    db_ok = check_db_connection()
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "disconnected",
        "version": "2.0.0",
        "ai_provider": provider,
        "pipeline": (
            "multi-agent (decompose -> domain architects -> relationships -> validate)"
            if ai_service.graph
            else "multi-agent (deterministic)"
        ),
    }
