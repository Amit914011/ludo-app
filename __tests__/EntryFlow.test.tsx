/**
 * @format
 */

import React from 'react';
import { Dimensions } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import App from '../App';
import GameModeCard from '../src/components/home/GameModeCard';
import HomeScreen from '../src/screens/HomeScreen';
import LoadingScreen from '../src/screens/LoadingScreen';
import LoginScreen from '../src/screens/LoginScreen';
import OnboardingScreen from '../src/screens/OnboardingScreen';
import PlayerSelectionScreen from '../src/screens/PlayerSelectionScreen';
import SplashScreen from '../src/screens/SplashScreen';
import { ApiRequestError } from '../src/services/api';
import * as authStorage from '../src/services/authStorage';
import {
  getPreferredEntryMode,
  savePreferredEntryMode,
} from '../src/services/entryModeStorage';
import * as serviceApi from '../src/services/serviceApi';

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
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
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

const advanceStartup = async () => {
  await flushMicrotasks();
  await ReactTestRenderer.act(async () => {
    jest.advanceTimersByTime(3500);
  });
  await flushMicrotasks();
  await ReactTestRenderer.act(async () => {
    jest.advanceTimersByTime(9000);
  });
  await flushMicrotasks();
};

describe('Startup, Auth & Home Entry Flow', () => {
  let activeRenderer: ReactTestRenderer.ReactTestRenderer | null = null;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    activeRenderer = null;
    (Keychain.getGenericPassword as jest.Mock).mockResolvedValue(false);
    (Keychain.setGenericPassword as jest.Mock).mockResolvedValue({
      service: 'com.ludoarena.auth',
      storage: 'Keychain',
    });
  });

  afterEach(async () => {
    if (activeRenderer) {
      const toUnmount = activeRenderer;
      activeRenderer = null;
      await ReactTestRenderer.act(async () => {
        toUnmount.unmount();
      });
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('fresh launch transitions SplashScreen -> LoadingScreen -> HomeScreen without calling backend session validation', async () => {
    const profileSpy = jest.spyOn(serviceApi, 'getUserProfileRequest');

    await ReactTestRenderer.act(async () => {
      activeRenderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    expect(activeRenderer!.root.findByType(SplashScreen)).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(3500);
    });
    await flushMicrotasks();
    expect(activeRenderer!.root.findByType(LoadingScreen)).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(9000);
    });
    await flushMicrotasks();

    const home = activeRenderer!.root.findByType(HomeScreen);
    expect(home.props.entryMode).toBe('offline');
    expect(home.props.user).toBeNull();
    expect(profileSpy).not.toHaveBeenCalled();
  }, 30000);

  test('unauthenticated HomeScreen supports Computer offline navigation and returns without clearing auth', async () => {
    const profileSpy = jest
      .spyOn(serviceApi, 'getUserProfileRequest')
      .mockRejectedValue(new Error('Network unavailable'));
    const clearAuthSpy = jest.spyOn(authStorage, 'clearSavedAuthToken');

    await ReactTestRenderer.act(async () => {
      activeRenderer = ReactTestRenderer.create(<App />);
    });
    await advanceStartup();

    const computerCard = activeRenderer!.root
      .findAllByType(GameModeCard)
      .find(c => c.props.title === 'COMPUTER')!;

    await ReactTestRenderer.act(async () => {
      computerCard.props.onPress();
    });
    await flushMicrotasks();

    const selection = activeRenderer!.root.findByType(PlayerSelectionScreen);
    expect(selection.props.mode).toBe('computer');

    await ReactTestRenderer.act(async () => {
      selection.props.onBack();
    });
    await flushMicrotasks();

    expect(activeRenderer!.root.findByType(HomeScreen)).toBeTruthy();
    expect(profileSpy).not.toHaveBeenCalled();
    expect(clearAuthSpy).not.toHaveBeenCalled();
  }, 30000);

  test('tapping Online Multiplayer without a saved token routes to LoginScreen, even if offline was previously saved', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockImplementation(
      async (opts?: { service?: string }) => {
        if (opts?.service === 'com.ludoarena.entryMode') {
          return { username: 'entry-mode', password: 'offline' };
        }
        return false;
      },
    );

    await ReactTestRenderer.act(async () => {
      activeRenderer = ReactTestRenderer.create(<App />);
    });
    await advanceStartup();

    const onlineCard = activeRenderer!.root
      .findAllByType(GameModeCard)
      .find(c => c.props.title === 'ONLINE\nMULTIPLAYER')!;

    await ReactTestRenderer.act(async () => {
      onlineCard.props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      activeRenderer!.root
        .findByProps({ testID: 'login-required-confirm-btn' })
        .props.onPress();
    });
    await flushMicrotasks();

    const login = activeRenderer!.root.findByType(LoginScreen);
    expect(login).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      login.props.onGuestPress();
    });
    await flushMicrotasks();

    expect(activeRenderer!.root.findByType(HomeScreen)).toBeTruthy();
  }, 30000);

  test('saved token validates on startup; network error preserves token and keeps offline Computer mode accessible', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockImplementation(
      async (opts?: { service?: string }) => {
        if (opts?.service === 'com.ludoarena.auth') {
          return { username: 'ludo-auth', password: 'valid-token' };
        }
        return false;
      },
    );

    const clearAuthSpy = jest.spyOn(authStorage, 'clearSavedAuthToken');
    const profileSpy = jest
      .spyOn(serviceApi, 'getUserProfileRequest')
      .mockRejectedValueOnce(new Error('Network request failed'));

    await ReactTestRenderer.act(async () => {
      activeRenderer = ReactTestRenderer.create(<App />);
    });
    await advanceStartup();

    expect(profileSpy).toHaveBeenCalledTimes(1);
    expect(clearAuthSpy).not.toHaveBeenCalled();
    const offlineHome = activeRenderer!.root.findByType(HomeScreen);
    expect(offlineHome.props.entryMode).toBe('offline');

    const computerCard = activeRenderer!.root
      .findAllByType(GameModeCard)
      .find(c => c.props.title === 'COMPUTER')!;
    await ReactTestRenderer.act(async () => {
      computerCard.props.onPress();
    });
    expect(activeRenderer!.root.findByType(PlayerSelectionScreen)).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      activeRenderer!.unmount();
    });
    activeRenderer = null;

    // Valid token succeeds on startup -> opens authenticated HomeScreen
    profileSpy.mockResolvedValueOnce({
      success: true,
      data: {
        user: {
          _id: 'u1',
          username: 'hero',
          email: 'hero@example.com',
          onboardingCompleted: true,
        },
      },
    } as never);

    await ReactTestRenderer.act(async () => {
      activeRenderer = ReactTestRenderer.create(<App />);
    });
    await advanceStartup();

    expect(profileSpy).toHaveBeenCalledTimes(2);
    const onlineHome = activeRenderer!.root.findByType(HomeScreen);
    expect(onlineHome.props.entryMode).toBe('online');
    expect(onlineHome.props.user?.username).toBe('hero');
  }, 30000);

  test('entryModeStorage saves valid modes and falls back safely on invalid or failing storage', async () => {
    await savePreferredEntryMode('offline');
    expect(Keychain.setGenericPassword).toHaveBeenCalledWith(
      'entry-mode',
      'offline',
      expect.objectContaining({ service: 'com.ludoarena.entryMode' }),
    );

    (Keychain.getGenericPassword as jest.Mock).mockResolvedValueOnce({
      username: 'entry-mode',
      password: 'corrupted-value',
    });
    expect(await getPreferredEntryMode()).toBeNull();

    (Keychain.getGenericPassword as jest.Mock).mockRejectedValueOnce(
      new Error('Keychain error'),
    );
    expect(await getPreferredEntryMode()).toBeNull();
  });

  test('HomeScreen renders all 4 GameModeCards in both modes and gates online cards behind onRequireAuth only when offline', () => {
    const onRequireAuth = jest.fn();

    ReactTestRenderer.act(() => {
      activeRenderer = ReactTestRenderer.create(
        <HomeScreen
          user={null}
          entryMode="offline"
          onRequireAuth={onRequireAuth}
          onLogout={jest.fn()}
        />,
      );
    });

    const offlineTitles = activeRenderer!.root
      .findAllByType(GameModeCard)
      .map(c => c.props.title as string);
    expect(offlineTitles).toEqual([
      'COMPUTER',
      'ONLINE\nMULTIPLAYER',
      'PLAY WITH\nFRIENDS',
      'Private\nRoom',
    ]);

    const offlineOnlineCard = activeRenderer!.root
      .findAllByType(GameModeCard)
      .find(c => c.props.title === 'ONLINE\nMULTIPLAYER')!;
    ReactTestRenderer.act(() => {
      offlineOnlineCard.props.onPress();
    });
    ReactTestRenderer.act(() => {
      activeRenderer!.root
        .findByProps({ testID: 'login-required-confirm-btn' })
        .props.onPress();
    });
    expect(onRequireAuth).toHaveBeenCalledWith('onlineQuickMatch');

    onRequireAuth.mockClear();

    // Switching to online mode keeps all 4 cards and stops gating Online Multiplayer
    ReactTestRenderer.act(() => {
      activeRenderer!.update(
        <HomeScreen
          user={{ _id: 'u1', username: 'hero', email: 'hero@example.com' }}
          entryMode="online"
          accessToken="valid-token"
          onRequireAuth={onRequireAuth}
          onLogout={jest.fn()}
        />,
      );
    });

    const onlineTitles = activeRenderer!.root
      .findAllByType(GameModeCard)
      .map(c => c.props.title as string);
    expect(onlineTitles).toEqual([
      'COMPUTER',
      'ONLINE\nMULTIPLAYER',
      'PLAY WITH\nFRIENDS',
      'Private\nRoom',
    ]);

    const onlineOnlineCard = activeRenderer!.root
      .findAllByType(GameModeCard)
      .find(c => c.props.title === 'ONLINE\nMULTIPLAYER')!;
    ReactTestRenderer.act(() => {
      onlineOnlineCard.props.onPress();
    });
    expect(onRequireAuth).not.toHaveBeenCalled();
  });

  test('Landscape HomeScreen Logout button opens Confirm Logout popup; Stay cancels and Logout confirms once', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({
      width: 844,
      height: 390,
      scale: 2,
      fontScale: 1,
    });
    const onLogout = jest.fn().mockResolvedValue(undefined);

    ReactTestRenderer.act(() => {
      activeRenderer = ReactTestRenderer.create(
        <HomeScreen
          user={{ _id: 'u1', username: 'hero', email: 'hero@example.com' }}
          entryMode="online"
          accessToken="valid-token"
          onLogout={onLogout}
        />,
      );
    });

    // Press Logout button on landscape HomeScreen -> opens confirmation modal
    ReactTestRenderer.act(() => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'Logout' })
        .props.onPress();
    });

    expect(onLogout).not.toHaveBeenCalled();
    const texts = activeRenderer!.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children as string);
    expect(texts).toContain('Confirm Logout');
    expect(texts).toContain(
      'Are you sure you want to log out of Ludo Dice?',
    );

    // Press Stay -> closes modal without calling onLogout
    const stayBtn = activeRenderer!.root
      .findAllByProps({ accessibilityLabel: 'Stay' })
      .find(n => typeof n.props?.onPress === 'function')!;
    ReactTestRenderer.act(() => {
      stayBtn.props.onPress();
    });
    expect(onLogout).not.toHaveBeenCalled();

    // Open again and confirm Logout -> invokes onLogout once
    ReactTestRenderer.act(() => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'Logout' })
        .props.onPress();
    });

    const confirmBtns = activeRenderer!.root
      .findAllByProps({ accessibilityLabel: 'Logout' })
      .filter(n => typeof n.props?.onPress === 'function');
    const modalLogoutBtn = confirmBtns[confirmBtns.length - 1];

    await ReactTestRenderer.act(async () => {
      modalLogoutBtn.props.onPress();
      await Promise.resolve();
    });

    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  test('Online user with onboardingCompleted=false routes to OnboardingScreen, requires Terms, and opens HomeScreen on completion', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockImplementation(
      async (opts?: { service?: string }) => {
        if (opts?.service === 'com.ludoarena.auth') {
          return { username: 'ludo-auth', password: 'valid-token' };
        }
        return false;
      },
    );

    jest.spyOn(serviceApi, 'getUserProfileRequest').mockResolvedValue({
      success: true,
      data: {
        user: {
          _id: 'u2',
          playerId: 'LA-7K9M2P',
          username: 'newplayer',
          displayName: 'New Player',
          email: 'new@example.com',
          onboardingCompleted: false,
        },
      },
    } as never);

    const updateSpy = jest
      .spyOn(serviceApi, 'updateUserProfileRequest')
      .mockResolvedValue({
        success: true,
        data: {
          user: {
            _id: 'u2',
            playerId: 'LA-7K9M2P',
            username: 'newplayer',
            displayName: 'Arena Star',
            email: 'new@example.com',
            onboardingCompleted: true,
          },
        },
      } as never);

    await ReactTestRenderer.act(async () => {
      activeRenderer = ReactTestRenderer.create(<App />);
    });
    await advanceStartup();

    const onboarding = activeRenderer!.root.findByType(OnboardingScreen);
    expect(onboarding.props.user.playerId).toBe('LA-7K9M2P');

    // Trying to continue without accepting Terms shows error and does not call API
    await ReactTestRenderer.act(async () => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'Continue to Online Home' })
        .props.onPress();
    });
    expect(updateSpy).not.toHaveBeenCalled();

    // Update name, accept terms, and submit -> navigates to HomeScreen
    await ReactTestRenderer.act(async () => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'Display Name' })
        .props.onChangeText('Arena Star');
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'Accept Terms and Privacy Policy' })
        .props.onPress();
    });

    await ReactTestRenderer.act(async () => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'Continue to Online Home' })
        .props.onPress();
    });
    await flushMicrotasks();

    expect(updateSpy).toHaveBeenCalledWith(
      'valid-token',
      expect.objectContaining({
        displayName: 'Arena Star',
        acceptTerms: true,
        completeOnboarding: true,
      }),
    );
    const home = activeRenderer!.root.findByType(HomeScreen);
    expect(home.props.entryMode).toBe('online');
    expect(home.props.user?.displayName).toBe('Arena Star');
  }, 30000);

  test('Expired session (401) on startup clears saved token and keeps HomeScreen unauthenticated until Online Multiplayer routes to LoginScreen', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockImplementation(
      async (opts?: { service?: string }) => {
        if (opts?.service === 'com.ludoarena.auth') {
          return { username: 'ludo-auth', password: 'expired-token' };
        }
        return false;
      },
    );

    const profileSpy = jest
      .spyOn(serviceApi, 'getUserProfileRequest')
      .mockRejectedValue(new ApiRequestError('Session expired', 401));
    const clearAuthSpy = jest.spyOn(authStorage, 'clearSavedAuthToken');

    await ReactTestRenderer.act(async () => {
      activeRenderer = ReactTestRenderer.create(<App />);
    });
    await advanceStartup();

    expect(profileSpy).toHaveBeenCalledTimes(1);
    expect(clearAuthSpy).toHaveBeenCalledTimes(1);

    const home = activeRenderer!.root.findByType(HomeScreen);
    expect(home.props.entryMode).toBe('offline');
    expect(home.props.user).toBeNull();

    const onlineCard = activeRenderer!.root
      .findAllByType(GameModeCard)
      .find(c => c.props.title === 'ONLINE\nMULTIPLAYER')!;

    await ReactTestRenderer.act(async () => {
      onlineCard.props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      activeRenderer!.root
        .findByProps({ testID: 'login-required-confirm-btn' })
        .props.onPress();
    });
    await flushMicrotasks();

    expect(activeRenderer!.root.findByType(LoginScreen)).toBeTruthy();
  }, 30000);
});
