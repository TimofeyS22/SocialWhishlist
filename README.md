# Social WishList MVP

Monorepo for a social wishlist web app:

- `apps/web`: Next.js frontend (App Router, TypeScript)
- `apps/api`: FastAPI backend (PostgreSQL, Redis, WebSocket)
- `packages/shared`: shared event and DTO schemas
- `infra`: local Docker Compose for PostgreSQL and Redis

## Как запустить проект

### 1. Инфраструктура (Postgres + Redis)

Из корня репозитория:

```bash
docker compose -f infra/docker-compose.yml up -d
```

Postgres: порт **5433**, Redis: **6379**.

### 2. Backend (FastAPI)

```bash
cd apps/api
cp .env.example .env   # если ещё не создавали
python3 -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
alembic upgrade head
uvicorn app.main:app --reload --port 8100
```

API: **http://localhost:8100**, документация: **http://localhost:8100/docs**.

В `.env` должны быть: `DATABASE_URL` с хостом `localhost:5433`, `CORS_ORIGINS` с адресом фронта (например `http://localhost:3000` или `["http://localhost:3000"]`).

### 3. Frontend (Next.js)

В **новом терминале**, из корня:

```bash
npm install
cp apps/web/.env.example apps/web/.env.local   # если ещё не создавали
npm run dev:web
```

Сайт: **http://localhost:3000**. Если порт 3000 занят: `cd apps/web && npm run dev -- --port 3100` (тогда открывай **http://localhost:3100**).

В `apps/web/.env.local`: `NEXT_PUBLIC_API_URL=http://localhost:8100`, `NEXT_PUBLIC_WS_URL=ws://localhost:8100`.

### 4. Проверка

- Сайт: http://localhost:3000 (или 3100)
- Вход/регистрация: `/auth`
- Кабинет: `/dashboard`
- Health API: http://localhost:8100/health/live

## Quick start (кратко)

1. `docker compose -f infra/docker-compose.yml up -d`
2. `cd apps/api && cp .env.example .env && python3 -m venv .venv && source .venv/bin/activate && pip install -e '.[dev]' && alembic upgrade head && uvicorn app.main:app --reload --port 8100`
3. В другом терминале: `npm install && cp apps/web/.env.example apps/web/.env.local && npm run dev:web`

## Для работодателя: как быстро протестировать

### Вариант A: Web (самый простой)

1. Поднять инфраструктуру:
   - `docker compose -f infra/docker-compose.yml up -d`
2. Запустить API:
   - `cd apps/api`
   - `cp .env.example .env`
   - `python3 -m venv .venv && source .venv/bin/activate`
   - `pip install -e '.[dev]'`
   - `alembic upgrade head`
   - `uvicorn app.main:app --reload --port 8100`
3. Запустить фронтенд:
   - `npm install`
   - `cp apps/web/.env.example apps/web/.env.local`
   - `npm run dev:web`
4. Открыть:
   - `http://localhost:3000/auth`

### Вариант B: iOS app (React Native CLI)

Требуется Mac + Xcode.

1. Инфраструктура:
   - `docker compose -f infra/docker-compose.yml up -d`
2. API для мобильного клиента:
   - `cd apps/api`
   - `cp .env.example .env`
   - `python3 -m venv .venv && source .venv/bin/activate`
   - `pip install -e '.[dev]'`
   - `alembic upgrade head`
   - `uvicorn app.main:app --reload --port 8000`
3. iOS зависимости:
   - `npm install`
   - `cd apps/mobile/ios`
   - `bundle install`
   - `bundle exec pod install --repo-update`
4. Запуск приложения:
   - в одном терминале: `npm --workspace @wishlist/mobile run start -- --reset-cache`
   - в другом терминале: `npm --workspace @wishlist/mobile run ios`

### Smoke test checklist

- Регистрация / логин.
- Создание вишлиста и 1-2 подарков.
- Редактирование названий (inline edit).
- Удаление с undo через toast.
- Переход в публичный экран по slug, резерв и вклад.
- Проверка realtime/активности.

## Planned feature set

- Email/password auth with JWT access + refresh tokens
- Wishlist CRUD and public share links
- Gift reservation and group contributions
- Privacy-safe owner view (no contributor identities)
- Realtime updates over WebSocket (Redis pub/sub)
