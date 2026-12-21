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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  LUDO_BLUE_DEEP,
  LUDO_GOLD,
  LUDO_GOLD_DARK,
  LudoAuthBackground,
  LudoAuthHeader,
  MiniDiceBadge,
  MiniTokenDots,
  RoyalBlueCard,
} from '../components/LudoAuthChrome';
import {
  type AuthResponse,
  type AuthUser,
  registerUserRequest,
} from '../services/serviceApi';

type Props = {
  onRegisterSuccess: (token: string, user: AuthUser) => void;
  onLoginPress: () => void;
};

export default function RegisterScreen({
  onRegisterSuccess,
  onLoginPress,
}: Props) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
      setError('Please fill in all required fields.');
      return;
    }

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(cleanUsername)) {
      setError(
        'Username must be 3–24 letters, numbers or underscores.',
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    Keyboard.dismiss();
    setError('');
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

        onRegisterSuccess(
          result.data!.accessToken,
          result.data!.user,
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

      setError(
        errorObject.response?.data?.message ||
          errorObject.message ||
          'Unable to create account. Please try again.',
      );

      setLoading(false);
    }
  };

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <LudoAuthBackground />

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
            <LudoAuthHeader
              tagline="CREATE YOUR PLAYER ACCOUNT"
              compact
            />

            <RoyalBlueCard>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardTitleGroup}>
                  <Text style={styles.heading}>Create Account</Text>
                  <Text style={styles.subtitle}>
                    Your next winning move starts here.
                  </Text>
                </View>
                <MiniTokenDots />
              </View>

              <Text style={styles.label}>Username *</Text>

              <TextInput
                style={styles.input}
                placeholder="e.g. amit_player"
                placeholderTextColor="#89A9DE"
                autoCapitalize="none"
                autoCorrect={false}
                value={username}
                onChangeText={setUsername}
                editable={!loading}
                maxLength={24}
                accessibilityLabel="Username"
                returnKeyType="next"
              />

              <Text style={styles.label}>Display Name</Text>

              <TextInput
                style={styles.input}
                placeholder="Your name in the game"
                placeholderTextColor="#89A9DE"
                autoCapitalize="words"
                value={displayName}
                onChangeText={setDisplayName}
                editable={!loading}
                maxLength={40}
                accessibilityLabel="Display name"
                returnKeyType="next"
              />

              <Text style={styles.label}>Email Address *</Text>

              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="#89A9DE"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="emailAddress"
                value={email}
                onChangeText={setEmail}
                editable={!loading}
                accessibilityLabel="Email address"
                returnKeyType="next"
              />

              <Text style={styles.label}>Password *</Text>

              <View style={styles.passwordBox}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="At least 8 characters"
                  placeholderTextColor="#89A9DE"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="newPassword"
                  value={password}
                  onChangeText={setPassword}
                  editable={!loading}
                  accessibilityLabel="Password"
                  returnKeyType="next"
                />

                <TouchableOpacity
                  onPress={() => setShowPassword(value => !value)}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? 'Hide password' : 'Show password'
                  }
                  hitSlop={8}
                  style={styles.toggleBtn}
                >
                  <Text style={styles.showPassword}>
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Confirm Password *</Text>

              <View style={styles.passwordBox}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Re-enter your password"
                  placeholderTextColor="#89A9DE"
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  editable={!loading}
                  accessibilityLabel="Confirm password"
                  onSubmitEditing={handleRegister}
                  returnKeyType="go"
                />

                <TouchableOpacity
                  onPress={() =>
                    setShowConfirmPassword(value => !value)
                  }
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  hitSlop={8}
                  style={styles.toggleBtn}
                >
                  <Text style={styles.showPassword}>
                    {showConfirmPassword ? 'HIDE' : 'SHOW'}
                  </Text>
                </TouchableOpacity>
              </View>

              {!!error && (
                <View style={styles.errorBox}>
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.button,
                  loading && styles.buttonDisabled,
                ]}
                onPress={handleRegister}
                disabled={loading}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {loading ? (
                  <View style={styles.buttonInner}>
                    <ActivityIndicator color={LUDO_BLUE_DEEP} />
                    <Text style={styles.buttonText}>CREATING...</Text>
                  </View>
                ) : (
                  <View style={styles.buttonInner}>
                    <MiniDiceBadge size={20} />
                    <Text style={styles.buttonText}>CREATE ACCOUNT</Text>
                  </View>
                )}
              </TouchableOpacity>

              {loading && (
                <View
                  style={styles.progressTrack}
                  accessibilityLabel="Registration progress"
                >
                  <Animated.View
                    style={[
                      styles.progressFill,
                      { width: progressWidth },
                    ]}
                  />
                </View>
              )}

              <View style={styles.footer}>
                <Text style={styles.footerText}>
                  Already have an account?{' '}
                </Text>

                <TouchableOpacity
                  onPress={onLoginPress}
                  disabled={loading}
                  accessibilityRole="button"
                  hitSlop={8}
                >
                  <Text style={styles.link}>Login</Text>
                </TouchableOpacity>
              </View>
            </RoyalBlueCard>

            <Text style={styles.bottomText}>
              ROLL THE DICE. MAKE YOUR MOVE.
            </Text>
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
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  cardTitleGroup: {
    flex: 1,
    paddingRight: 10,
  },
  heading: {
    color: LUDO_GOLD,
    fontSize: 24,
    fontWeight: '900',
    textShadowColor: '#021743',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  subtitle: {
    color: '#CFE2FF',
    fontSize: 13,
    marginTop: 4,
  },
  label: {
    color: '#FFE082',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  input: {
    minHeight: 47,
    backgroundColor: '#041E52',
    borderWidth: 2,
    borderColor: '#2567C7',
    borderRadius: 11,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 13,
  },
  passwordBox: {
    minHeight: 47,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#041E52',
    borderWidth: 2,
    borderColor: '#2567C7',
    borderRadius: 11,
    paddingLeft: 14,
    paddingRight: 8,
    marginBottom: 13,
  },
  passwordInput: {
    flex: 1,
    minHeight: 47,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 14,
  },
  toggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#0A47A0',
    borderWidth: 1,
    borderColor: '#2D7AF0',
  },
  showPassword: {
    color: LUDO_GOLD,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  errorBox: {
    backgroundColor: 'rgba(142, 24, 37, 0.85)',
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
  button: {
    minHeight: 50,
    backgroundColor: LUDO_GOLD,
    borderWidth: 3,
    borderColor: '#FFE88D',
    borderBottomColor: LUDO_GOLD_DARK,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    elevation: 6,
    shadowColor: LUDO_GOLD,
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  buttonDisabled: {
    opacity: 0.75,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: LUDO_BLUE_DEEP,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  progressTrack: {
    height: 5,
    width: '100%',
    backgroundColor: '#031A4A',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#2567C7',
  },
  progressFill: {
    height: '100%',
    backgroundColor: LUDO_GOLD,
    borderRadius: 4,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  footerText: {
    color: '#CFE2FF',
    fontSize: 12,
  },
  link: {
    color: LUDO_GOLD,
    fontSize: 13,
    fontWeight: '900',
    textDecorationLine: 'underline',
  },
  bottomText: {
    textAlign: 'center',
    color: '#9EC2FF',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 2,
    marginTop: 16,
  },
});
