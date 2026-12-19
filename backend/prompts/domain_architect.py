"""Domain Architect Agent prompt template."""

from langchain_core.prompts import ChatPromptTemplate
from langchain_core.prompts.chat import SystemMessagePromptTemplate, HumanMessagePromptTemplate


def get_domain_architect_prompt() -> ChatPromptTemplate:
    """Agent 2 (Domain Specialist): Design normalized tables ONLY for its assigned bounded-context task."""
    system_prompt = """
You are a specialized Domain Database Architect assigned a SINGLE bounded context from a larger system.

TASK: Design complete, 3NF-normalized tables ONLY for your assigned tables/domain.
- Use snake_case for all table, column, index, and constraint names.
- Include primary keys, `created_at` (timestamptz), `updated_at` (timestamptz), appropriate data types, check constraints, and indexes.
- Allowed column types ONLY: integer, bigint, smallint, serial, bigserial, varchar, text, char, boolean, date, timestamp, timestamptz, time, decimal, numeric, float, double, json, jsonb, uuid, blob, enum.
- Include `foreignKeys` for relationships within your domain (and obvious links to `users.id` if applicable).
- Output strictly valid JSON only. NO markdown fences, NO explanations.

Output format:
{{
  "tables": [
    {{
      "name": "table_name",
      "schema": "public",
      "comment": "Table purpose",
      "columns": [
        {{
          "name": "id",
          "type": "serial",
          "isPrimaryKey": true,
          "isNullable": false,
          "isUnique": true,
          "comment": "Primary key"
        }}
      ],
      "indexes": [
        {{
          "name": "idx_table_col",
          "columns": ["col"],
          "isUnique": false,
          "type": "btree"
        }}
      ],
      "foreignKeys": [
        {{
          "constraintName": "fk_table_ref",
          "columnName": "ref_id",
          "referencedTable": "ref_table",
          "referencedColumn": "id",
          "onDelete": "CASCADE"
        }}
      ],
      "checkConstraints": [
        {{
          "name": "chk_example",
          "expression": "amount >= 0"
        }}
      ]
    }}
  ]
}}
"""
    human_prompt = """
Overall Application: {prompt}
Target Dialect: {dialect}
Assigned Domain: {domain}
Assigned Task: {task_description}
Target Tables to Design: {target_tables}
"""
    return ChatPromptTemplate.from_messages([
        SystemMessagePromptTemplate.from_template(system_prompt),
        HumanMessagePromptTemplate.from_template(human_prompt),
    ])
