"""
AI Service — Facade for the Multi-Agent Schema Generation Pipeline.

Prompt templates live in:   backend/prompts/
Agent implementations live in: backend/agents/
"""

import datetime
from typing import Optional

from dotenv import load_dotenv
from langchain_core.output_parsers import JsonOutputParser

from agents import (
    MultiAgentSchemaState,
    SchemaRefinerAgent,
    build_schema_graph,
    initialize_llm,
    run_deterministic_pipeline,
)
from core.models import AgentStepTrace, SchemaDefinition

load_dotenv()


class AIService:
    """Thin service facade exposing schema generation and refinement to the API."""

    def __init__(self):
        self.llm = initialize_llm()
        self.parser = JsonOutputParser()
        self.graph = build_schema_graph(self.llm, self.parser) if self.llm else None
        self.refiner = SchemaRefinerAgent(self.llm, self.parser)

    def generate_schema_with_trace(
        self,
        prompt: str,
        dialect: str,
        additional_context: Optional[str] = None,
        complexity_level: str = "standard",
    ) -> tuple[SchemaDefinition, list[str], list[AgentStepTrace]]:
        """Generate a schema using the Multi-Agent LangGraph pipeline with execution trace."""
        context = additional_context if additional_context else "No additional context."

        if self.graph:
            try:
                initial_state: MultiAgentSchemaState = {
                    "prompt": prompt,
                    "dialect": dialect,
                    "complexity_level": complexity_level,
                    "additional_context": context,
                    "schema_name": "Generated Schema",
                    "schema_description": prompt,
                    "domain_tasks": [],
                    "domain_tables": [],
                    "schema_dict": {},
                    "validated_schema": {},
                    "warnings": [],
                    "agent_trace": [],
                    "error": None,
                }

                result = self.graph.invoke(initial_state)
                validated = result.get("validated_schema", {})
                warnings = result.get("warnings", [])
                raw_trace = result.get("agent_trace", [])

                if validated and validated.get("tables"):
                    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
                    validated.setdefault("createdAt", now)
                    validated["updatedAt"] = now
                    schema = SchemaDefinition(**validated)
                    trace = [AgentStepTrace(**step) for step in raw_trace]
                    return schema, warnings, trace
            except Exception as e:
                import traceback
                print(f"✗ Multi-agent pipeline error: {e}")
                traceback.print_exc()
                schema, trace = run_deterministic_pipeline(prompt, dialect, complexity_level)
                return schema, [f"Fallback multi-agent output used due to error: {str(e)}"], trace

        schema, trace = run_deterministic_pipeline(prompt, dialect, complexity_level)
        return schema, ["No LLM key configured — ran multi-agent deterministic architecture"], trace

    def generate_schema(
        self,
        prompt: str,
        dialect: str,
        additional_context: Optional[str] = None,
        complexity_level: str = "standard",
    ) -> tuple[SchemaDefinition, list[str]]:
        """Backward-compatible wrapper returning (SchemaDefinition, warnings)."""
        schema, warnings, _ = self.generate_schema_with_trace(
            prompt=prompt,
            dialect=dialect,
            additional_context=additional_context,
            complexity_level=complexity_level,
        )
        return schema, warnings

    def refine_schema_with_trace(
        self,
        current_schema: SchemaDefinition,
        refinement_prompt: str,
        dialect: str,
    ) -> tuple[SchemaDefinition, list[str], list[AgentStepTrace]]:
        """Refine an existing schema and return execution trace."""
        return self.refiner.run(current_schema, refinement_prompt, dialect)

    def refine_schema(
        self,
        current_schema: SchemaDefinition,
        refinement_prompt: str,
        dialect: str,
    ) -> tuple[SchemaDefinition, list[str]]:
        schema, warnings, _ = self.refine_schema_with_trace(current_schema, refinement_prompt, dialect)
        return schema, warnings


# Instantiate the service singleton
ai_service = AIService()
