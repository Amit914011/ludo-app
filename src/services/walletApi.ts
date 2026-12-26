import { apiRequest } from './api';

export type WalletSummary = {
  coins: number;
  reservedCoins: number;
  gems: number;
  version: number;
};

export type LedgerEntryItem = {
  id: string;
  currency: 'coins' | 'gems';
  amount: number;
  balanceAfter: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  idempotencyKey: string;
  createdAt: string;
};

export type WalletLedgerPage = {
  items: LedgerEntryItem[];
  nextCursor: string | null;
  hasMore: boolean;
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export async function fetchWallet(token: string): Promise<WalletSummary> {
  const res = await apiRequest<ApiEnvelope<WalletSummary>>('/v1/wallet', {
    method: 'GET',
    token,
  });
  return res.data;
}

export async function fetchWalletLedger(
  token: string,
  options: { cursor?: string | null; limit?: number } = {},
): Promise<WalletLedgerPage> {
  const params = new URLSearchParams();
  if (options.limit) {
    params.set('limit', String(options.limit));
  }
  if (options.cursor) {
    params.set('cursor', options.cursor);
  }
  const qs = params.toString();
  const endpoint = qs ? `/v1/wallet/ledger?${qs}` : '/v1/wallet/ledger';

  const res = await apiRequest<ApiEnvelope<WalletLedgerPage>>(endpoint, {
    method: 'GET',
    token,
  });
  return res.data;
}

export type MatchTierConfig = {
  id: string;
  name: string;
  entryFee: number;
  feePercent: number;
  enabled: boolean;
  payouts2p: number[];
  payouts4p: number[];
};

export type TiersConfigResponse = {
  liveCoinTiersEnabled: boolean;
  tiers: MatchTierConfig[];
};

export async function fetchTiersConfig(): Promise<TiersConfigResponse> {
  const res = await apiRequest<ApiEnvelope<TiersConfigResponse>>(
    '/v1/config/tiers',
    { method: 'GET' },
  );
  return res.data;
}

export type GameModeConfig = {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  tokensPerPlayer: number;
  timeLimitSeconds: number | null;
  xpMultiplier: number;
  rewardMultiplier: number;
};

export async function fetchModesConfig(): Promise<{ modes: GameModeConfig[] }> {
  const res = await apiRequest<ApiEnvelope<{ modes: GameModeConfig[] }>>(
    '/v1/config/modes',
    { method: 'GET' },
  );
  return res.data;
}

export type LiveStatsResponse = {
  onlinePlayers: number;
};

export async function fetchLiveStats(): Promise<LiveStatsResponse> {
  const res = await apiRequest<ApiEnvelope<LiveStatsResponse>>(
    '/v1/config/live-stats',
    { method: 'GET' },
  );
  return res.data;
}
