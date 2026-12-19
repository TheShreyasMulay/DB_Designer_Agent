"""Agent 1 — Query Decomposer Agent (Coordinator & Task Planner)."""

import time
import uuid

from langchain_core.output_parsers import JsonOutputParser

from agents.state import MultiAgentSchemaState
from agents.utils import extract_json
from prompts.decomposer import get_query_decomposer_prompt


def decompose_prompt_deterministic(prompt: str, complexity_level: str) -> list[dict]:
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


class QueryDecomposerAgent:
    """Coordinator agent that splits a user prompt into bounded-context domain tasks."""

    def __init__(self, llm, parser: JsonOutputParser):
        self.llm = llm
        self.parser = parser
        self.prompt = get_query_decomposer_prompt()

    def run(self, state: MultiAgentSchemaState) -> dict:
        t0 = time.perf_counter()
        trace = list(state.get("agent_trace", []))
        try:
            chain = self.prompt | self.llm | self.parser
            raw = chain.invoke({
                "prompt": state["prompt"],
                "dialect": state["dialect"],
                "complexity_level": state["complexity_level"],
                "additional_context": state["additional_context"],
            })
            parsed = extract_json(raw)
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
            tasks = decompose_prompt_deterministic(state["prompt"], state["complexity_level"])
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
