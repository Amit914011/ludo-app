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
