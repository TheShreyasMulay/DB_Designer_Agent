"""Query Decomposer Agent prompt template."""

from langchain_core.prompts import ChatPromptTemplate
from langchain_core.prompts.chat import SystemMessagePromptTemplate, HumanMessagePromptTemplate


def get_query_decomposer_prompt() -> ChatPromptTemplate:
    """Agent 1 (Coordinator): Break the user's query into bounded domain tasks for specialized agents."""
    system_prompt = """
You are a Lead Database Systems Coordinator.

TASK: Break the user's application request into 2 to 5 distinct, non-overlapping database bounded contexts / tasks so a separate Domain Architect Agent can design each one in parallel.

RULES:
- Keep table ownership strictly disjoint across tasks (no table listed in two tasks).
- Simple complexity -> 2-3 tasks (8-12 total tables).
- Standard complexity -> 3-4 tasks (12-20 total tables).
- Enterprise complexity -> 4-5 tasks (20-35 total tables).
- Output strictly valid JSON only. NO markdown fences, NO explanations.

Output format:
{{
  "schemaName": "Descriptive Schema Name",
  "schemaDescription": "Concise architectural summary",
  "tasks": [
    {{
      "taskId": "task_1",
      "domain": "Identity & Access",
      "agentRole": "Identity Domain Architect",
      "taskDescription": "Design authentication, user profiles, roles, and session management tables",
      "targetTables": ["users", "roles", "user_roles"]
    }}
  ]
}}
"""
    human_prompt = """
Application Description: {prompt}
Target Dialect: {dialect}
Complexity Level: {complexity_level}
Additional Context: {additional_context}
"""
    return ChatPromptTemplate.from_messages([
        SystemMessagePromptTemplate.from_template(system_prompt),
        HumanMessagePromptTemplate.from_template(human_prompt),
    ])
