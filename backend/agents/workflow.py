"""LangGraph workflow builder & deterministic fallback pipeline."""

import datetime
import time
import uuid

from langchain_core.output_parsers import JsonOutputParser
from langgraph.graph import END, START, StateGraph

from agents.domain_architect import DomainArchitectAgent, build_domain_tables_deterministic
from agents.query_decomposer import QueryDecomposerAgent, decompose_prompt_deterministic
from agents.relationship_synthesizer import RelationshipSynthesizerAgent
from agents.schema_validator_agent import SchemaValidatorAgent
from agents.state import MultiAgentSchemaState
from agents.utils import default_triggers
from core.models import AgentStepTrace, SchemaDefinition
from services.schema_validator import schema_validator


def build_schema_graph(llm, parser: JsonOutputParser):
    """Build and compile the 4-stage multi-agent LangGraph state machine."""
    decomposer = QueryDecomposerAgent(llm, parser)
    domain_architect = DomainArchitectAgent(llm, parser)
    relationship_synthesizer = RelationshipSynthesizerAgent(llm, parser)
    validator = SchemaValidatorAgent()

    workflow = StateGraph(MultiAgentSchemaState)

    workflow.add_node("decompose_query", decomposer.run)
    workflow.add_node("design_domains", domain_architect.run)
    workflow.add_node("synthesize_relationships", relationship_synthesizer.run)
    workflow.add_node("validate_schema", validator.run)

    workflow.add_edge(START, "decompose_query")
    workflow.add_edge("decompose_query", "design_domains")
    workflow.add_edge("design_domains", "synthesize_relationships")
    workflow.add_edge("synthesize_relationships", "validate_schema")
    workflow.add_edge("validate_schema", END)

    return workflow.compile()


def run_deterministic_pipeline(
    prompt: str,
    dialect: str,
    complexity_level: str,
) -> tuple[SchemaDefinition, list[AgentStepTrace]]:
    """Execute deterministic multi-agent decomposition + domain architects + validation."""
    trace: list[AgentStepTrace] = []

    t0 = time.perf_counter()
    tasks = decompose_prompt_deterministic(prompt, complexity_level)
    trace.append(AgentStepTrace(
        id=str(uuid.uuid4()),
        agentName="Query Decomposer Agent",
        role="Coordinator & Task Planner",
        task=f"Split prompt into {len(tasks)} bounded domain tasks",
        status="completed",
        durationMs=max(1, int((time.perf_counter() - t0) * 1000)),
        outputSummary=f"Assigned {len(tasks)} specialized domain agents",
        subtasks=[f"{t['domain']}: {', '.join(t['targetTables'])}" for t in tasks],
    ))

    all_tables: list[dict] = []
    for task in tasks:
        td0 = time.perf_counter()
        domain_tables = build_domain_tables_deterministic(task["domain"], task["targetTables"])
        all_tables.extend(domain_tables)
        trace.append(AgentStepTrace(
            id=str(uuid.uuid4()),
            agentName=f"{task['domain']} Agent",
            role=task["agentRole"],
            task=task["taskDescription"],
            status="completed",
            durationMs=max(1, int((time.perf_counter() - td0) * 1000)),
            outputSummary=f"Designed {len(domain_tables)} tables ({', '.join(t['name'] for t in domain_tables)})",
            subtasks=[t["name"] for t in domain_tables],
        ))

    t_rel = time.perf_counter()
    views = []
    if len(all_tables) >= 2:
        views.append({
            "id": str(uuid.uuid4()),
            "name": "vw_active_users_overview",
            "query": "SELECT u.id, u.email, u.full_name, u.is_active FROM users u WHERE u.is_active = true",
            "isMaterialized": False,
            "comment": "Active users summary view",
        })
    triggers = default_triggers(all_tables)

    raw_schema = {
        "id": str(uuid.uuid4()),
        "name": "Multi-Agent Architecture Schema",
        "description": prompt,
        "dialect": dialect,
        "tables": all_tables,
        "relationships": [],
        "storedProcedures": [],
        "functions": [],
        "views": views,
        "triggers": triggers,
        "createdAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }

    validated, warnings = schema_validator.validate_and_repair(raw_schema)
    trace.append(AgentStepTrace(
        id=str(uuid.uuid4()),
        agentName="Integration & Validation Agent",
        role="Relationships & QA Architect",
        task="Connect foreign keys, infer relationships, generate views/triggers, and validate schema",
        status="completed",
        durationMs=max(1, int((time.perf_counter() - t_rel) * 1000)),
        outputSummary=f"{len(validated.get('tables', []))} tables, {len(validated.get('relationships', []))} relationships ({len(warnings)} repairs)",
    ))

    return SchemaDefinition(**validated), trace
