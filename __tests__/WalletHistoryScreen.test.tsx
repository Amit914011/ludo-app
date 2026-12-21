/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import WalletHistoryScreen from '../src/screens/WalletHistoryScreen';
import { ApiRequestError } from '../src/services/api';
import {
  fetchWallet,
  fetchWalletLedger,
} from '../src/services/walletApi';

jest.mock('../src/services/walletApi', () => ({
  fetchWallet: jest.fn(),
  fetchWalletLedger: jest.fn(),
}));

const mockFetchWallet = fetchWallet as jest.Mock;
const mockFetchLedger = fetchWalletLedger as jest.Mock;

describe('WalletHistoryScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('loads wallet balance and paginated ledger entries, and loads next page on demand', async () => {
    mockFetchWallet.mockResolvedValue({
      coins: 1200,
      reservedCoins: 100,
      gems: 5,
      version: 2,
    });
    mockFetchLedger
      .mockResolvedValueOnce({
        items: [
          {
            id: 'e2',
            currency: 'coins',
            amount: 200,
            balanceAfter: 1200,
            reason: 'earn',
            refType: 'match',
            refId: 'm1',
            idempotencyKey: 'k2',
            createdAt: '2026-12-21T10:00:00.000Z',
          },
        ],
        nextCursor: 'e2',
        hasMore: true,
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: 'e1',
            currency: 'coins',
            amount: 1000,
            balanceAfter: 1000,
            reason: 'welcome_bonus',
            refType: 'account',
            refId: 'u1',
            idempotencyKey: 'k1',
            createdAt: '2026-12-21T09:00:00.000Z',
          },
        ],
        nextCursor: null,
        hasMore: false,
      });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <WalletHistoryScreen accessToken="jwt-token" onBack={jest.fn()} />,
      );
    });

    expect(
      renderer.root.findByProps({ testID: 'wallet-coins-value' }).props
        .children,
    ).toBe('1,200');
    expect(
      renderer.root.findByProps({ testID: 'ledger-row-e2' }),
    ).toBeTruthy();

    const loadMoreBtn = renderer.root.findByProps({
      testID: 'wallet-load-more-btn',
    });
    await act(async () => {
      loadMoreBtn.props.onPress();
    });

    expect(
      renderer.root.findByProps({ testID: 'ledger-row-e1' }),
    ).toBeTruthy();
    expect(mockFetchLedger).toHaveBeenCalledTimes(2);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('renders empty state, retry on failure, and calls onAuthExpired on 401', async () => {
    mockFetchWallet.mockRejectedValueOnce(new ApiRequestError('Expired', 401));
    mockFetchLedger.mockRejectedValueOnce(new ApiRequestError('Expired', 401));
    const onAuthExpired = jest.fn();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <WalletHistoryScreen
          accessToken="bad-token"
          onBack={jest.fn()}
          onAuthExpired={onAuthExpired}
        />,
      );
    });

    expect(onAuthExpired).toHaveBeenCalledTimes(1);
    expect(
      renderer.root.findByProps({ testID: 'wallet-error-banner' }),
    ).toBeTruthy();

    // Retry succeeds with empty ledger
    mockFetchWallet.mockResolvedValueOnce({
      coins: 0,
      reservedCoins: 0,
      gems: 0,
      version: 1,
    });
    mockFetchLedger.mockResolvedValueOnce({
      items: [],
      nextCursor: null,
      hasMore: false,
    });

    const retryBtn = renderer.root.findByProps({ testID: 'wallet-retry-btn' });
    await act(async () => {
      retryBtn.props.onPress();
    });

    expect(
      renderer.root.findByProps({ testID: 'wallet-empty-state' }),
    ).toBeTruthy();

    await act(async () => {
      renderer.unmount();
    });
  });
});
