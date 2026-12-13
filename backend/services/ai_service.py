"""
AI Service — Multi-Agent Schema Generation Pipeline with LangGraph

Architecture:
  1. Query Decomposer Agent (Coordinator): Breaks the user's prompt into bounded-context subtasks.
  2. Domain Architect Agents (Parallel Workers): One specialized agent per domain task designs
     normalized tables, columns, indexes, and intra-domain FKs concurrently.
  3. Relationship & Optimization Agent: Synthesizes cross-domain foreign keys, relationships,
     views, functions, stored procedures, and triggers.
  4. Validation & Repair Agent: Validates, normalizes, and repairs the merged schema IR.
"""

import os
import json
import uuid
import re
import time
import datetime
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Optional, TypedDict, Any, List
from dotenv import load_dotenv

from core.models import SchemaDefinition, AgentStepTrace
from core.prompts import (
    get_query_decomposer_prompt,
    get_domain_architect_prompt,
    get_relationship_synthesizer_prompt,
    get_schema_refinement_prompt,
)
from services.schema_validator import schema_validator

from langchain_core.output_parsers import JsonOutputParser
from langgraph.graph import StateGraph, START, END

load_dotenv()


# ==================== LangGraph State ====================

class MultiAgentSchemaState(TypedDict):
    """State flowing through the multi-agent LangGraph workflow."""
    prompt: str
    dialect: str
    complexity_level: str
    additional_context: str
    schema_name: str
    schema_description: str
    domain_tasks: list          # Output from Query Decomposer Agent
    domain_tables: list         # Merged tables from Domain Architect Agents
    schema_dict: dict           # Merged schema with relationships & programmable objects
    validated_schema: dict      # Post-validated schema dict
    warnings: list              # Validation warnings
    agent_trace: list           # Execution trace of each agent & subtask
    error: Optional[str]


def _is_valid_key(value: Optional[str]) -> bool:
    """Return True if env var looks like a real API key rather than a placeholder."""
    if not value:
        return False
    stripped = value.strip()
    lowered = stripped.lower()
    if not stripped or lowered.startswith(("your_", "<your", "sk-xxx", "replace_", "placeholder")):
        return False
    return True


def _extract_json(raw: Any) -> dict:
    """Parse JSON from an LLM result whether it is a dict or text with markdown fences."""
    if isinstance(raw, dict):
        return raw
    if not isinstance(raw, str):
        raise ValueError("Unexpected LLM output type")
    cleaned = re.sub(r'```(?:json)?|```', '', raw).strip()
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r'\{[\s\S]*\}', cleaned)
        if match:
            return json.loads(match.group(0))
        raise


def _col(
    name: str,
    col_type: str,
    pk: bool = False,
    nullable: bool = False,
    unique: bool = False,
    length: Optional[int] = None,
    precision: Optional[int] = None,
    scale: Optional[int] = None,
    default: Any = None,
    enum_values: Optional[List[str]] = None,
    comment: Optional[str] = None,
) -> dict:
    return {
        "id": str(uuid.uuid4()),
        "name": name,
        "type": col_type,
        "length": length,
        "precision": precision,
        "scale": scale,
        "isPrimaryKey": pk,
        "isNullable": nullable,
        "isUnique": unique or pk,
        "defaultValue": default,
        "enumValues": enum_values,
        "comment": comment,
    }


def _audit_cols() -> List[dict]:
    return [
        _col("created_at", "timestamptz", default="CURRENT_TIMESTAMP", comment="Creation timestamp"),
        _col("updated_at", "timestamptz", default="CURRENT_TIMESTAMP", comment="Last update timestamp"),
    ]


# ==================== AI Service ====================

class AIService:
    def __init__(self):
        self.llm = self._initialize_llm()
        self.parser = JsonOutputParser()
        self.decomposer_prompt = get_query_decomposer_prompt()
        self.domain_architect_prompt = get_domain_architect_prompt()
        self.relationship_prompt = get_relationship_synthesizer_prompt()
        self.refinement_prompt = get_schema_refinement_prompt()

        self.graph = self._build_graph() if self.llm else None

    def _initialize_llm(self):
        """Initializes the LLM based on available API keys."""
        groq_api_key = os.getenv("GROQ_API_KEY")
        if _is_valid_key(groq_api_key):
            from langchain_groq import ChatGroq
            groq_model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
            print(f"✓ Using Groq API ({groq_model}) for Multi-Agent generation.")
            return ChatGroq(
                model_name=groq_model,
                temperature=0.1,
                api_key=groq_api_key,
                max_retries=2,
            )

        gemini_api_key = os.getenv("GEMINI_API_KEY")
        if _is_valid_key(gemini_api_key):
            from langchain_google_genai import ChatGoogleGenerativeAI
            gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
            print(f"✓ Using Google Gemini API ({gemini_model}) for Multi-Agent generation.")
            return ChatGoogleGenerativeAI(
                model=gemini_model,
                temperature=0.1,
                google_api_key=gemini_api_key,
            )

        openai_api_key = os.getenv("OPENAI_API_KEY")
        if _is_valid_key(openai_api_key):
            openrouter_base = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")
            openrouter_model = os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct")
            from langchain_openai import ChatOpenAI
            print(f"✓ Using OpenRouter ({openrouter_model}) for Multi-Agent generation.")
            return ChatOpenAI(
                model=openrouter_model,
                base_url=openrouter_base,
                api_key=openai_api_key,
                temperature=0.1,
                timeout=120.0,
                max_retries=2,
                streaming=False,
            )

        print("⚠ Warning: No valid API Keys found in environment. Running Multi-Agent deterministic fallback mode.")
        return None

    # ==================== LangGraph Multi-Agent Pipeline ====================

    def _build_graph(self):
        """Build the multi-agent LangGraph state machine."""
        workflow = StateGraph(MultiAgentSchemaState)

        workflow.add_node("decompose_query", self._decompose_query_node)
        workflow.add_node("design_domains", self._design_domains_node)
        workflow.add_node("synthesize_relationships", self._synthesize_relationships_node)
        workflow.add_node("validate_schema", self._validate_schema_node)

        workflow.add_edge(START, "decompose_query")
        workflow.add_edge("decompose_query", "design_domains")
        workflow.add_edge("design_domains", "synthesize_relationships")
        workflow.add_edge("synthesize_relationships", "validate_schema")
        workflow.add_edge("validate_schema", END)

        return workflow.compile()

    def _decompose_query_node(self, state: MultiAgentSchemaState) -> dict:
        """Agent 1: Decompose the user prompt into domain subtasks."""
        t0 = time.perf_counter()
        trace = list(state.get("agent_trace", []))
        try:
            chain = self.decomposer_prompt | self.llm | self.parser
            raw = chain.invoke({
                "prompt": state["prompt"],
                "dialect": state["dialect"],
                "complexity_level": state["complexity_level"],
                "additional_context": state["additional_context"],
            })
            parsed = _extract_json(raw)
            tasks = parsed.get("tasks", [])
            if not tasks:
                raise ValueError("Decomposer returned zero tasks")

            elapsed = int((time.perf_counter() - t0) * 1000)
            trace.append({
                "id": str(uuid.uuid4()),
                "agentName": "Query Decomposer Agent",
                "role": "Coordinator & Task Planner",
                "task": f"Break user prompt into {len(tasks)} bounded-context domain tasks",
                "status": "completed",
                "durationMs": elapsed,
                "outputSummary": f"Decomposed into {', '.join(t.get('domain', 'Domain') for t in tasks)}",
                "subtasks": [
                    f"{t.get('domain', 'Domain')}: {', '.join(t.get('targetTables', []))}"
                    for t in tasks
                ],
            })
            return {
                "schema_name": parsed.get("schemaName") or "Multi-Agent Generated Schema",
                "schema_description": parsed.get("schemaDescription") or state["prompt"],
                "domain_tasks": tasks,
                "agent_trace": trace,
            }
        except Exception as e:
            print(f"⚠ Query Decomposer fallback: {e}")
            tasks = self._decompose_prompt_deterministic(state["prompt"], state["complexity_level"])
            elapsed = int((time.perf_counter() - t0) * 1000)
            trace.append({
                "id": str(uuid.uuid4()),
                "agentName": "Query Decomposer Agent",
                "role": "Coordinator & Task Planner",
                "task": "Break user prompt into bounded-context domain tasks",
                "status": "fallback",
                "durationMs": elapsed,
                "outputSummary": f"Fallback planner created {len(tasks)} domain tasks",
                "subtasks": [f"{t['domain']}: {', '.join(t['targetTables'])}" for t in tasks],
            })
            return {
                "schema_name": "Generated Database Schema",
                "schema_description": state["prompt"],
                "domain_tasks": tasks,
                "agent_trace": trace,
            }

    def _run_single_domain_agent(self, task: dict, state: MultiAgentSchemaState) -> tuple[list, dict]:
        """Worker invoked concurrently per decomposed domain task."""
        t0 = time.perf_counter()
        domain = task.get("domain", "Core Domain")
        role = task.get("agentRole", f"{domain} Architect")
        target_tables = task.get("targetTables", [])
        task_desc = task.get("taskDescription", f"Design tables for {domain}")

        try:
            chain = self.domain_architect_prompt | self.llm | self.parser
            raw = chain.invoke({
                "prompt": state["prompt"],
                "dialect": state["dialect"],
                "domain": domain,
                "task_description": task_desc,
                "target_tables": ", ".join(target_tables),
            })
            parsed = _extract_json(raw)
            tables = parsed.get("tables", [])
            if not tables:
                raise ValueError(f"Domain agent '{domain}' returned no tables")

            elapsed = int((time.perf_counter() - t0) * 1000)
            step = {
                "id": str(uuid.uuid4()),
                "agentName": f"{domain} Agent",
                "role": role,
                "task": task_desc,
                "status": "completed",
                "durationMs": elapsed,
                "outputSummary": f"Designed {len(tables)} tables ({', '.join(t.get('name', '?') for t in tables)})",
                "subtasks": [t.get("name", "?") for t in tables],
            }
            return tables, step
        except Exception as e:
            print(f"⚠ Domain agent '{domain}' fallback: {e}")
            tables = self._build_domain_tables_deterministic(domain, target_tables)
            elapsed = int((time.perf_counter() - t0) * 1000)
            step = {
                "id": str(uuid.uuid4()),
                "agentName": f"{domain} Agent",
                "role": role,
                "task": task_desc,
                "status": "fallback",
                "durationMs": elapsed,
                "outputSummary": f"Fallback designed {len(tables)} tables",
                "subtasks": [t.get("name", "?") for t in tables],
            }
            return tables, step

    def _design_domains_node(self, state: MultiAgentSchemaState) -> dict:
        """Agent 2 Fan-Out: Run specialized Domain Architect Agents concurrently per task."""
        tasks = state.get("domain_tasks", [])
        trace = list(state.get("agent_trace", []))
        merged_tables: list = []

        with ThreadPoolExecutor(max_workers=min(4, max(1, len(tasks)))) as pool:
            futures = [pool.submit(self._run_single_domain_agent, task, state) for task in tasks]
            for future in as_completed(futures):
                tables, step = future.result()
                merged_tables.extend(tables)
                trace.append(step)

        return {"domain_tables": merged_tables, "agent_trace": trace}

    def _synthesize_relationships_node(self, state: MultiAgentSchemaState) -> dict:
        """Agent 3: Connect cross-domain tables & design views, functions, procedures, and triggers."""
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
            chain = self.relationship_prompt | self.llm | self.parser
            raw = chain.invoke({
                "prompt": state["prompt"],
                "dialect": state["dialect"],
                "tables_summary": json.dumps(tables_summary, indent=2),
            })
            parsed = _extract_json(raw)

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
                "triggers": self._default_triggers(tables),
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

    def _validate_schema_node(self, state: MultiAgentSchemaState) -> dict:
        """Agent 4: Validate, normalize, and repair the merged schema."""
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

    # ==================== Public API ====================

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
                schema, trace = self._run_multi_agent_mock(prompt, dialect, complexity_level)
                return schema, [f"Fallback multi-agent output used due to error: {str(e)}"], trace

        schema, trace = self._run_multi_agent_mock(prompt, dialect, complexity_level)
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
        """Refine an existing schema and return trace."""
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
            chain = self.refinement_prompt | self.llm | self.parser
            raw = chain.invoke({
                "current_schema": json.dumps(current_schema.model_dump(by_alias=True), indent=2),
                "refinement_prompt": refinement_prompt,
                "dialect": dialect,
            })
            parsed = _extract_json(raw)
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

    def refine_schema(
        self,
        current_schema: SchemaDefinition,
        refinement_prompt: str,
        dialect: str,
    ) -> tuple[SchemaDefinition, list[str]]:
        schema, warnings, _ = self.refine_schema_with_trace(current_schema, refinement_prompt, dialect)
        return schema, warnings

    # ==================== Deterministic Multi-Agent Fallback ====================

    def _decompose_prompt_deterministic(self, prompt: str, complexity_level: str) -> list[dict]:
        """Break the user query into domain tasks based on keywords when running without LLM."""
        lower = prompt.lower()
        tasks = [
            {
                "taskId": "task_identity",
                "domain": "Identity & Access",
                "agentRole": "Identity Domain Architect",
                "taskDescription": "Design user accounts, roles, and authentication tables",
                "targetTables": ["users", "roles"],
            }
        ]

        if any(k in lower for k in ["shop", "ecommerce", "e-commerce", "product", "order", "store", "inventory", "cart"]):
            tasks.append({
                "taskId": "task_catalog",
                "domain": "Catalog & Inventory",
                "agentRole": "Catalog Domain Architect",
                "taskDescription": "Design products, categories, and stock tracking tables",
                "targetTables": ["categories", "products"],
            })
            tasks.append({
                "taskId": "task_orders",
                "domain": "Orders & Payments",
                "agentRole": "Commerce Domain Architect",
                "taskDescription": "Design customer orders, line items, and payment transactions",
                "targetTables": ["orders", "order_items", "payments"],
            })
        elif any(k in lower for k in ["hospital", "clinic", "patient", "doctor", "medical", "health", "appointment"]):
            tasks.append({
                "taskId": "task_clinical",
                "domain": "Clinical Care",
                "agentRole": "Healthcare Domain Architect",
                "taskDescription": "Design patients, doctors, appointments, and prescriptions",
                "targetTables": ["patients", "doctors", "appointments"],
            })
            tasks.append({
                "taskId": "task_billing",
                "domain": "Medical Billing",
                "agentRole": "Billing Domain Architect",
                "taskDescription": "Design invoices and medical insurance payments",
                "targetTables": ["invoices", "payments"],
            })
        elif any(k in lower for k in ["bank", "fintech", "account", "transaction", "loan", "card", "kyc"]):
            tasks.append({
                "taskId": "task_ledger",
                "domain": "Accounts & Ledger",
                "agentRole": "FinTech Domain Architect",
                "taskDescription": "Design bank accounts, cards, and double-entry transactions",
                "targetTables": ["accounts", "transactions", "cards"],
            })
        else:
            tasks.append({
                "taskId": "task_content",
                "domain": "Core Domain",
                "agentRole": "Content Domain Architect",
                "taskDescription": "Design core application content, posts, and comments",
                "targetTables": ["posts", "comments"],
            })

        if complexity_level in ("standard", "enterprise"):
            tasks.append({
                "taskId": "task_audit",
                "domain": "Audit & Notifications",
                "agentRole": "Platform Observability Architect",
                "taskDescription": "Design system audit logs and user notifications",
                "targetTables": ["audit_logs", "notifications"],
            })

        return tasks

    def _build_domain_tables_deterministic(self, domain: str, target_tables: List[str]) -> list[dict]:
        """Generate rich, realistic normalized tables for a decomposed domain task."""
        templates = {
            "users": {
                "comment": "Application users and credentials",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("role_id", "integer", nullable=True),
                    _col("email", "varchar", length=255, unique=True),
                    _col("full_name", "varchar", length=255),
                    _col("password_hash", "varchar", length=255),
                    _col("is_active", "boolean", default=True),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_users_role_id", "columnName": "role_id", "referencedTable": "roles", "referencedColumn": "id", "onDelete": "SET NULL"}
                ],
            },
            "roles": {
                "comment": "RBAC access roles",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("name", "varchar", length=64, unique=True),
                    _col("description", "text", nullable=True),
                    *_audit_cols(),
                ],
                "foreignKeys": [],
            },
            "categories": {
                "comment": "Product categories",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("name", "varchar", length=120, unique=True),
                    _col("slug", "varchar", length=120, unique=True),
                    *_audit_cols(),
                ],
                "foreignKeys": [],
            },
            "products": {
                "comment": "Sellable catalog items",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("category_id", "integer"),
                    _col("sku", "varchar", length=64, unique=True),
                    _col("name", "varchar", length=255),
                    _col("price", "decimal", precision=10, scale=2),
                    _col("stock_qty", "integer", default=0),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_products_category", "columnName": "category_id", "referencedTable": "categories", "referencedColumn": "id", "onDelete": "RESTRICT"}
                ],
                "checkConstraints": [
                    {"name": "chk_products_price_positive", "expression": "price >= 0"}
                ],
            },
            "orders": {
                "comment": "Customer purchase orders",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer"),
                    _col("status", "varchar", length=32, default="pending"),
                    _col("total_amount", "decimal", precision=12, scale=2),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_orders_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "order_items": {
                "comment": "Line items belonging to orders",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("order_id", "integer"),
                    _col("product_id", "integer"),
                    _col("quantity", "integer"),
                    _col("unit_price", "decimal", precision=10, scale=2),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_order_items_order", "columnName": "order_id", "referencedTable": "orders", "referencedColumn": "id", "onDelete": "CASCADE"},
                    {"constraintName": "fk_order_items_product", "columnName": "product_id", "referencedTable": "products", "referencedColumn": "id", "onDelete": "RESTRICT"},
                ],
            },
            "payments": {
                "comment": "Payment transactions",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer"),
                    _col("amount", "decimal", precision=12, scale=2),
                    _col("provider", "varchar", length=50),
                    _col("status", "varchar", length=32, default="completed"),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_payments_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "patients": {
                "comment": "Registered healthcare patients",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer"),
                    _col("date_of_birth", "date"),
                    _col("blood_group", "varchar", length=8, nullable=True),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_patients_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "doctors": {
                "comment": "Medical practitioners",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer"),
                    _col("specialty", "varchar", length=120),
                    _col("license_number", "varchar", length=80, unique=True),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_doctors_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "appointments": {
                "comment": "Scheduled patient-doctor visits",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("patient_id", "integer"),
                    _col("doctor_id", "integer"),
                    _col("scheduled_at", "timestamptz"),
                    _col("status", "varchar", length=32, default="scheduled"),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_appointments_patient", "columnName": "patient_id", "referencedTable": "patients", "referencedColumn": "id", "onDelete": "CASCADE"},
                    {"constraintName": "fk_appointments_doctor", "columnName": "doctor_id", "referencedTable": "doctors", "referencedColumn": "id", "onDelete": "CASCADE"},
                ],
            },
            "invoices": {
                "comment": "Billing invoices",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer"),
                    _col("total_amount", "decimal", precision=12, scale=2),
                    _col("status", "varchar", length=32, default="unpaid"),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_invoices_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "accounts": {
                "comment": "Financial customer accounts",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer"),
                    _col("account_number", "varchar", length=34, unique=True),
                    _col("balance", "decimal", precision=14, scale=2, default=0),
                    _col("currency", "char", length=3, default="USD"),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_accounts_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "transactions": {
                "comment": "Ledger transactions",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("account_id", "integer"),
                    _col("amount", "decimal", precision=14, scale=2),
                    _col("tx_type", "varchar", length=20),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_transactions_account", "columnName": "account_id", "referencedTable": "accounts", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "cards": {
                "comment": "Issued debit and credit cards",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("account_id", "integer"),
                    _col("last_four", "char", length=4),
                    _col("expires_at", "date"),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_cards_account", "columnName": "account_id", "referencedTable": "accounts", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "posts": {
                "comment": "User-generated posts",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer"),
                    _col("title", "varchar", length=300),
                    _col("body", "text", nullable=True),
                    _col("status", "varchar", length=24, default="published"),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_posts_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
            "comments": {
                "comment": "Comments on posts",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("post_id", "integer"),
                    _col("user_id", "integer"),
                    _col("content", "text"),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_comments_post", "columnName": "post_id", "referencedTable": "posts", "referencedColumn": "id", "onDelete": "CASCADE"},
                    {"constraintName": "fk_comments_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"},
                ],
            },
            "audit_logs": {
                "comment": "Immutable system audit trail",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer", nullable=True),
                    _col("action", "varchar", length=120),
                    _col("entity_name", "varchar", length=120),
                    _col("payload", "jsonb", nullable=True),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_audit_logs_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "SET NULL"}
                ],
            },
            "notifications": {
                "comment": "User notification inbox",
                "columns": [
                    _col("id", "serial", pk=True),
                    _col("user_id", "integer"),
                    _col("title", "varchar", length=200),
                    _col("is_read", "boolean", default=False),
                    *_audit_cols(),
                ],
                "foreignKeys": [
                    {"constraintName": "fk_notifications_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
                ],
            },
        }

        tables = []
        for tbl_name in target_tables:
            spec = templates.get(tbl_name)
            if spec:
                tables.append({
                    "id": str(uuid.uuid4()),
                    "name": tbl_name,
                    "columns": spec["columns"],
                    "indexes": [],
                    "foreignKeys": spec.get("foreignKeys", []),
                    "checkConstraints": spec.get("checkConstraints", []),
                    "comment": spec.get("comment", f"{domain} table"),
                })
            else:
                tables.append({
                    "id": str(uuid.uuid4()),
                    "name": tbl_name,
                    "columns": [_col("id", "serial", pk=True), _col("name", "varchar", length=255), *_audit_cols()],
                    "indexes": [],
                    "foreignKeys": [],
                    "checkConstraints": [],
                    "comment": f"{domain} entity",
                })
        return tables

    def _default_triggers(self, tables: list[dict]) -> list[dict]:
        if not tables:
            return []
        first = tables[0]["name"]
        return [
            {
                "id": str(uuid.uuid4()),
                "name": f"trg_{first}_updated_at",
                "tableName": first,
                "timing": "BEFORE",
                "event": "UPDATE",
                "forEachRow": True,
                "body": "NEW.updated_at = CURRENT_TIMESTAMP; RETURN NEW;",
                "comment": f"Auto-update updated_at timestamp on {first}",
            }
        ]

    def _run_multi_agent_mock(self, prompt: str, dialect: str, complexity_level: str) -> tuple[SchemaDefinition, list[AgentStepTrace]]:
        """Execute deterministic multi-agent decomposition + domain architects + validation."""
        trace: list[AgentStepTrace] = []

        t0 = time.perf_counter()
        tasks = self._decompose_prompt_deterministic(prompt, complexity_level)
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
            domain_tables = self._build_domain_tables_deterministic(task["domain"], task["targetTables"])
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
        triggers = self._default_triggers(all_tables)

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


# Instantiate the service singleton
ai_service = AIService()
