from __future__ import annotations

import enum
import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class WishlistVisibility(str, enum.Enum):
    PRIVATE = "private"
    SHARED = "shared"


class Wishlist(Base):
    __tablename__ = "wishlists"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    currency: Mapped[str] = mapped_column(String(8), nullable=False, default="USD")
    visibility: Mapped[WishlistVisibility] = mapped_column(
        Enum(WishlistVisibility), nullable=False, default=WishlistVisibility.PRIVATE
    )
    min_contribution: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False, default=5)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    owner = relationship("User", back_populates="wishlists")
    items = relationship("WishItem", back_populates="wishlist", cascade="all, delete-orphan")
    share_links = relationship("WishlistShareLink", back_populates="wishlist", cascade="all, delete-orphan")


class WishlistShareLink(Base):
    __tablename__ = "wishlist_share_links"
    __table_args__ = (UniqueConstraint("wishlist_id", "slug", name="uq_wishlist_slug"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    wishlist_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("wishlists.id", ondelete="CASCADE"), nullable=False, index=True
    )
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    wishlist = relationship("Wishlist", back_populates="share_links")
