import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ApiRequestError } from '../services/api';
import {
  fetchWallet,
  fetchWalletLedger,
  type LedgerEntryItem,
  type WalletSummary,
} from '../services/walletApi';

export type WalletHistoryScreenProps = {
  accessToken: string;
  onBack: () => void;
  onAuthExpired?: () => void;
};

const REASON_LABELS: Record<string, string> = {
  welcome_bonus: 'Welcome Bonus',
  opening_balance: 'Opening Balance',
  earn: 'Coins Earned',
  spend: 'Coins Spent',
  refund: 'Refund',
  match_reserve: 'Match Entry Hold',
  match_commit: 'Match Entry Committed',
  match_release: 'Match Hold Released',
  admin_adjustment: 'Admin Adjustment',
  purchase: 'Purchase',
};

export default function WalletHistoryScreen({
  accessToken,
  onBack,
  onAuthExpired,
}: WalletHistoryScreenProps) {
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [items, setItems] = useState<LedgerEntryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const requestLockRef = useRef(false);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiRequestError && err.statusCode === 401) {
        setErrorMsg('Session expired. Please sign in again.');
        onAuthExpired?.();
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to load wallet transactions.',
      );
    },
    [onAuthExpired],
  );

  const loadInitial = useCallback(async () => {
    if (requestLockRef.current) return;
    requestLockRef.current = true;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [w, page] = await Promise.all([
        fetchWallet(accessToken),
        fetchWalletLedger(accessToken, { limit: 20 }),
      ]);
      setWallet(w);
      setItems(page.items);
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      handleApiError(err);
    } finally {
      requestLockRef.current = false;
      setIsLoading(false);
    }
  }, [accessToken, handleApiError]);

  const loadMore = useCallback(async () => {
    if (requestLockRef.current || !hasMore || !nextCursor) return;
    requestLockRef.current = true;
    setIsLoadingMore(true);
    setErrorMsg(null);
    try {
      const page = await fetchWalletLedger(accessToken, {
        cursor: nextCursor,
        limit: 20,
      });
      setItems(prev => {
        const seen = new Set(prev.map(x => x.id));
        const merged = [...prev];
        for (const row of page.items) {
          if (!seen.has(row.id)) merged.push(row);
        }
        return merged;
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      handleApiError(err);
    } finally {
      requestLockRef.current = false;
      setIsLoadingMore(false);
    }
  }, [accessToken, handleApiError, hasMore, nextCursor]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="wallet-back-btn"
          style={styles.headerBtn}
          onPress={onBack}
        >
          <Text style={styles.headerBtnText}>BACK</Text>
        </TouchableOpacity>
        <Text style={styles.title}>COIN WALLET</Text>
        <TouchableOpacity
          testID="wallet-refresh-btn"
          style={styles.headerBtn}
          disabled={isLoading || isLoadingMore}
          onPress={() => void loadInitial()}
        >
          <Text style={styles.headerBtnText}>REFRESH</Text>
        </TouchableOpacity>
      </View>

      {wallet && (
        <View testID="wallet-summary-card" style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>AVAILABLE COINS</Text>
            <Text testID="wallet-coins-value" style={styles.summaryValue}>
              {wallet.coins.toLocaleString()}
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>RESERVED</Text>
            <Text style={styles.summarySubValue}>
              {wallet.reservedCoins.toLocaleString()}
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>GEMS</Text>
            <Text style={styles.summarySubValue}>
              {wallet.gems.toLocaleString()}
            </Text>
          </View>
        </View>
      )}

      {errorMsg && (
        <View testID="wallet-error-banner" style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity
            testID="wallet-retry-btn"
            style={styles.retryBtn}
            onPress={() => void loadInitial()}
          >
            <Text style={styles.retryBtnText}>RETRY</Text>
          </TouchableOpacity>
        </View>
      )}

      {isLoading ? (
        <View testID="wallet-loading" style={styles.centerBox}>
          <ActivityIndicator size="large" color="#F5C542" />
          <Text style={styles.mutedText}>Loading transactions...</Text>
        </View>
      ) : (
        <FlatList
          testID="wallet-ledger-list"
          data={items}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View testID="wallet-empty-state" style={styles.centerBox}>
              <Text style={styles.mutedText}>
                No coin transactions recorded yet.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isPositive = item.amount > 0;
            const isZero = item.amount === 0;
            const amountText = isZero
              ? '0'
              : `${isPositive ? '+' : ''}${item.amount.toLocaleString()}`;
            return (
              <View testID={`ledger-row-${item.id}`} style={styles.row}>
                <View style={styles.rowLeft}>
                  <Text style={styles.rowReason}>
                    {REASON_LABELS[item.reason] || item.reason}
                  </Text>
                  <Text style={styles.rowMeta}>
                    Balance after: {item.balanceAfter.toLocaleString()} •{' '}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.rowAmount,
                    isPositive
                      ? styles.amountPlus
                      : isZero
                        ? styles.amountZero
                        : styles.amountMinus,
                  ]}
                >
                  {amountText}
                </Text>
              </View>
            );
          }}
          ListFooterComponent={
            hasMore ? (
              <TouchableOpacity
                testID="wallet-load-more-btn"
                style={styles.loadMoreBtn}
                disabled={isLoadingMore}
                onPress={() => void loadMore()}
              >
                <Text style={styles.loadMoreText}>
                  {isLoadingMore ? 'LOADING...' : 'LOAD MORE'}
                </Text>
              </TouchableOpacity>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#071E54',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#D4AF37',
    backgroundColor: '#05153D',
  },
  headerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    backgroundColor: '#0B3F8F',
  },
  headerBtnText: {
    color: '#FFE49E',
    fontWeight: '800',
    fontSize: 12,
  },
  title: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 18,
    letterSpacing: 1,
  },
  summaryCard: {
    flexDirection: 'row',
    margin: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#D4AF37',
    backgroundColor: '#0B3F8F',
    justifyContent: 'space-between',
  },
  summaryCol: {
    alignItems: 'center',
    flex: 1,
  },
  summaryLabel: {
    color: '#B8D0F5',
    fontWeight: '800',
    fontSize: 10,
  },
  summaryValue: {
    color: '#F5C542',
    fontWeight: '900',
    fontSize: 22,
    marginTop: 4,
  },
  summarySubValue: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 18,
    marginTop: 6,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#69131D',
    borderWidth: 1,
    borderColor: '#F87171',
    gap: 10,
  },
  errorText: {
    color: '#FEE2E2',
    fontWeight: '700',
    fontSize: 12,
    flex: 1,
  },
  retryBtn: {
    backgroundColor: '#F5C542',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  retryBtnText: {
    color: '#071E54',
    fontWeight: '900',
    fontSize: 11,
  },
  centerBox: {
    padding: 36,
    alignItems: 'center',
    gap: 10,
  },
  mutedText: {
    color: '#B8D0F5',
    fontWeight: '700',
    fontSize: 14,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingBottom: 24,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0B3F8F',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1F6FD6',
    padding: 12,
  },
  rowLeft: {
    flex: 1,
    paddingRight: 10,
  },
  rowReason: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  rowMeta: {
    color: '#B8D0F5',
    fontWeight: '600',
    fontSize: 11,
    marginTop: 3,
  },
  rowAmount: {
    fontWeight: '900',
    fontSize: 16,
  },
  amountPlus: {
    color: '#4ADE80',
  },
  amountMinus: {
    color: '#F87171',
  },
  amountZero: {
    color: '#FFE49E',
  },
  loadMoreBtn: {
    marginTop: 8,
    backgroundColor: '#1452B3',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    paddingVertical: 12,
    alignItems: 'center',
  },
  loadMoreText: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 13,
  },
});
