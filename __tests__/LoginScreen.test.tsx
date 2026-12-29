import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ToastProvider } from '../src/components/ArenaToast';
import LoginScreen from '../src/screens/LoginScreen';
import * as serviceApi from '../src/services/serviceApi';

jest.mock('react-native-svg', () => {
  const MockSvg = 'Svg';
  return {
    __esModule: true,
    default: MockSvg,
    Circle: 'Circle',
    Defs: 'Defs',
    Ellipse: 'Ellipse',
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

describe('Reference-Matched LoginScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('renders reference elements, toggles password visibility, and wires actions', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const onLoginSuccess = jest.fn();
    const onRegisterPress = jest.fn();
    const onGuestPress = jest.fn();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <LoginScreen
            onLoginSuccess={onLoginSuccess}
            onRegisterPress={onRegisterPress}
            onGuestPress={onGuestPress}
          />
        </ToastProvider>,
      );
    });

    const bg = renderer.root.findByProps({ testID: 'login-blue-bg' });
    expect(bg.props.resizeMode).toBe('contain');
    expect(bg.props.source).toBe(require('../src/assets/loginBlueBg.jpg'));
    expect(
      Math.abs(bg.props.style.width / bg.props.style.height - 756 / 1344),
    ).toBeLessThan(0.01);
    expect(
      renderer.root.findByProps({ testID: 'welcome-back-gradient' }),
    ).toBeTruthy();

    const emailInput = renderer.root.findByProps({
      testID: 'login-email-input',
    });
    const passwordInput = renderer.root.findByProps({
      testID: 'login-password-input',
    });
    expect(emailInput.props.placeholder).toBe('Email or Username');
    expect(passwordInput.props.placeholder).toBe('Password');
    expect(passwordInput.props.secureTextEntry).toBe(true);

    // Toggle password visibility
    const toggleBtn = renderer.root.findByProps({
      testID: 'login-password-toggle',
    });
    await act(async () => {
      toggleBtn.props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'login-password-input' }).props
        .secureTextEntry,
    ).toBe(false);

    // Forgot Password alert
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'login-forgot-btn' })
        .props.onPress();
    });
    expect(alertSpy).toHaveBeenCalledWith(
      'Password Recovery',
      expect.any(String),
    );

    // Register & Guest actions
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'login-register-btn' })
        .props.onPress();
      renderer.root.findByProps({ testID: 'login-guest-btn' }).props.onPress();
    });
    expect(onRegisterPress).toHaveBeenCalledTimes(1);
    expect(onGuestPress).toHaveBeenCalledTimes(1);

    // Empty submit triggers ArenaToast error
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'login-submit-btn' })
        .props.onPress();
    });
    expect(renderer.root.findByProps({ testID: 'arena-toast' })).toBeTruthy();

    // Real login submission -> shows animated loading & success popup before onLoginSuccess
    const loginSpy = jest
      .spyOn(serviceApi, 'loginUserRequest')
      .mockResolvedValue({
        success: true,
        message: 'OK',
        data: {
          accessToken: 'jwt_tok',
          user: {
            _id: 'u1',
            username: 'hero',
            email: 'hero@example.com',
          },
        },
      });

    await act(async () => {
      emailInput.props.onChangeText('Hero@Example.com');
      renderer.root
        .findByProps({ testID: 'login-password-input' })
        .props.onChangeText('secret123');
    });
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'login-submit-btn' })
        .props.onPress();
    });

    // No inline progress bar; success state is visible before transition completes
    expect(
      renderer.root.findAllByProps({ accessibilityLabel: 'Login progress' }),
    ).toHaveLength(0);
    expect(
      renderer.root.findByProps({ testID: 'login-status-success-icon' }),
    ).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(1000);
    });

    expect(loginSpy).toHaveBeenCalledWith({
      email: 'hero@example.com',
      password: 'secret123',
    });
    expect(onLoginSuccess).toHaveBeenCalledWith(
      'jwt_tok',
      {
        _id: 'u1',
        username: 'hero',
        email: 'hero@example.com',
      },
      undefined,
    );

    // Failed login shows error state and allows dismissing to retry
    loginSpy.mockRejectedValueOnce(new Error('Invalid credentials'));
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'login-submit-btn' })
        .props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'login-status-error-icon' }),
    ).toBeTruthy();
    expect(onLoginSuccess).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.root
        .findByProps({ testID: 'login-status-retry-btn' })
        .props.onPress();
    });
    expect(
      renderer.root.findAllByProps({ testID: 'login-status-error-icon' }),
    ).toHaveLength(0);

    await act(async () => {
      renderer.unmount();
    });
  }, 15000);
});
