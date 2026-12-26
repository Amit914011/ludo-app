import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import LoginStatusModal, {
  type LoginModalStatus,
} from '../components/LoginStatusModal';
import RoyalWelcomeEmblem from '../components/RoyalWelcomeEmblem';
import {
  GoldEnvelopeIcon,
  GoldEyeIcon,
  GoldLockIcon,
  GoldPersonPlusIcon,
  GoldShieldCheckIcon,
  WhiteGamepadIcon,
} from '../components/LoginMaroonArtwork';
import {
  type AuthResponse,
  type AuthUser,
  loginUserRequest,
} from '../services/serviceApi';

const LOGIN_BLUE_BG = require('../assets/loginBlueBg.jpg');
const BG_IMG_W = 756;
const BG_IMG_H = 1344;

const BLUE_BG_DEEP = '#061638';
const BLUE_FIELD_BG = 'rgba(4, 24, 68, 0.88)';
const BLUE_BORDER = '#3B82F6';
const GOLD_ACCENT = '#FFC21A';
const GOLD_BRIGHT = '#FFE26A';

type Props = {
  onLoginSuccess: (
    token: string,
    user: AuthUser,
    refreshToken?: string,
  ) => void;
  onRegisterPress: () => void;
  onGuestPress?: () => void;
  onForgotPasswordPress?: () => void;
};

export default function LoginScreen({
  onLoginSuccess,
  onRegisterPress,
  onGuestPress,
  onForgotPasswordPress,
}: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modalStatus, setModalStatus] = useState<LoginModalStatus>('idle');
  const [modalError, setModalError] = useState<string | undefined>(undefined);
  const submitLockRef = useRef(false);
  const pendingAuthRef = useRef<{
    token: string;
    user: AuthUser;
    refreshToken?: string;
  } | null>(null);

  const isLandscape = width > height;
  const bgScale = Math.max(
    Math.max(1, width) / BG_IMG_W,
    Math.max(1, height) / BG_IMG_H,
  );
  const bgWidth = BG_IMG_W * bgScale;
  const bgHeight = BG_IMG_H * bgScale;
  const heroSpacerHeight = isLandscape
    ? Math.max(36, Math.round(height * 0.12))
    : Math.max(116, Math.round(bgHeight * 0.40 - insets.top));

  const handleLogin = async () => {
    if (loading || submitLockRef.current || modalStatus !== 'idle') {
      return;
    }

    if (!email.trim() || !password) {
      showToast({
        variant: 'error',
        title: 'Missing Credentials',
        message: 'Please enter your email or username and password.',
      });
      return;
    }

    Keyboard.dismiss();
    submitLockRef.current = true;
    pendingAuthRef.current = null;
    setLoading(true);
    setModalError(undefined);
    setModalStatus('loading');

    try {
      const result = (await loginUserRequest({
        email: email.trim().toLowerCase(),
        password,
      })) as AuthResponse;

      if (
        !result.success ||
        !result.data?.accessToken ||
        !result.data.user
      ) {
        throw new Error(result.message || 'Login failed.');
      }

      pendingAuthRef.current = {
        token: result.data.accessToken,
        user: result.data.user,
        refreshToken: result.data.refreshToken,
      };
      setModalStatus('success');
    } catch (err: unknown) {
      const errorObject = err as {
        response?: {
          data?: {
            message?: string;
          };
        };
        message?: string;
      };

      const msg =
        errorObject.response?.data?.message ||
        errorObject.message ||
        'Login failed. Please check your details and try again.';

      setModalError(msg);
      setModalStatus('error');
      setLoading(false);
      submitLockRef.current = false;
    }
  };

  const handleLoginModalSuccessComplete = () => {
    const auth = pendingAuthRef.current;
    pendingAuthRef.current = null;
    setModalStatus('idle');
    setLoading(false);
    submitLockRef.current = false;
    if (auth) {
      onLoginSuccess(auth.token, auth.user, auth.refreshToken);
    }
  };

  const handleLoginModalDismissError = () => {
    setModalStatus('idle');
    setModalError(undefined);
    setLoading(false);
    submitLockRef.current = false;
  };

  const handleForgotPassword = () => {
    if (onForgotPasswordPress) {
      onForgotPasswordPress();
      return;
    }
    Alert.alert(
      'Password Recovery',
      'Password reset is not available in-app yet. Please contact Ludo Dice support if you cannot access your account.',
    );
  };

  const handleTermsPress = () => {
    showToast({
      variant: 'info',
      title: 'Terms & Privacy Policy',
      message:
        'By continuing, you agree to the Ludo Dice Terms of Service and Privacy Policy.',
    });
  };

  return (
    <View style={styles.screen}>
      <StatusBar hidden barStyle="light-content" />
      {/* Independent full-screen continuous background */}
      <View pointerEvents="none" style={styles.bgLayer}>
        <Image
          testID="login-blue-bg"
          source={LOGIN_BLUE_BG}
          resizeMode="contain"
          style={{ width: bgWidth, height: bgHeight }}
        />
      </View>

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === 'ios' ? 'interactive' : 'on-drag'
            }
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          >
            {/* Reserve top space for the hero emblem baked into loginBlueBg */}
            <View style={{ height: heroSpacerHeight }} />

            {/* Royal Crowned WELCOME BACK! Crest */}
            <View style={styles.welcomeWrap}>
              <RoyalWelcomeEmblem width={width} />
              <Text style={styles.subtitle}>
                Log in and get back in the game.
              </Text>
            </View>

            {/* Email or Username */}
            <View style={styles.inputBox}>
              <View style={styles.leftIcon}>
                <GoldEnvelopeIcon size={20} />
              </View>
              <TextInput
                testID="login-email-input"
                style={styles.textInput}
                placeholder="Email or Username"
                placeholderTextColor="#95B5E8"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
                editable={!loading}
                accessibilityLabel="Email or Username"
                returnKeyType="next"
              />
            </View>

            {/* Password */}
            <View style={styles.inputBox}>
              <View style={styles.leftIcon}>
                <GoldLockIcon size={20} />
              </View>
              <TextInput
                testID="login-password-input"
                style={styles.textInput}
                placeholder="Password"
                placeholderTextColor="#95B5E8"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                value={password}
                onChangeText={setPassword}
                editable={!loading}
                onSubmitEditing={handleLogin}
                returnKeyType="go"
                accessibilityLabel="Password"
              />
              <TouchableOpacity
                testID="login-password-toggle"
                onPress={() => setShowPassword(!showPassword)}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? 'Hide password' : 'Show password'
                }
                disabled={loading}
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <GoldEyeIcon visible={showPassword} size={22} />
              </TouchableOpacity>
            </View>

            {/* Forgot Password? */}
            <View style={styles.forgotRow}>
              <TouchableOpacity
                testID="login-forgot-btn"
                onPress={handleForgotPassword}
                disabled={loading}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Forgot Password?"
              >
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            {/* Main Blue-Themed Primary LOG IN > Button */}
            <TouchableOpacity
              testID="login-submit-btn"
              style={[styles.loginBtn, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.86}
              accessibilityRole="button"
              accessibilityLabel="LOG IN"
            >
              <Svg
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                style={StyleSheet.absoluteFill}
              >
                <Defs>
                  <LinearGradient id="loginBlueGrad" x1="0" y1="0" x2="0" y2="1">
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
                  fill="url(#loginBlueGrad)"
                />
              </Svg>
              {loading ? (
                <View style={styles.buttonInner}>
                  <ActivityIndicator color="#FFFFFF" />
                  <Text style={styles.loginBtnText}>LOGGING IN...</Text>
                </View>
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.loginBtnText}>LOG IN</Text>
                  <Text style={styles.loginArrow}>›</Text>
                </View>
              )}
            </TouchableOpacity>

            {/* OR Divider */}
            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>OR</Text>
              <View style={styles.orLine} />
            </View>

            {/* Outlined Create New Account Button */}
            <TouchableOpacity
              testID="login-register-btn"
              style={styles.createBtn}
              onPress={onRegisterPress}
              disabled={loading}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Create New Account"
            >
              <GoldPersonPlusIcon size={20} />
              <Text style={styles.createBtnText}>Create New Account</Text>
            </TouchableOpacity>

            {/* Guest Mode Section */}
            <Text style={styles.guestPrompt}>
              Want to play without an account?
            </Text>

            <TouchableOpacity
              testID="login-guest-btn"
              style={styles.guestBtn}
              onPress={onGuestPress}
              disabled={loading || !onGuestPress}
              activeOpacity={0.86}
              accessibilityRole="button"
              accessibilityLabel="Continue as Guest"
            >
              <Svg
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                style={StyleSheet.absoluteFill}
              >
                <Defs>
                  <LinearGradient id="guestBlueGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#1B56B8" />
                    <Stop offset="1" stopColor="#092A6E" />
                  </LinearGradient>
                </Defs>
                <Rect
                  x="0"
                  y="0"
                  width="100%"
                  height="100%"
                  rx="24"
                  fill="url(#guestBlueGrad)"
                />
              </Svg>
              <WhiteGamepadIcon size={24} />
              <Text style={styles.guestBtnText}>Continue as Guest</Text>
            </TouchableOpacity>

            {/* Terms & Privacy Policy Footer */}
            <View style={styles.termsRow}>
              <GoldShieldCheckIcon size={17} />
              <Text style={styles.termsText}>
                {' '}
                By continuing, you agree to our{' '}
              </Text>
              <TouchableOpacity
                onPress={handleTermsPress}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Terms & Privacy Policy"
              >
                <Text style={styles.termsLink}>Terms & Privacy Policy.</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
      <LoginStatusModal
        status={modalStatus}
        errorMessage={modalError}
        onSuccessComplete={handleLoginModalSuccessComplete}
        onDismissError={handleLoginModalDismissError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BLUE_BG_DEEP,
  },
  bgLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingBottom: 42,
  },
  welcomeWrap: {
    alignItems: 'center',
    marginBottom: 14,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.3,
    textShadowColor: '#031333',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  headingGold: {
    color: GOLD_BRIGHT,
  },
  subtitle: {
    color: '#D6E6FF',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  crownDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '62%',
    marginTop: 10,
    gap: 10,
  },
  crownLine: {
    flex: 1,
    height: 1,
    backgroundColor: BLUE_BORDER,
    opacity: 0.7,
  },
  inputBox: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BLUE_FIELD_BG,
    borderWidth: 1.5,
    borderColor: BLUE_BORDER,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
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
  eyeBtn: {
    padding: 4,
    marginLeft: 8,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -2,
    marginBottom: 14,
  },
  forgotText: {
    color: GOLD_ACCENT,
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  errorBox: {
    backgroundColor: 'rgba(142, 24, 37, 0.9)',
    borderWidth: 1.5,
    borderColor: '#FF8A8A',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  error: {
    color: '#FFE5E5',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  loginBtn: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: GOLD_ACCENT,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#1E9FF0',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  buttonDisabled: {
    opacity: 0.75,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  loginArrow: {
    color: GOLD_BRIGHT,
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 24,
    marginTop: -2,
  },
  progressTrack: {
    height: 5,
    width: '100%',
    backgroundColor: '#031A4A',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 10,
    borderWidth: 1,
    borderColor: BLUE_BORDER,
  },
  progressFill: {
    height: '100%',
    backgroundColor: GOLD_ACCENT,
    borderRadius: 4,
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
    backgroundColor: BLUE_BORDER,
    opacity: 0.65,
  },
  orText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
  },
  createBtn: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: BLUE_BORDER,
    backgroundColor: 'rgba(7, 30, 84, 0.88)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  guestPrompt: {
    color: '#CFE2FF',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  guestBtn: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: GOLD_ACCENT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    overflow: 'hidden',
    elevation: 6,
  },
  guestBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  termsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  termsText: {
    color: '#CFE2FF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  termsLink: {
    color: GOLD_ACCENT,
    fontSize: 11.5,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
