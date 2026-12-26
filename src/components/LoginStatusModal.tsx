import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from './HomeAnimations';
import { FONTS } from '../theme/typography';

const CROWN_IMG = require('../assets/crown.png');

export type LoginModalStatus = 'idle' | 'loading' | 'success' | 'error';

type LoginStatusModalProps = {
  status: LoginModalStatus;
  errorMessage?: string;
  onSuccessComplete: () => void;
  onDismissError: () => void;
};

export default function LoginStatusModal({
  status,
  errorMessage,
  onSuccessComplete,
  onDismissError,
}: LoginStatusModalProps) {
  const reducedMotion = useReducedMotion();
  const visible = status !== 'idle';

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.88)).current;
  const checkScale = useRef(new Animated.Value(0.4)).current;
  const checkOpacity = useRef(new Animated.Value(0)).current;
  const onSuccessRef = useRef(onSuccessComplete);
  onSuccessRef.current = onSuccessComplete;

  useEffect(() => {
    if (!visible) {
      cardOpacity.setValue(0);
      cardScale.setValue(0.88);
      checkScale.setValue(0.4);
      checkOpacity.setValue(0);
      return;
    }

    if (reducedMotion) {
      cardOpacity.setValue(1);
      cardScale.setValue(1);
      return;
    }

    cardOpacity.setValue(0);
    cardScale.setValue(0.88);
    const enterAnim = Animated.parallel([
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        friction: 7,
        tension: 95,
        useNativeDriver: true,
      }),
    ]);
    enterAnim.start();
    return () => enterAnim.stop();
  }, [cardOpacity, cardScale, checkOpacity, checkScale, reducedMotion, visible]);

  useEffect(() => {
    if (status !== 'success') {
      return;
    }

    let cancelled = false;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let exitAnim: Animated.CompositeAnimation | null = null;
    let checkAnim: Animated.CompositeAnimation | null = null;

    if (reducedMotion) {
      checkScale.setValue(1);
      checkOpacity.setValue(1);
      holdTimer = setTimeout(() => {
        if (!cancelled) onSuccessRef.current();
      }, 250);
    } else {
      checkScale.setValue(0.35);
      checkOpacity.setValue(0);
      checkAnim = Animated.parallel([
        Animated.spring(checkScale, {
          toValue: 1,
          friction: 5,
          tension: 110,
          useNativeDriver: true,
        }),
        Animated.timing(checkOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]);
      checkAnim.start();

      holdTimer = setTimeout(() => {
        if (cancelled) return;
        exitAnim = Animated.parallel([
          Animated.timing(cardOpacity, {
            toValue: 0,
            duration: 180,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(cardScale, {
            toValue: 0.92,
            duration: 180,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]);
        exitAnim.start(({ finished }) => {
          if (finished && !cancelled) {
            onSuccessRef.current();
          }
        });
      }, 650);
    }

    return () => {
      cancelled = true;
      if (holdTimer) clearTimeout(holdTimer);
      checkAnim?.stop();
      exitAnim?.stop();
    };
  }, [cardOpacity, cardScale, checkOpacity, checkScale, reducedMotion, status]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {
        if (status === 'error') {
          onDismissError();
        }
      }}
    >
      <View testID="login-status-modal" style={styles.overlay}>
        <Animated.View
          style={[
            styles.card,
            {
              opacity: cardOpacity,
              transform: [{ scale: cardScale }],
            },
          ]}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <LinearGradient id="loginStatusBg" x1="0.5" y1="0" x2="0.5" y2="1">
                <Stop offset="0" stopColor="#0D2F7A" />
                <Stop offset="0.55" stopColor="#071C4E" />
                <Stop offset="1" stopColor="#041030" />
              </LinearGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width="100"
              height="100"
              fill="url(#loginStatusBg)"
            />
          </Svg>

          <View style={styles.topAccentBar} />

          <Image
            source={CROWN_IMG}
            resizeMode="contain"
            style={styles.crownLogo}
          />

          {status === 'loading' && (
            <>
              <View style={styles.indicatorWrap}>
                <ActivityIndicator
                  testID="login-status-spinner"
                  size="large"
                  color="#FFC21A"
                />
              </View>
              <Text style={styles.title}>Signing you in...</Text>
              <Text style={styles.subtitle}>Connecting to Ludo Dice</Text>
            </>
          )}

          {status === 'success' && (
            <>
              <Animated.View
                testID="login-status-success-icon"
                style={[
                  styles.successCircle,
                  {
                    opacity: checkOpacity,
                    transform: [{ scale: checkScale }],
                  },
                ]}
              >
                <Svg width={36} height={36} viewBox="0 0 48 48">
                  <Path
                    d="M11 25 L20 34 L37 15"
                    stroke="#FFFFFF"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </Svg>
              </Animated.View>
              <Text style={styles.successTitle}>Login Successful!</Text>
              <Text style={styles.subtitle}>Entering Ludo Dice...</Text>
            </>
          )}

          {status === 'error' && (
            <>
              <View
                testID="login-status-error-icon"
                style={styles.errorCircle}
              >
                <Svg width={30} height={30} viewBox="0 0 36 36">
                  <Path
                    d="M10 10 L26 26 M26 10 L10 26"
                    stroke="#FFFFFF"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                  />
                </Svg>
              </View>
              <Text style={styles.errorTitle}>Login Failed</Text>
              <Text style={styles.subtitle}>
                {errorMessage ||
                  'Login failed. Please check your details and try again.'}
              </Text>
              <Pressable
                testID="login-status-retry-btn"
                onPress={onDismissError}
                accessibilityRole="button"
                accessibilityLabel="Try Again"
                style={({ pressed }) => [
                  styles.retryBtn,
                  pressed && styles.retryBtnPressed,
                ]}
              >
                <Text style={styles.retryBtnText}>Try Again</Text>
              </Pressable>
            </>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 10, 28, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#071C4E',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFC21A',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 24,
    alignItems: 'center',
    overflow: 'hidden',
    elevation: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 22,
  },
  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 3,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: '#FFE26A',
    opacity: 0.85,
  },
  crownLogo: {
    width: 52,
    height: 46,
    marginBottom: 14,
  },
  indicatorWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(11, 43, 114, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 194, 26, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  successCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#22C55E',
    borderWidth: 3,
    borderColor: '#86EFAC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    elevation: 10,
    shadowColor: '#22C55E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.55,
    shadowRadius: 12,
  },
  errorCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#EF4444',
    borderWidth: 2.5,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: '#FFE26A',
    fontSize: 20,
    fontFamily: FONTS.heading,
    textAlign: 'center',
  },
  successTitle: {
    color: '#86EFAC',
    fontSize: 21,
    fontFamily: FONTS.heading,
    textAlign: 'center',
  },
  errorTitle: {
    color: '#FCA5A5',
    fontSize: 20,
    fontFamily: FONTS.heading,
    textAlign: 'center',
  },
  subtitle: {
    color: '#E2EEFF',
    fontSize: 13.5,
    fontFamily: FONTS.medium,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
  },
  retryBtn: {
    marginTop: 18,
    minWidth: 140,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: '#FFC21A',
    borderWidth: 1.5,
    borderColor: '#FFE26A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  retryBtnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  retryBtnText: {
    color: '#061638',
    fontSize: 14,
    fontFamily: FONTS.button,
  },
});
