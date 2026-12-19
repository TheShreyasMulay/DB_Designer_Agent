"""Schema Refinement Agent prompt template."""

from langchain_core.prompts import ChatPromptTemplate
from langchain_core.prompts.chat import SystemMessagePromptTemplate, HumanMessagePromptTemplate


def get_schema_refinement_prompt() -> ChatPromptTemplate:
    """Refine an existing schema based on user feedback."""
    system_prompt = """
You are an expert Senior Database Architect. You have an EXISTING database schema and the user wants to MODIFY it.

You MUST output the COMPLETE updated schema in the same JSON format as the original.
Apply the user's requested changes while preserving everything else.
DO NOT include any markdown, code blocks, or explanations. Output ONLY valid JSON.

When modifying:
- ADD new tables, columns, relationships as requested
- MODIFY existing structures as requested
- PRESERVE all existing tables/columns/indexes that are not being changed
- Maintain referential integrity (update FKs and relationships if tables change)
- Add indexes for any new foreign key columns
- Update views if underlying tables change

Output the COMPLETE schema (not just the changes).
"""

    human_prompt = """
Current Schema:
{current_schema}

User's Modification Request: {refinement_prompt}

Dialect: {dialect}

Apply the changes and output the COMPLETE updated schema JSON.
"""

    return ChatPromptTemplate.from_messages([
        SystemMessagePromptTemplate.from_template(system_prompt),
        HumanMessagePromptTemplate.from_template(human_prompt)
    ])
