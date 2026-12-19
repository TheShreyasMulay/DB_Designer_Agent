"""Schema generation, refinement, and saved schema CRUD routes."""

from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session

from core.database import get_db
from core.models import GenerateSchemaRequest, GenerateSchemaResponse, RefineSchemaRequest
from services.ai_service import ai_service
from services.database_service import database_service

router = APIRouter(prefix="/api", tags=["schemas"])


@router.post("/generate-schema", response_model=GenerateSchemaResponse)
async def generate_schema(
    request: GenerateSchemaRequest,
    x_user_email: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    """Generate a new database schema from a natural language prompt."""
    try:
        if len(request.prompt.strip()) < 5:
            return GenerateSchemaResponse(
                success=False,
                error="Prompt must be at least 5 characters long",
            )

        complexity = request.complexityLevel or "standard"

        generated_schema, warnings, agent_trace = ai_service.generate_schema_with_trace(
            prompt=request.prompt,
            dialect=request.dialect,
            additional_context=request.additionalContext,
            complexity_level=complexity,
        )

        if x_user_email:
            database_service.save_schema(
                db=db,
                user_email=x_user_email,
                prompt=request.prompt,
                dialect=request.dialect,
                schema_data=generated_schema.model_dump(by_alias=True),
            )

        return GenerateSchemaResponse(
            schema=generated_schema,
            success=True,
            warnings=warnings if warnings else None,
            agentTrace=agent_trace if agent_trace else None,
        )
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"✗ Error generating schema: {e}")
        return GenerateSchemaResponse(success=False, error=str(e))


@router.post("/refine-schema", response_model=GenerateSchemaResponse)
async def refine_schema(
    request: RefineSchemaRequest,
    x_user_email: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    """Refine an existing schema based on user feedback."""
    try:
        current_schema = request.schema_data

        refined_schema, warnings, agent_trace = ai_service.refine_schema_with_trace(
            current_schema=current_schema,
            refinement_prompt=request.refinementPrompt,
            dialect=current_schema.dialect,
        )

        if x_user_email:
            database_service.save_schema(
                db=db,
                user_email=x_user_email,
                prompt=f"[REFINED] {request.refinementPrompt}",
                dialect=current_schema.dialect,
                schema_data=refined_schema.model_dump(by_alias=True),
            )

        return GenerateSchemaResponse(
            schema=refined_schema,
            success=True,
            warnings=warnings if warnings else None,
            agentTrace=agent_trace if agent_trace else None,
        )
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"✗ Error refining schema: {e}")
        return GenerateSchemaResponse(success=False, error=str(e))


@router.get("/schemas")
async def list_generated_schemas(
    x_user_email: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    """List all saved AI schemas for a user."""
    if not x_user_email:
        raise HTTPException(status_code=401, detail="X-User-Email header required")

    schemas = database_service.get_user_schemas(db, x_user_email)
    return [
        {
            "id": str(s.id),
            "prompt": s.prompt,
            "dialect": s.dialect,
            "schema_data": s.schema_data,
            "created_at": s.created_at.isoformat(),
        }
        for s in schemas
    ]


@router.get("/schemas/{schema_id}")
async def get_generated_schema(
    schema_id: str,
    x_user_email: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    """Get a specific generated schema."""
    schema = database_service.get_generated_schema(db, schema_id)
    if not schema:
        raise HTTPException(status_code=404, detail="Schema not found")
    if schema.user_email and x_user_email and schema.user_email != x_user_email:
        raise HTTPException(status_code=403, detail="Not authorized to access this schema")

    return {
        "id": str(schema.id),
        "prompt": schema.prompt,
        "dialect": schema.dialect,
        "schema_data": schema.schema_data,
        "created_at": schema.created_at.isoformat(),
    }


@router.delete("/schemas/{schema_id}")
async def delete_generated_schema(
    schema_id: str,
    x_user_email: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    """Delete a saved generated schema."""
    if not x_user_email:
        raise HTTPException(status_code=401, detail="X-User-Email header required")
    deleted = database_service.delete_generated_schema(db, schema_id, x_user_email)
    if not deleted:
        raise HTTPException(status_code=404, detail="Schema not found")
    return {"success": True, "id": schema_id}
