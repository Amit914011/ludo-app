import React from 'react';
import { AccessibilityInfo, Animated, Dimensions, Text, View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import ReactTestRenderer, { act } from 'react-test-renderer';
import LiquidLightBorder from '../src/components/LiquidLightBorder';
import PlayerAvatar, { AVATARS } from '../src/components/PlayerAvatar';
import PrivateRoomPanel, { RoomLobby } from '../src/components/PrivateRoomPanel';
import QuickMatchPanel, { MatchmakingScreen } from '../src/components/QuickMatchPanel';
import OnboardingScreen from '../src/screens/OnboardingScreen';
import OnlineLobbyScreen from '../src/screens/OnlineLobbyScreen';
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
    LinearGradient: 'LinearGradient',
    Path: 'Path',
    Polygon: 'Polygon',
    RadialGradient: 'RadialGradient',
    Rect: 'Rect',
    Stop: 'Stop',
  };
});

jest.mock('../src/services/walletApi', () => ({
  fetchTiersConfig: jest.fn().mockResolvedValue({
    liveCoinTiersEnabled: false,
    tiers: [
      { id: 'free', name: 'Free Table', entryFee: 0, feePercent: 0, payouts2p: [0, 0], payouts4p: [0, 0, 0, 0], enabled: true },
      { id: 'silver', name: 'Silver Arena', entryFee: 100, feePercent: 10, payouts2p: [180, 0], payouts4p: [240, 120, 0, 0], enabled: true },
    ],
  }),
  fetchModesConfig: jest.fn().mockResolvedValue({
    modes: [
      { id: 'classic', modeId: 'classic', name: 'Classic', description: 'Classic rules', enabled: true, tokensPerPlayer: 4, timeLimitSeconds: null, xpMultiplier: 1, rewardMultiplier: 1 },
      { id: 'quick', modeId: 'quick', name: 'Quick', description: 'Quick rules', enabled: true, tokensPerPlayer: 4, timeLimitSeconds: 300, xpMultiplier: 1, rewardMultiplier: 1 },
      { id: 'master', modeId: 'master', name: 'Master', description: 'Master rules', enabled: false, tokensPerPlayer: 4, timeLimitSeconds: null, xpMultiplier: 1.5, rewardMultiplier: 1.5 },
    ],
  }),
}));

jest.mock('../src/services/realtimeClient', () => ({
  realtimeClient: {
    onQueueStatus: jest.fn(() => () => {}),
    onRoomUpdate: jest.fn(() => () => {}),
    onRoomKicked: jest.fn(() => () => {}),
    onMatchStart: jest.fn(() => () => {}),
    onMatchActive: jest.fn(() => () => {}),
    joinQueue: jest.fn().mockResolvedValue({ ok: true, state: 'searching', playersFound: 1, playersNeeded: 2 }),
    cancelQueue: jest.fn().mockResolvedValue({ ok: true }),
    createRoom: jest.fn().mockResolvedValue({ ok: true }),
    joinRoom: jest.fn().mockResolvedValue({ ok: true }),
    leaveRoom: jest.fn().mockResolvedValue({ ok: true }),
    setRoomReady: jest.fn().mockResolvedValue({ ok: true }),
    setRoomPlayers: jest.fn().mockResolvedValue({ ok: true }),
    kickFromRoom: jest.fn().mockResolvedValue({ ok: true }),
    startRoom: jest.fn().mockResolvedValue({ ok: true }),
  },
}));

const setWindow = (width: number, height: number) => {
  act(() => {
    Dimensions.set({
      window: { width, height, scale: 2, fontScale: 1 },
      screen: { width, height, scale: 2, fontScale: 1 },
    });
  });
};

describe('Three-file Online Lobby Audit', () => {
  const originalWindow = Dimensions.get('window');
  const trees: ReactTestRenderer.ReactTestRenderer[] = [];
  const mount = async (el: React.ReactElement) => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(el);
    });
    trees.push(tree);
    return tree;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    setWindow(393, 851);
  });

  afterEach(async () => {
    while (trees.length > 0) {
      const t = trees.pop()!;
      await act(async () => {
        t.unmount();
      });
    }
    setWindow(originalWindow.width, originalWindow.height);
    jest.restoreAllMocks();
  });

  describe('1. LiquidLightBorder.tsx', () => {
    it('renders multiple instances with distinct gradientIds and cleans up on unmount', async () => {
      const loopStop = jest.fn();
      jest.spyOn(Animated, 'loop').mockReturnValue({
        start: jest.fn(),
        stop: loopStop,
        reset: jest.fn(),
      } as unknown as Animated.CompositeAnimation);

      let tree!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => {
        tree = ReactTestRenderer.create(
          <View>
            <LiquidLightBorder gradientId="border_a" active>
              <Text>Card A</Text>
            </LiquidLightBorder>
            <LiquidLightBorder gradientId="border_b" active={false}>
              <Text>Card B</Text>
            </LiquidLightBorder>
          </View>,
        );
      });

      const grads = tree.root.findAllByType('LinearGradient' as any);
      expect(grads.map(g => g.props.id)).toEqual(['border_a']);

      await act(async () => {
        tree.unmount();
      });
      expect(loopStop).toHaveBeenCalled();
    });

    it('stops sweep animation when reduceMotion resolves true', async () => {
      jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
      const loopStop = jest.fn();
      jest.spyOn(Animated, 'loop').mockReturnValue({
        start: jest.fn(),
        stop: loopStop,
        reset: jest.fn(),
      } as unknown as Animated.CompositeAnimation);

      const tree = await mount(
        <LiquidLightBorder gradientId="reduced" active>
          <Text>Static</Text>
        </LiquidLightBorder>,
      );

      expect(loopStop).toHaveBeenCalled();
      expect(tree.root.findAllByType('LinearGradient' as any)).toHaveLength(1);
    });
  });

  describe('2. QuickMatchPanel.tsx', () => {
    const baseProps = {
      playerCount: 2 as const,
      onPlayerCount: jest.fn(),
      modes: [
        { id: 'classic', modeId: 'classic', name: 'Classic', description: 'Classic rules', enabled: true, tokensPerPlayer: 4, timeLimitSeconds: null, xpMultiplier: 1, rewardMultiplier: 1 },
        { id: 'quick', modeId: 'quick', name: 'Quick', description: 'Quick rules', enabled: true, tokensPerPlayer: 4, timeLimitSeconds: 300, xpMultiplier: 1, rewardMultiplier: 1 },
        { id: 'master', modeId: 'master', name: 'Master', description: 'Master rules', enabled: false, tokensPerPlayer: 4, timeLimitSeconds: null, xpMultiplier: 1.5, rewardMultiplier: 1.5 },
      ],
      selectedModeId: 'classic',
      onMode: jest.fn(),
      tiers: [
        { id: 'free', name: 'Free Table', entryFee: 0, feePercent: 0, payouts2p: [0, 0], payouts4p: [0, 0, 0, 0], enabled: true },
        { id: 'silver', name: 'Silver Arena', entryFee: 100, feePercent: 10, payouts2p: [180, 0], payouts4p: [240, 120, 0, 0], enabled: true },
      ],
      selectedTierId: 'free',
      onTier: jest.fn(),
      tiersLoading: false,
      liveTiersEnabled: false,
      userCoins: 500,
      busy: false,
      onGo: jest.fn(),
    };

    it('handles player count, disabled 3P note, mode, tier, and GO press', async () => {
      const tree = await mount(<QuickMatchPanel {...baseProps} />);

      act(() => {
        tree.root.findByProps({ testID: 'qm-4p-btn' }).props.onPress();
      });
      expect(baseProps.onPlayerCount).toHaveBeenCalledWith(4);

      act(() => {
        tree.root.findByProps({ testID: 'find-match-btn' }).props.onPress();
      });
      expect(baseProps.onGo).toHaveBeenCalledTimes(1);

      // Master mode is disabled
      const masterCard = tree.root
        .findAll(n => typeof n.props?.onPress === 'function' && n.props?.accessibilityState?.disabled === true)
        .find(n => n.findAllByType(Text).some(t => t.props.children === 'Master'));
      expect(masterCard).toBeDefined();

      // Re-render with 3P selected (THREE_PLAYER_READY = true)
      await act(async () => {
        tree.update(<QuickMatchPanel {...baseProps} playerCount={3} />);
      });
      const goBtn = tree.root.findByProps({ testID: 'find-match-btn' });
      expect(goBtn.props.disabled).toBe(false);
      const note = tree.root.findAllByType(Text).find(t => String(t.props.children).includes('3 player match'));
      expect(note).toBeUndefined();
    });

    it('renders MatchmakingScreen and triggers onCancel, pausing loop when hidden', async () => {
      const loopSpy = jest.spyOn(Animated, 'loop');
      const onCancel = jest.fn();
      const tree = await mount(
        <MatchmakingScreen visible={false} found={1} needed={2} busy={false} onCancel={onCancel} />,
      );
      expect(loopSpy).not.toHaveBeenCalled();

      await act(async () => {
        tree.update(
          <MatchmakingScreen visible={true} found={2} needed={4} busy={false} onCancel={onCancel} />,
        );
      });
      expect(loopSpy).toHaveBeenCalledTimes(1);

      expect(tree.root.findByProps({ testID: 'searching-count' }).props.children.join('')).toBe('2 of 4 joined');
      act(() => {
        tree.root.findByProps({ testID: 'cancel-queue-btn' }).props.onPress();
      });
      expect(onCancel).toHaveBeenCalledTimes(1);
    });
  });

  describe('3. Integration & Orientation Responsiveness (OnlineLobbyScreen)', () => {
    it('preserves state and adapts background & layout across portrait and landscape rotations', async () => {
      const onBack = jest.fn();

      const tree = await mount(
        <OnlineLobbyScreen
          initialMode="quickMatch"
          accessToken="tok"
          currentUserId="u1"
          onBack={onBack}
          onMatchStart={jest.fn()}
        />,
      );

      // Initial portrait (393x851): Quick Match title + 4P selection
      expect(tree.root.findAllByType(Text).some(t => t.props.children === 'Quick Match')).toBe(true);
      const portraitBg = tree.root.findByProps({ testID: 'lobby-bg-image' });
      expect(portraitBg.props.style.width).toBeGreaterThanOrEqual(393);
      expect(portraitBg.props.style.height).toBeGreaterThanOrEqual(851);

      act(() => {
        tree.root.findByProps({ testID: 'qm-4p-btn' }).props.onPress();
      });

      // Switch to Private Room and back to Quick Match
      act(() => {
        tree.root.findByProps({ testID: 'tab-private-room' }).props.onPress();
      });
      expect(tree.root.findAllByType(Text).some(t => t.props.children === 'Private Room')).toBe(true);
      expect(tree.root.findByProps({ testID: 'private-room-setup' })).toBeDefined();

      act(() => {
        tree.root.findByProps({ testID: 'tab-quick-match' }).props.onPress();
      });
      expect(tree.root.findAllByType(Text).some(t => t.props.children === 'Quick Match')).toBe(true);

      // Rotate to compact landscape (640x320)
      setWindow(640, 320);
      const landBg = tree.root.findByProps({ testID: 'lobby-bg-image' });
      expect(landBg.props.style.width).toBeGreaterThanOrEqual(640);
      expect(landBg.props.style.height).toBeGreaterThanOrEqual(320);
      expect(tree.root.findByProps({ testID: 'qm-4p-btn' })).toBeDefined();
      expect(tree.root.findByProps({ testID: 'find-match-btn' })).toBeDefined();

      // Rotate to wide landscape (800x360)
      setWindow(800, 360);
      expect(tree.root.findByProps({ accessibilityLabel: 'Open Tournaments' })).toBeDefined();

      // Rotate back to small portrait (320x568)
      setWindow(320, 568);
      expect(tree.root.findByProps({ testID: 'qm-4p-btn' })).toBeDefined();
      expect(tree.root.findByProps({ testID: 'find-match-btn' })).toBeDefined();

      // Config fetches should only happen once on mount, not on every rotation
      expect(walletApi.fetchTiersConfig).toHaveBeenCalledTimes(1);
      expect(walletApi.fetchModesConfig).toHaveBeenCalledTimes(1);

      // Back button works
      act(() => {
        tree.root.findByProps({ testID: 'lobby-back-btn' }).props.onPress();
      });
      expect(onBack).toHaveBeenCalledTimes(1);
    });
  });

  describe('4. PlayerAvatar.tsx', () => {
    it('renders all 4 avatar variants, custom size, and fallback for unknown/missing id', async () => {
      for (const av of AVATARS) {
        const tree = await mount(<PlayerAvatar id={av.id} size={72} />);
        const svg = tree.root.findByType('Svg' as any);
        expect(svg.props.width).toBe(72);
        expect(svg.props.height).toBe(72);
      }
      const fallbackTree = await mount(<PlayerAvatar id="unknown-id" />);
      const fallbackSvg = fallbackTree.root.findByType('Svg' as any);
      expect(fallbackSvg.props.width).toBe(64);
    });
  });

  describe('5. PrivateRoomPanel.tsx', () => {
    it('supports 2/3/4 player selection, code input uppercasing, create/join, and RoomLobby copy with error fallback', async () => {
      const onRoomSize = jest.fn();
      const onCode = jest.fn();
      const onCreate = jest.fn();
      const onJoin = jest.fn();

      const setupTree = await mount(
        <PrivateRoomPanel
          roomSize={2}
          onRoomSize={onRoomSize}
          code=""
          onCode={onCode}
          busy={false}
          onCreate={onCreate}
          onJoin={onJoin}
        />,
      );

      act(() => {
        setupTree.root.findByProps({ testID: 'pr-3p-btn' }).props.onPress();
        setupTree.root.findByProps({ testID: 'room-code-input' }).props.onChangeText('ab12cd');
        setupTree.root.findByProps({ testID: 'create-room-btn' }).props.onPress();
        setupTree.root.findByProps({ testID: 'join-room-btn' }).props.onPress();
      });
      expect(onRoomSize).toHaveBeenCalledWith(3);
      expect(onCode).toHaveBeenCalledWith('AB12CD');
      expect(onCreate).toHaveBeenCalledTimes(1);
      expect(onJoin).toHaveBeenCalledTimes(1);

      const lobbyTree = await mount(
        <RoomLobby
          room={{
            code: 'LUDO77',
            kind: 'private',
            tier: 'free',
            rulesetId: 'classic@1',
            matchId: null,
            expiresAt: null,
            seq: 1,
            hostId: 'u1',
            maxPlayers: 4,
            state: 'waiting',
            players: [
              { userId: 'u1', username: 'host', playerId: 'LA-1001', displayName: 'Host', seat: 0, color: 'red', ready: true, connected: true },
              { userId: 'u2', username: 'guest', playerId: 'LA-1002', displayName: 'Guest', seat: 1, color: 'blue', ready: false, connected: true },
            ],
          }}
          currentUserId="u1"
          busy={false}
          target={3}
          onShare={jest.fn()}
          onSize={jest.fn()}
          onKick={jest.fn()}
          onReady={jest.fn()}
          onStart={jest.fn()}
          onLeave={jest.fn()}
        />,
      );

      expect(lobbyTree.root.findByProps({ testID: 'room-code-display' }).props.children).toBe('LUDO77');
      act(() => {
        lobbyTree.root.findByProps({ testID: 'copy-room-code-btn' }).props.onPress();
      });
      expect(Clipboard.setString).toHaveBeenCalledWith('LUDO77');
      expect(lobbyTree.root.findAllByType(Text).some(t => t.props.children === 'Code copied!')).toBe(true);

      // Graceful handling when Clipboard throws
      (Clipboard.setString as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Clipboard unavailable');
      });
      expect(() => {
        act(() => {
          lobbyTree.root.findByProps({ testID: 'copy-room-code-btn' }).props.onPress();
        });
      }).not.toThrow();
    });
  });

  describe('6. OnboardingScreen.tsx', () => {
    const sampleUser = {
      userId: 'u1',
      playerId: 'LA-90812',
      username: 'amit',
      displayName: 'Amit',
      avatar: 'default',
      countryCode: 'IN',
      onboardingCompleted: false,
    } as any;

    it('renders Player ID, copies to clipboard gracefully, switches avatars, and adapts to portrait/landscape', async () => {
      const tree = await mount(
        <OnboardingScreen
          user={sampleUser}
          accessToken="tok"
          onComplete={jest.fn()}
          onSwitchOffline={jest.fn()}
          onLogout={jest.fn()}
        />,
      );

      const copyBtn = tree.root.findByProps({ accessibilityLabel: 'Copy Player ID' });
      act(() => {
        copyBtn.props.onPress();
      });
      expect(Clipboard.setString).toHaveBeenCalledWith('LA-90812');
      expect(tree.root.findAllByType(Text).some(t => t.props.children === 'Copied!')).toBe(true);

      // Graceful fallback when Clipboard throws
      (Clipboard.setString as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Clipboard unavailable');
      });
      expect(() => {
        act(() => {
          copyBtn.props.onPress();
        });
      }).not.toThrow();

      // Avatar selection
      act(() => {
        tree.root.findByProps({ accessibilityLabel: 'Avatar Royal' }).props.onPress();
      });
      expect(tree.root.findByProps({ accessibilityLabel: 'Avatar Royal' }).props.accessibilityState.selected).toBe(true);

      // Portrait small + landscape rotation
      setWindow(320, 568);
      expect(tree.root.findByProps({ accessibilityLabel: 'Continue to Online Home' })).toBeDefined();
      setWindow(800, 360);
      expect(tree.root.findByProps({ accessibilityLabel: 'Continue to Online Home' })).toBeDefined();
    });
  });
});
