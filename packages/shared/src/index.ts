export type RealtimeEventType =
  | "item_reserved"
  | "reservation_released"
  | "contribution_added"
  | "funding_progress_updated"
  | "wishlist_deleted";

export interface RealtimeEvent<TPayload = Record<string, unknown>> {
  type: RealtimeEventType;
  wishlistId: string;
  timestamp: string;
  payload: TPayload;
}

export interface FundingProgressPayload {
  itemId: string;
  fundedAmount: number;
  targetAmount: number;
  progressPercent: number;
}
