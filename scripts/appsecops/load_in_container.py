"""
Load AppSecOps dashboard into a running Superset instance.

Run inside the superset_app container:
  docker exec superset_app python /app/superset/examples/appsecops/load_in_container.py
"""

import logging
import sys
from pathlib import Path

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("appsecops_loader")

EXAMPLES_DIR = Path("/app/superset/examples/appsecops")
YAML_EXTENSIONS = {".yaml", ".yml"}

# ─── Bootstrap Flask app ────────────────────────────────────────────────────
from superset import create_app  # noqa: E402

app = create_app()

with app.app_context():
    from flask import current_app

    # ─── Step 1: Load parquet data into examples database ───────────────────
    logger.info("Step 1/3: Loading parquet data into examples database")

    from superset.connectors.sqla.models import SqlaTable
    from superset.extensions import db
    from superset.utils.database import get_or_create_db

    try:
        import pandas as pd

        examples_uri = current_app.config.get("SQLALCHEMY_EXAMPLES_URI") or \
                       current_app.config.get("SQLALCHEMY_DATABASE_URI")
        logger.info("Examples DB URI: %s", examples_uri[:30] + "...")

        # Get examples SQLAlchemy engine
        from sqlalchemy import create_engine, text

        engine = create_engine(examples_uri)

        data_dir = EXAMPLES_DIR / "data"
        for parquet_file in sorted(data_dir.glob("*.parquet")):
            table_name = parquet_file.stem
            df = pd.read_parquet(parquet_file)
            df.to_sql(table_name, engine, if_exists="replace", index=False)
            logger.info("  Loaded %s (%d rows)", table_name, len(df))

    except Exception as exc:
        logger.error("Failed to load parquet data: %s", exc)
        sys.exit(1)

    # ─── Step 2: Build import contents dict ─────────────────────────────────
    logger.info("Step 2/3: Building import package")

    examples_db_uri = current_app.config.get("SQLALCHEMY_EXAMPLES_URI") or \
                      current_app.config.get("SQLALCHEMY_DATABASE_URI")

    DATABASE_UUID = "a2dc77af-e654-49bb-b321-40f6b559a1ee"

    # shared database config
    database_yaml = f"""database_name: examples
sqlalchemy_uri: {examples_db_uri}
expose_in_sqllab: true
allow_csv_upload: false
allow_ctas: false
allow_cvas: false
allow_dml: false
allow_run_async: false
cache_timeout: null
extra:
  allows_virtual_table_explore: true
uuid: {DATABASE_UUID}
version: 1.0.0
"""

    metadata_yaml = """version: 1.0.0
timestamp: '2026-03-20T00:00:00+00:00'
type: assets
"""

    contents: dict[str, str] = {
        "metadata.yaml": metadata_yaml,
        "databases/examples.yaml": database_yaml,
    }

    # datasets — strip the data_file field (not in this version's schema)
    datasets_dir = EXAMPLES_DIR / "datasets"
    for yaml_file in sorted(datasets_dir.glob("*.yaml")):
        import re
        content = yaml_file.read_text()
        # Remove the data_file line (not a valid field in this Superset version)
        content = re.sub(r'^data_file:.*\n', '', content, flags=re.MULTILINE)
        contents[f"datasets/examples/{yaml_file.name}"] = content

    # charts
    charts_dir = EXAMPLES_DIR / "charts"
    for yaml_file in sorted(charts_dir.glob("*.yaml")):
        content = yaml_file.read_text()
        contents[f"charts/appsecops/{yaml_file.name}"] = content

    # dashboard
    dashboard_yaml_path = EXAMPLES_DIR / "dashboard.yaml"
    if dashboard_yaml_path.exists():
        contents["dashboards/appsecops.yaml"] = dashboard_yaml_path.read_text()

    logger.info("  %d files in import package", len(contents))

    # ─── Step 3: Import via ImportExamplesCommand ────────────────────────────
    logger.info("Step 3/3: Importing datasets, charts, and dashboard")

    try:
        from superset.commands.importers.v1.examples import ImportExamplesCommand

        command = ImportExamplesCommand(contents, overwrite=True, force_data=False)
        command.run()
        logger.info("SUCCESS: AppSecOps dashboard imported!")
        logger.info("Open: http://localhost:8088/dashboard/list/")
    except Exception as exc:
        logger.error("Import failed: %s", exc)
        import traceback
        traceback.print_exc()
        sys.exit(1)
