import { SOCKET_BASE_URL } from './api';

export type VipPerkItem = {
  id: string;
  minTier: number;
  name: string;
  description: string;
  period: 'daily' | 'weekly';
  coins: number;
  unlocked: boolean;
  claimedThisPeriod: boolean;
};

export type TagCatalogueItem = {
  id: string;
  kind: 'title' | 'badge';
  name: string;
  howToEarn: string;
  moderationOnly: boolean;
  owned: boolean;
  equipped: boolean;
};

export type VipSummary = {
  vipPoints: number;
  vipTier: number;
  nextTierPoints: number | null;
  thresholds: number[];
  perks: VipPerkItem[];
  catalogue: TagCatalogueItem[];
  equippedTitle: string | null;
  equippedBadges: string[];
};

async function authFetch<T>(
  path: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${SOCKET_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers || {}),
    },
  });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export function fetchVipSummary(accessToken: string) {
  return authFetch<VipSummary>('/api/v1/vip', accessToken);
}

export function claimVipPerkApi(accessToken: string, perkId: string) {
  return authFetch<{ coinsGranted: number }>(
    `/api/v1/vip/perks/${perkId}/claim`,
    accessToken,
    { method: 'POST' },
  );
}

export function equipTagApi(
  accessToken: string,
  tagId: string,
  equipped: boolean,
) {
  return authFetch<{ tagId: string; equipped: boolean }>(
    `/api/v1/tags/${tagId}/equip`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ equipped }),
    },
  );
}
