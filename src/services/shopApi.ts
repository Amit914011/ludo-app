import { apiRequest } from './api';

export type ShopItem = {
  id: string;
  category:
    | 'dice_skin'
    | 'board_theme'
    | 'token_style'
    | 'avatar_frame'
    | 'profile_title';
  name: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic';
  gemPrice: number;
  accentColor: string;
  renderSupported: boolean;
  owned: boolean;
  equipped: boolean;
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export async function fetchShopItemsApi(token: string) {
  const res = await apiRequest<
    ApiEnvelope<{ iapEnabled: boolean; items: ShopItem[] }>
  >('/v1/shop/items', { method: 'GET', token });
  return res.data;
}

export async function purchaseShopItemApi(
  token: string,
  itemId: string,
  idempotencyKey: string,
) {
  const res = await apiRequest<
    ApiEnvelope<{
      item: { itemId: string };
      wallet: { coins: number; gems: number };
    }>
  >('/v1/shop/purchase', {
    method: 'POST',
    token,
    body: { itemId, idempotencyKey },
  });
  return res.data;
}

export async function equipShopItemApi(token: string, itemId: string) {
  const res = await apiRequest<
    ApiEnvelope<{
      equippedItem: { itemId: string; category: string; equipped: boolean };
    }>
  >('/v1/inventory/equip', {
    method: 'POST',
    token,
    body: { itemId },
  });
  return res.data;
}

export async function fetchEquippedCosmeticsApi(token: string) {
  const res = await apiRequest<
    ApiEnvelope<{ equipped: Record<string, string> }>
  >('/v1/inventory', { method: 'GET', token });
  return res.data.equipped;
}
