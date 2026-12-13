"""
Schema Validator & Repair Service

Post-processes LLM-generated schemas to fix common issues:
- Missing created_at/updated_at columns
- Missing indexes for foreign key columns
- Orphan foreign key references
- Missing UUIDs/IDs
- Duplicate table names
- Relationship inference from FKs
"""

import uuid
from typing import List, Dict, Any, Optional, Tuple


VALID_COLUMN_TYPES = {
    "integer", "bigint", "smallint", "serial", "bigserial",
    "varchar", "text", "char", "boolean", "date", "timestamp",
    "timestamptz", "time", "decimal", "numeric", "float",
    "double", "json", "jsonb", "uuid", "blob", "enum",
}

COLUMN_TYPE_ALIASES = {
    "int": "integer",
    "int4": "integer",
    "int2": "smallint",
    "int8": "bigint",
    "tinyint": "smallint",
    "mediumint": "integer",
    "auto_increment": "serial",
    "identity": "serial",
    "string": "varchar",
    "nvarchar": "varchar",
    "character varying": "varchar",
    "nchar": "char",
    "clob": "text",
    "longtext": "text",
    "mediumtext": "text",
    "bool": "boolean",
    "bit": "boolean",
    "datetime": "timestamp",
    "datetime2": "timestamp",
    "datetimeoffset": "timestamptz",
    "timestamp with time zone": "timestamptz",
    "timestamp without time zone": "timestamp",
    "number": "decimal",
    "money": "decimal",
    "real": "float",
    "float4": "float",
    "float8": "double",
    "double precision": "double",
    "binary": "blob",
    "varbinary": "blob",
    "bytea": "blob",
    "object": "jsonb",
    "array": "jsonb",
    "uniqueidentifier": "uuid",
}

VALID_ON_DELETE = {"CASCADE", "SET NULL", "SET DEFAULT", "RESTRICT", "NO ACTION"}
ON_DELETE_ALIASES = {
    "SET_NULL": "SET NULL",
    "SET_DEFAULT": "SET DEFAULT",
    "NO_ACTION": "NO ACTION",
}

VALID_CARDINALITIES = {"one-to-one", "one-to-many", "many-to-many"}
CARDINALITY_ALIASES = {
    "1:1": "one-to-one",
    "1-1": "one-to-one",
    "one_to_one": "one-to-one",
    "1:n": "one-to-many",
    "1:m": "one-to-many",
    "1-n": "one-to-many",
    "1-m": "one-to-many",
    "one_to_many": "one-to-many",
    "many-to-one": "one-to-many",
    "n:1": "one-to-many",
    "m:1": "one-to-many",
    "n:m": "many-to-many",
    "m:n": "many-to-many",
    "m:m": "many-to-many",
    "many_to_many": "many-to-many",
}

VALID_INDEX_TYPES = {"btree", "hash", "gin", "gist"}


def _normalize_column_type(raw_type: Any) -> str:
    if not isinstance(raw_type, str):
        return "varchar"
    cleaned = raw_type.strip().lower().split("(")[0].strip()
    if cleaned in VALID_COLUMN_TYPES:
        return cleaned
    if cleaned in COLUMN_TYPE_ALIASES:
        return COLUMN_TYPE_ALIASES[cleaned]
    if "int" in cleaned:
        return "integer"
    if "char" in cleaned or "str" in cleaned:
        return "varchar"
    if "text" in cleaned:
        return "text"
    if "time" in cleaned:
        return "timestamptz"
    if "dec" in cleaned or "num" in cleaned:
        return "decimal"
    return "varchar"


def _normalize_on_delete(raw_action: Any, default: str = "CASCADE") -> str:
    if not isinstance(raw_action, str):
        return default
    cleaned = raw_action.strip().upper().replace("-", " ")
    if cleaned in VALID_ON_DELETE:
        return cleaned
    if cleaned in ON_DELETE_ALIASES:
        return ON_DELETE_ALIASES[cleaned]
    underscored = cleaned.replace(" ", "_")
    if underscored in ON_DELETE_ALIASES:
        return ON_DELETE_ALIASES[underscored]
    return default


def _normalize_cardinality(raw_card: Any) -> str:
    if not isinstance(raw_card, str):
        return "one-to-many"
    cleaned = raw_card.strip().lower()
    if cleaned in VALID_CARDINALITIES:
        return cleaned
    return CARDINALITY_ALIASES.get(cleaned, "one-to-many")


class SchemaValidator:
    """Validates and repairs LLM-generated schemas."""
    
    def __init__(self):
        self.warnings: List[str] = []

    def validate_and_repair(self, schema_dict: dict) -> Tuple[dict, List[str]]:
        """
        Main entry point. Takes a raw schema dict from LLM and returns
        a cleaned, validated version with a list of warnings.
        """
        self.warnings = []
        
        # Ensure all required top-level fields exist
        schema_dict = self._ensure_top_level_fields(schema_dict)
        
        # Deduplicate tables
        schema_dict = self._deduplicate_tables(schema_dict)
        
        # Fix all tables
        table_names = set()
        for table in schema_dict.get("tables", []):
            self._ensure_table_fields(table)
            self._normalize_table_items(table)
            self._ensure_audit_columns(table)
            self._ensure_primary_key(table)
            self._auto_generate_fk_indexes(table)
            self._fill_missing_ids(table)
            table_names.add(table.get("name", ""))
        
        # Validate FK references
        self._validate_fk_references(schema_dict, table_names)
        
        # Normalize relationships & infer missing ones from FKs
        self._normalize_relationships(schema_dict)
        self._infer_relationships(schema_dict)
        
        # Normalize views, triggers, functions, procedures
        self._normalize_programmable_objects(schema_dict)

        # Fill missing IDs in all collections
        for key in ["relationships", "storedProcedures", "functions", "views", "triggers"]:
            for item in schema_dict.get(key, []):
                if not item.get("id"):
                    item["id"] = str(uuid.uuid4())
        
        return schema_dict, self.warnings

    def _normalize_table_items(self, table: dict):
        """Normalize columns, indexes, FKs, and check constraints so Pydantic validation succeeds."""
        table_name = table.get("name", "table")

        normalized_cols = []
        for col in table.get("columns", []):
            if not isinstance(col, dict) or not col.get("name"):
                continue
            raw_type = col.get("type", "varchar")
            norm_type = _normalize_column_type(raw_type)
            if isinstance(raw_type, str) and raw_type.lower() != norm_type:
                self.warnings.append(f"Normalized column type '{raw_type}' -> '{norm_type}' on {table_name}.{col.get('name')}")
            col["type"] = norm_type
            col["isPrimaryKey"] = bool(col.get("isPrimaryKey", False))
            col["isNullable"] = bool(col.get("isNullable", not col["isPrimaryKey"]))
            col["isUnique"] = bool(col.get("isUnique", col["isPrimaryKey"]))
            if col["type"] == "enum" and not col.get("enumValues"):
                col["enumValues"] = ["active", "inactive"]
            normalized_cols.append(col)
        table["columns"] = normalized_cols

        normalized_indexes = []
        for idx in table.get("indexes", []):
            if not isinstance(idx, dict) or not idx.get("columns"):
                continue
            idx.setdefault("name", f"idx_{table_name}_{'_'.join(idx['columns'])}")
            idx["isUnique"] = bool(idx.get("isUnique", False))
            idx_type = str(idx.get("type", "btree")).lower() if idx.get("type") else "btree"
            idx["type"] = idx_type if idx_type in VALID_INDEX_TYPES else "btree"
            normalized_indexes.append(idx)
        table["indexes"] = normalized_indexes

        normalized_fks = []
        for fk in table.get("foreignKeys", []):
            if not isinstance(fk, dict) or not fk.get("columnName") or not fk.get("referencedTable"):
                continue
            fk.setdefault("constraintName", f"fk_{table_name}_{fk['columnName']}")
            fk.setdefault("referencedColumn", "id")
            fk["onDelete"] = _normalize_on_delete(fk.get("onDelete"), "CASCADE")
            if fk.get("onUpdate"):
                fk["onUpdate"] = _normalize_on_delete(fk.get("onUpdate"), "CASCADE")
            normalized_fks.append(fk)
        table["foreignKeys"] = normalized_fks

        normalized_checks = []
        for chk in table.get("checkConstraints", []):
            if not isinstance(chk, dict) or not chk.get("expression"):
                continue
            chk.setdefault("name", f"chk_{table_name}_{len(normalized_checks) + 1}")
            normalized_checks.append(chk)
        table["checkConstraints"] = normalized_checks

    def _normalize_relationships(self, schema: dict):
        """Normalize relationship fields."""
        valid_rels = []
        for rel in schema.get("relationships", []):
            if not isinstance(rel, dict):
                continue
            if not rel.get("sourceTable") or not rel.get("targetTable"):
                continue
            rel.setdefault("name", f"{rel['sourceTable']}_to_{rel['targetTable']}")
            rel.setdefault("sourceColumn", "id")
            rel.setdefault("targetColumn", f"{rel['sourceTable'].rstrip('s')}_id")
            rel["cardinality"] = _normalize_cardinality(rel.get("cardinality"))
            rel["onDelete"] = _normalize_on_delete(rel.get("onDelete"), "CASCADE")
            valid_rels.append(rel)
        schema["relationships"] = valid_rels

    def _normalize_programmable_objects(self, schema: dict):
        """Normalize stored procedures, functions, views, and triggers."""
        valid_procs = []
        for proc in schema.get("storedProcedures", []):
            if not isinstance(proc, dict) or not proc.get("name"):
                continue
            proc.setdefault("body", "BEGIN\n  NULL;\nEND;")
            params = []
            for p in proc.get("parameters", []):
                if not isinstance(p, dict) or not p.get("name"):
                    continue
                p["type"] = _normalize_column_type(p.get("type", "varchar"))
                direction = str(p.get("direction", "IN")).upper()
                p["direction"] = direction if direction in {"IN", "OUT", "INOUT"} else "IN"
                params.append(p)
            proc["parameters"] = params
            if proc.get("returnType") not in (None, "void", "table"):
                proc["returnType"] = _normalize_column_type(proc.get("returnType"))
            if proc.get("language") not in (None, "sql", "plpgsql", "plsql"):
                proc["language"] = "plpgsql"
            valid_procs.append(proc)
        schema["storedProcedures"] = valid_procs

        valid_fns = []
        for fn in schema.get("functions", []):
            if not isinstance(fn, dict) or not fn.get("name"):
                continue
            fn.setdefault("body", "BEGIN\n  RETURN NULL;\nEND;")
            params = []
            for p in fn.get("parameters", []):
                if not isinstance(p, dict) or not p.get("name"):
                    continue
                p["type"] = _normalize_column_type(p.get("type", "varchar"))
                params.append(p)
            fn["parameters"] = params
            rt = fn.get("returnType", "void")
            if rt not in {"void", "table", "boolean", "trigger"}:
                fn["returnType"] = _normalize_column_type(rt)
            if fn.get("language") not in (None, "sql", "plpgsql", "plsql", "tsql"):
                fn["language"] = "plpgsql"
            fn["isDeterministic"] = bool(fn.get("isDeterministic", False))
            valid_fns.append(fn)
        schema["functions"] = valid_fns

        valid_views = []
        for view in schema.get("views", []):
            if not isinstance(view, dict) or not view.get("name") or not view.get("query"):
                continue
            view["isMaterialized"] = bool(view.get("isMaterialized", False))
            valid_views.append(view)
        schema["views"] = valid_views

        valid_triggers = []
        for trig in schema.get("triggers", []):
            if not isinstance(trig, dict) or not trig.get("name") or not trig.get("tableName"):
                continue
            timing = str(trig.get("timing", "BEFORE")).upper()
            trig["timing"] = timing if timing in {"BEFORE", "AFTER", "INSTEAD OF"} else "BEFORE"
            event = str(trig.get("event", "UPDATE")).upper()
            trig["event"] = event if event in {"INSERT", "UPDATE", "DELETE"} else "UPDATE"
            trig["forEachRow"] = bool(trig.get("forEachRow", True))
            trig.setdefault("body", "NEW.updated_at = CURRENT_TIMESTAMP; RETURN NEW;")
            valid_triggers.append(trig)
        schema["triggers"] = valid_triggers

    def _ensure_top_level_fields(self, schema: dict) -> dict:
        """Ensure all top-level fields exist with sensible defaults."""
        defaults = {
            "id": str(uuid.uuid4()),
            "name": "Generated Schema",
            "description": "AI-generated database schema",
            "tables": [],
            "relationships": [],
            "storedProcedures": [],
            "functions": [],
            "views": [],
            "triggers": [],
        }
        
        for key, default_val in defaults.items():
            if key not in schema or schema[key] is None:
                schema[key] = default_val
                if key not in ("id", "name", "description"):
                    self.warnings.append(f"Missing '{key}' field — added empty default")
        
        return schema

    def _deduplicate_tables(self, schema: dict) -> dict:
        """Remove duplicate table definitions (by name)."""
        seen = {}
        unique_tables = []
        
        for table in schema.get("tables", []):
            name = table.get("name", "").lower()
            if name in seen:
                self.warnings.append(f"Duplicate table '{name}' removed")
            else:
                seen[name] = True
                unique_tables.append(table)
        
        schema["tables"] = unique_tables
        return schema

    def _ensure_table_fields(self, table: dict):
        """Ensure a table has all required sub-arrays."""
        if "columns" not in table or not table["columns"]:
            table["columns"] = []
            self.warnings.append(f"Table '{table.get('name', '?')}' has no columns")
        
        if "indexes" not in table:
            table["indexes"] = []
        if "foreignKeys" not in table:
            table["foreignKeys"] = []
        if "checkConstraints" not in table:
            table["checkConstraints"] = []

    def _ensure_audit_columns(self, table: dict):
        """Add created_at and updated_at if missing."""
        col_names = {c.get("name", "").lower() for c in table.get("columns", [])}
        table_name = table.get("name", "unknown")
        
        if "created_at" not in col_names:
            table["columns"].append({
                "id": str(uuid.uuid4()),
                "name": "created_at",
                "type": "timestamptz",
                "isPrimaryKey": False,
                "isNullable": False,
                "isUnique": False,
                "defaultValue": "CURRENT_TIMESTAMP",
                "comment": "Record creation timestamp"
            })
            self.warnings.append(f"Added 'created_at' to table '{table_name}'")
        
        if "updated_at" not in col_names:
            table["columns"].append({
                "id": str(uuid.uuid4()),
                "name": "updated_at",
                "type": "timestamptz",
                "isPrimaryKey": False,
                "isNullable": False,
                "isUnique": False,
                "defaultValue": "CURRENT_TIMESTAMP",
                "comment": "Record last update timestamp"
            })
            self.warnings.append(f"Added 'updated_at' to table '{table_name}'")

    def _ensure_primary_key(self, table: dict):
        """Ensure at least one column is marked as primary key."""
        has_pk = any(c.get("isPrimaryKey", False) for c in table.get("columns", []))
        
        if not has_pk and table.get("columns"):
            # Check if there's a column named 'id'
            for col in table["columns"]:
                if col.get("name", "").lower() == "id":
                    col["isPrimaryKey"] = True
                    col["isNullable"] = False
                    col["isUnique"] = True
                    self.warnings.append(f"Marked 'id' as PK in table '{table.get('name', '?')}'")
                    return
            
            # If no 'id' column, add one
            table["columns"].insert(0, {
                "id": str(uuid.uuid4()),
                "name": "id",
                "type": "serial",
                "isPrimaryKey": True,
                "isNullable": False,
                "isUnique": True,
                "comment": "Primary key (auto-generated)"
            })
            self.warnings.append(f"Added missing 'id' PK column to table '{table.get('name', '?')}'")

    def _auto_generate_fk_indexes(self, table: dict):
        """Create indexes for all FK columns if not already indexed."""
        existing_index_cols = set()
        for idx in table.get("indexes", []):
            for col in idx.get("columns", []):
                existing_index_cols.add(col.lower())
        
        table_name = table.get("name", "unknown")
        
        for fk in table.get("foreignKeys", []):
            fk_col = fk.get("columnName", "")
            if fk_col.lower() not in existing_index_cols:
                idx_name = f"idx_{table_name}_{fk_col}"
                table["indexes"].append({
                    "id": str(uuid.uuid4()),
                    "name": idx_name,
                    "columns": [fk_col],
                    "isUnique": False,
                    "type": "btree"
                })
                existing_index_cols.add(fk_col.lower())
                self.warnings.append(f"Added index '{idx_name}' for FK column '{fk_col}' in '{table_name}'")

    def _fill_missing_ids(self, table: dict):
        """Fill in missing UUIDs for table and its children."""
        if not table.get("id"):
            table["id"] = str(uuid.uuid4())
        
        for col in table.get("columns", []):
            if not col.get("id"):
                col["id"] = str(uuid.uuid4())
        
        for idx in table.get("indexes", []):
            if not idx.get("id"):
                idx["id"] = str(uuid.uuid4())
        
        for fk in table.get("foreignKeys", []):
            if not fk.get("id"):
                fk["id"] = str(uuid.uuid4())
        
        for chk in table.get("checkConstraints", []):
            if not chk.get("id"):
                chk["id"] = str(uuid.uuid4())

    def _validate_fk_references(self, schema: dict, table_names: set):
        """Check that all FK references point to existing tables."""
        for table in schema.get("tables", []):
            for fk in table.get("foreignKeys", []):
                ref_table = fk.get("referencedTable", "")
                if ref_table.lower() not in {t.lower() for t in table_names}:
                    self.warnings.append(
                        f"FK '{fk.get('constraintName', '?')}' in table "
                        f"'{table.get('name', '?')}' references non-existent "
                        f"table '{ref_table}'"
                    )

    def _infer_relationships(self, schema: dict):
        """Infer relationships from FKs if the relationships array is empty or incomplete."""
        existing_rels = set()
        for rel in schema.get("relationships", []):
            key = f"{rel.get('sourceTable', '')}-{rel.get('targetTable', '')}"
            existing_rels.add(key)
            key_rev = f"{rel.get('targetTable', '')}-{rel.get('sourceTable', '')}"
            existing_rels.add(key_rev)
        
        for table in schema.get("tables", []):
            for fk in table.get("foreignKeys", []):
                ref_table = fk.get("referencedTable", "")
                table_name = table.get("name", "")
                
                key = f"{ref_table}-{table_name}"
                key_rev = f"{table_name}-{ref_table}"
                
                if key not in existing_rels and key_rev not in existing_rels:
                    schema["relationships"].append({
                        "id": str(uuid.uuid4()),
                        "name": f"{ref_table}_has_{table_name}",
                        "sourceTable": ref_table,
                        "sourceColumn": fk.get("referencedColumn", "id"),
                        "targetTable": table_name,
                        "targetColumn": fk.get("columnName", ""),
                        "cardinality": "one-to-many",
                        "onDelete": fk.get("onDelete", "CASCADE")
                    })
                    existing_rels.add(key)
                    self.warnings.append(
                        f"Inferred relationship: {ref_table} -> {table_name}"
                    )


# Singleton instance
schema_validator = SchemaValidator()
