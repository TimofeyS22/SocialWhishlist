from httpx import AsyncClient

from app.tests.conftest import create_wishlist_with_item, register_and_login


async def test_create_and_list_wishlists(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "wl1@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    create = await app_client.post(
        "/wishlists",
        json={"title": "Birthday", "description": "My birthday list", "currency": "EUR"},
        headers=headers,
    )
    assert create.status_code == 201
    data = create.json()
    assert data["title"] == "Birthday"
    assert data["currency"] == "EUR"
    assert data["share_slug"] is not None

    lists = await app_client.get("/wishlists", headers=headers)
    assert lists.status_code == 200
    assert len(lists.json()) == 1


async def test_update_wishlist(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "wl2@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    create = await app_client.post(
        "/wishlists", json={"title": "Old Title"}, headers=headers
    )
    wl_id = create.json()["id"]

    update = await app_client.patch(
        f"/wishlists/{wl_id}",
        json={"title": "New Title", "description": "Updated"},
        headers=headers,
    )
    assert update.status_code == 200
    assert update.json()["title"] == "New Title"
    assert update.json()["description"] == "Updated"


async def test_delete_wishlist(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "wl3@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    create = await app_client.post(
        "/wishlists", json={"title": "To Delete"}, headers=headers
    )
    wl_id = create.json()["id"]

    delete = await app_client.delete(f"/wishlists/{wl_id}", headers=headers)
    assert delete.status_code == 204

    get = await app_client.get(f"/wishlists/{wl_id}", headers=headers)
    assert get.status_code == 404


async def test_cannot_access_other_users_wishlist(app_client: AsyncClient) -> None:
    token1 = await register_and_login(app_client, "wl4a@example.com")
    token2 = await register_and_login(app_client, "wl4b@example.com")

    create = await app_client.post(
        "/wishlists",
        json={"title": "Private"},
        headers={"Authorization": f"Bearer {token1}"},
    )
    wl_id = create.json()["id"]

    get = await app_client.get(
        f"/wishlists/{wl_id}", headers={"Authorization": f"Bearer {token2}"}
    )
    assert get.status_code == 404


async def test_create_item_and_list(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "wl5@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    wl = await app_client.post("/wishlists", json={"title": "Items"}, headers=headers)
    wl_id = wl.json()["id"]

    item = await app_client.post(
        f"/wishlists/{wl_id}/items",
        json={"name": "Headphones", "target_price": 150, "allow_group_funding": True},
        headers=headers,
    )
    assert item.status_code == 201
    item_data = item.json()
    assert item_data["name"] == "Headphones"
    assert item_data["target_price"] == "150.00"

    items = await app_client.get(f"/wishlists/{wl_id}/items", headers=headers)
    assert items.status_code == 200
    assert len(items.json()) == 1


async def test_update_item(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "wl6@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    wishlist, item_data = await create_wishlist_with_item(app_client, token)

    update = await app_client.patch(
        f"/wishlists/{wishlist['id']}/items/{item_data['id']}",
        json={"name": "Updated Name", "target_price": 300},
        headers=headers,
    )
    assert update.status_code == 200
    assert update.json()["name"] == "Updated Name"
    assert update.json()["target_price"] == "300.00"


async def test_delete_item(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "wl7@example.com")
    headers = {"Authorization": f"Bearer {token}"}
    wishlist, item_data = await create_wishlist_with_item(app_client, token)

    delete = await app_client.delete(
        f"/wishlists/{wishlist['id']}/items/{item_data['id']}", headers=headers
    )
    assert delete.status_code == 204

    items = await app_client.get(f"/wishlists/{wishlist['id']}/items", headers=headers)
    assert len(items.json()) == 0


async def test_wishlist_share_slug_is_unique_per_list(app_client: AsyncClient) -> None:
    token = await register_and_login(app_client, "wl8@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    wl1 = (await app_client.post("/wishlists", json={"title": "List A"}, headers=headers)).json()
    wl2 = (await app_client.post("/wishlists", json={"title": "List B"}, headers=headers)).json()

    assert wl1["share_slug"] != wl2["share_slug"]
    assert wl1["share_slug"] is not None
    assert wl2["share_slug"] is not None
