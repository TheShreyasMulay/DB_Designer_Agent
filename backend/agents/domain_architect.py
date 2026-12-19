"""Agent 2 — Domain Architect Agents (Dynamic Parallel Workers)."""

import time
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import List

from langchain_core.output_parsers import JsonOutputParser

from agents.state import MultiAgentSchemaState
from agents.utils import audit_columns, build_column, extract_json
from prompts.domain_architect import get_domain_architect_prompt


def build_domain_tables_deterministic(domain: str, target_tables: List[str]) -> list[dict]:
    """Generate rich, realistic normalized tables for a decomposed domain task."""
    templates = {
        "users": {
            "comment": "Application users and credentials",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("role_id", "integer", nullable=True),
                build_column("email", "varchar", length=255, unique=True),
                build_column("full_name", "varchar", length=255),
                build_column("password_hash", "varchar", length=255),
                build_column("is_active", "boolean", default=True),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_users_role_id", "columnName": "role_id", "referencedTable": "roles", "referencedColumn": "id", "onDelete": "SET NULL"}
            ],
        },
        "roles": {
            "comment": "RBAC access roles",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("name", "varchar", length=64, unique=True),
                build_column("description", "text", nullable=True),
                *audit_columns(),
            ],
            "foreignKeys": [],
        },
        "categories": {
            "comment": "Product categories",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("name", "varchar", length=120, unique=True),
                build_column("slug", "varchar", length=120, unique=True),
                *audit_columns(),
            ],
            "foreignKeys": [],
        },
        "products": {
            "comment": "Sellable catalog items",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("category_id", "integer"),
                build_column("sku", "varchar", length=64, unique=True),
                build_column("name", "varchar", length=255),
                build_column("price", "decimal", precision=10, scale=2),
                build_column("stock_qty", "integer", default=0),
                *audit_columns(),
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
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer"),
                build_column("status", "varchar", length=32, default="pending"),
                build_column("total_amount", "decimal", precision=12, scale=2),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_orders_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "order_items": {
            "comment": "Line items belonging to orders",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("order_id", "integer"),
                build_column("product_id", "integer"),
                build_column("quantity", "integer"),
                build_column("unit_price", "decimal", precision=10, scale=2),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_order_items_order", "columnName": "order_id", "referencedTable": "orders", "referencedColumn": "id", "onDelete": "CASCADE"},
                {"constraintName": "fk_order_items_product", "columnName": "product_id", "referencedTable": "products", "referencedColumn": "id", "onDelete": "RESTRICT"},
            ],
        },
        "payments": {
            "comment": "Payment transactions",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer"),
                build_column("amount", "decimal", precision=12, scale=2),
                build_column("provider", "varchar", length=50),
                build_column("status", "varchar", length=32, default="completed"),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_payments_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "patients": {
            "comment": "Registered healthcare patients",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer"),
                build_column("date_of_birth", "date"),
                build_column("blood_group", "varchar", length=8, nullable=True),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_patients_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "doctors": {
            "comment": "Medical practitioners",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer"),
                build_column("specialty", "varchar", length=120),
                build_column("license_number", "varchar", length=80, unique=True),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_doctors_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "appointments": {
            "comment": "Scheduled patient-doctor visits",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("patient_id", "integer"),
                build_column("doctor_id", "integer"),
                build_column("scheduled_at", "timestamptz"),
                build_column("status", "varchar", length=32, default="scheduled"),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_appointments_patient", "columnName": "patient_id", "referencedTable": "patients", "referencedColumn": "id", "onDelete": "CASCADE"},
                {"constraintName": "fk_appointments_doctor", "columnName": "doctor_id", "referencedTable": "doctors", "referencedColumn": "id", "onDelete": "CASCADE"},
            ],
        },
        "invoices": {
            "comment": "Billing invoices",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer"),
                build_column("total_amount", "decimal", precision=12, scale=2),
                build_column("status", "varchar", length=32, default="unpaid"),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_invoices_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "accounts": {
            "comment": "Financial customer accounts",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer"),
                build_column("account_number", "varchar", length=34, unique=True),
                build_column("balance", "decimal", precision=14, scale=2, default=0),
                build_column("currency", "char", length=3, default="USD"),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_accounts_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "transactions": {
            "comment": "Ledger transactions",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("account_id", "integer"),
                build_column("amount", "decimal", precision=14, scale=2),
                build_column("tx_type", "varchar", length=20),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_transactions_account", "columnName": "account_id", "referencedTable": "accounts", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "cards": {
            "comment": "Issued debit and credit cards",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("account_id", "integer"),
                build_column("last_four", "char", length=4),
                build_column("expires_at", "date"),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_cards_account", "columnName": "account_id", "referencedTable": "accounts", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "posts": {
            "comment": "User-generated posts",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer"),
                build_column("title", "varchar", length=300),
                build_column("body", "text", nullable=True),
                build_column("status", "varchar", length=24, default="published"),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_posts_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"}
            ],
        },
        "comments": {
            "comment": "Comments on posts",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("post_id", "integer"),
                build_column("user_id", "integer"),
                build_column("content", "text"),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_comments_post", "columnName": "post_id", "referencedTable": "posts", "referencedColumn": "id", "onDelete": "CASCADE"},
                {"constraintName": "fk_comments_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "CASCADE"},
            ],
        },
        "audit_logs": {
            "comment": "Immutable system audit trail",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer", nullable=True),
                build_column("action", "varchar", length=120),
                build_column("entity_name", "varchar", length=120),
                build_column("payload", "jsonb", nullable=True),
                *audit_columns(),
            ],
            "foreignKeys": [
                {"constraintName": "fk_audit_logs_user", "columnName": "user_id", "referencedTable": "users", "referencedColumn": "id", "onDelete": "SET NULL"}
            ],
        },
        "notifications": {
            "comment": "User notification inbox",
            "columns": [
                build_column("id", "serial", pk=True),
                build_column("user_id", "integer"),
                build_column("title", "varchar", length=200),
                build_column("is_read", "boolean", default=False),
                *audit_columns(),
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
                "columns": [build_column("id", "serial", pk=True), build_column("name", "varchar", length=255), *audit_columns()],
                "indexes": [],
                "foreignKeys": [],
                "checkConstraints": [],
                "comment": f"{domain} entity",
            })
    return tables


class DomainArchitectAgent:
    """Spawns ephemeral parallel Domain Architect workers per decomposed domain task."""

    def __init__(self, llm, parser: JsonOutputParser):
        self.llm = llm
        self.parser = parser
        self.prompt = get_domain_architect_prompt()

    def _run_single(self, task: dict, state: MultiAgentSchemaState) -> tuple[list, dict]:
        """Worker invoked concurrently per decomposed domain task."""
        t0 = time.perf_counter()
        domain = task.get("domain", "Core Domain")
        role = task.get("agentRole", f"{domain} Architect")
        target_tables = task.get("targetTables", [])
        task_desc = task.get("taskDescription", f"Design tables for {domain}")

        try:
            chain = self.prompt | self.llm | self.parser
            raw = chain.invoke({
                "prompt": state["prompt"],
                "dialect": state["dialect"],
                "domain": domain,
                "task_description": task_desc,
                "target_tables": ", ".join(target_tables),
            })
            parsed = extract_json(raw)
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
            tables = build_domain_tables_deterministic(domain, target_tables)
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

    def run(self, state: MultiAgentSchemaState) -> dict:
        """Fan-out: Run specialized Domain Architect Agents concurrently per task."""
        tasks = state.get("domain_tasks", [])
        trace = list(state.get("agent_trace", []))
        merged_tables: list = []

        with ThreadPoolExecutor(max_workers=min(4, max(1, len(tasks)))) as pool:
            futures = [pool.submit(self._run_single, task, state) for task in tasks]
            for future in as_completed(futures):
                tables, step = future.result()
                merged_tables.extend(tables)
                trace.append(step)

        return {"domain_tables": merged_tables, "agent_trace": trace}
