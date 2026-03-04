# API service

## Local run

1. Copy env template:
   - `cp .env.example .env`
2. Start infrastructure from repository root:
   - `docker compose -f infra/docker-compose.yml up -d`
3. Create virtualenv and install:
   - `python3 -m venv .venv`
   - `source .venv/bin/activate`
   - `pip install -e '.[dev]'`
4. Run migrations:
   - `alembic upgrade head`
5. Start API:
   - `uvicorn app.main:app --reload --port 8000`

## Test

- `source .venv/bin/activate && pytest`
