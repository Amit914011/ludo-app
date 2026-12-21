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
  loginUserRequest,
} from '../services/serviceApi';

type Props = {
  onLoginSuccess: (token: string, user: AuthUser) => void;
  onRegisterPress: () => void;
};

export default function LoginScreen({
  onLoginSuccess,
  onRegisterPress,
}: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const progress = useRef(new Animated.Value(0)).current;
  const progressAnimation = useRef<Animated.CompositeAnimation | null>(null);

  const handleLogin = async () => {
    if (loading) {
      return;
    }

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    Keyboard.dismiss();
    setError('');
    setLoading(true);
    progress.setValue(0);

    // Keep the progress bar moving while the server responds.
    progressAnimation.current = Animated.timing(progress, {
      toValue: 0.85,
      duration: 1400,
      useNativeDriver: false,
    });

    progressAnimation.current.start();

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

      // Finish the progress bar before changing screens.
      progressAnimation.current?.stop();

      Animated.timing(progress, {
        toValue: 1,
        duration: 220,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (!finished) {
          return;
        }

        onLoginSuccess(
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
          'Unable to log in. Please try again.',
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
            <LudoAuthHeader tagline="YOUR NEXT MOVE STARTS HERE" />

            <RoyalBlueCard>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardTitleGroup}>
                  <Text style={styles.heading}>Welcome Back!</Text>
                  <Text style={styles.subtitle}>
                    Login to continue your adventure.
                  </Text>
                </View>
                <MiniTokenDots />
              </View>

              <Text style={styles.label}>Email Address</Text>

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

              <Text style={styles.label}>Password</Text>

              <View style={styles.passwordBox}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Enter your password"
                  placeholderTextColor="#89A9DE"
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
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? 'Hide password' : 'Show password'
                  }
                  disabled={loading}
                  hitSlop={8}
                  style={styles.toggleBtn}
                >
                  <Text style={styles.showPassword}>
                    {showPassword ? 'HIDE' : 'SHOW'}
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
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {loading ? (
                  <View style={styles.buttonInner}>
                    <ActivityIndicator color={LUDO_BLUE_DEEP} />
                    <Text style={styles.buttonText}>ROLLING IN...</Text>
                  </View>
                ) : (
                  <View style={styles.buttonInner}>
                    <MiniDiceBadge size={20} />
                    <Text style={styles.buttonText}>LOGIN TO GAME</Text>
                  </View>
                )}
              </TouchableOpacity>

              {loading && (
                <View
                  style={styles.progressTrack}
                  accessibilityLabel="Login progress"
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
                <Text style={styles.footerText}>New to Ludo Arena? </Text>

                <TouchableOpacity
                  onPress={onRegisterPress}
                  disabled={loading}
                  accessibilityRole="button"
                  hitSlop={8}
                >
                  <Text style={styles.link}>Create Account</Text>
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
    paddingTop: 16,
    paddingBottom: 24,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  cardTitleGroup: {
    flex: 1,
    paddingRight: 10,
  },
  heading: {
    color: LUDO_GOLD,
    fontSize: 25,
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
    marginBottom: 7,
  },
  input: {
    height: 50,
    backgroundColor: '#041E52',
    borderWidth: 2,
    borderColor: '#2567C7',
    borderRadius: 12,
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 16,
  },
  passwordBox: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#041E52',
    borderWidth: 2,
    borderColor: '#2567C7',
    borderRadius: 12,
    paddingLeft: 14,
    paddingRight: 8,
    marginBottom: 16,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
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
    marginBottom: 14,
  },
  error: {
    color: '#FFE5E5',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  button: {
    minHeight: 52,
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
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1.1,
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
    marginTop: 20,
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
    marginTop: 18,
  },
});
