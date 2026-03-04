import { PublicWishlist, TokenResponse, WishItem, Wishlist } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {})
    },
    cache: "no-store"
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed: ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") ?? "";
  const text = await response.text();

  if (!text.trim()) {
    return undefined as T;
  }

  if (!contentType.includes("application/json")) {
    return text as T;
  }

  return JSON.parse(text) as T;
}

function parseApiError(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) {
    return fallback;
  }
  try {
    const parsed = JSON.parse(error.message) as { detail?: string };
    if (typeof parsed.detail === "string" && parsed.detail.trim()) {
      return parsed.detail;
    }
  } catch {
    // Not a JSON payload.
  }
  return error.message || fallback;
}

export const api = {
  register(email: string, password: string, displayName: string) {
    return request<{ id: string; email: string; display_name: string; created_at: string }>(
      "/auth/register",
      {
        method: "POST",
        body: JSON.stringify({ email, password, display_name: displayName })
      }
    );
  },
  login(email: string, password: string) {
    return request<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
  },
  me(accessToken: string) {
    return request<{ id: string; email: string; display_name: string }>("/auth/me", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
  },
  listWishlists(accessToken: string) {
    return request<Wishlist[]>("/wishlists", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
  },
  createWishlist(accessToken: string, body: { title: string; description?: string }) {
    return request<Wishlist>("/wishlists", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body)
    });
  },
  listItems(accessToken: string, wishlistId: string) {
    return request<WishItem[]>(`/wishlists/${wishlistId}/items`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
  },
  createItem(
    accessToken: string,
    wishlistId: string,
    body: {
      name: string;
      target_price: number;
      item_url?: string;
      image_url?: string;
      notes?: string;
      allow_group_funding: boolean;
    }
  ) {
    return request<WishItem>(`/wishlists/${wishlistId}/items`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body)
    });
  },
  updateWishlist(accessToken: string, wishlistId: string, body: Partial<{ title: string; description: string; currency: string; min_contribution: number }>) {
    return request<Wishlist>(`/wishlists/${wishlistId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body)
    });
  },
  deleteWishlist(accessToken: string, wishlistId: string) {
    return request<void>(`/wishlists/${wishlistId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` }
    });
  },
  updateItem(
    accessToken: string,
    wishlistId: string,
    itemId: string,
    body: Partial<{ name: string; target_price: number; item_url: string; image_url: string; notes: string; allow_group_funding: boolean }>
  ) {
    return request<WishItem>(`/wishlists/${wishlistId}/items/${itemId}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body)
    });
  },
  deleteItem(accessToken: string, wishlistId: string, itemId: string) {
    return request<void>(`/wishlists/${wishlistId}/items/${itemId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` }
    });
  },
  logout(accessToken: string) {
    return request<void>("/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` }
    });
  },
  getPublicWishlist(slug: string) {
    return request<PublicWishlist>(`/public/${slug}`);
  },
  reserveItem(slug: string, itemId: string, guestAlias: string) {
    return request<{ status: string }>(`/public/${slug}/reserve`, {
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ item_id: itemId, guest_alias: guestAlias })
    });
  },
  releaseReservation(slug: string, itemId: string) {
    return request<{ status: string }>(`/public/${slug}/release`, {
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ item_id: itemId })
    });
  },
  contribute(slug: string, itemId: string, guestAlias: string, amount: number) {
    return request<{ status: string; funded_amount: string }>(`/public/${slug}/contribute`, {
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ item_id: itemId, guest_alias: guestAlias, amount })
    });
  },
  parseApiError
};
