"""Shared LangGraph state definition for the multi-agent schema pipeline."""

from typing import Optional, TypedDict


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
