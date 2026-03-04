from httpx import AsyncClient


async def test_register_login_refresh_flow(app_client: AsyncClient) -> None:
    reg = await app_client.post(
        "/auth/register",
        json={"email": "alice@example.com", "password": "verysecure123", "display_name": "Alice"},
    )
    assert reg.status_code == 201
    assert reg.json()["email"] == "alice@example.com"
    assert reg.json()["display_name"] == "Alice"

    login = await app_client.post(
        "/auth/login", json={"email": "alice@example.com", "password": "verysecure123"}
    )
    assert login.status_code == 200
    tokens = login.json()
    assert "access_token" in tokens
    assert "refresh_token" in tokens
    assert tokens["token_type"] == "bearer"

    me = await app_client.get("/auth/me", headers={"Authorization": f"Bearer {tokens['access_token']}"})
    assert me.status_code == 200
    assert me.json()["display_name"] == "Alice"

    refresh = await app_client.post("/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert refresh.status_code == 200
    rotated = refresh.json()
    assert rotated["refresh_token"] != tokens["refresh_token"]


async def test_duplicate_email_registration(app_client: AsyncClient) -> None:
    await app_client.post(
        "/auth/register",
        json={"email": "bob@example.com", "password": "verysecure123", "display_name": "Bob"},
    )
    dup = await app_client.post(
        "/auth/register",
        json={"email": "bob@example.com", "password": "anotherpw123", "display_name": "Bob2"},
    )
    assert dup.status_code == 400
    assert "already registered" in dup.json()["detail"].lower()


async def test_wrong_password(app_client: AsyncClient) -> None:
    await app_client.post(
        "/auth/register",
        json={"email": "carol@example.com", "password": "verysecure123", "display_name": "Carol"},
    )
    login = await app_client.post(
        "/auth/login", json={"email": "carol@example.com", "password": "wrongpassword1"}
    )
    assert login.status_code == 401


async def test_invalid_token_returns_401(app_client: AsyncClient) -> None:
    me = await app_client.get("/auth/me", headers={"Authorization": "Bearer invalid-token"})
    assert me.status_code == 401


async def test_no_token_returns_401(app_client: AsyncClient) -> None:
    me = await app_client.get("/auth/me")
    assert me.status_code == 401


async def test_used_refresh_token_cannot_be_reused(app_client: AsyncClient) -> None:
    await app_client.post(
        "/auth/register",
        json={"email": "dan@example.com", "password": "verysecure123", "display_name": "Dan"},
    )
    login = await app_client.post(
        "/auth/login", json={"email": "dan@example.com", "password": "verysecure123"}
    )
    old_refresh = login.json()["refresh_token"]
    first_rotate = await app_client.post("/auth/refresh", json={"refresh_token": old_refresh})
    assert first_rotate.status_code == 200

    second_rotate = await app_client.post("/auth/refresh", json={"refresh_token": old_refresh})
    assert second_rotate.status_code == 401


async def test_logout_revokes_tokens(app_client: AsyncClient) -> None:
    await app_client.post(
        "/auth/register",
        json={"email": "eve@example.com", "password": "verysecure123", "display_name": "Eve"},
    )
    login = await app_client.post(
        "/auth/login", json={"email": "eve@example.com", "password": "verysecure123"}
    )
    tokens = login.json()
    logout = await app_client.post(
        "/auth/logout", headers={"Authorization": f"Bearer {tokens['access_token']}"}
    )
    assert logout.status_code == 204

    refresh_after = await app_client.post(
        "/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert refresh_after.status_code == 401


async def test_register_validation(app_client: AsyncClient) -> None:
    short_pw = await app_client.post(
        "/auth/register",
        json={"email": "x@x.com", "password": "short", "display_name": "X"},
    )
    assert short_pw.status_code == 422

    bad_email = await app_client.post(
        "/auth/register",
        json={"email": "not-email", "password": "verysecure123", "display_name": "X"},
    )
    assert bad_email.status_code == 422
