"""FastAPI route modules."""

from routes.customers import router as customers_router
from routes.health import router as health_router
from routes.schemas import router as schemas_router

__all__ = ["health_router", "schemas_router", "customers_router"]
