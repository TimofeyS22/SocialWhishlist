from httpx import AsyncClient

from app.tests.conftest import create_wishlist_with_item, register_and_login


async def test_owner_cannot_see_guest_identity_in_items_view(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "owner1@example.com")
    auth_headers = {"Authorization": f"Bearer {token}"}

    wishlist, item_data = await create_wishlist_with_item(app_client, token, allow_group_funding=True)
    slug = wishlist["share_slug"]
    item_id = item_data["id"]

    reserve = await app_client.post(
        f"/public/{slug}/reserve", json={"item_id": item_id, "guest_alias": "FriendOne"}
    )
    assert reserve.status_code == 200

    contribute = await app_client.post(
        f"/public/{slug}/contribute", json={"item_id": item_id, "guest_alias": "FriendTwo", "amount": 50}
    )
    assert contribute.status_code == 200

    owner_items = await app_client.get(f"/wishlists/{wishlist['id']}/items", headers=auth_headers)
    assert owner_items.status_code == 200
    payload = owner_items.json()
    assert len(payload) == 1
    assert payload[0]["funded_amount"] == "50.00"
    assert "guest_alias" not in payload[0]
    assert "guest_token_hash" not in payload[0]


async def test_public_link_access_without_auth(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "owner2@example.com")
    wishlist, _ = await create_wishlist_with_item(app_client, token)
    slug = wishlist["share_slug"]

    public_resp = await app_client.get(f"/public/{slug}")
    assert public_resp.status_code == 200
    data = public_resp.json()
    assert data["title"] == "Test List"
    assert len(data["items"]) == 1
    assert "owner_id" not in data


async def test_invalid_slug_returns_404(app_client: AsyncClient) -> None:
    resp = await app_client.get("/public/nonexistent-slug-xxx")
    assert resp.status_code == 404


async def test_reserve_item_changes_status(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "owner3@example.com")
    wishlist, item_data = await create_wishlist_with_item(app_client, token)
    slug = wishlist["share_slug"]

    reserve = await app_client.post(
        f"/public/{slug}/reserve", json={"item_id": item_data["id"], "guest_alias": "GuestA"}
    )
    assert reserve.status_code == 200

    public_data = await app_client.get(f"/public/{slug}")
    items = public_data.json()["items"]
    assert items[0]["is_reserved"] is True
    assert items[0]["status"] == "reserved"


async def test_double_reserve_returns_conflict(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "owner4@example.com")
    wishlist, item_data = await create_wishlist_with_item(app_client, token)
    slug = wishlist["share_slug"]
    item_id = item_data["id"]

    first = await app_client.post(
        f"/public/{slug}/reserve", json={"item_id": item_id, "guest_alias": "GuestA"}
    )
    assert first.status_code == 200

    second = await app_client.post(
        f"/public/{slug}/reserve", json={"item_id": item_id, "guest_alias": "GuestB"}
    )
    assert second.status_code == 409


async def test_contribution_updates_progress(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "owner5@example.com")
    wishlist, item_data = await create_wishlist_with_item(
        app_client, token, allow_group_funding=True, target_price=100
    )
    slug = wishlist["share_slug"]
    item_id = item_data["id"]

    c1 = await app_client.post(
        f"/public/{slug}/contribute", json={"item_id": item_id, "guest_alias": "Alice", "amount": 30}
    )
    assert c1.status_code == 200

    public_data = (await app_client.get(f"/public/{slug}")).json()
    item = public_data["items"][0]
    assert item["funded_amount"] == "30.00"
    assert item["funding_progress_percent"] == 30

    c2 = await app_client.post(
        f"/public/{slug}/contribute", json={"item_id": item_id, "guest_alias": "Bob", "amount": 70}
    )
    assert c2.status_code == 200

    public_data2 = (await app_client.get(f"/public/{slug}")).json()
    item2 = public_data2["items"][0]
    assert item2["funded_amount"] == "100.00"
    assert item2["funding_progress_percent"] == 100
    assert item2["status"] == "funded"


async def test_contribution_below_minimum_rejected(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "owner6@example.com")
    wishlist, item_data = await create_wishlist_with_item(
        app_client, token, allow_group_funding=True, target_price=1000
    )
    slug = wishlist["share_slug"]

    resp = await app_client.post(
        f"/public/{slug}/contribute",
        json={"item_id": item_data["id"], "guest_alias": "Cheap", "amount": 1},
    )
    assert resp.status_code == 400
    assert "minimum" in resp.json()["detail"].lower()


async def test_contribution_to_non_group_funding_item_rejected(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "owner7@example.com")
    wishlist, item_data = await create_wishlist_with_item(
        app_client, token, allow_group_funding=False
    )
    slug = wishlist["share_slug"]

    resp = await app_client.post(
        f"/public/{slug}/contribute",
        json={"item_id": item_data["id"], "guest_alias": "Guest", "amount": 50},
    )
    assert resp.status_code == 400


async def test_reserve_nonexistent_item_returns_404(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "owner8@example.com")
    wishlist, _ = await create_wishlist_with_item(app_client, token)
    slug = wishlist["share_slug"]

    resp = await app_client.post(
        f"/public/{slug}/reserve",
        json={"item_id": "nonexistent-id", "guest_alias": "Guest"},
    )
    assert resp.status_code == 404
