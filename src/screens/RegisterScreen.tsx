import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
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
import LoginBlueBackground, {
  getLoginBackgroundMetrics,
} from '../components/LoginBlueBackground';
import {
  GoldEnvelopeIcon,
  GoldEyeIcon,
  GoldLockIcon,
  GoldPersonPlusIcon,
} from '../components/LoginMaroonArtwork';
import RoyalWelcomeEmblem from '../components/RoyalWelcomeEmblem';
import {
  type AuthResponse,
  type AuthUser,
  registerUserRequest,
} from '../services/serviceApi';

type Props = {
  onRegisterSuccess: (
    token: string,
    user: AuthUser,
    refreshToken?: string,
  ) => void;
  onLoginPress: () => void;
};

type FocusedField =
  | 'username'
  | 'displayName'
  | 'email'
  | 'password'
  | 'confirmPassword'
  | null;

const BLUE_BG_DEEP = '#061638';
const BLUE_FIELD_BG = 'rgba(4, 24, 68, 0.88)';
const BLUE_BORDER = '#3B82F6';
const GOLD_ACCENT = '#FFC21A';
const GOLD_BRIGHT = '#FFE26A';

export default function RegisterScreen({
  onRegisterSuccess,
  onLoginPress,
}: Props) {
  const { showToast } = useToast();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isLandscape = width > height;
  const { bgHeight } = getLoginBackgroundMetrics(width, height);
  const heroSpacerHeight = isLandscape
    ? Math.max(28, Math.round(height * 0.10))
    : Math.max(104, Math.round(bgHeight * 0.34 - insets.top));

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusedField>(null);
  const [loading, setLoading] = useState(false);

  const progress = useRef(new Animated.Value(0)).current;
  const progressAnimation =
    useRef<Animated.CompositeAnimation | null>(null);

  const handleRegister = async () => {
    if (loading) {
      return;
    }

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanUsername || !cleanEmail || !password || !confirmPassword) {
      showToast({
        variant: 'error',
        title: 'Missing Fields',
        message: 'Please fill in all required fields.',
      });
      return;
    }

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(cleanUsername)) {
      showToast({
        variant: 'error',
        title: 'Invalid Username',
        message: 'Username must be 3–24 letters, numbers or underscores.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast({
        variant: 'error',
        title: 'Invalid Email',
        message: 'Please enter a valid email address.',
      });
      return;
    }

    if (password.length < 8) {
      showToast({
        variant: 'error',
        title: 'Weak Password',
        message: 'Password must contain at least 8 characters.',
      });
      return;
    }

    if (password !== confirmPassword) {
      showToast({
        variant: 'error',
        title: "Passwords Don't Match",
        message: 'Enter the same password in both fields.',
      });
      return;
    }

    Keyboard.dismiss();
    setLoading(true);
    progress.setValue(0);

    progressAnimation.current = Animated.timing(progress, {
      toValue: 0.85,
      duration: 1400,
      useNativeDriver: false,
    });

    progressAnimation.current.start();

    try {
      const result = (await registerUserRequest({
        username: cleanUsername.toLowerCase(),
        displayName: displayName.trim() || cleanUsername,
        email: cleanEmail,
        password,
      })) as AuthResponse;

      if (
        !result.success ||
        !result.data?.accessToken ||
        !result.data.user
      ) {
        throw new Error(result.message || 'Registration failed.');
      }

      progressAnimation.current?.stop();

      Animated.timing(progress, {
        toValue: 1,
        duration: 220,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (!finished) {
          return;
        }

        showToast({
          variant: 'success',
          title: 'Account Created!',
          message: 'Welcome to Ludo Dice.',
        });
        onRegisterSuccess(
          result.data!.accessToken,
          result.data!.user,
          result.data!.refreshToken,
        );
      });
    } catch (err: unknown) {
      progressAnimation.current?.stop();
      progress.setValue(0);

      const errorObject = err as {
        response?: {
          data?: {
            message?: string;
          };
        };
        message?: string;
      };

      showToast({
        variant: 'error',
        title: 'Registration Failed',
        message:
          errorObject.response?.data?.message ||
          errorObject.message ||
          'Unable to create account. Please try again.',
      });

      setLoading(false);
    }
  };

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.screen}>
      <StatusBar hidden barStyle="light-content" />
      <LoginBlueBackground
        width={width}
        height={height}
        testID="register-blue-bg"
      />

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
            <View style={{ height: heroSpacerHeight }} />

            <View style={styles.welcomeWrap}>
              <RoyalWelcomeEmblem
                width={width}
                title="CREATE ACCOUNT"
                testID="register-title-emblem"
              />
              <Text style={styles.subtitle}>
                Your next winning move starts here.
              </Text>
            </View>

            <View
              style={[
                styles.inputBox,
                focusedField === 'username' && styles.inputBoxFocused,
              ]}
            >
              <View style={styles.leftIcon}>
                <GoldPersonPlusIcon size={20} />
              </View>
              <TextInput
                testID="register-username-input"
                style={styles.textInput}
                placeholder="Username * (e.g. abcd_player)"
                placeholderTextColor="#95B5E8"
                autoCapitalize="none"
                autoCorrect={false}
                value={username}
                onChangeText={setUsername}
                onFocus={() => setFocusedField('username')}
                onBlur={() => setFocusedField(null)}
                editable={!loading}
                maxLength={24}
                accessibilityLabel="Username"
                returnKeyType="next"
              />
            </View>

            <View
              style={[
                styles.inputBox,
                focusedField === 'displayName' && styles.inputBoxFocused,
              ]}
            >
              <View style={styles.leftIcon}>
                <GoldPersonPlusIcon size={20} />
              </View>
              <TextInput
                testID="register-displayname-input"
                style={styles.textInput}
                placeholder="Display Name (optional)"
                placeholderTextColor="#95B5E8"
                autoCapitalize="words"
                value={displayName}
                onChangeText={setDisplayName}
                onFocus={() => setFocusedField('displayName')}
                onBlur={() => setFocusedField(null)}
                editable={!loading}
                maxLength={40}
                accessibilityLabel="Display name"
                returnKeyType="next"
              />
            </View>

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
                testID="register-email-input"
                style={styles.textInput}
                placeholder="Email Address *"
                placeholderTextColor="#95B5E8"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                editable={!loading}
                accessibilityLabel="Email address"
                returnKeyType="next"
              />
            </View>

            <View
              style={[
                styles.inputBox,
                focusedField === 'password' && styles.inputBoxFocused,
              ]}
            >
              <View style={styles.leftIcon}>
                <GoldLockIcon size={20} />
              </View>
              <TextInput
                testID="register-password-input"
                style={styles.textInput}
                placeholder="Password * (min 8 chars)"
                placeholderTextColor="#95B5E8"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                editable={!loading}
                accessibilityLabel="Password"
                returnKeyType="next"
              />
              <TouchableOpacity
                testID="register-toggle-password"
                onPress={() => setShowPassword(value => !value)}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? 'Hide password' : 'Show password'
                }
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <GoldEyeIcon visible={showPassword} size={22} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.inputBox,
                focusedField === 'confirmPassword' && styles.inputBoxFocused,
              ]}
            >
              <View style={styles.leftIcon}>
                <GoldLockIcon size={20} />
              </View>
              <TextInput
                testID="register-confirm-input"
                style={styles.textInput}
                placeholder="Confirm Password *"
                placeholderTextColor="#95B5E8"
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                onFocus={() => setFocusedField('confirmPassword')}
                onBlur={() => setFocusedField(null)}
                editable={!loading}
                accessibilityLabel="Confirm password"
                onSubmitEditing={handleRegister}
                returnKeyType="go"
              />
              <TouchableOpacity
                testID="register-toggle-confirm"
                onPress={() => setShowConfirmPassword(value => !value)}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={
                  showConfirmPassword
                    ? 'Hide confirm password'
                    : 'Show confirm password'
                }
                hitSlop={8}
                style={styles.eyeBtn}
              >
                <GoldEyeIcon visible={showConfirmPassword} size={22} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              testID="register-submit-btn"
              style={[styles.primaryBtn, loading && styles.buttonDisabled]}
              onPress={handleRegister}
              disabled={loading}
              activeOpacity={0.86}
              accessibilityRole="button"
              accessibilityLabel="CREATE ACCOUNT"
            >
              <Svg
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                style={StyleSheet.absoluteFill}
              >
                <Defs>
                  <LinearGradient id="regBlueGrad" x1="0" y1="0" x2="0" y2="1">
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
                  fill="url(#regBlueGrad)"
                />
              </Svg>
              {loading ? (
                <View style={styles.buttonInner}>
                  <ActivityIndicator color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>CREATING...</Text>
                </View>
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.primaryBtnText}>CREATE ACCOUNT</Text>
                  <Text style={styles.primaryArrow}>›</Text>
                </View>
              )}
            </TouchableOpacity>

            {loading && (
              <View
                style={styles.progressTrack}
                accessibilityLabel="Registration progress"
              >
                <Animated.View
                  style={[styles.progressFill, { width: progressWidth }]}
                />
              </View>
            )}

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>OR</Text>
              <View style={styles.orLine} />
            </View>

            <TouchableOpacity
              testID="register-login-btn"
              style={styles.secondaryBtn}
              onPress={onLoginPress}
              disabled={loading}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Back to Login"
            >
              <Text style={styles.secondaryBtnText}>
                Already have an account?{' '}
                <Text style={styles.secondaryHighlight}>Log In</Text>
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BLUE_BG_DEEP,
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
    paddingBottom: 64,
  },
  welcomeWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
  subtitle: {
    color: '#D6E6FF',
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  inputBox: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BLUE_FIELD_BG,
    borderWidth: 1.5,
    borderColor: BLUE_BORDER,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  inputBoxFocused: {
    borderColor: GOLD_ACCENT,
  },
  leftIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    height: '100%',
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '600',
  },
  eyeBtn: {
    padding: 4,
    marginLeft: 8,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: GOLD_ACCENT,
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
  buttonDisabled: {
    opacity: 0.75,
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
    marginVertical: 12,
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
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 1,
  },
  secondaryBtn: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: BLUE_BORDER,
    backgroundColor: 'rgba(7, 30, 84, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#CFE2FF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryHighlight: {
    color: GOLD_ACCENT,
    fontWeight: '900',
    textDecorationLine: 'underline',
  },
});
