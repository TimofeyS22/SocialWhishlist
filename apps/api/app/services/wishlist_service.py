from __future__ import annotations

import secrets
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.item import Contribution, ItemStatus, Reservation, WishItem
from app.models.user import User
from app.models.wishlist import Wishlist, WishlistShareLink, WishlistVisibility
from app.schemas.wishlist import (
    ContributionRequest,
    PublicWishlistRead,
    ReserveRequest,
    WishItemCreate,
    WishItemRead,
    WishItemUpdate,
    WishlistCreate,
    WishlistUpdate,
)
from app.services.realtime_service import publisher


def _build_item_read(item: WishItem, funded_amount: Decimal) -> WishItemRead:
    target = Decimal(item.target_price)
    funded = funded_amount.quantize(Decimal("0.01"))
    progress = int((funded / target) * 100) if target > 0 else 0
    if progress > 100:
        progress = 100
    return WishItemRead(
        id=item.id,
        wishlist_id=item.wishlist_id,
        name=item.name,
        item_url=item.item_url,
        image_url=item.image_url,
        notes=item.notes,
        target_price=target,
        allow_group_funding=item.allow_group_funding,
        status=item.status.value.lower(),
        funded_amount=funded,
        funding_progress_percent=progress,
        is_reserved=item.status == ItemStatus.RESERVED,
    )


async def create_wishlist(session: AsyncSession, user: User, payload: WishlistCreate) -> Wishlist:
    wishlist = Wishlist(
        owner_id=user.id,
        title=payload.title.strip(),
        description=payload.description,
        currency=payload.currency.upper(),
        min_contribution=payload.min_contribution,
        visibility=WishlistVisibility.SHARED,
    )
    session.add(wishlist)
    await session.flush()

    share_link = WishlistShareLink(wishlist_id=wishlist.id, slug=secrets.token_urlsafe(18), is_active=True)
    session.add(share_link)
    await session.commit()
    await session.refresh(wishlist)
    return wishlist


async def list_user_wishlists(session: AsyncSession, user: User) -> list[Wishlist]:
    stmt: Select[tuple[Wishlist]] = select(Wishlist).where(Wishlist.owner_id == user.id)
    result = await session.scalars(stmt.order_by(Wishlist.created_at.desc()))
    return list(result.all())


async def get_owner_wishlist(session: AsyncSession, user: User, wishlist_id: str) -> Wishlist:
    wishlist = await session.get(Wishlist, wishlist_id)
    if not wishlist or wishlist.owner_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wishlist not found")
    return wishlist


async def update_wishlist(
    session: AsyncSession, user: User, wishlist_id: str, payload: WishlistUpdate
) -> Wishlist:
    wishlist = await get_owner_wishlist(session, user, wishlist_id)
    for field in ["title", "description", "currency", "min_contribution"]:
        value = getattr(payload, field)
        if value is None:
            continue
        if field == "currency":
            value = value.upper()
        setattr(wishlist, field, value)
    await session.commit()
    await session.refresh(wishlist)
    return wishlist


async def delete_wishlist(session: AsyncSession, user: User, wishlist_id: str) -> None:
    wishlist = await get_owner_wishlist(session, user, wishlist_id)
    deleted_id = wishlist.id
    await session.delete(wishlist)
    await session.commit()
    await publisher.publish(
        deleted_id,
        "wishlist_deleted",
        {"wishlistId": deleted_id},
    )


async def create_item(
    session: AsyncSession, user: User, wishlist_id: str, payload: WishItemCreate
) -> WishItem:
    wishlist = await get_owner_wishlist(session, user, wishlist_id)
    item = WishItem(
        wishlist_id=wishlist.id,
        name=payload.name.strip(),
        item_url=str(payload.item_url) if payload.item_url else None,
        image_url=str(payload.image_url) if payload.image_url else None,
        notes=payload.notes,
        target_price=payload.target_price,
        allow_group_funding=payload.allow_group_funding,
        status=ItemStatus.AVAILABLE,
    )
    session.add(item)
    await session.commit()
    await session.refresh(item)
    return item


async def update_item(
    session: AsyncSession, user: User, wishlist_id: str, item_id: str, payload: WishItemUpdate
) -> WishItem:
    await get_owner_wishlist(session, user, wishlist_id)
    item = await session.get(WishItem, item_id)
    if not item or item.wishlist_id != wishlist_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    for field in ["name", "item_url", "image_url", "notes", "target_price", "allow_group_funding"]:
        value = getattr(payload, field)
        if value is None:
            continue
        if field in ("item_url", "image_url") and value is not None:
            value = str(value)
        setattr(item, field, value)
    await session.commit()
    await session.refresh(item)
    return item


async def delete_item(session: AsyncSession, user: User, wishlist_id: str, item_id: str) -> None:
    await get_owner_wishlist(session, user, wishlist_id)
    item = await session.get(WishItem, item_id)
    if not item or item.wishlist_id != wishlist_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    await session.delete(item)
    await session.commit()


async def release_reservation(
    session: AsyncSession, slug: str, item_id: str, guest_token_hash: str
) -> None:
    public_wishlist = await get_public_wishlist_by_slug(session, slug)
    item = await session.get(WishItem, item_id, with_for_update=True)
    if not item or item.wishlist_id != public_wishlist.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    reservation_stmt = select(Reservation).where(
        Reservation.item_id == item_id,
        Reservation.guest_token_hash == guest_token_hash,
    )
    reservation = await session.scalar(reservation_stmt)
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")
    await session.delete(reservation)
    remaining = await session.scalar(
        select(func.count()).select_from(Reservation).where(Reservation.item_id == item_id)
    )
    if remaining == 0:
        item.status = ItemStatus.AVAILABLE
    await session.commit()
    await publisher.publish(
        public_wishlist.id,
        "reservation_released",
        {"itemId": item.id, "isReserved": remaining > 0},
    )


async def list_items_for_owner(session: AsyncSession, user: User, wishlist_id: str) -> list[WishItemRead]:
    wishlist = await get_owner_wishlist(session, user, wishlist_id)
    stmt: Select[tuple[WishItem]] = select(WishItem).where(WishItem.wishlist_id == wishlist.id)
    items = list((await session.scalars(stmt.order_by(WishItem.created_at.asc()))).all())
    return await _items_with_aggregates(session, items)


async def _items_with_aggregates(session: AsyncSession, items: list[WishItem]) -> list[WishItemRead]:
    output: list[WishItemRead] = []
    for item in items:
        funded_stmt = select(func.coalesce(func.sum(Contribution.amount), 0)).where(
            Contribution.item_id == item.id
        )
        funded_amount = Decimal(await session.scalar(funded_stmt) or 0)
        output.append(_build_item_read(item, funded_amount))
    return output


async def get_public_wishlist_by_slug(session: AsyncSession, slug: str) -> PublicWishlistRead:
    link_stmt = (
        select(WishlistShareLink)
        .where(WishlistShareLink.slug == slug, WishlistShareLink.is_active.is_(True))
        .limit(1)
    )
    link = await session.scalar(link_stmt)
    if not link:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared wishlist not found")
    wishlist = await session.get(Wishlist, link.wishlist_id)
    if not wishlist:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared wishlist not found")

    items_stmt = select(WishItem).where(WishItem.wishlist_id == wishlist.id).order_by(WishItem.created_at.asc())
    items = list((await session.scalars(items_stmt)).all())
    item_reads = await _items_with_aggregates(session, items)
    return PublicWishlistRead(
        id=wishlist.id,
        title=wishlist.title,
        description=wishlist.description,
        currency=wishlist.currency,
        min_contribution=Decimal(wishlist.min_contribution),
        items=item_reads,
    )


async def reserve_item(session: AsyncSession, slug: str, payload: ReserveRequest, guest_token_hash: str) -> None:
    public_wishlist = await get_public_wishlist_by_slug(session, slug)
    item = await session.get(WishItem, payload.item_id, with_for_update=True)
    if not item or item.wishlist_id != public_wishlist.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if item.status == ItemStatus.RESERVED:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Item already reserved")

    reservation = Reservation(
        item_id=item.id,
        guest_alias=payload.guest_alias.strip(),
        guest_token_hash=guest_token_hash,
    )
    item.status = ItemStatus.RESERVED
    session.add(reservation)
    await session.commit()
    await publisher.publish(
        public_wishlist.id,
        "item_reserved",
        {"itemId": item.id, "isReserved": True},
    )


async def contribute_item(
    session: AsyncSession, slug: str, payload: ContributionRequest, guest_token_hash: str
) -> Decimal:
    public_wishlist = await get_public_wishlist_by_slug(session, slug)
    item = await session.get(WishItem, payload.item_id, with_for_update=True)
    if not item or item.wishlist_id != public_wishlist.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found")
    if not item.allow_group_funding:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Group funding is disabled")
    if payload.amount < Decimal(public_wishlist.min_contribution):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Amount below minimum contribution")

    contribution = Contribution(
        item_id=item.id,
        guest_alias=payload.guest_alias.strip(),
        guest_token_hash=guest_token_hash,
        amount=payload.amount,
    )
    session.add(contribution)
    await session.flush()

    funded_stmt = select(func.coalesce(func.sum(Contribution.amount), 0)).where(Contribution.item_id == item.id)
    funded_amount = Decimal(await session.scalar(funded_stmt) or 0)
    if funded_amount >= Decimal(item.target_price):
        item.status = ItemStatus.FUNDED
    else:
        item.status = ItemStatus.PARTIALLY_FUNDED
    await session.commit()

    progress = int((funded_amount / Decimal(item.target_price)) * 100) if item.target_price > 0 else 0
    if progress > 100:
        progress = 100
    await publisher.publish(
        public_wishlist.id,
        "funding_progress_updated",
        {
            "itemId": item.id,
            "fundedAmount": str(funded_amount.quantize(Decimal("0.01"))),
            "targetAmount": str(Decimal(item.target_price).quantize(Decimal("0.01"))),
            "progressPercent": progress,
        },
    )
    return funded_amount
