# Deploy guide (Vercel + Railway)

## 1) Railway backend

Create services:

- `api` (from `apps/api`)
- `postgres` (Railway managed PostgreSQL)
- `redis` (Railway managed Redis)

Set `api` environment variables:

- `APP_ENV=production`
- `APP_DEBUG=false`
- `SECRET_KEY=<long-random-secret>`
- `DATABASE_URL=<Railway Postgres URL with postgresql+asyncpg scheme>`
- `REDIS_URL=<Railway Redis URL>`
- `CORS_ORIGINS=https://<your-vercel-domain>`

Run migrations in Railway shell:

- `alembic upgrade head`

Health checks:

- `/health/live`
- `/health/ready`

## 2) Vercel frontend

Import `apps/web` as project root.

Set environment variables:

- `NEXT_PUBLIC_API_URL=https://<your-railway-api-domain>`
- `NEXT_PUBLIC_WS_URL=wss://<your-railway-api-domain>`

Deploy and verify:

- `/auth` registration/login
- `/dashboard` create wishlist + add items
- `/s/<slug>` open from private/incognito window
- reserve/contribute updates appear without page reload
