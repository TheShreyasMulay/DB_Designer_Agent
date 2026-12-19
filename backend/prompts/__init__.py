"""Central exports for all LLM prompt templates."""

from prompts.decomposer import get_query_decomposer_prompt
from prompts.domain_architect import get_domain_architect_prompt
from prompts.relationship_synthesizer import get_relationship_synthesizer_prompt
from prompts.refinement import get_schema_refinement_prompt
from prompts.legacy import get_entity_planning_prompt, get_schema_generation_prompt

__all__ = [
    "get_query_decomposer_prompt",
    "get_domain_architect_prompt",
    "get_relationship_synthesizer_prompt",
    "get_schema_refinement_prompt",
    "get_entity_planning_prompt",
    "get_schema_generation_prompt",
]
