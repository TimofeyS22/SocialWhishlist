from __future__ import annotations

import secrets

from fastapi import APIRouter, Cookie, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_session_dep
from app.core.security import hash_token
from app.schemas.wishlist import ContributionRequest, PublicWishlistRead, ReleaseReservationRequest, ReserveRequest
from app.services.wishlist_service import contribute_item, get_public_wishlist_by_slug, release_reservation, reserve_item

router = APIRouter(prefix="/public", tags=["public"])
GUEST_COOKIE_NAME = "wishlist_guest_token"


def _resolve_guest_token(response: Response, existing_cookie: str | None) -> str:
    token = existing_cookie or secrets.token_urlsafe(32)
    if existing_cookie is None:
        response.set_cookie(
            key=GUEST_COOKIE_NAME,
            value=token,
            httponly=True,
            samesite="lax",
            secure=False,
            max_age=60 * 60 * 24 * 90,
        )
    return token


@router.get("/{share_slug}", response_model=PublicWishlistRead)
async def get_public_wishlist(
    share_slug: str,
    session: AsyncSession = Depends(get_session_dep),
) -> PublicWishlistRead:
    return await get_public_wishlist_by_slug(session, share_slug)


@router.post("/{share_slug}/reserve")
async def reserve_public_item(
    share_slug: str,
    payload: ReserveRequest,
    response: Response,
    session: AsyncSession = Depends(get_session_dep),
    guest_cookie: str | None = Cookie(default=None, alias=GUEST_COOKIE_NAME),
) -> dict[str, str]:
    token = _resolve_guest_token(response, guest_cookie)
    await reserve_item(session, share_slug, payload, hash_token(token))
    return {"status": "reserved"}


@router.post("/{share_slug}/release")
async def release_reservation_endpoint(
    share_slug: str,
    payload: ReleaseReservationRequest,
    response: Response,
    session: AsyncSession = Depends(get_session_dep),
    guest_cookie: str | None = Cookie(default=None, alias=GUEST_COOKIE_NAME),
) -> dict[str, str]:
    token = _resolve_guest_token(response, guest_cookie)
    await release_reservation(session, share_slug, payload.item_id, hash_token(token))
    return {"status": "released"}


@router.post("/{share_slug}/contribute")
async def contribute_public_item(
    share_slug: str,
    payload: ContributionRequest,
    response: Response,
    session: AsyncSession = Depends(get_session_dep),
    guest_cookie: str | None = Cookie(default=None, alias=GUEST_COOKIE_NAME),
) -> dict[str, str]:
    token = _resolve_guest_token(response, guest_cookie)
    funded_amount = await contribute_item(session, share_slug, payload, hash_token(token))
    return {"status": "contributed", "funded_amount": str(funded_amount)}
