import React from 'react';
import { BackHandler, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import App from '../App';
import GameModeCard from '../src/components/home/GameModeCard';
import FriendsScreen from '../src/screens/FriendsScreen';
import HomeScreen from '../src/screens/HomeScreen';
import LoginScreen from '../src/screens/LoginScreen';
import OnlineLobbyScreen from '../src/screens/OnlineLobbyScreen';
import RegisterScreen from '../src/screens/RegisterScreen';
import ShopScreen from '../src/screens/ShopScreen';
import * as serviceApi from '../src/services/serviceApi';
import * as shopApi from '../src/services/shopApi';
import * as socialApi from '../src/services/socialApi';
import * as walletApi from '../src/services/walletApi';

jest.mock('react-native-svg', () => {
  const MockSvg = 'Svg';
  return {
    __esModule: true,
    default: MockSvg,
    Circle: 'Circle',
    Defs: 'Defs',
    Ellipse: 'Ellipse',
    G: 'G',
    Line: 'Line',
    LinearGradient: 'LinearGradient',
    Path: 'Path',
    Polygon: 'Polygon',
    RadialGradient: 'RadialGradient',
    Rect: 'Rect',
    Stop: 'Stop',
    Text: 'Text',
  };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return {
    SafeAreaView: View,
    SafeAreaProvider: View,
    SafeAreaInsetsContext: require('react').createContext({ top: 24, bottom: 16, left: 0, right: 0 }),
    useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
  };
});

jest.mock('../src/screens/SplashScreen', () => {
  const ReactActual = require('react');
  return function MockSplash({ onFinish }: { onFinish: () => void }) {
    ReactActual.useEffect(() => {
      onFinish();
    }, [onFinish]);
    return null;
  };
});

jest.mock('../src/services/realtimeClient', () => ({
  realtimeClient: {
    setCallbacks: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    onConnectionStateChange: jest.fn(() => () => {}),
    onMatchFinished: jest.fn(() => () => {}),
    onQueueStatus: jest.fn(() => () => {}),
    onRoomUpdate: jest.fn(() => () => {}),
    onRoomKicked: jest.fn(() => () => {}),
    onMatchStart: jest.fn(() => () => {}),
    onMatchActive: jest.fn(() => () => {}),
    cancelQueue: jest.fn().mockResolvedValue({ ok: true }),
    leaveRoom: jest.fn().mockResolvedValue({ ok: true }),
    joinQueue: jest.fn().mockResolvedValue({ ok: false, code: 'INSUFFICIENT_COINS', message: 'Low coins' }),
  },
}));

describe('App-Wide One-Step Back Navigation Policy', () => {
  let handlers: Array<() => boolean> = [];

  beforeEach(() => {
    jest.clearAllMocks();
    handlers = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_evt, fn) => {
      const handler = fn as () => boolean;
      handlers.push(handler);
      return {
        remove: () => {
          handlers = handlers.filter(h => h !== handler);
        },
      } as any;
    });
  });

  let activeTree: ReactTestRenderer.ReactTestRenderer | null = null;

  afterEach(async () => {
    if (activeTree) {
      const mounted = activeTree;
      activeTree = null;
      await act(async () => {
        mounted.unmount();
      });
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const fireHardwareBack = () => {
    for (let i = handlers.length - 1; i >= 0; i--) {
      if (handlers[i]()) return true;
    }
    return false;
  };

  it('App.tsx: Home -> Login -> Register -> Back goes to Login (1 step), then Back goes to Home', async () => {
    jest.useFakeTimers();
    jest.spyOn(serviceApi, 'getUserProfileRequest').mockRejectedValue(new Error('No token'));

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(<App />);
      activeTree = tree;
    });
    await act(async () => {
      await Promise.resolve();
      jest.advanceTimersByTime(3500);
    });
    await act(async () => {
      await Promise.resolve();
      jest.advanceTimersByTime(9000);
    });
    await act(async () => {
      await Promise.resolve();
    });

    // Open Login via Online Multiplayer -> Login Now
    const cards = tree.root.findAllByType(GameModeCard);
    expect(cards.length).toBeGreaterThanOrEqual(3);
    await act(async () => {
      cards[1].props.onPress();
    });
    const loginNowBtn = tree.root
      .findAll(n => typeof n.props?.onPress === 'function')
      .find(n => n.findAllByType(Text).some(t => String(t.props.children).includes('Login Now')));
    expect(loginNowBtn).toBeDefined();
    await act(async () => {
      loginNowBtn!.props.onPress();
    });

    // Navigate Login -> Register
    const createAccountBtn = tree.root
      .findAll(n => typeof n.props?.onPress === 'function')
      .find(n => n.findAllByType(Text).some(t => String(t.props.children).includes('Create New Account')));
    expect(createAccountBtn).toBeDefined();
    await act(async () => {
      createAccountBtn!.props.onPress();
    });
    expect(tree.root.findByType(RegisterScreen)).toBeDefined();

    // Hardware Back from Register -> must go to Login, NOT Home
    await act(async () => {
      expect(fireHardwareBack()).toBe(true);
    });
    expect(tree.root.findByType(LoginScreen)).toBeDefined();

    // Hardware Back from Login -> goes to Home
    await act(async () => {
      expect(fireHardwareBack()).toBe(true);
    });
    expect(tree.root.findByType(HomeScreen)).toBeDefined();

    await act(async () => {
      tree.unmount();
      activeTree = null;
    });
  });

  it('FriendsScreen: visible Go back button and hardware Back both call onBack without exiting', async () => {
    jest.spyOn(socialApi, 'fetchFriends').mockResolvedValue({
      friends: [],
      requests: { incoming: [], outgoing: [] },
      privacy: { showOnlineStatus: true },
    } as any);
    jest.spyOn(socialApi, 'fetchBlocks').mockResolvedValue({ blocks: [] } as any);

    const onBack = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(<FriendsScreen accessToken="tok" onBack={onBack} />);
    });

    const backBtn = tree.root.findByProps({ testID: 'friends-back-btn' });
    expect(backBtn.props.accessibilityLabel).toBe('Go back');

    act(() => {
      expect(fireHardwareBack()).toBe(true);
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    act(() => {
      backBtn.props.onPress();
    });
    expect(onBack).toHaveBeenCalledTimes(2);

    await act(async () => {
      tree.unmount();
      activeTree = null;
    });
  });

  it('ShopScreen: hardware Back closes open preview modal first, then calls onBack', async () => {
    jest.spyOn(shopApi, 'fetchShopItemsApi').mockResolvedValue({
      iapEnabled: true,
      items: [
        {
          id: 'dice_gold',
          name: 'Gold Dice',
          description: 'Shiny gold',
          category: 'dice_skin',
          rarity: 'rare',
          priceGems: 50,
          owned: false,
          equipped: false,
        } as any,
      ],
    });

    const onBack = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <ShopScreen accessToken="tok" userGems={100} onBack={onBack} />,
      );
    });

    // Open preview modal
    const previewBtn = tree.root
      .findAll(n => typeof n.props?.onPress === 'function')
      .find(n => n.findAllByType(Text).some(t => t.props.children === 'PREVIEW'));
    expect(previewBtn).toBeDefined();
    act(() => {
      previewBtn!.props.onPress();
    });

    // 1st Back closes preview modal, does NOT call onBack
    act(() => {
      expect(fireHardwareBack()).toBe(true);
    });
    expect(onBack).not.toHaveBeenCalled();

    // 2nd Back calls onBack
    act(() => {
      expect(fireHardwareBack()).toBe(true);
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.unmount();
      activeTree = null;
    });
  });

  it('OnlineLobbyScreen: hardware Back closes open low-coins modal first before calling onBack', async () => {
    jest.spyOn(walletApi, 'fetchTiersConfig').mockResolvedValue({
      liveCoinTiersEnabled: true,
      tiers: [
        { id: 'silver', name: 'Silver', entryFee: 100, feePercent: 10, payouts2p: [180, 0], payouts4p: [240, 120, 0, 0], enabled: true },
      ],
    });
    jest.spyOn(walletApi, 'fetchModesConfig').mockResolvedValue({
      modes: [
        { id: 'classic', name: 'Classic', description: 'Classic', enabled: true, tokensPerPlayer: 4, timeLimitSeconds: null, xpMultiplier: 1, rewardMultiplier: 1 },
      ],
    });

    const onBack = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <OnlineLobbyScreen initialMode="quickMatch" currentUserId="u1" userCoins={10} onBack={onBack} />,
      );
    });

    // Select paid Silver tier then trigger low coins modal
    await act(async () => {
      tree.root.findByProps({ testID: 'tier-card-silver' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'find-match-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'insufficient-coins-modal' })).toBeDefined();

    // 1st Back closes modal, does NOT call onBack
    await act(async () => {
      expect(fireHardwareBack()).toBe(true);
    });
    expect(onBack).not.toHaveBeenCalled();

    // 2nd Back calls onBack
    await act(async () => {
      expect(fireHardwareBack()).toBe(true);
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.unmount();
      activeTree = null;
    });
  });
});
