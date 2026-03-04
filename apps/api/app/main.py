from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi import WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.public import router as public_router
from app.api.wishlists import router as wishlists_router
from app.core.config import get_settings
from app.realtime.ws_hub import ws_hub

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    await ws_hub.start()
    try:
        yield
    finally:
        await ws_hub.stop()


app = FastAPI(title=settings.APP_NAME, debug=settings.APP_DEBUG, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.trycloudflare\.com",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(wishlists_router)
app.include_router(public_router)


@app.websocket("/ws/wishlist/{wishlist_id}")
async def wishlist_ws(websocket: WebSocket, wishlist_id: str) -> None:
    await ws_hub.connect(wishlist_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        await ws_hub.disconnect(wishlist_id, websocket)


@app.get("/health/live")
async def health_live() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/ready")
async def health_ready() -> dict[str, str]:
    return {"status": "ready"}
