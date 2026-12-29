import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { FONTS } from '../theme/typography';

const LUDO_LOGO = require('../assets/Ludo Dice loading screen.png');

type ExitConfirmationModalProps = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  subtitle?: string;
  cancelText?: string;
  confirmText?: string;
  busy?: boolean;
};

export default function ExitConfirmationModal({
  visible,
  onCancel,
  onConfirm,
  title = 'Exit Ludo Dice?',
  message = 'Are you sure you want to leave the game?',
  subtitle = 'Your next victory is just one game away!',
  cancelText = 'Stay',
  confirmText = 'Exit Game',
  busy = false,
}: ExitConfirmationModalProps) {
  // Close animation poori hone tak Modal ko mounted rakhte hain
  const [mounted, setMounted] = useState(visible);
  const backdrop = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      const close = Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 0,
          duration: 160,
          useNativeDriver: true,
        }),
        Animated.timing(card, {
          toValue: 0,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      close.start(({ finished }) => {
        if (finished) {
          setMounted(false);
        }
      });
      return () => close.stop();
    }

    setMounted(true);
    backdrop.setValue(0);
    card.setValue(0);
    reveal.setValue(0);
    float.setValue(0);
    shine.setValue(0);

    const open = Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(card, {
        toValue: 1,
        friction: 7,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(reveal, {
        toValue: 1,
        duration: 520,
        delay: 80,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const floating = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const shining = Animated.loop(
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(shine, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(shine, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );

    open.start();
    floating.start();
    shining.start();

    return () => {
      open.stop();
      floating.stop();
      shining.stop();
    };
  }, [visible, backdrop, card, reveal, float, shine]);

  /** Har section thodi der se, neeche se upar aata hai */
  const stagger = (start: number) => ({
    opacity: reveal.interpolate({
      inputRange: [start, start + 0.4],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    }),
    transform: [
      {
        translateY: reveal.interpolate({
          inputRange: [start, start + 0.4],
          outputRange: [14, 0],
          extrapolate: 'clamp',
        }),
      },
    ],
  });

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={busy ? undefined : onCancel}
    >
      <View style={styles.root} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]} />
        <Pressable
          style={StyleSheet.absoluteFill}
          disabled={busy}
          onPress={onCancel}
          accessibilityLabel="Close exit confirmation"
        />

        <Animated.View
          style={[
            styles.cardWrap,
            {
              opacity: card.interpolate({
                inputRange: [0, 0.6],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              }),
              transform: [
                {
                  translateY: card.interpolate({
                    inputRange: [0, 1],
                    outputRange: [60, 0],
                  }),
                },
                {
                  scale: card.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.86, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.card} accessibilityViewIsModal>
            {/* Poore card par ghoomti light ki kiran */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.beam,
                {
                  transform: [
                    {
                      translateX: shine.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-220, 480],
                      }),
                    },
                    { rotate: '18deg' },
                  ],
                },
              ]}
            >
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <Defs>
                  <LinearGradient id="exitBeam" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor="#FFE7A3" stopOpacity="0" />
                    <Stop offset="0.5" stopColor="#FFE7A3" stopOpacity="0.2" />
                    <Stop offset="1" stopColor="#FFE7A3" stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#exitBeam)" />
              </Svg>
            </Animated.View>

            {/* Border ki dheere-dheere jalti-bujhti roshni */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.borderGlow,
                {
                  opacity: float.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.15, 1],
                  }),
                },
              ]}
            />

            <View style={styles.topAccent} />

            <Animated.View style={[styles.logoStage, stagger(0)]}>
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    opacity: float.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.55, 1],
                    }),
                    transform: [
                      {
                        scale: float.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.92, 1.08],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Svg width="100%" height="100%" viewBox="0 0 100 100">
                  <Defs>
                    <RadialGradient id="exitHalo" cx="50%" cy="50%" r="50%">
                      <Stop offset="0.35" stopColor="#FFC94D" stopOpacity="0.55" />
                      <Stop offset="1" stopColor="#FFC94D" stopOpacity="0" />
                    </RadialGradient>
                  </Defs>
                  <Circle cx="50" cy="50" r="50" fill="url(#exitHalo)" />
                </Svg>
              </Animated.View>
              <Animated.View
                style={[
                  styles.logoBox,
                  {
                    transform: [
                      {
                        translateY: float.interpolate({
                          inputRange: [0, 1],
                          outputRange: [2, -4],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Image
                  source={LUDO_LOGO}
                  resizeMode="contain"
                  style={styles.logo}
                />
              </Animated.View>
            </Animated.View>

            <Animated.View style={[styles.textBlock, stagger(0.2)]}>
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              <Text style={styles.message}>{message}</Text>
              {subtitle ? (
                <Text style={styles.subtitle}>{subtitle}</Text>
              ) : null}
            </Animated.View>

            <Animated.View style={[styles.buttons, stagger(0.45)]}>
              <Pressable
                disabled={busy}
                onPress={onCancel}
                accessibilityRole="button"
                accessibilityLabel={cancelText}
                style={({ pressed }) => [
                  styles.button,
                  styles.stayButton,
                  pressed && styles.pressed,
                  busy && styles.disabled,
                ]}
              >
                <Text style={styles.stayText}>{cancelText}</Text>
              </Pressable>

              <Pressable
                disabled={busy}
                onPress={onConfirm}
                accessibilityRole="button"
                accessibilityLabel={confirmText}
                style={({ pressed }) => [
                  styles.button,
                  styles.exitButton,
                  pressed && styles.pressed,
                  busy && styles.disabled,
                ]}
              >
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.shine,
                    {
                      transform: [
                        {
                          translateX: shine.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-90, 220],
                          }),
                        },
                        { rotate: '20deg' },
                      ],
                    },
                  ]}
                />
                <Text style={styles.exitText}>
                  {busy ? 'Exiting…' : confirmText}
                </Text>
              </Pressable>
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
  },
  cardWrap: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 30,
    backgroundColor: '#171310',
    elevation: 24,
    shadowColor: '#FFC531',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  card: {
    borderRadius: 30,
    backgroundColor: '#171310',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 201, 77, 0.6)',
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 22,
    alignItems: 'center',
    overflow: 'hidden',
  },
  beam: {
    position: 'absolute',
    left: 0,
    top: -90,
    bottom: -90,
    width: 140,
  },
  borderGlow: {
    ...StyleSheet.absoluteFill,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: '#FFE26A',
  },
  topAccent: {
    position: 'absolute',
    top: 0,
    left: 60,
    right: 60,
    height: 3,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: '#FFEB9C',
  },
  logoStage: {
    width: 124,
    height: 124,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  logoBox: {
    width: 84,
    height: 84,
    borderRadius: 26,
    padding: 8,
    backgroundColor: '#120F0C',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 201, 77, 0.85)',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  textBlock: {
    alignItems: 'center',
  },
  title: {
    color: '#FFD760',
    fontSize: 25,
    fontFamily: FONTS.heading,
    textAlign: 'center',
  },
  message: {
    color: '#F7F2EA',
    fontSize: 15,
    lineHeight: 22,
    fontFamily: FONTS.semibold,
    textAlign: 'center',
    marginTop: 10,
  },
  subtitle: {
    color: '#B9AE9E',
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: FONTS.medium,
    textAlign: 'center',
    marginTop: 6,
  },
  buttons: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
    marginTop: 24,
  },
  button: {
    flex: 1,
    minHeight: 52,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    overflow: 'hidden',
  },
  stayButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderColor: 'rgba(255, 255, 255, 0.24)',
  },
  exitButton: {
    backgroundColor: '#FFC531',
    borderColor: '#FFEB9C',
  },
  stayText: {
    color: '#F7F2EA',
    fontSize: 15,
    fontFamily: FONTS.button,
  },
  exitText: {
    color: '#241700',
    fontSize: 15,
    fontFamily: FONTS.button,
  },
  shine: {
    position: 'absolute',
    left: 0,
    top: -20,
    bottom: -20,
    width: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  disabled: {
    opacity: 0.55,
  },
});