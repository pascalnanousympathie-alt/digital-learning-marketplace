#!/usr/bin/env python3
"""Fail-closed checks for the Preview-only Operations Agent deployment config."""

from pathlib import Path
import tomllib

config_path = Path(__file__).resolve().parents[1] / "wrangler.toml"
with config_path.open("rb") as config_file:
    config = tomllib.load(config_file)

assert config.get("name") == "academie-numerique-ops-agent-preview"
assert config.get("main") == "src/index.js"
compatibility_flags = config.get("compatibility_flags", [])
assert "fetch_redirect_error" in compatibility_flags, (
    "Fixed readiness probes require support for redirect='error' before network I/O."
)
assert "no_fetch_redirect_error" not in compatibility_flags, (
    "Readiness probes must retain their fail-closed redirect policy."
)
assert config.get("workers_dev") is False, "The Worker must not expose a workers.dev URL."
assert not config.get("routes"), "Custom routes are not permitted for this internal service."
assert not config.get("triggers"), "No scheduled jobs are enabled in the first phase."

bindings = config.get("durable_objects", {}).get("bindings", [])
assert bindings == [{
    "name": "OPERATIONS_AGENT",
    "class_name": "OperationsAgent",
}], "Only the OperationsAgent SQLite Durable Object may be bound."

migrations = config.get("migrations", [])
assert migrations == [{
    "tag": "v1",
    "new_sqlite_classes": ["OperationsAgent"],
}], "The first deployment must create only the SQLite-backed OperationsAgent class."

variables = config.get("vars", {})
assert variables.get("AGENT_MODE") == "preview"
assert variables.get("APP_PREVIEW_ORIGIN") == (
    "https://scan-mainline-preview.academie-numerique-preview.pages.dev"
)

for forbidden_binding in ("d1_databases", "r2_buckets", "kv_namespaces", "ai", "services"):
    assert forbidden_binding not in config, (
        f"Unexpected external binding in the initial Agent config: {forbidden_binding}"
    )

print("Operations Agent config: Preview-only, private service binding, SQLite DO only.")
