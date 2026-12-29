import React from 'react';
import { AppState } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import App from '../App';
import HomeScreen from '../src/screens/HomeScreen';
import SplashScreen, { SPLASH_DURATION_MS } from '../src/screens/SplashScreen';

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

describe('Startup SplashScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    (Keychain.getGenericPassword as jest.Mock).mockResolvedValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('stays visible for 3 seconds then calls onFinish once', async () => {
    const onFinish = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<SplashScreen onFinish={onFinish} />);
    });

    expect(
      renderer.root.findByProps({ testID: 'startup-splash-screen' }),
    ).toBeTruthy();

    const bgImg = renderer.root.findByProps({
      testID: 'splash-background-image',
    });
    const uiImg = renderer.root.findByProps({
      testID: 'splash-ludo-ui-image',
    });
    expect(bgImg.props.resizeMode).toBe('cover');
    expect(bgImg.props.source).toBe(require('../src/assets/background.png'));
    expect(uiImg.props.resizeMode).toBe('contain');
    expect(uiImg.props.source).toBe(require('../src/assets/Ludo Dice Logo.png'));
    expect(
      renderer.root.findByProps({ testID: 'splash-radiant-light' }),
    ).toBeTruthy();
    expect(
      renderer.root.findAllByProps({ testID: 'splash-shadow' }),
    ).toHaveLength(0);
    expect(uiImg.props.style.width).toBe(uiImg.props.style.height);

    const radiant = renderer.root.findByProps({
      testID: 'splash-radiant-light',
    });
    expect(radiant.props.style[1].opacity._value).toBe(0);

    const animatedLogo = renderer.root.findByProps({
      testID: 'splash-logo-animated',
    });
    const scaleEntry = animatedLogo.props.style[1].transform.find(
      (t: Record<string, unknown>) => 'scale' in t,
    );
    expect(scaleEntry.scale._value).toBeGreaterThan(2);

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(onFinish).not.toHaveBeenCalled();

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(SPLASH_DURATION_MS + 500);
    });
    expect(onFinish).toHaveBeenCalledTimes(1);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);

  test('cleans up timer on unmount before 3 seconds', async () => {
    const onFinish = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<SplashScreen onFinish={onFinish} />);
    });

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(SPLASH_DURATION_MS + 500);
    });

    expect(onFinish).not.toHaveBeenCalled();
  });

  test('App shows SplashScreen on launch, dismisses after 3s, and does not restart on foreground', async () => {
    const listeners: Array<(state: string) => void> = [];
    jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_type, handler) => {
        listeners.push(handler as (state: string) => void);
        return { remove: jest.fn() } as unknown as ReturnType<
          typeof AppState.addEventListener
        >;
      });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<App />);
    });

    const LoadingScreen = require('../src/screens/LoadingScreen').default;
    const { LOADING_MAX_WAIT_MS } = require('../src/screens/LoadingScreen');

    expect(renderer.root.findByType(SplashScreen)).toBeTruthy();
    expect(renderer.root.findAllByType(LoadingScreen)).toHaveLength(0);
    expect(renderer.root.findAllByType(HomeScreen)).toHaveLength(0);

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(SPLASH_DURATION_MS + 500);
    });

    // After SplashScreen, LoadingScreen appears and HomeScreen is still not mounted
    expect(renderer.root.findAllByType(SplashScreen)).toHaveLength(0);
    expect(renderer.root.findByType(LoadingScreen)).toBeTruthy();
    expect(renderer.root.findAllByType(HomeScreen)).toHaveLength(0);

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(LOADING_MAX_WAIT_MS + 500);
    });

    expect(renderer.root.findAllByType(LoadingScreen)).toHaveLength(0);
    expect(renderer.root.findByType(HomeScreen)).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      listeners.forEach(fn => fn('background'));
      listeners.forEach(fn => fn('active'));
    });

    expect(renderer.root.findAllByType(SplashScreen)).toHaveLength(0);
    expect(renderer.root.findAllByType(LoadingScreen)).toHaveLength(0);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 30000);

  test('LoadingScreen renders background, logo, 4 ordered tokens, progress bar, and cleans up on unmount', async () => {
    const LoadingScreen = require('../src/screens/LoadingScreen').default;
    const { LOADING_MIN_MS } = require('../src/screens/LoadingScreen');

    const onFinish = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <LoadingScreen isReady={true} onFinish={onFinish} />,
      );
    });

    expect(
      renderer.root.findByProps({ testID: 'loading-bg-image' }).props.source,
    ).toBe(require('../src/assets/background.png'));
    expect(
      renderer.root.findByProps({ testID: 'loading-logo-image' }).props.source,
    ).toBe(require('../src/assets/Ludo Dice loading screen.png'));

    const tokenRow = renderer.root.findByProps({ testID: 'loading-token-row' });
    const orderedTokenIds = tokenRow
      .findAll(
        n =>
          typeof n.props?.testID === 'string' &&
          n.props.testID.startsWith('loading-token-') &&
          n.props.testID !== 'loading-token-row',
      )
      .filter((n, idx, arr) => arr.findIndex(x => x.props.testID === n.props.testID) === idx)
      .map(n => n.props.testID);
    expect(orderedTokenIds).toEqual([
      'loading-token-red',
      'loading-token-blue',
      'loading-token-green',
      'loading-token-yellow',
    ]);
    expect(renderer.root.findByProps({ testID: 'loading-progress-track' })).toBeTruthy();
    expect(renderer.root.findByProps({ testID: 'loading-progress-fill' })).toBeTruthy();

    expect(onFinish).not.toHaveBeenCalled();

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(LOADING_MIN_MS + 400);
    });
    expect(onFinish).toHaveBeenCalledTimes(1);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });
});
