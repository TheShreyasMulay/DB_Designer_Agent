"""Agent 3 — Relationship & Optimization (Integration) Agent."""

import json
import time
import uuid

from langchain_core.output_parsers import JsonOutputParser

from agents.state import MultiAgentSchemaState
from agents.utils import default_triggers, extract_json
from prompts.relationship_synthesizer import get_relationship_synthesizer_prompt


class RelationshipSynthesizerAgent:
    """Connects cross-domain tables & designs views, functions, procedures, and triggers."""

    def __init__(self, llm, parser: JsonOutputParser):
        self.llm = llm
        self.parser = parser
        self.prompt = get_relationship_synthesizer_prompt()

    def run(self, state: MultiAgentSchemaState) -> dict:
        t0 = time.perf_counter()
        trace = list(state.get("agent_trace", []))
        tables = list(state.get("domain_tables", []))

        tables_summary = [
            {
                "name": t.get("name"),
                "columns": [c.get("name") for c in t.get("columns", [])],
                "existingForeignKeys": [fk.get("columnName") for fk in t.get("foreignKeys", [])],
            }
            for t in tables
        ]

        try:
            chain = self.prompt | self.llm | self.parser
            raw = chain.invoke({
                "prompt": state["prompt"],
                "dialect": state["dialect"],
                "tables_summary": json.dumps(tables_summary, indent=2),
            })
            parsed = extract_json(raw)

            # Attach any cross-domain FKs to their target tables
            table_map = {t.get("name"): t for t in tables}
            for extra_fk in parsed.get("additionalForeignKeys", []):
                tbl = table_map.get(extra_fk.get("tableName"))
                if tbl:
                    tbl.setdefault("foreignKeys", []).append({
                        "constraintName": extra_fk.get("constraintName", f"fk_{tbl['name']}_{extra_fk.get('columnName')}"),
                        "columnName": extra_fk.get("columnName", ""),
                        "referencedTable": extra_fk.get("referencedTable", ""),
                        "referencedColumn": extra_fk.get("referencedColumn", "id"),
                        "onDelete": extra_fk.get("onDelete", "CASCADE"),
                    })

            schema_dict = {
                "id": str(uuid.uuid4()),
                "name": state.get("schema_name", "Generated Schema"),
                "description": state.get("schema_description", state["prompt"]),
                "dialect": state["dialect"],
                "tables": tables,
                "relationships": parsed.get("relationships", []),
                "views": parsed.get("views", []),
                "functions": parsed.get("functions", []),
                "storedProcedures": parsed.get("storedProcedures", []),
                "triggers": parsed.get("triggers", []),
            }

            elapsed = int((time.perf_counter() - t0) * 1000)
            trace.append({
                "id": str(uuid.uuid4()),
                "agentName": "Integration & Optimization Agent",
                "role": "Cross-Domain Relationships & DDL",
                "task": "Synthesize cross-domain FKs, views, triggers, and procedures",
                "status": "completed",
                "durationMs": elapsed,
                "outputSummary": (
                    f"{len(schema_dict['relationships'])} relationships, "
                    f"{len(schema_dict['views'])} views, {len(schema_dict['triggers'])} triggers"
                ),
            })
            return {"schema_dict": schema_dict, "agent_trace": trace}
        except Exception as e:
            print(f"⚠ Relationship Synthesizer fallback: {e}")
            schema_dict = {
                "id": str(uuid.uuid4()),
                "name": state.get("schema_name", "Generated Schema"),
                "description": state.get("schema_description", state["prompt"]),
                "dialect": state["dialect"],
                "tables": tables,
                "relationships": [],
                "views": [],
                "functions": [],
                "storedProcedures": [],
                "triggers": default_triggers(tables),
            }
            elapsed = int((time.perf_counter() - t0) * 1000)
            trace.append({
                "id": str(uuid.uuid4()),
                "agentName": "Integration & Optimization Agent",
                "role": "Cross-Domain Relationships & DDL",
                "task": "Synthesize cross-domain FKs, views, triggers, and procedures",
                "status": "fallback",
                "durationMs": elapsed,
                "outputSummary": "Generated fallback triggers & FK-inferred relationships",
            })
            return {"schema_dict": schema_dict, "agent_trace": trace}
