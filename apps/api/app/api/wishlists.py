from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Depends, status
from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_session_dep
from app.models.user import User
from app.models.wishlist import Wishlist, WishlistShareLink
from app.schemas.wishlist import WishItemCreate, WishItemRead, WishItemUpdate, WishlistCreate, WishlistRead, WishlistUpdate
from app.services.wishlist_service import (
    create_item,
    create_wishlist,
    delete_item,
    delete_wishlist,
    get_owner_wishlist,
    list_items_for_owner,
    list_user_wishlists,
    update_item,
    update_wishlist,
)

router = APIRouter(prefix="/wishlists", tags=["wishlists"])


async def _to_read_model(session: AsyncSession, wishlist: Wishlist) -> WishlistRead:
    slug_stmt: Select[tuple[WishlistShareLink]] = (
        select(WishlistShareLink).where(WishlistShareLink.wishlist_id == wishlist.id).limit(1)
    )
    share_link = await session.scalar(slug_stmt)
    return WishlistRead(
        id=wishlist.id,
        title=wishlist.title,
        description=wishlist.description,
        currency=wishlist.currency,
        min_contribution=Decimal(wishlist.min_contribution),
        created_at=wishlist.created_at,
        share_slug=share_link.slug if share_link else None,
    )


@router.get("", response_model=list[WishlistRead])
async def list_wishlists(
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> list[WishlistRead]:
    wishlists = await list_user_wishlists(session, user)
    return [await _to_read_model(session, w) for w in wishlists]


@router.post("", response_model=WishlistRead, status_code=status.HTTP_201_CREATED)
async def create_wishlist_endpoint(
    payload: WishlistCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> WishlistRead:
    wishlist = await create_wishlist(session, user, payload)
    return await _to_read_model(session, wishlist)


@router.get("/{wishlist_id}", response_model=WishlistRead)
async def get_wishlist_endpoint(
    wishlist_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> WishlistRead:
    wishlist = await get_owner_wishlist(session, user, wishlist_id)
    return await _to_read_model(session, wishlist)


@router.patch("/{wishlist_id}", response_model=WishlistRead)
async def update_wishlist_endpoint(
    wishlist_id: str,
    payload: WishlistUpdate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> WishlistRead:
    wishlist = await update_wishlist(session, user, wishlist_id, payload)
    return await _to_read_model(session, wishlist)


@router.delete("/{wishlist_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_wishlist_endpoint(
    wishlist_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> None:
    await delete_wishlist(session, user, wishlist_id)


@router.get("/{wishlist_id}/items", response_model=list[WishItemRead])
async def list_items_endpoint(
    wishlist_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> list[WishItemRead]:
    return await list_items_for_owner(session, user, wishlist_id)


@router.post("/{wishlist_id}/items", response_model=WishItemRead, status_code=status.HTTP_201_CREATED)
async def create_item_endpoint(
    wishlist_id: str,
    payload: WishItemCreate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> WishItemRead:
    item = await create_item(session, user, wishlist_id, payload)
    return WishItemRead(
        id=item.id,
        wishlist_id=item.wishlist_id,
        name=item.name,
        item_url=item.item_url,
        image_url=item.image_url,
        notes=item.notes,
        target_price=Decimal(item.target_price),
        allow_group_funding=item.allow_group_funding,
        status=item.status.value.lower(),
        funded_amount=Decimal("0.00"),
        funding_progress_percent=0,
        is_reserved=False,
    )


@router.patch("/{wishlist_id}/items/{item_id}", response_model=WishItemRead)
async def update_item_endpoint(
    wishlist_id: str,
    item_id: str,
    payload: WishItemUpdate,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> WishItemRead:
    item = await update_item(session, user, wishlist_id, item_id, payload)
    return WishItemRead(
        id=item.id,
        wishlist_id=item.wishlist_id,
        name=item.name,
        item_url=item.item_url,
        image_url=item.image_url,
        notes=item.notes,
        target_price=Decimal(item.target_price),
        allow_group_funding=item.allow_group_funding,
        status=item.status.value.lower(),
        funded_amount=Decimal("0.00"),
        funding_progress_percent=0,
        is_reserved=item.status.value.lower() == "reserved",
    )


@router.delete("/{wishlist_id}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_item_endpoint(
    wishlist_id: str,
    item_id: str,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session_dep),
) -> None:
    await delete_item(session, user, wishlist_id, item_id)
