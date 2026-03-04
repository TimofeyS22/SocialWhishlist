from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, HttpUrl


class WishlistCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    description: str | None = None
    currency: str = Field(default="USD", min_length=3, max_length=8)
    min_contribution: Decimal = Field(default=Decimal("5.00"), ge=Decimal("1.00"))


class WishlistUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = None
    currency: str | None = Field(default=None, min_length=3, max_length=8)
    min_contribution: Decimal | None = Field(default=None, ge=Decimal("1.00"))


class WishlistRead(BaseModel):
    id: str
    title: str
    description: str | None
    currency: str
    min_contribution: Decimal
    created_at: datetime
    share_slug: str | None = None


class WishItemCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    item_url: HttpUrl | None = None
    image_url: HttpUrl | None = None
    notes: str | None = None
    target_price: Decimal = Field(ge=Decimal("1.00"))
    allow_group_funding: bool = False


class WishItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    item_url: HttpUrl | None = None
    image_url: HttpUrl | None = None
    notes: str | None = None
    target_price: Decimal | None = Field(default=None, ge=Decimal("1.00"))
    allow_group_funding: bool | None = None


class WishItemRead(BaseModel):
    id: str
    wishlist_id: str
    name: str
    item_url: str | None
    image_url: str | None
    notes: str | None
    target_price: Decimal
    allow_group_funding: bool
    status: str
    funded_amount: Decimal
    funding_progress_percent: int
    is_reserved: bool


class PublicWishlistRead(BaseModel):
    id: str
    title: str
    description: str | None
    currency: str
    min_contribution: Decimal
    items: list[WishItemRead]


class ReserveRequest(BaseModel):
    item_id: str
    guest_alias: str = Field(min_length=2, max_length=120)


class ReleaseReservationRequest(BaseModel):
    item_id: str


class ContributionRequest(BaseModel):
    item_id: str
    guest_alias: str = Field(min_length=2, max_length=120)
    amount: Decimal = Field(ge=Decimal("1.00"))
