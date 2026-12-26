import React from 'react';
import * as RN from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { ToastProvider } from '../src/components/ArenaToast';
import LudoBoard from '../src/components/LudoBoard';
import ExitConfirmationModal from '../src/components/ExitConfirmationModal';
import ForgotPasswordScreen from '../src/screens/ForgotPasswordScreen';
import GameScreen from '../src/screens/GameScreen';
import HomeScreen from '../src/screens/HomeScreen';
import LoginScreen from '../src/screens/LoginScreen';
import RegisterScreen from '../src/screens/RegisterScreen';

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

describe('Responsive Portrait and Landscape Adaptation', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('HomeScreen adapts between portrait and landscape (800x360) with all 4 game modes', async () => {
    ReactTestRenderer.act(() => {
      RN.Dimensions.set({
        window: { width: 393, height: 851, scale: 2, fontScale: 1 },
      });
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HomeScreen
          user={{ username: 'hero', level: 3, wallet: { coins: 500, gems: 10 } }}
          entryMode="online"
          accessToken="tok"
          onLogout={jest.fn()}
        />,
      );
      await Promise.resolve();
    });

    expect(
      renderer.root.findAllByProps({ testID: 'home-landscape-layout' }),
    ).toHaveLength(0);

    // Rotate to landscape
    await ReactTestRenderer.act(async () => {
      RN.Dimensions.set({
        window: { width: 800, height: 360, scale: 2, fontScale: 1 },
      });
      await Promise.resolve();
    });

    expect(
      renderer.root.findByProps({ testID: 'home-landscape-layout' }),
    ).toBeTruthy();

    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children as string);
    expect(texts).toContain('COMPUTER');
    expect(texts).toContain('LOCAL\nMULTIPLAYER');
    expect(texts).toContain('ONLINE\nMULTIPLAYER');
    expect(texts).toContain('PLAY WITH\nFRIENDS');

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('GameScreen keeps LudoBoard square and sized appropriately across small portrait, large portrait, and landscape', () => {
    const cases = [
      { width: 320, height: 568 },
      { width: 480, height: 960 },
      { width: 800, height: 360 },
    ];

    for (const dims of cases) {
      ReactTestRenderer.act(() => {
        RN.Dimensions.set({
          window: { ...dims, scale: 2, fontScale: 1 },
        });
      });

      let renderer!: ReactTestRenderer.ReactTestRenderer;
      ReactTestRenderer.act(() => {
        renderer = ReactTestRenderer.create(
          <GameScreen
            mode="local"
            players={4}
            humanColor="green"
            onBack={jest.fn()}
          />,
        );
      });

      const board = renderer.root.find(
        n =>
          n.type === LudoBoard ||
          (typeof n.props?.size === 'number' &&
            'centerEmblemAnim' in n.props),
      );
      expect(board.props.size).toBeGreaterThanOrEqual(200);
      expect(board.props.size).toBeLessThanOrEqual(
        Math.min(dims.width, dims.height) - 16,
      );

      ReactTestRenderer.act(() => {
        renderer.unmount();
      });
      jest.restoreAllMocks();
    }
  });

  test('Auth screens and ExitConfirmationModal render cleanly in landscape (800x360)', () => {
    jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({
      width: 800,
      height: 360,
      scale: 2,
      fontScale: 1,
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <>
            <LoginScreen
              onLoginSuccess={jest.fn()}
              onRegisterPress={jest.fn()}
            />
            <RegisterScreen
              onRegisterSuccess={jest.fn()}
              onLoginPress={jest.fn()}
            />
            <ForgotPasswordScreen onBack={jest.fn()} onResetSuccess={jest.fn()} />
            <ExitConfirmationModal
              visible
              onCancel={jest.fn()}
              onConfirm={jest.fn()}
            />
          </>
        </ToastProvider>,
      );
    });

    expect(renderer.root.findByProps({ testID: 'login-blue-bg' })).toBeTruthy();
    expect(
      renderer.root.findByProps({ testID: 'register-blue-bg' }),
    ).toBeTruthy();
    expect(renderer.root.findByProps({ testID: 'fp-bg-image' })).toBeTruthy();

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
