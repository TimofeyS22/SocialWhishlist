from __future__ import annotations

from collections.abc import AsyncGenerator, Generator

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.api.deps import get_db_session
from app.db.base import Base
from app.main import app as fastapi_app
from app.models import auth, item, user, wishlist  # noqa: F401


@pytest.fixture(scope="session")
def event_loop() -> Generator:
    import asyncio

    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture()
async def app_client() -> AsyncGenerator[AsyncClient]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    session_maker = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async def override_db_session() -> AsyncGenerator[AsyncSession]:
        async with session_maker() as session:
            yield session

    app: FastAPI = fastapi_app
    app.dependency_overrides[get_db_session] = override_db_session

    from app.services import realtime_service

    published_events: list[dict] = []

    async def noop_publish(wishlist_id: str, event_type: str, payload: dict) -> None:
        published_events.append(
            {"wishlist_id": wishlist_id, "event_type": event_type, "payload": payload}
        )

    realtime_service.publisher.publish = noop_publish  # type: ignore[assignment]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
        client.published_events = published_events  # type: ignore[attr-defined]
        yield client

    app.dependency_overrides.clear()
    await engine.dispose()


async def register_and_login(client: AsyncClient, email: str = "test@example.com") -> str:
    await client.post(
        "/auth/register",
        json={"email": email, "password": "verysecure123", "display_name": "Tester"},
    )
    login = await client.post("/auth/login", json={"email": email, "password": "verysecure123"})
    return login.json()["access_token"]


async def create_wishlist_with_item(
    client: AsyncClient,
    token: str,
    allow_group_funding: bool = False,
    target_price: int = 200,
) -> tuple[dict, dict]:
    wl = await client.post(
        "/wishlists",
        json={"title": "Test List", "description": "A test wishlist"},
        headers={"Authorization": f"Bearer {token}"},
    )
    wishlist_data = wl.json()
    item_resp = await client.post(
        f"/wishlists/{wishlist_data['id']}/items",
        json={
            "name": "Test Item",
            "target_price": target_price,
            "allow_group_funding": allow_group_funding,
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    return wishlist_data, item_resp.json()
