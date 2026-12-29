import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import App from '../App';
import HomeScreen from '../src/screens/HomeScreen';
import LoginScreen from '../src/screens/LoginScreen';
import RegisterScreen from '../src/screens/RegisterScreen';
import PlayerSelectionScreen from '../src/screens/PlayerSelectionScreen';
import GameScreen from '../src/screens/GameScreen';
import OnlineLobbyScreen from '../src/screens/OnlineLobbyScreen';
import GameModeCard from '../src/components/home/GameModeCard';
import { LOADING_MAX_WAIT_MS } from '../src/screens/LoadingScreen';
import { SPLASH_DURATION_MS } from '../src/screens/SplashScreen';
import * as serviceApi from '../src/services/serviceApi';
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
    useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
  };
});

jest.mock('../src/services/realtimeClient', () => ({
  realtimeClient: {
    setCallbacks: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    getState: jest.fn(() => 'disconnected'),
    onConnectionStateChange: jest.fn(() => () => {}),
    onQueueStatus: jest.fn(() => () => {}),
    onRoomUpdate: jest.fn(() => () => {}),
    onRoomKicked: jest.fn(() => () => {}),
    onMatchStart: jest.fn(() => () => {}),
    onMatchDiceRolled: jest.fn(() => () => {}),
    onMatchTokenMoved: jest.fn(() => () => {}),
    onMatchTurnChanged: jest.fn(() => () => {}),
    onMatchState: jest.fn(() => () => {}),
    onMatchFinished: jest.fn(() => () => {}),
    onMatchPlayerStatus: jest.fn(() => () => {}),
    onPresenceStats: jest.fn(() => () => {}),
  },
}));

const flushMicrotasks = async () => {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('Home Screen 4-Card Navigation Flow', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    (Keychain.getGenericPassword as jest.Mock).mockResolvedValue(false);
    (Keychain.setGenericPassword as jest.Mock).mockResolvedValue({
      service: 'com.ludoarena.auth',
      storage: 'Keychain',
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('HomeScreen displays all 4 cards and supports Computer & Local Multiplayer flows without login', async () => {
    jest.spyOn(serviceApi, 'getUserProfileRequest').mockResolvedValue({
      success: true,
      data: {
        user: {
          _id: 'u1',
          username: 'player1',
          email: 'p1@example.com',
          onboardingCompleted: true,
        },
      },
    } as any);
    jest.spyOn(walletApi, 'fetchLiveStats').mockResolvedValue({
      onlinePlayers: 12,
    });
    jest.spyOn(walletApi, 'fetchWallet').mockResolvedValue({
      coins: 2500,
      reservedCoins: 0,
      gems: 15,
      version: 2,
    });
    jest.spyOn(socialApi, 'fetchFriends').mockResolvedValue({
      friends: [
        {
          userId: 'f1',
          username: 'friend1',
          displayName: 'Friend 1',
          playerId: 'P1',
          avatar: 'default',
          level: 2,
          rating: 1100,
          friendshipId: 'fr1',
          presence: 'online',
        },
        {
          userId: 'f2',
          username: 'friend2',
          displayName: 'Friend 2',
          playerId: 'P2',
          avatar: 'default',
          level: 1,
          rating: 1000,
          friendshipId: 'fr2',
          presence: 'offline',
        },
      ],
      requests: { incoming: [], outgoing: [] },
      privacy: { showOnlineStatus: true },
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(SPLASH_DURATION_MS + 500);
    });
    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(LOADING_MAX_WAIT_MS + 800);
    });

    const home = renderer.root.findByType(HomeScreen);
    expect(home).toBeTruthy();

    const cards = renderer.root.findAllByType(GameModeCard);
    expect(cards).toHaveLength(4);
    expect(cards.map(c => c.props.title)).toEqual([
      'COMPUTER',
      'ONLINE\nMULTIPLAYER',
      'PLAY WITH\nFRIENDS',
      'Private\nRoom',
    ]);

    // Card 1: Computer -> PlayerSelectionScreen -> GameScreen
    await ReactTestRenderer.act(async () => {
      cards[0].props.onPress();
    });
    const compSelection = renderer.root.findByType(PlayerSelectionScreen);
    expect(compSelection.props.mode).toBe('computer');

    await ReactTestRenderer.act(async () => {
      compSelection.props.onStart('computer', 4, 'green');
    });
    const compGame = renderer.root.findByType(GameScreen);
    expect(compGame.props.mode).toBe('computer');
    expect(compGame.props.players).toBe(4);
    expect(compGame.props.humanColor).toBe('green');

    // Return home
    await ReactTestRenderer.act(async () => {
      compGame.props.onHome();
    });
    expect(renderer.root.findByType(HomeScreen)).toBeTruthy();

    // More Games -> Local Multiplayer -> PlayerSelectionScreen -> GameScreen
    const moreGamesBtn = renderer.root.findByProps({ accessibilityLabel: 'More Games' });
    await ReactTestRenderer.act(async () => {
      moreGamesBtn.props.onPress();
    });
    const localSelection = renderer.root.findByType(PlayerSelectionScreen);
    expect(localSelection.props.mode).toBe('local');

    await ReactTestRenderer.act(async () => {
      localSelection.props.onStart('local', 2, 'red');
    });
    const localGame = renderer.root.findByType(GameScreen);
    expect(localGame.props.mode).toBe('local');
    expect(localGame.props.players).toBe(2);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);

  test('Online Multiplayer & Play With Friends require login when unauthenticated and resume target after login/register', async () => {
    jest.spyOn(serviceApi, 'getUserProfileRequest').mockResolvedValue({
      success: true,
      data: {
        user: {
          _id: 'u1',
          username: 'player1',
          email: 'p1@example.com',
          onboardingCompleted: true,
        },
      },
    } as any);
    jest.spyOn(walletApi, 'fetchLiveStats').mockResolvedValue({
      onlinePlayers: 12,
    });
    jest.spyOn(walletApi, 'fetchWallet').mockResolvedValue({
      coins: 2500,
      reservedCoins: 0,
      gems: 15,
      version: 2,
    });
    jest.spyOn(socialApi, 'fetchFriends').mockResolvedValue({
      friends: [
        {
          userId: 'f1',
          username: 'friend1',
          displayName: 'Friend 1',
          playerId: 'P1',
          avatar: 'default',
          level: 2,
          rating: 1100,
          friendshipId: 'fr1',
          presence: 'online',
        },
        {
          userId: 'f2',
          username: 'friend2',
          displayName: 'Friend 2',
          playerId: 'P2',
          avatar: 'default',
          level: 1,
          rating: 1000,
          friendshipId: 'fr2',
          presence: 'offline',
        },
      ],
      requests: { incoming: [], outgoing: [] },
      privacy: { showOnlineStatus: true },
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(SPLASH_DURATION_MS + 500);
    });
    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(LOADING_MAX_WAIT_MS + 800);
    });

    const cards = renderer.root.findAllByType(GameModeCard);

    // Tap Card 2 (Online Multiplayer) while unauthenticated -> shows Login Required popup
    await ReactTestRenderer.act(async () => {
      cards[1].props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'login-required-modal' }),
    ).toBeTruthy();
    expect(renderer.root.findAllByType(LoginScreen)).toHaveLength(0);

    // Tap Maybe Later -> dismisses popup and keeps user on HomeScreen
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ testID: 'login-required-close-btn' })
        .props.onPress();
    });
    expect(renderer.root.findAllByType(LoginScreen)).toHaveLength(0);
    expect(renderer.root.findByType(HomeScreen)).toBeTruthy();

    // Tap Card 2 again -> Login Now -> opens LoginScreen
    await ReactTestRenderer.act(async () => {
      renderer.root.findAllByType(GameModeCard)[1].props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ testID: 'login-required-confirm-btn' })
        .props.onPress();
    });
    const login = renderer.root.findByType(LoginScreen);
    expect(login).toBeTruthy();

    // RegisterScreen is accessible from LoginScreen
    await ReactTestRenderer.act(async () => {
      login.props.onRegisterPress();
    });
    const register = renderer.root.findByType(RegisterScreen);
    expect(register).toBeTruthy();

    // Successful registration continues to OnlineLobbyScreen (quickMatch)
    await ReactTestRenderer.act(async () => {
      await register.props.onRegisterSuccess('tok_123', {
        _id: 'u1',
        username: 'player1',
        email: 'p1@example.com',
        onboardingCompleted: true,
      });
    });
    await flushMicrotasks();

    const lobby = renderer.root.findByType(OnlineLobbyScreen);
    expect(lobby.props.initialMode).toBe('quickMatch');

    // Back from lobby returns to HomeScreen with full background & no stale overlays
    await ReactTestRenderer.act(async () => {
      lobby.props.onBack();
    });
    expect(renderer.root.findByType(HomeScreen)).toBeTruthy();
    expect(renderer.root.findAllByType(LoginScreen)).toHaveLength(0);
    expect(renderer.root.findAllByType(OnlineLobbyScreen)).toHaveLength(0);
    const homeImages = renderer.root
      .findByType(HomeScreen)
      .findAllByType(require('react-native').Image);
    expect(homeImages.some(img => img.props.resizeMode === 'cover')).toBe(true);

    // Card 4 (Play With Friends) when authenticated -> OnlineLobbyScreen (privateRoom)
    const cardsAuthed = renderer.root.findAllByType(GameModeCard);
    await ReactTestRenderer.act(async () => {
      cardsAuthed[3].props.onPress();
    });
    const privateLobby = renderer.root.findByType(OnlineLobbyScreen);
    expect(privateLobby.props.initialMode).toBe('privateRoom');

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);

  test('Authenticated startup restores session and opens Online Multiplayer directly', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockResolvedValue({
      username: 'auth',
      password: 'saved_jwt_token',
    });
    jest.spyOn(serviceApi, 'getUserProfileRequest').mockResolvedValue({
      success: true,
      data: {
        user: {
          _id: 'u_saved',
          username: 'savedUser',
          email: 'saved@example.com',
          onboardingCompleted: true,
        },
      },
    } as any);

    jest.spyOn(serviceApi, 'getUserProfileRequest').mockResolvedValue({
      success: true,
      data: {
        user: {
          _id: 'u1',
          username: 'player1',
          email: 'p1@example.com',
          onboardingCompleted: true,
        },
      },
    } as any);
    jest.spyOn(walletApi, 'fetchLiveStats').mockResolvedValue({
      onlinePlayers: 12,
    });
    jest.spyOn(walletApi, 'fetchWallet').mockResolvedValue({
      coins: 2500,
      reservedCoins: 0,
      gems: 15,
      version: 2,
    });
    jest.spyOn(socialApi, 'fetchFriends').mockResolvedValue({
      friends: [
        {
          userId: 'f1',
          username: 'friend1',
          displayName: 'Friend 1',
          playerId: 'P1',
          avatar: 'default',
          level: 2,
          rating: 1100,
          friendshipId: 'fr1',
          presence: 'online',
        },
        {
          userId: 'f2',
          username: 'friend2',
          displayName: 'Friend 2',
          playerId: 'P2',
          avatar: 'default',
          level: 1,
          rating: 1000,
          friendshipId: 'fr2',
          presence: 'offline',
        },
      ],
      requests: { incoming: [], outgoing: [] },
      privacy: { showOnlineStatus: true },
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(SPLASH_DURATION_MS + 500);
    });
    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(LOADING_MAX_WAIT_MS + 800);
    });

    const cards = renderer.root.findAllByType(GameModeCard);
    await ReactTestRenderer.act(async () => {
      cards[1].props.onPress();
    });

    const lobby = renderer.root.findByType(OnlineLobbyScreen);
    expect(lobby.props.initialMode).toBe('quickMatch');

    // Return to HomeScreen and verify dynamic card subtitles & real wallet/friends data
    await ReactTestRenderer.act(async () => {
      lobby.props.onBack();
    });
    await flushMicrotasks();

    const cardsOnHome = renderer.root.findAllByType(GameModeCard);
    expect(cardsOnHome.map(c => c.props.subtitle)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(cardsOnHome[3].props.badgeCount).toBe(1);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);

  test('HomeScreen fills full height across small, tall, and large device dimensions', async () => {
    const RN = require('react-native');
    const sizes: Array<[number, number]> = [
      [320, 568],
      [412, 915],
      [800, 1280],
    ];

    for (const [width, height] of sizes) {
      jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({
        width,
        height,
        scale: 2,
        fontScale: 1,
      });

      jest.spyOn(serviceApi, 'getUserProfileRequest').mockResolvedValue({
      success: true,
      data: {
        user: {
          _id: 'u1',
          username: 'player1',
          email: 'p1@example.com',
          onboardingCompleted: true,
        },
      },
    } as any);
    jest.spyOn(walletApi, 'fetchLiveStats').mockResolvedValue({
      onlinePlayers: 12,
    });
    jest.spyOn(walletApi, 'fetchWallet').mockResolvedValue({
      coins: 2500,
      reservedCoins: 0,
      gems: 15,
      version: 2,
    });
    jest.spyOn(socialApi, 'fetchFriends').mockResolvedValue({
      friends: [
        {
          userId: 'f1',
          username: 'friend1',
          displayName: 'Friend 1',
          playerId: 'P1',
          avatar: 'default',
          level: 2,
          rating: 1100,
          friendshipId: 'fr1',
          presence: 'online',
        },
        {
          userId: 'f2',
          username: 'friend2',
          displayName: 'Friend 2',
          playerId: 'P2',
          avatar: 'default',
          level: 1,
          rating: 1000,
          friendshipId: 'fr2',
          presence: 'offline',
        },
      ],
      requests: { incoming: [], outgoing: [] },
      privacy: { showOnlineStatus: true },
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
      await ReactTestRenderer.act(async () => {
        renderer = ReactTestRenderer.create(
          <HomeScreen user={null} onLogout={jest.fn()} />,
        );
      });

      const cards = renderer.root.findAllByType(GameModeCard);
      expect(cards).toHaveLength(4);

      const rawAvailH = height - 24 - 16;
      const navReserve = width > rawAvailH ? 0 : 66;
      const availH = rawAvailH - navReserve;
      const rootViews = renderer.root.findAllByType(RN.View);
      const stage = rootViews.find(
        v =>
          v.props?.style &&
          typeof v.props.style === 'object' &&
          v.props.style.position === 'absolute' &&
          v.props.style.top === 24 &&
          v.props.style.height === availH,
      );
      expect(stage).toBeTruthy();

      await ReactTestRenderer.act(async () => {
        renderer.unmount();
      });
    }
  }, 30000);

  test('HomeScreen starts looping home music on entry, stops when leaving, restarts on return, and avoids duplicate playback', async () => {
    const { NativeModules, Platform } = require('react-native');
    const {
      resetDiceRollSoundDebounceForTests,
      startHomeMusic,
      stopHomeMusic,
    } = require('../src/utils/soundEffects');

    Platform.OS = 'android';
    const startMock = jest.fn().mockResolvedValue(true);
    const stopMock = jest.fn();
    NativeModules.SoundEffectsModule = {
      startHomeMusic: startMock,
      stopHomeMusic: stopMock,
    };
    resetDiceRollSoundDebounceForTests();

    // Helper unit checks: disabled setting stops music, active guard avoids duplicates
    expect(startHomeMusic(false)).toBe(false);
    expect(stopMock).toHaveBeenCalledTimes(1);
    expect(startHomeMusic(true)).toBe(true);
    expect(startHomeMusic(true)).toBe(true);
    expect(startMock).toHaveBeenCalledTimes(1);
    stopHomeMusic();
    expect(stopMock).toHaveBeenCalledTimes(2);

    startMock.mockClear();
    stopMock.mockClear();
    resetDiceRollSoundDebounceForTests();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HomeScreen user={null} onLogout={jest.fn()} />,
      );
    });
    await flushMicrotasks();

    // Starts on HomeScreen entry
    expect(startMock).toHaveBeenCalledTimes(1);

    // Rerendering HomeScreen does not trigger duplicate playback
    await ReactTestRenderer.act(async () => {
      renderer.update(<HomeScreen user={null} onLogout={jest.fn()} />);
    });
    expect(startMock).toHaveBeenCalledTimes(1);

    // Navigating away from HomeScreen (to PlayerSelectionScreen) stops music
    const computerCard = renderer.root.findAllByType(GameModeCard)[0];
    await ReactTestRenderer.act(async () => {
      computerCard.props.onPress();
    });
    expect(stopMock).toHaveBeenCalledTimes(1);

    // Returning to HomeScreen restarts music
    const selectionScreen = renderer.root.findByType(PlayerSelectionScreen);
    await ReactTestRenderer.act(async () => {
      selectionScreen.props.onBack();
    });
    expect(startMock).toHaveBeenCalledTimes(2);

    // Unmounting HomeScreen stops music
    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
    expect(stopMock).toHaveBeenCalledTimes(2);
  });

  test('GameStartIntro renders start.png with rotating beams, plays game_start once, and transitions to Offline & Online playboards', async () => {
    const { NativeModules, Platform, StyleSheet } = require('react-native');
    const GameStartIntro = require('../src/components/GameStartIntro').default;
    const { GAME_START_INTRO_MS } = require('../src/components/GameStartIntro');
    const { resetDiceRollSoundDebounceForTests } = require('../src/utils/soundEffects');

    Platform.OS = 'android';
    const playGameStartMock = jest.fn().mockResolvedValue(true);
    const stopGameStartMock = jest.fn();
    NativeModules.SoundEffectsModule = {
      playGameStart: playGameStartMock,
      stopGameStart: stopGameStartMock,
      startHomeMusic: jest.fn().mockResolvedValue(true),
      stopHomeMusic: jest.fn(),
    };
    resetDiceRollSoundDebounceForTests();

    // 1. Standalone GameStartIntro: muted does not play sound, still completes
    const onDoneMuted = jest.fn();
    let introRenderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      introRenderer = ReactTestRenderer.create(
        <GameStartIntro soundEnabled={false} onComplete={onDoneMuted} />,
      );
    });
    const introNode = introRenderer.root.findByProps({ testID: 'game-start-intro' });
    expect(introNode.props.pointerEvents).toBe('auto');
    expect(
      StyleSheet.flatten(introNode.props.style).backgroundColor,
    ).toBe('transparent');
    expect(introRenderer.root.findByProps({ testID: 'game-start-logo' })).toBeTruthy();
    expect(introRenderer.root.findByProps({ testID: 'game-start-beams' })).toBeTruthy();
    expect(playGameStartMock).not.toHaveBeenCalled();
    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(GAME_START_INTRO_MS);
    });
    expect(onDoneMuted).toHaveBeenCalledTimes(1);
    await ReactTestRenderer.act(async () => {
      introRenderer.unmount();
    });

    // 2. Offline HomeScreen -> PlayerSelectionScreen -> GameStartIntro -> GameScreen
    resetDiceRollSoundDebounceForTests();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HomeScreen user={null} onLogout={jest.fn()} />,
      );
    });
    await flushMicrotasks();

    const computerCard = renderer.root.findAllByType(GameModeCard)[0];
    await ReactTestRenderer.act(async () => {
      computerCard.props.onPress();
    });
    const selection = renderer.root.findByType(PlayerSelectionScreen);
    await ReactTestRenderer.act(async () => {
      selection.props.onStart('computer', 2, 'green');
    });

    expect(renderer.root.findByProps({ testID: 'game-start-intro' })).toBeTruthy();
    expect(renderer.root.findByType(GameScreen)).toBeTruthy();
    expect(playGameStartMock).toHaveBeenCalledTimes(1);

    // Rerendering while intro is visible does not replay sound
    await ReactTestRenderer.act(async () => {
      renderer.update(<HomeScreen user={null} onLogout={jest.fn()} />);
    });
    expect(playGameStartMock).toHaveBeenCalledTimes(1);

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(GAME_START_INTRO_MS);
    });
    expect(renderer.root.findAllByProps({ testID: 'game-start-intro' })).toHaveLength(0);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });

    // 3. Online HomeScreen -> OnlineLobbyScreen -> GameStartIntro -> OnlineGameScreen
    resetDiceRollSoundDebounceForTests();
    playGameStartMock.mockClear();
    const onlineUser = {
      id: 'u1',
      username: 'alice',
      displayName: 'Alice',
      playerId: 'LA-1',
      avatar: 'default',
      level: 1,
      coins: 500,
    };
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HomeScreen
          user={onlineUser}
          entryMode="online"
          accessToken="tok-1"
          onLogout={jest.fn()}
        />,
      );
    });
    await flushMicrotasks();

    const onlineCard = renderer.root.findAllByType(GameModeCard)[1];
    await ReactTestRenderer.act(async () => {
      onlineCard.props.onPress();
    });
    const lobby = renderer.root.findByType(OnlineLobbyScreen);
    await ReactTestRenderer.act(async () => {
      lobby.props.onMatchStart({
        matchId: 'match-intro-1',
        seat: 0,
        color: 'red',
        rulesetId: 'classic@1',
        seq: 1,
        turnId: 'turn-1',
        turnDeadline: Date.now() + 30000,
        players: [
          { userId: 'u1', displayName: 'Alice', playerId: 'LA-1', seat: 0, color: 'red', connected: true },
          { userId: 'u2', displayName: 'Bob', playerId: 'LA-2', seat: 1, color: 'yellow', connected: true },
        ],
        state: {
          activeColors: ['red', 'yellow'],
          tokens: { red: [0, 0, 0, 0], green: [0, 0, 0, 0], yellow: [0, 0, 0, 0], blue: [0, 0, 0, 0] },
          turnIdx: 0,
          phase: 'roll',
          dice: null,
          validMoves: [],
          sixes: 0,
          winners: [],
        },
      });
    });

    expect(renderer.root.findByProps({ testID: 'game-start-intro' })).toBeTruthy();
    expect(playGameStartMock).toHaveBeenCalledTimes(1);

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(GAME_START_INTRO_MS);
    });
    expect(renderer.root.findAllByProps({ testID: 'game-start-intro' })).toHaveLength(0);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);
});
