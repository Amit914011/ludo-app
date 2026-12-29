import React from 'react';
import { Image, Text, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ToastProvider, useToast } from '../src/components/ArenaToast';
import ForgotPasswordScreen from '../src/screens/ForgotPasswordScreen';
import RegisterScreen from '../src/screens/RegisterScreen';
import {
  GoldShieldCheckIcon,
  SmallGoldCrown,
} from '../src/components/LoginMaroonArtwork';
import { ApiRequestError } from '../src/services/api';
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

function ToastHarness() {
  const { showToast } = useToast();
  return (
    <TouchableOpacity
      testID="trigger-toast"
      onPress={() =>
        showToast({
          variant: 'success',
          title: 'Done',
          message: 'Saved cleanly.',
        })
      }
    >
      <Text>Trigger</Text>
    </TouchableOpacity>
  );
}

describe('ForgotPasswordScreen & ArenaToast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('ArenaToast shows, auto-dismisses, and cleans up on unmount', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <ToastHarness />
        </ToastProvider>,
      );
    });

    await act(async () => {
      renderer.root.findByProps({ testID: 'trigger-toast' }).props.onPress();
    });
    expect(renderer.root.findByProps({ testID: 'arena-toast' })).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(3400);
    });
    expect(renderer.root.findAllByProps({ testID: 'arena-toast' })).toHaveLength(
      0,
    );

    await act(async () => {
      renderer.unmount();
    });
  });

  test('completes email -> OTP -> password reset flow and handles failure loading cleanup', async () => {
    const forgotSpy = jest
      .spyOn(serviceApi, 'forgotPasswordRequest')
      .mockRejectedValueOnce(
        new ApiRequestError('Email delivery is not configured.', 503),
      )
      .mockResolvedValueOnce({
        success: true,
        message: 'Check your email.',
        data: { cooldownSeconds: 60 },
      });

    const verifySpy = jest
      .spyOn(serviceApi, 'verifyResetOtpRequest')
      .mockResolvedValue({
        success: true,
        message: 'Verified.',
        data: { resetToken: 'tok_abc' },
      });

    const resetSpy = jest
      .spyOn(serviceApi, 'resetPasswordRequest')
      .mockResolvedValue({
        success: true,
        message: 'Password updated!',
      });

    const onBack = jest.fn();
    const onResetSuccess = jest.fn();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <ForgotPasswordScreen
            onBack={onBack}
            onResetSuccess={onResetSuccess}
          />
        </ToastProvider>,
      );
    });

    // Verify Login background asset (loginBlueBg.jpg), proportional sizing, and absence of crown/check icons
    const bgImg = renderer.root
      .findByProps({ testID: 'fp-bg-image' })
      .findAllByType(Image)[0];
    expect(bgImg.props.resizeMode).toBe('contain');
    expect(bgImg.props.source).toBe(require('../src/assets/loginBlueBg.jpg'));
    expect(
      renderer.root.findByProps({ testID: 'fp-title-emblem' }).props
        .showDecorations,
    ).toBe(false);
    expect(renderer.root.findAllByType(SmallGoldCrown)).toHaveLength(0);
    expect(renderer.root.findAllByType(GoldShieldCheckIcon)).toHaveLength(0);

    // Invalid email validation
    await act(async () => {
      await renderer.root.findByProps({ testID: 'fp-check-btn' }).props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'fp-inline-error' }),
    ).toBeTruthy();

    // First attempt fails (503) and restores loading state
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'fp-email-input' })
        .props.onChangeText('User@Example.com');
    });
    await act(async () => {
      await renderer.root.findByProps({ testID: 'fp-check-btn' }).props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'fp-check-btn' }).props.disabled,
    ).toBe(false);

    // Second attempt succeeds -> OTP step
    await act(async () => {
      await renderer.root.findByProps({ testID: 'fp-check-btn' }).props.onPress();
    });
    expect(forgotSpy).toHaveBeenCalledWith('user@example.com');
    expect(renderer.root.findByProps({ testID: 'fp-otp-input' })).toBeTruthy();

    // Verify OTP -> Reset step
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'fp-otp-input' })
        .props.onChangeText('123456');
    });
    await act(async () => {
      await renderer.root
        .findByProps({ testID: 'fp-verify-btn' })
        .props.onPress();
    });
    expect(verifySpy).toHaveBeenCalledWith('user@example.com', '123456');

    const newPwInput = renderer.root.findByProps({
      testID: 'fp-new-password-input',
    });
    const confirmPwInput = renderer.root.findByProps({
      testID: 'fp-confirm-password-input',
    });

    // Visibility toggle preserves entered password
    await act(async () => {
      newPwInput.props.onChangeText('StrongPass123!');
      confirmPwInput.props.onChangeText('Mismatch123!');
      renderer.root.findByProps({ testID: 'fp-toggle-new-pw' }).props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'fp-new-password-input' }).props
        .secureTextEntry,
    ).toBe(false);
    expect(
      renderer.root.findByProps({ testID: 'fp-new-password-input' }).props.value,
    ).toBe('StrongPass123!');

    // Mismatch inline error
    await act(async () => {
      await renderer.root.findByProps({ testID: 'fp-save-btn' }).props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'fp-inline-error' }).props.children,
    ).toBe('Passwords do not match.');

    // Matching passwords succeed -> onResetSuccess
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'fp-confirm-password-input' })
        .props.onChangeText('StrongPass123!');
    });
    await act(async () => {
      await renderer.root.findByProps({ testID: 'fp-save-btn' }).props.onPress();
    });
    expect(resetSpy).toHaveBeenCalledWith({
      email: 'user@example.com',
      resetToken: 'tok_abc',
      newPassword: 'StrongPass123!',
      confirmPassword: 'StrongPass123!',
    });
    expect(onResetSuccess).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('RegisterScreen matches Login background/emblem and routes validation & success to ArenaToast', async () => {
    const regSpy = jest
      .spyOn(serviceApi, 'registerUserRequest')
      .mockResolvedValue({
        success: true,
        message: 'Created',
        data: {
          accessToken: 'reg_tok',
          user: {
            _id: 'u2',
            username: 'new_player',
            email: 'new@example.com',
          },
        },
      });
    const onRegisterSuccess = jest.fn();
    const onLoginPress = jest.fn();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <RegisterScreen
            onRegisterSuccess={onRegisterSuccess}
            onLoginPress={onLoginPress}
          />
        </ToastProvider>,
      );
    });

    const bgImg = renderer.root
      .findByProps({ testID: 'register-blue-bg' })
      .findAllByType(Image)[0];
    expect(bgImg.props.source).toBe(require('../src/assets/loginBlueBg.jpg'));
    expect(
      renderer.root.findByProps({ testID: 'register-title-emblem' }).props
        .title,
    ).toBe('CREATE ACCOUNT');

    // Empty submit triggers ArenaToast
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'register-submit-btn' })
        .props.onPress();
    });
    expect(renderer.root.findByProps({ testID: 'arena-toast' })).toBeTruthy();

    // Valid submit succeeds and calls onRegisterSuccess
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'register-username-input' })
        .props.onChangeText('new_player');
      renderer.root
        .findByProps({ testID: 'register-email-input' })
        .props.onChangeText('New@Example.com');
      renderer.root
        .findByProps({ testID: 'register-password-input' })
        .props.onChangeText('StrongPass123!');
      renderer.root
        .findByProps({ testID: 'register-confirm-input' })
        .props.onChangeText('StrongPass123!');
    });
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'register-submit-btn' })
        .props.onPress();
    });
    await act(async () => {
      jest.advanceTimersByTime(300);
    });

    expect(regSpy).toHaveBeenCalledWith({
      username: 'new_player',
      displayName: 'new_player',
      email: 'new@example.com',
      password: 'StrongPass123!',
    });
    expect(onRegisterSuccess).toHaveBeenCalledWith(
      'reg_tok',
      {
        _id: 'u2',
        username: 'new_player',
        email: 'new@example.com',
      },
      undefined,
    );

    await act(async () => {
      renderer.unmount();
    });
  });
});
