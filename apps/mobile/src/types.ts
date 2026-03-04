export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface Wishlist {
  id: string;
  title: string;
  description: string | null;
  currency: string;
  min_contribution: string;
  created_at: string;
  share_slug: string | null;
}

export interface WishItem {
  id: string;
  wishlist_id: string;
  name: string;
  item_url: string | null;
  image_url: string | null;
  notes: string | null;
  target_price: string;
  allow_group_funding: boolean;
  status: string;
  funded_amount: string;
  funding_progress_percent: number;
  is_reserved: boolean;
}

export interface PublicWishlist {
  id: string;
  title: string;
  description: string | null;
  currency: string;
  min_contribution: string;
  items: WishItem[];
}

export interface RealtimeEvent {
  type: string;
  wishlistId: string;
  timestamp: string;
  payload: Record<string, unknown>;
}
