import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core.models import SchemaDefinition
from services.schema_validator import SchemaValidator


def test_validator_repairs_and_normalizes_types():
    validator = SchemaValidator()
    raw = {
        "name": "Ecommerce",
        "dialect": "postgresql",
        "tables": [
            {
                "name": "users",
                "columns": [
                    {"name": "id", "type": "int", "isPrimaryKey": False},
                    {"name": "email", "type": "nvarchar", "length": 255},
                    {"name": "is_active", "type": "bool"},
                    {"name": "balance", "type": "money"},
                    {"name": "last_login", "type": "datetime"},
                ],
                "indexes": [],
                "foreignKeys": [],
            },
            {
                "name": "orders",
                "columns": [
                    {"name": "id", "type": "int8", "isPrimaryKey": True},
                    {"name": "user_id", "type": "int"},
                ],
                "foreignKeys": [
                    {
                        "columnName": "user_id",
                        "referencedTable": "users",
                        "onDelete": "SET_NULL",
                    }
                ],
            },
        ],
        "relationships": [
            {
                "sourceTable": "users",
                "targetTable": "orders",
                "cardinality": "1:N",
                "onDelete": "NO_ACTION",
            }
        ],
    }

    repaired, warnings = validator.validate_and_repair(raw)
    repaired["createdAt"] = "2026-01-01T00:00:00Z"
    repaired["updatedAt"] = "2026-01-01T00:00:00Z"

    schema = SchemaDefinition(**repaired)
    users = schema.tables[0]
    orders = schema.tables[1]

    col_types = {c.name: c.type for c in users.columns}
    assert col_types["id"] == "integer"
    assert col_types["email"] == "varchar"
    assert col_types["is_active"] == "boolean"
    assert col_types["balance"] == "decimal"
    assert col_types["last_login"] == "timestamp"
    assert "created_at" in col_types
    assert "updated_at" in col_types
    assert any(c.name == "id" and c.isPrimaryKey for c in users.columns)

    assert orders.foreignKeys[0].onDelete == "SET NULL"
    assert orders.foreignKeys[0].referencedColumn == "id"
    assert any("user_id" in idx.columns for idx in orders.indexes)
    assert schema.relationships[0].cardinality == "one-to-many"
    assert schema.relationships[0].onDelete == "NO ACTION"
    assert len(warnings) > 0


def test_validator_deduplicates_tables_and_infers_relationships():
    validator = SchemaValidator()
    raw = {
        "name": "Blog",
        "dialect": "mysql",
        "tables": [
            {
                "name": "authors",
                "columns": [{"name": "id", "type": "serial", "isPrimaryKey": True}],
            },
            {
                "name": "authors",
                "columns": [{"name": "id", "type": "serial", "isPrimaryKey": True}],
            },
            {
                "name": "articles",
                "columns": [
                    {"name": "id", "type": "serial", "isPrimaryKey": True},
                    {"name": "author_id", "type": "integer"},
                ],
                "foreignKeys": [
                    {
                        "columnName": "author_id",
                        "referencedTable": "authors",
                        "referencedColumn": "id",
                        "onDelete": "CASCADE",
                    }
                ],
            },
        ],
    }

    repaired, warnings = validator.validate_and_repair(raw)
    assert len(repaired["tables"]) == 2
    assert len(repaired["relationships"]) == 1
    assert repaired["relationships"][0]["sourceTable"] == "authors"
    assert repaired["relationships"][0]["targetTable"] == "articles"
    assert any("Duplicate table" in w for w in warnings)
