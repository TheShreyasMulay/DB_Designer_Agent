"""Relationship & Optimization (Integration) Agent prompt template."""

from langchain_core.prompts import ChatPromptTemplate
from langchain_core.prompts.chat import SystemMessagePromptTemplate, HumanMessagePromptTemplate


def get_relationship_synthesizer_prompt() -> ChatPromptTemplate:
    """Agent 3 (Integration & Optimization Architect): Connect cross-domain tables and build views, functions, procedures, and triggers."""
    system_prompt = """
You are a Principal Database Integration & Performance Architect.
Multiple Domain Architect Agents have designed tables for different parts of the same system.

TASK:
1. Review all existing tables and synthesize cross-domain `relationships` (one-to-one, one-to-many, many-to-many) and any missing cross-domain `additionalForeignKeys`.
2. Design 2-4 useful `views` (reporting, dashboards, joined summaries).
3. Design `functions`, `storedProcedures`, and `triggers` (including `updated_at` triggers) compatible with {dialect}.
- Output strictly valid JSON only. NO markdown fences, NO explanations.

Output format:
{{
  "additionalForeignKeys": [
    {{
      "tableName": "orders",
      "constraintName": "fk_orders_users",
      "columnName": "user_id",
      "referencedTable": "users",
      "referencedColumn": "id",
      "onDelete": "CASCADE"
    }}
  ],
  "relationships": [
    {{
      "name": "users_place_orders",
      "sourceTable": "users",
      "sourceColumn": "id",
      "targetTable": "orders",
      "targetColumn": "user_id",
      "cardinality": "one-to-many",
      "onDelete": "CASCADE"
    }}
  ],
  "views": [
    {{
      "name": "vw_summary",
      "query": "SELECT ...",
      "isMaterialized": false,
      "comment": "Summary view"
    }}
  ],
  "functions": [],
  "storedProcedures": [],
  "triggers": [
    {{
      "name": "trg_users_updated_at",
      "tableName": "users",
      "timing": "BEFORE",
      "event": "UPDATE",
      "forEachRow": true,
      "body": "NEW.updated_at = CURRENT_TIMESTAMP; RETURN NEW;",
      "comment": "Auto-update updated_at timestamp"
    }}
  ]
}}
"""
    human_prompt = """
Application Description: {prompt}
Target Dialect: {dialect}
Merged Domain Tables Summary:
{tables_summary}
"""
    return ChatPromptTemplate.from_messages([
        SystemMessagePromptTemplate.from_template(system_prompt),
        HumanMessagePromptTemplate.from_template(human_prompt),
    ])
