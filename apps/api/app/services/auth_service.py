from __future__ import annotations

from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import Select, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.auth import RefreshToken
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse


async def register_user(session: AsyncSession, payload: RegisterRequest) -> User:
    existing_user_stmt: Select[tuple[User]] = select(User).where(User.email == payload.email.lower())
    existing_user = await session.scalar(existing_user_stmt)
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")

    user = User(
        email=payload.email.lower(),
        display_name=payload.display_name.strip(),
        password_hash=hash_password(payload.password),
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user


async def login_user(session: AsyncSession, payload: LoginRequest) -> TokenResponse:
    stmt: Select[tuple[User]] = select(User).where(User.email == payload.email.lower())
    user = await session.scalar(stmt)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return await issue_tokens(session, user)


async def issue_tokens(session: AsyncSession, user: User) -> TokenResponse:
    access_token = create_access_token(user.id)
    refresh_token, expires_at = create_refresh_token(user.id)

    refresh_record = RefreshToken(
        user_id=user.id,
        token_hash=hash_token(refresh_token),
        expires_at=expires_at,
        revoked=False,
    )
    session.add(refresh_record)
    await session.commit()

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


async def logout_user(session: AsyncSession, user_id: str) -> None:
    stmt = select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked.is_(False))
    tokens = (await session.scalars(stmt)).all()
    for token in tokens:
        token.revoked = True
    await session.commit()


async def rotate_refresh_token(session: AsyncSession, raw_refresh_token: str) -> TokenResponse:
    try:
        decoded = decode_token(raw_refresh_token)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc

    if decoded.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")

    token_hash = hash_token(raw_refresh_token)
    now = datetime.now(UTC)
    stmt: Select[tuple[RefreshToken]] = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    stored = await session.scalar(stmt)

    if not stored:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired")

    expires_at = stored.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)

    if stored.revoked or expires_at < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired")

    stored.revoked = True
    user = await session.get(User, stored.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    return await issue_tokens(session, user)
