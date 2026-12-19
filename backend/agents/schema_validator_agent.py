"""Agent 4 — Validation & QA Agent."""

import time
import uuid

from agents.state import MultiAgentSchemaState
from services.schema_validator import schema_validator


class SchemaValidatorAgent:
    """Validates, normalizes, and repairs the merged schema IR."""

    def run(self, state: MultiAgentSchemaState) -> dict:
        t0 = time.perf_counter()
        trace = list(state.get("agent_trace", []))
        schema_dict = state.get("schema_dict", {})

        if not schema_dict or not schema_dict.get("tables"):
            return {
                "validated_schema": schema_dict,
                "warnings": ["Schema generation produced no tables"],
                "agent_trace": trace,
            }

        schema_dict["dialect"] = state["dialect"]
        validated, warnings = schema_validator.validate_and_repair(schema_dict)

        elapsed = int((time.perf_counter() - t0) * 1000)
        trace.append({
            "id": str(uuid.uuid4()),
            "agentName": "Validation & QA Agent",
            "role": "Integrity & Type Normalizer",
            "task": "Validate 3NF keys, normalize dialect types, auto-index FKs, and infer relationships",
            "status": "completed",
            "durationMs": elapsed,
            "outputSummary": f"Validated {len(validated.get('tables', []))} tables with {len(warnings)} repairs",
        })

        return {
            "validated_schema": validated,
            "warnings": warnings,
            "agent_trace": trace,
        }
