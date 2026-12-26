import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useToast } from '../components/ArenaToast';
import { useReducedMotion } from '../components/HomeAnimations';
import LoginBlueBackground, {
  getLoginBackgroundMetrics,
} from '../components/LoginBlueBackground';
import {
  GoldEnvelopeIcon,
  GoldEyeIcon,
  GoldLockIcon,
} from '../components/LoginMaroonArtwork';
import RoyalWelcomeEmblem from '../components/RoyalWelcomeEmblem';
import { ApiRequestError } from '../services/api';
import {
  forgotPasswordRequest,
  resetPasswordRequest,
  verifyResetOtpRequest,
} from '../services/serviceApi';

type RecoveryStep = 'email' | 'otp' | 'reset';
type FocusedField = 'email' | 'otp' | 'newPw' | 'confirmPw' | null;

type ForgotPasswordScreenProps = {
  onBack: () => void;
  onResetSuccess: () => void;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STEPS: Array<{ key: RecoveryStep; label: string }> = [
  { key: 'email', label: '1. Account' },
  { key: 'otp', label: '2. Verify' },
  { key: 'reset', label: '3. Reset' },
];

export default function ForgotPasswordScreen({
  onBack,
  onResetSuccess,
}: ForgotPasswordScreenProps) {
  const { showToast } = useToast();
  const reducedMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;
  const { bgHeight } = getLoginBackgroundMetrics(width, height);
  const heroSpacerHeight = isLandscape
    ? Math.max(36, Math.round(height * 0.12))
    : Math.max(116, Math.round(bgHeight * 0.4 - insets.top));

  const [step, setStep] = useState<RecoveryStep>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusedField>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);

  const submitLockRef = useRef(false);
  const enterOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const enterY = useRef(new Animated.Value(reducedMotion ? 0 : 18)).current;

  useEffect(() => {
    if (reducedMotion) {
      enterOpacity.setValue(1);
      enterY.setValue(0);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(enterOpacity, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(enterY, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [enterOpacity, enterY, reducedMotion]);

  const clearSensitiveState = () => {
    setCode('');
    setResetToken(null);
    setNewPassword('');
    setConfirmPassword('');
    setInlineError(null);
  };

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setTimeout(() => setCooldownSec(s => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSec]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (loading) return true;
      if (step === 'otp') {
        setCode('');
        setInlineError(null);
        setStep('email');
        return true;
      }
      if (step === 'reset') {
        clearSensitiveState();
        setStep('email');
        return true;
      }
      clearSensitiveState();
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [loading, onBack, step]);

  const handleErrorToast = (err: unknown, fallbackTitle: string) => {
    if (err instanceof ApiRequestError) {
      if (err.statusCode === 503) {
        showToast({
          variant: 'warning',
          title: 'Email Service Unavailable',
          message: err.message,
        });
        return;
      }
      if (err.statusCode === 429) {
        showToast({
          variant: 'warning',
          title: 'Please Wait',
          message: err.message,
        });
        return;
      }
      showToast({
        variant: 'error',
        title: fallbackTitle,
        message: err.message,
      });
      return;
    }
    showToast({
      variant: 'error',
      title: 'Connection Issue',
      message:
        err instanceof Error
          ? err.message
          : 'Check your internet connection and try again.',
    });
  };

  const handleCheckAccount = async () => {
    if (loading || submitLockRef.current) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
      setInlineError('Please enter a valid email address.');
      showToast({
        variant: 'error',
        title: 'Invalid Email',
        message: 'Enter a valid email address to continue.',
      });
      return;
    }

    Keyboard.dismiss();
    setInlineError(null);
    setEmail(cleanEmail);
    setLoading(true);
    submitLockRef.current = true;

    try {
      const res = await forgotPasswordRequest(cleanEmail);
      setCooldownSec(res.data?.cooldownSeconds ?? 60);
      setStep('otp');
      showToast({
        variant: 'info',
        title: 'Check Your Email',
        message:
          res.message ||
          'If an account matches, follow the password recovery instructions.',
      });
    } catch (err) {
      handleErrorToast(err, 'Recovery Unavailable');
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (loading || submitLockRef.current) return;

    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setInlineError('Enter the 6-digit verification code.');
      showToast({
        variant: 'error',
        title: 'Invalid Code',
        message: 'Please enter the 6-digit verification code.',
      });
      return;
    }

    Keyboard.dismiss();
    setInlineError(null);
    setLoading(true);
    submitLockRef.current = true;

    try {
      const res = await verifyResetOtpRequest(email, cleanCode);
      const token = res.data?.resetToken;
      if (!token) {
        throw new Error('Verification did not return a reset authorization.');
      }
      setResetToken(token);
      setStep('reset');
      showToast({
        variant: 'success',
        title: 'Verified Successfully',
        message: 'You can now set your new password.',
      });
    } catch (err) {
      handleErrorToast(err, 'Verification Failed');
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (loading || cooldownSec > 0 || submitLockRef.current) return;
    setLoading(true);
    submitLockRef.current = true;
    try {
      const res = await forgotPasswordRequest(email);
      setCooldownSec(res.data?.cooldownSeconds ?? 60);
      showToast({
        variant: 'info',
        title: 'Code Requested',
        message: 'If an account matches, a new verification code was sent.',
      });
    } catch (err) {
      handleErrorToast(err, 'Resend Failed');
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  const handleSavePassword = async () => {
    if (loading || submitLockRef.current || !resetToken) return;

    if (!newPassword || !confirmPassword) {
      setInlineError('Both password fields are required.');
      showToast({
        variant: 'error',
        title: 'Missing Password',
        message: 'Both password fields are required.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setInlineError('Passwords do not match.');
      showToast({
        variant: 'error',
        title: "Passwords Don't Match",
        message: 'Enter the same password in both fields.',
      });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      setInlineError('Password must be between 8 and 72 characters.');
      showToast({
        variant: 'error',
        title: 'Weak Password',
        message: 'Password must be between 8 and 72 characters.',
      });
      return;
    }

    Keyboard.dismiss();
    setInlineError(null);
    setLoading(true);
    submitLockRef.current = true;

    try {
      await resetPasswordRequest({
        email,
        resetToken,
        newPassword,
        confirmPassword,
      });
      clearSensitiveState();
      showToast({
        variant: 'success',
        title: 'Password Updated!',
        message: 'You can now log in with your new password.',
      });
      onResetSuccess();
    } catch (err) {
      handleErrorToast(err, 'Reset Failed');
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  const renderPrimaryButton = (
    testID: string,
    label: string,
    onPress: () => void,
  ) => (
    <TouchableOpacity
      testID={testID}
      style={[styles.primaryBtn, loading && styles.disabled]}
      disabled={loading}
      onPress={onPress}
      activeOpacity={0.86}
      accessibilityRole="button"
    >
      <Svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id="fpBtnGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2E9BFF" />
            <Stop offset="0.52" stopColor="#1460C9" />
            <Stop offset="1" stopColor="#0A3B8C" />
          </LinearGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          rx="26"
          fill="url(#fpBtnGrad)"
        />
      </Svg>
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <View style={styles.buttonInner}>
          <Text style={styles.primaryBtnText}>{label}</Text>
          <Text style={styles.primaryArrow}>›</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.screen}>
      <StatusBar hidden barStyle="light-content" />
      <LoginBlueBackground
        width={width}
        height={height}
        testID="fp-bg-image"
      />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={{ height: heroSpacerHeight }} />

            <Animated.View
              style={{
                opacity: enterOpacity,
                transform: [{ translateY: enterY }],
              }}
            >
              <View style={styles.welcomeWrap}>
                <RoyalWelcomeEmblem
                  width={width}
                  title="RESET PASSWORD"
                  showDecorations={false}
                  testID="fp-title-emblem"
                />
                <Text style={styles.subtitle}>
                  {"Let's help you get back into the game."}
                </Text>
              </View>

              <View style={styles.stepsRow}>
                {STEPS.map(s => {
                  const active = s.key === step;
                  return (
                    <View
                      key={s.key}
                      style={[styles.stepPill, active && styles.stepPillActive]}
                    >
                      <Text
                        style={[
                          styles.stepPillText,
                          active && styles.stepPillTextActive,
                        ]}
                      >
                        {s.label}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {step === 'email' && (
                <View style={styles.formWrap}>
                  <View
                    style={[
                      styles.inputBox,
                      focusedField === 'email' && styles.inputBoxFocused,
                    ]}
                  >
                    <View style={styles.leftIcon}>
                      <GoldEnvelopeIcon size={20} />
                    </View>
                    <TextInput
                      testID="fp-email-input"
                      style={styles.textInput}
                      placeholder="Email address"
                      placeholderTextColor="#95B5E8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                      editable={!loading}
                      accessibilityLabel="Email address"
                      returnKeyType="go"
                      onSubmitEditing={() => void handleCheckAccount()}
                    />
                  </View>

                  {inlineError && (
                    <Text testID="fp-inline-error" style={styles.inlineError}>
                      {inlineError}
                    </Text>
                  )}

                  {renderPrimaryButton('fp-check-btn', 'CHECK ACCOUNT', () => {
                    void handleCheckAccount();
                  })}
                </View>
              )}

              {step === 'otp' && (
                <View style={styles.formWrap}>
                  <Text style={styles.stepInfo}>
                    Enter the 6-digit code sent to {email}
                  </Text>

                  <View
                    style={[
                      styles.inputBox,
                      focusedField === 'otp' && styles.inputBoxFocused,
                    ]}
                  >
                    <View style={styles.leftIcon}>
                      <GoldLockIcon size={20} />
                    </View>
                    <TextInput
                      testID="fp-otp-input"
                      style={styles.textInput}
                      placeholder="6-digit verification code"
                      placeholderTextColor="#95B5E8"
                      keyboardType="number-pad"
                      maxLength={6}
                      value={code}
                      onChangeText={setCode}
                      onFocus={() => setFocusedField('otp')}
                      onBlur={() => setFocusedField(null)}
                      editable={!loading}
                      accessibilityLabel="Verification code"
                    />
                  </View>

                  {inlineError && (
                    <Text testID="fp-inline-error" style={styles.inlineError}>
                      {inlineError}
                    </Text>
                  )}

                  {renderPrimaryButton('fp-verify-btn', 'VERIFY CODE', () => {
                    void handleVerifyCode();
                  })}

                  <TouchableOpacity
                    testID="fp-resend-btn"
                    disabled={loading || cooldownSec > 0}
                    onPress={() => void handleResend()}
                    style={styles.secondaryLinkBtn}
                  >
                    <Text style={styles.secondaryLinkText}>
                      {cooldownSec > 0
                        ? `Resend Code (${cooldownSec}s)`
                        : 'Resend Code'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {step === 'reset' && (
                <View style={styles.formWrap}>
                  <View
                    style={[
                      styles.inputBox,
                      focusedField === 'newPw' && styles.inputBoxFocused,
                    ]}
                  >
                    <View style={styles.leftIcon}>
                      <GoldLockIcon size={20} />
                    </View>
                    <TextInput
                      testID="fp-new-password-input"
                      style={styles.textInput}
                      placeholder="New Password"
                      placeholderTextColor="#95B5E8"
                      secureTextEntry={!showNewPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      onFocus={() => setFocusedField('newPw')}
                      onBlur={() => setFocusedField(null)}
                      editable={!loading}
                      accessibilityLabel="New Password"
                    />
                    <TouchableOpacity
                      testID="fp-toggle-new-pw"
                      onPress={() => setShowNewPassword(v => !v)}
                      hitSlop={8}
                      accessibilityLabel={
                        showNewPassword
                          ? 'Hide new password'
                          : 'Show new password'
                      }
                    >
                      <GoldEyeIcon visible={showNewPassword} size={22} />
                    </TouchableOpacity>
                  </View>

                  <View
                    style={[
                      styles.inputBox,
                      focusedField === 'confirmPw' && styles.inputBoxFocused,
                    ]}
                  >
                    <View style={styles.leftIcon}>
                      <GoldLockIcon size={20} />
                    </View>
                    <TextInput
                      testID="fp-confirm-password-input"
                      style={styles.textInput}
                      placeholder="Confirm New Password"
                      placeholderTextColor="#95B5E8"
                      secureTextEntry={!showConfirmPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      onFocus={() => setFocusedField('confirmPw')}
                      onBlur={() => setFocusedField(null)}
                      editable={!loading}
                      accessibilityLabel="Confirm New Password"
                    />
                    <TouchableOpacity
                      testID="fp-toggle-confirm-pw"
                      onPress={() => setShowConfirmPassword(v => !v)}
                      hitSlop={8}
                      accessibilityLabel={
                        showConfirmPassword
                          ? 'Hide confirm password'
                          : 'Show confirm password'
                      }
                    >
                      <GoldEyeIcon visible={showConfirmPassword} size={22} />
                    </TouchableOpacity>
                  </View>

                  {inlineError && (
                    <Text testID="fp-inline-error" style={styles.inlineError}>
                      {inlineError}
                    </Text>
                  )}

                  {renderPrimaryButton(
                    'fp-save-btn',
                    'SAVE NEW PASSWORD',
                    () => {
                      void handleSavePassword();
                    },
                  )}
                </View>
              )}

              <View style={styles.orRow}>
                <View style={styles.orLine} />
                <Text style={styles.orText}>OR</Text>
                <View style={styles.orLine} />
              </View>

              <TouchableOpacity
                testID="fp-back-login-btn"
                disabled={loading}
                onPress={() => {
                  clearSensitiveState();
                  onBack();
                }}
                style={styles.backToLoginBtn}
              >
                <Text style={styles.backToLoginText}>← Back to Login</Text>
              </TouchableOpacity>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#061638',
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingBottom: 88,
  },
  welcomeWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
  subtitle: {
    color: '#D6E6FF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2567C7',
    backgroundColor: 'rgba(7, 30, 84, 0.72)',
  },
  stepPillActive: {
    borderColor: '#FFC21A',
    backgroundColor: '#124DA8',
  },
  stepPillText: {
    color: '#95B5E8',
    fontSize: 11,
    fontWeight: '800',
  },
  stepPillTextActive: {
    color: '#FFE885',
  },
  formWrap: {
    gap: 12,
  },
  stepInfo: {
    color: '#CFE2FF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  inputBox: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(4, 24, 68, 0.88)',
    borderWidth: 1.5,
    borderColor: '#3B82F6',
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  inputBoxFocused: {
    borderColor: '#FFC21A',
  },
  leftIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    height: '100%',
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  inlineError: {
    color: '#FCA5A5',
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  primaryBtn: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#FFC21A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 4,
    elevation: 8,
    shadowColor: '#1E9FF0',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  disabled: {
    opacity: 0.65,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  primaryArrow: {
    color: '#FFE26A',
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 24,
    marginTop: -2,
  },
  secondaryLinkBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  secondaryLinkText: {
    color: '#FFC21A',
    fontSize: 13,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#3B82F6',
    opacity: 0.65,
  },
  orText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  backToLoginBtn: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: '#3B82F6',
    backgroundColor: 'rgba(7, 30, 84, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backToLoginText: {
    color: '#FFE885',
    fontSize: 14.5,
    fontWeight: '800',
  },
});
