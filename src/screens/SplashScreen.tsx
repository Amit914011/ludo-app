import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { useReducedMotion } from '../components/HomeAnimations';

const BACKGROUND = require('../assets/background.png');
const LUDO_UI = require('../assets/Ludo Dice Logo.png');

const CLOSEUP_HOLD_MS = 160;
const ZOOM_OUT_MS = 1100;
const LIGHT_EXPAND_MS = 720;
const LIGHT_FADE_MS = 400;
const FADE_OUT_MS = 240;
export const SPLASH_DURATION_MS =
  CLOSEUP_HOLD_MS + ZOOM_OUT_MS + LIGHT_EXPAND_MS + LIGHT_FADE_MS;

const SPLASH_BG = '#061638';

type SplashScreenProps = {
  onFadeStart?: () => void;
  onFinish: () => void;
};

export default function SplashScreen({
  onFadeStart,
  onFinish,
}: SplashScreenProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const availW = Math.max(1, width);
  const availH = Math.max(1, height - insets.top - insets.bottom);
  const logoSize = Math.max(100, Math.min(availW * 0.40, availH * 0.28, 200));
  const extremeCloseUpScale = Number(
    ((Math.max(availW, height) / logoSize) * 1.85).toFixed(2),
  );
  // Radial light canvas sized to reach all 4 screen edges from the center of ludoUI
  const lightCanvasSize = Math.ceil(Math.hypot(availW, height) * 1.15);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const bgScale = useRef(new Animated.Value(1.12)).current;
  const logoScale = useRef(new Animated.Value(extremeCloseUpScale)).current;

  // Radiant light starts strictly hidden until zoom-out completes
  const lightOpacity = useRef(new Animated.Value(0)).current;
  const lightScale = useRef(new Animated.Value(0.2)).current;
  const lightPulse = useRef(new Animated.Value(0)).current;

  const finishedRef = useRef(false);
  const startedRef = useRef(false);
  const onFadeStartRef = useRef(onFadeStart);
  onFadeStartRef.current = onFadeStart;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    if (startedRef.current) {
      return;
    }
    startedRef.current = true;

    let sequenceAnim: Animated.CompositeAnimation | null = null;
    let reducedTimer: ReturnType<typeof setTimeout> | null = null;

    const complete = () => {
      if (finishedRef.current) {
        return;
      }
      finishedRef.current = true;
      onFinishRef.current();
    };

    if (reducedMotion) {
      bgScale.setValue(1);
      logoScale.setValue(1);
      lightOpacity.setValue(0);
      reducedTimer = setTimeout(() => {
        onFadeStartRef.current?.();
        complete();
      }, SPLASH_DURATION_MS);
    } else {
      sequenceAnim = Animated.sequence([
        // 1. Extreme close-up
        Animated.delay(CLOSEUP_HOLD_MS),

        // 2. Smooth dramatic zoom-out to exact final size & position
        Animated.parallel([
          Animated.timing(logoScale, {
            toValue: 1,
            duration: ZOOM_OUT_MS,
            easing: Easing.out(Easing.exp),
            useNativeDriver: true,
          }),
          Animated.timing(bgScale, {
            toValue: 1,
            duration: ZOOM_OUT_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.delay(ZOOM_OUT_MS),
        ]),

        // 3. Center-origin radiant light expands outward in all 4 directions behind ludoUI
        Animated.parallel([
          Animated.timing(lightScale, {
            toValue: 1,
            duration: LIGHT_EXPAND_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(lightOpacity, {
              toValue: 0.9,
              duration: 240,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(lightOpacity, {
              toValue: 0.72,
              duration: 240,
              easing: Easing.inOut(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(lightOpacity, {
              toValue: 0.92,
              duration: 240,
              easing: Easing.inOut(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(lightPulse, {
            toValue: 1,
            duration: LIGHT_EXPAND_MS,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
        ]),

        // 4. Radiant light fades smoothly into the background
        Animated.timing(lightOpacity, {
          toValue: 0,
          duration: LIGHT_FADE_MS,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]);

      sequenceAnim.start(({ finished }) => {
        if (!finished) {
          return;
        }
        // Mount LoadingScreen behind SplashScreen before fading SplashScreen out
        onFadeStartRef.current?.();
        const fadeAnim = Animated.timing(containerOpacity, {
          toValue: 0,
          duration: FADE_OUT_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        });
        sequenceAnim = fadeAnim;
        fadeAnim.start(({ finished: fadeDone }) => {
          if (fadeDone) {
            complete();
          }
        });
      });
    }

    return () => {
      if (reducedTimer) {
        clearTimeout(reducedTimer);
      }
      sequenceAnim?.stop();
    };
  }, [
    bgScale,
    containerOpacity,
    lightOpacity,
    lightPulse,
    lightScale,
    logoScale,
    reducedMotion,
  ]);

  const raysRotate = lightPulse.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '8deg'],
  });

  return (
    <Animated.View
      testID="startup-splash-screen"
      accessibilityLabel="Ludo Dice Splash Screen"
      style={[
        styles.container,
        {
          opacity: containerOpacity,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <StatusBar hidden barStyle="light-content" />

      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <Animated.Image
          testID="splash-background-image"
          source={BACKGROUND}
          resizeMode="cover"
          style={{
            width: Math.max(availW, height * (756 / 1344)),
            height: Math.max(height, availW * (1344 / 756)),
            transform: [{ scale: bgScale }],
          }}
        />
      </View>

      <View pointerEvents="none" style={styles.scrim} />

      <View style={styles.stage}>
        {/* Radiant light layer strictly BEHIND the ludoUI artwork */}
        <Animated.View
          testID="splash-radiant-light"
          pointerEvents="none"
          style={[
            styles.radiantWrap,
            {
              width: lightCanvasSize,
              height: lightCanvasSize,
              opacity: lightOpacity,
              transform: [{ scale: lightScale }, { rotate: raysRotate }],
            },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 200 200">
            <Defs>
              <RadialGradient id="radiantCore" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#FFFDF2" stopOpacity="0.95" />
                <Stop offset="24%" stopColor="#FFE082" stopOpacity="0.72" />
                <Stop offset="52%" stopColor="#FFC21A" stopOpacity="0.34" />
                <Stop offset="78%" stopColor="#FFC21A" stopOpacity="0.1" />
                <Stop offset="100%" stopColor="#FFC21A" stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="rayGrad" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#FFFBE6" stopOpacity="0.6" />
                <Stop offset="55%" stopColor="#FFD54F" stopOpacity="0.22" />
                <Stop offset="100%" stopColor="#FFC21A" stopOpacity="0" />
              </RadialGradient>
            </Defs>

            <Circle cx="100" cy="100" r="100" fill="url(#radiantCore)" />

            {/* 4-way cardinal rays (up, down, left, right) */}
            <Polygon
              points="100,100 91,0 109,0"
              fill="url(#rayGrad)"
              opacity={0.75}
            />
            <Polygon
              points="100,100 91,200 109,200"
              fill="url(#rayGrad)"
              opacity={0.75}
            />
            <Polygon
              points="100,100 0,91 0,109"
              fill="url(#rayGrad)"
              opacity={0.75}
            />
            <Polygon
              points="100,100 200,91 200,109"
              fill="url(#rayGrad)"
              opacity={0.75}
            />

            {/* Subtle 4 diagonal rays for balanced radial spread */}
            <Polygon
              points="100,100 12,24 24,12"
              fill="url(#rayGrad)"
              opacity={0.42}
            />
            <Polygon
              points="100,100 176,12 188,24"
              fill="url(#rayGrad)"
              opacity={0.42}
            />
            <Polygon
              points="100,100 12,176 24,188"
              fill="url(#rayGrad)"
              opacity={0.42}
            />
            <Polygon
              points="100,100 176,188 188,176"
              fill="url(#rayGrad)"
              opacity={0.42}
            />
          </Svg>
        </Animated.View>

        <Animated.View
          testID="splash-logo-animated"
          style={[
            styles.logoLayer,
            {
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <View
  style={{
    width: logoSize,
    height: logoSize,
    borderRadius: 24,
    overflow: 'hidden',
  }}
>
  <Image
    testID="splash-ludo-ui-image"
    source={LUDO_UI}
    resizeMode="contain"
    style={{
      width: '100%',
      height: '100%',
    }}
    accessibilityLabel="Ludo Dice artwork"
  />
</View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    backgroundColor: SPLASH_BG,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    elevation: 1000,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(6, 22, 56, 0.24)',
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiantWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  logoLayer: {
    zIndex: 2,
  },
});
