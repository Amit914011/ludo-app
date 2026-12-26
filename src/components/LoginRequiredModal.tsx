import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from './HomeAnimations';
import { FONTS } from '../theme/typography';

const CROWN_IMG = require('../assets/crown.png');

type LoginRequiredModalProps = {
  visible: boolean;
  onLoginNow: () => void;
  onClose: () => void;
};

export default function LoginRequiredModal({
  visible,
  onLoginNow,
  onClose,
}: LoginRequiredModalProps) {
  const reducedMotion = useReducedMotion();
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      scaleAnim.setValue(1);
      opacityAnim.setValue(1);
      return;
    }
    scaleAnim.setValue(0.9);
    opacityAnim.setValue(0);
    const anim = Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 95,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [opacityAnim, reducedMotion, scaleAnim, visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View testID="login-required-modal" style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close login required popup"
        />

        <Animated.View
          style={[
            styles.card,
            {
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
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
              <LinearGradient id="loginReqBg" x1="0.5" y1="0" x2="0.5" y2="1">
                <Stop offset="0" stopColor="#0D2F7A" />
                <Stop offset="0.52" stopColor="#071C4E" />
                <Stop offset="1" stopColor="#041030" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#loginReqBg)" />
          </Svg>

          <View style={styles.topAccentBar} />

          <View style={styles.iconBadge}>
            <Image
              source={CROWN_IMG}
              resizeMode="contain"
              style={styles.crownImage}
            />
          </View>

          <Text style={styles.title}>Login Required!</Text>

          <Text style={styles.message}>
            Ready to join the fun? 🎲 Log in to your Ludo Dice account to access
            this feature and continue your gaming journey!
          </Text>

          <View style={styles.divider} />

          <View style={styles.buttonRow}>
            <Pressable
              testID="login-required-close-btn"
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Maybe Later"
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.secondaryBtnText}>Maybe Later</Text>
            </Pressable>

            <Pressable
              testID="login-required-confirm-btn"
              onPress={onLoginNow}
              accessibilityRole="button"
              accessibilityLabel="Login Now"
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>Login Now</Text>
            </Pressable>
          </View>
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
    maxWidth: 360,
    backgroundColor: '#071C4E',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFC21A',
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 22,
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
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(6, 22, 56, 0.9)',
    borderWidth: 1.5,
    borderColor: '#FFC21A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    padding: 8,
  },
  crownImage: {
    width: '100%',
    height: '100%',
  },
  title: {
    color: '#FFE26A',
    fontSize: 22,
    fontFamily: FONTS.heading,
    textAlign: 'center',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  message: {
    color: '#E8F0FF',
    fontSize: 13.5,
    fontFamily: FONTS.medium,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 10,
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(255, 194, 26, 0.28)',
    marginTop: 18,
    marginBottom: 18,
  },
  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#0B2B72',
    borderWidth: 1.5,
    borderColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontFamily: FONTS.button,
    letterSpacing: 0.2,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#FFC21A',
    borderWidth: 1.5,
    borderColor: '#FFE26A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  primaryBtnText: {
    color: '#061638',
    fontSize: 13.5,
    fontFamily: FONTS.button,
    letterSpacing: 0.2,
  },
  btnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
