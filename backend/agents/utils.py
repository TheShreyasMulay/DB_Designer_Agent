"""Shared helpers for parsing LLM JSON output and building schema table metadata."""

import json
import re
import uuid
from typing import Any, List, Optional


def extract_json(raw: Any) -> dict:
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


def build_column(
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


def audit_columns() -> List[dict]:
    return [
        build_column("created_at", "timestamptz", default="CURRENT_TIMESTAMP", comment="Creation timestamp"),
        build_column("updated_at", "timestamptz", default="CURRENT_TIMESTAMP", comment="Last update timestamp"),
    ]


def default_triggers(tables: list[dict]) -> list[dict]:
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
