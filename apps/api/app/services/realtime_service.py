from __future__ import annotations

import json
from datetime import UTC, datetime
from typing import Any

from redis.asyncio import Redis

from app.core.config import get_settings

settings = get_settings()


class RealtimePublisher:
    def __init__(self) -> None:
        self.redis = Redis.from_url(settings.REDIS_URL, decode_responses=True)

    async def publish(self, wishlist_id: str, event_type: str, payload: dict[str, Any]) -> None:
        channel = f"wishlist:{wishlist_id}:events"
        message = json.dumps(
            {
                "type": event_type,
                "wishlistId": wishlist_id,
                "timestamp": datetime.now(UTC).isoformat(),
                "payload": payload,
            }
        )
        await self.redis.publish(channel, message)


publisher = RealtimePublisher()
