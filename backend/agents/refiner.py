"""Refinement Analyst Agent — Evolves an existing schema from user instructions."""

import datetime
import json
import time
import uuid

from langchain_core.output_parsers import JsonOutputParser

from agents.utils import extract_json
from core.models import AgentStepTrace, SchemaDefinition
from prompts.refinement import get_schema_refinement_prompt
from services.schema_validator import schema_validator


class SchemaRefinerAgent:
    """Applies requested schema modifications and re-validates the result."""

    def __init__(self, llm, parser: JsonOutputParser):
        self.llm = llm
        self.parser = parser
        self.prompt = get_schema_refinement_prompt()

    def run(
        self,
        current_schema: SchemaDefinition,
        refinement_prompt: str,
        dialect: str,
    ) -> tuple[SchemaDefinition, list[str], list[AgentStepTrace]]:
        t0 = time.perf_counter()
        if not self.llm:
            return (
                current_schema,
                ["No LLM configured — cannot refine automatically"],
                [
                    AgentStepTrace(
                        id=str(uuid.uuid4()),
                        agentName="Refinement Analyst Agent",
                        role="Schema Evolution",
                        task=f"Apply refinement: {refinement_prompt}",
                        status="skipped",
                        durationMs=0,
                        outputSummary="Skipped (requires configured LLM API key)",
                    )
                ],
            )

        try:
            chain = self.prompt | self.llm | self.parser
            raw = chain.invoke({
                "current_schema": json.dumps(current_schema.model_dump(by_alias=True), indent=2),
                "refinement_prompt": refinement_prompt,
                "dialect": dialect,
            })
            parsed = extract_json(raw)
            validated, warnings = schema_validator.validate_and_repair(parsed)

            now = datetime.datetime.now(datetime.timezone.utc).isoformat()
            validated.setdefault("createdAt", now)
            validated["updatedAt"] = now
            validated["dialect"] = dialect

            schema = SchemaDefinition(**validated)
            elapsed = int((time.perf_counter() - t0) * 1000)
            trace = [
                AgentStepTrace(
                    id=str(uuid.uuid4()),
                    agentName="Refinement Analyst Agent",
                    role="Schema Evolution",
                    task=refinement_prompt,
                    status="completed",
                    durationMs=elapsed,
                    outputSummary=f"Updated schema to {len(schema.tables)} tables",
                ),
                AgentStepTrace(
                    id=str(uuid.uuid4()),
                    agentName="Validation & QA Agent",
                    role="Integrity & Type Normalizer",
                    task="Re-validate modified schema constraints & relationships",
                    status="completed",
                    durationMs=1,
                    outputSummary=f"Completed with {len(warnings)} repairs",
                ),
            ]
            return schema, warnings, trace
        except Exception as e:
            print(f"✗ Refinement failed: {e}")
            return current_schema, [f"Refinement failed: {str(e)}"], []
