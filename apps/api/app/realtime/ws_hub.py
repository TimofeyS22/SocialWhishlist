from __future__ import annotations

import asyncio
import contextlib
import json
from collections import defaultdict

from fastapi import WebSocket
from redis.asyncio import Redis

from app.core.config import get_settings

settings = get_settings()


class WishlistWsHub:
    def __init__(self) -> None:
        self.connections: dict[str, set[WebSocket]] = defaultdict(set)
        self.redis = Redis.from_url(settings.REDIS_URL, decode_responses=True)
        self._task: asyncio.Task[None] | None = None

    async def start(self) -> None:
        if self._task is None or self._task.done():
            self._task = asyncio.create_task(self._redis_listener())

    async def stop(self) -> None:
        if self._task and not self._task.done():
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._task

    async def connect(self, wishlist_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.connections[wishlist_id].add(websocket)

    async def disconnect(self, wishlist_id: str, websocket: WebSocket) -> None:
        self.connections[wishlist_id].discard(websocket)

    async def broadcast(self, wishlist_id: str, message: str) -> None:
        stale: list[WebSocket] = []
        for ws in self.connections[wishlist_id]:
            try:
                await ws.send_text(message)
            except Exception:  # noqa: BLE001
                stale.append(ws)
        for ws in stale:
            self.connections[wishlist_id].discard(ws)

    async def _redis_listener(self) -> None:
        pubsub = self.redis.pubsub()
        await pubsub.psubscribe("wishlist:*:events")
        async for event in pubsub.listen():
            if event.get("type") != "pmessage":
                continue
            channel = event["channel"]
            data = event["data"]
            if not isinstance(channel, str) or not isinstance(data, str):
                continue
            try:
                parsed = json.loads(data)
            except json.JSONDecodeError:
                continue
            wishlist_id = parsed.get("wishlistId")
            if not isinstance(wishlist_id, str):
                continue
            await self.broadcast(wishlist_id, data)


ws_hub = WishlistWsHub()
