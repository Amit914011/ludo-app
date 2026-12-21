/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import App from '../App';
import EntryScreen from '../src/screens/EntryScreen';
import HomeScreen from '../src/screens/HomeScreen';
import LoginScreen from '../src/screens/LoginScreen';
import OnboardingScreen from '../src/screens/OnboardingScreen';
import PlayerSelectionScreen from '../src/screens/PlayerSelectionScreen';
import { ApiRequestError } from '../src/services/api';
import * as serviceApi from '../src/services/serviceApi';
import * as authStorage from '../src/services/authStorage';
import {
  getPreferredEntryMode,
  savePreferredEntryMode,
} from '../src/services/entryModeStorage';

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
  },
}));

const flushMicrotasks = async () => {
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('Offline / Online Entry Flow', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    (Keychain.getGenericPassword as jest.Mock).mockResolvedValue(false);
    (Keychain.setGenericPassword as jest.Mock).mockResolvedValue({
      service: 'com.ludoarena.entryMode',
      storage: 'Keychain',
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('fresh launch renders EntryScreen without calling backend session validation', async () => {
    const profileSpy = jest.spyOn(serviceApi, 'getUserProfileRequest');

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    const entry = renderer.root.findByType(EntryScreen);
    expect(entry).toBeTruthy();
    expect(profileSpy).not.toHaveBeenCalled();

    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children);
    expect(texts).toContain('Play Offline');
    expect(texts).toContain(
      'Play anytime, even without an internet connection.',
    );
    expect(texts).toContain('Play Online');
    expect(texts).toContain('Sign in to access the online experience.');

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);

  test('Play Offline enters HomeScreen immediately without auth, supports Local/Computer navigation, and switches back without logging out', async () => {
    const profileSpy = jest
      .spyOn(serviceApi, 'getUserProfileRequest')
      .mockRejectedValue(new Error('Network unavailable'));
    const clearAuthSpy = jest.spyOn(authStorage, 'clearSavedAuthToken');

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    const offlineBtn = renderer.root.findByProps({
      accessibilityLabel: 'Play Offline',
    });

    await ReactTestRenderer.act(async () => {
      offlineBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(profileSpy).not.toHaveBeenCalled();
    const home = renderer.root.findByType(HomeScreen);
    expect(home.props.user).toBeNull();
    expect(home.props.entryMode).toBe('offline');

    // Mode switch button returns to EntryScreen without clearing auth tokens
    const switchBtn = renderer.root.findByProps({
      accessibilityLabel: 'Switch Mode',
    });
    await ReactTestRenderer.act(async () => {
      switchBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(renderer.root.findByType(EntryScreen)).toBeTruthy();
    expect(clearAuthSpy).not.toHaveBeenCalled();

    // Re-enter offline and navigate to PlayerSelectionScreen
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Play Offline' })
        .props.onPress();
    });
    await flushMicrotasks();

    const computerText = renderer.root.find(
      n => n.props?.children === 'COMPUTER',
    );
    let node: ReactTestRenderer.ReactTestInstance | null = computerText;
    while (node && typeof node.props?.onPress !== 'function') {
      node = node.parent;
    }
    await ReactTestRenderer.act(async () => {
      node!.props.onPress();
    });
    expect(renderer.root.findByType(PlayerSelectionScreen)).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);

  test('Play Online opens LoginScreen when no session token exists, even if offline was previously saved', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockImplementation(
      async (opts?: { service?: string }) => {
        if (opts?.service === 'com.ludoarena.entryMode') {
          return { username: 'entry-mode', password: 'offline' };
        }
        return false;
      },
    );

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    expect(renderer.root.findByType(EntryScreen).props.preferredMode).toBe(
      'offline',
    );

    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Play Online' })
        .props.onPress();
    });
    await flushMicrotasks();

    expect(renderer.root.findByType(LoginScreen)).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);

  test('Play Online validates saved token and opens authenticated HomeScreen; network error still allows Play Offline', async () => {
    (Keychain.getGenericPassword as jest.Mock).mockImplementation(
      async (opts?: { service?: string }) => {
        if (opts?.service === 'com.ludoarena.auth') {
          return { username: 'ludo-auth', password: 'valid-token' };
        }
        return false;
      },
    );

    const profileSpy = jest
      .spyOn(serviceApi, 'getUserProfileRequest')
      .mockRejectedValueOnce(new Error('Network request failed'))
      .mockResolvedValueOnce({
        success: true,
        data: {
          user: {
            _id: 'u1',
            username: 'hero',
            email: 'hero@example.com',
          },
        },
      } as never);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    // First Online attempt fails due to network error -> stays on EntryScreen with error
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Play Online' })
        .props.onPress();
    });
    await flushMicrotasks();

    const entry = renderer.root.findByType(EntryScreen);
    expect(entry.props.onlineError).toBe('Network request failed');
    // Offline remains immediately accessible
    expect(
      renderer.root.findByProps({ accessibilityLabel: 'Play Offline' }),
    ).toBeTruthy();

    // Retry Online succeeds -> opens authenticated HomeScreen
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Retry Online Connection' })
        .props.onPress();
    });
    await flushMicrotasks();

    expect(profileSpy).toHaveBeenCalledTimes(2);
    const home = renderer.root.findByType(HomeScreen);
    expect(home.props.entryMode).toBe('online');
    expect(home.props.user?.username).toBe('hero');

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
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

  test('HomeScreen shows only Offline options in offline mode and only Online options in online mode', () => {
    const getTitles = (root: ReactTestRenderer.ReactTestInstance) =>
      root
        .findAll(n => typeof n.props?.children === 'string')
        .map(n => n.props.children as string);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <HomeScreen
          user={null}
          entryMode="offline"
          onLogout={jest.fn()}
          onSwitchMode={jest.fn()}
        />,
      );
    });

    const offlineTexts = getTitles(renderer.root);
    expect(offlineTexts).toContain('COMPUTER');
    expect(offlineTexts).toContain('LOCAL\nMULTIPLAYER');
    expect(offlineTexts).not.toContain('ONLINE\nMULTIPLAYER');
    expect(offlineTexts).not.toContain('PLAY WITH\nFRIENDS');

    // Switching to online mode immediately updates visible cards
    ReactTestRenderer.act(() => {
      renderer.update(
        <HomeScreen
          user={{ username: 'hero' }}
          entryMode="online"
          onLogout={jest.fn()}
          onSwitchMode={jest.fn()}
        />,
      );
    });

    const onlineTexts = getTitles(renderer.root);
    expect(onlineTexts).toContain('ONLINE\nMULTIPLAYER');
    expect(onlineTexts).toContain('PLAY WITH\nFRIENDS');
    expect(onlineTexts).not.toContain('COMPUTER');
    expect(onlineTexts).not.toContain('LOCAL\nMULTIPLAYER');

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('Online HomeScreen Logout button opens Confirm Logout popup; Stay cancels and Logout confirms once', async () => {
    const onLogout = jest.fn().mockResolvedValue(undefined);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <HomeScreen
          user={{ username: 'hero' }}
          entryMode="online"
          onLogout={onLogout}
          onSwitchMode={jest.fn()}
        />,
      );
    });

    // Press Logout button on HomeScreen -> opens confirmation modal
    ReactTestRenderer.act(() => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Logout' })
        .props.onPress();
    });

    expect(onLogout).not.toHaveBeenCalled();
    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children as string);
    expect(texts).toContain('Confirm Logout');
    expect(texts).toContain(
      'Are you sure you want to log out of Ludo Arena?',
    );

    // Press Stay -> closes modal without calling onLogout
    const stayBtn = renderer.root
      .findAllByProps({ accessibilityLabel: 'Stay' })
      .find(n => typeof n.props?.onPress === 'function')!;
    ReactTestRenderer.act(() => {
      stayBtn.props.onPress();
    });
    expect(onLogout).not.toHaveBeenCalled();

    // Open again and confirm Logout -> invokes onLogout once
    ReactTestRenderer.act(() => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Logout' })
        .props.onPress();
    });

    const confirmBtns = renderer.root
      .findAllByProps({ accessibilityLabel: 'Logout' })
      .filter(n => typeof n.props?.onPress === 'function');
    const modalLogoutBtn = confirmBtns[confirmBtns.length - 1];

    await ReactTestRenderer.act(async () => {
      modalLogoutBtn.props.onPress();
      await Promise.resolve();
    });

    expect(onLogout).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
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
            avatar: 'royal',
            countryCode: 'IN',
            onboardingCompleted: true,
          },
        },
      } as never);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Play Online' })
        .props.onPress();
    });
    await flushMicrotasks();

    const onboarding = renderer.root.findByType(OnboardingScreen);
    expect(onboarding.props.user.playerId).toBe('LA-7K9M2P');

    // Trying to continue without accepting Terms shows error and does not call API
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Continue to Online Home' })
        .props.onPress();
    });
    expect(updateSpy).not.toHaveBeenCalled();

    // Update name, accept terms, and submit -> navigates to HomeScreen
    await ReactTestRenderer.act(async () => {
      renderer.root
        .findByProps({ accessibilityLabel: 'Display Name' })
        .props.onChangeText('Arena Star');
      renderer.root
        .findByProps({ accessibilityLabel: 'Accept Terms and Privacy Policy' })
        .props.onPress();
    });

    await ReactTestRenderer.act(async () => {
      renderer.root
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
    const home = renderer.root.findByType(HomeScreen);
    expect(home.props.entryMode).toBe('online');
    expect(home.props.user?.displayName).toBe('Arena Star');

    await ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('Expired session (401) clears saved token, routes to LoginScreen, and guards against rapid double Play Online taps', async () => {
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

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });
    await flushMicrotasks();

    const onlineBtn = renderer.root.findByProps({
      accessibilityLabel: 'Play Online',
    });

    await ReactTestRenderer.act(async () => {
      onlineBtn.props.onPress();
      onlineBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(profileSpy).toHaveBeenCalledTimes(1);
    expect(clearAuthSpy).toHaveBeenCalledTimes(1);
    expect(renderer.root.findByType(LoginScreen)).toBeTruthy();

    await ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
