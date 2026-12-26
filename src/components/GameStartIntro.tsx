import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { playGameStartSound, stopGameStartSound } from '../utils/soundEffects';

const START_IMAGE = require('../assets/LUDO_ASSETS/assets/images/start.png');

export const GAME_START_INTRO_MS = 2500;
const FADE_OUT_MS = 260;
const BEAM_COUNT = 12;

export type GameStartIntroProps = {
  soundEnabled: boolean;
  onComplete: () => void;
};

export default function GameStartIntro({
  soundEnabled,
  onComplete,
}: GameStartIntroProps) {
  const { width, height } = useWindowDimensions();
  const beamSpin = useRef(new Animated.Value(0)).current;
  const glowPulse = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.78)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  const hasTriggeredRef = useRef(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!hasTriggeredRef.current) {
      hasTriggeredRef.current = true;
      playGameStartSound(soundEnabled);
    }

    const spinLoop = Animated.loop(
      Animated.timing(beamSpin, {
        toValue: 1,
        duration: 5500,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(glowPulse, {
          toValue: 0,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 6,
        tension: 70,
        useNativeDriver: true,
      }),
    ]).start();

    spinLoop.start();
    pulseLoop.start();

    const fadeStartMs = Math.max(400, GAME_START_INTRO_MS - FADE_OUT_MS);
    const fadeTimer = setTimeout(() => {
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: FADE_OUT_MS,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }).start();
    }, fadeStartMs);

    const doneTimer = setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onCompleteRef.current();
      }
    }, GAME_START_INTRO_MS);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
      spinLoop.stop();
      pulseLoop.stop();
      stopGameStartSound();
    };
  }, [beamSpin, glowPulse, logoScale, overlayOpacity, soundEnabled]);

  const svgSize = Math.ceil(Math.hypot(width, height) * 1.15);
  const center = svgSize / 2;
  const radius = center;

  const beams = useMemo(() => {
    const out: string[] = [];
    const step = (Math.PI * 2) / BEAM_COUNT;
    const halfWidth = step * 0.24;
    for (let i = 0; i < BEAM_COUNT; i++) {
      const a = i * step;
      const a1 = a - halfWidth;
      const a2 = a + halfWidth;
      const x1 = center + Math.cos(a1) * radius;
      const y1 = center + Math.sin(a1) * radius;
      const x2 = center + Math.cos(a2) * radius;
      const y2 = center + Math.sin(a2) * radius;
      out.push(`${center},${center} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`);
    }
    return out;
  }, [center, radius]);

  const spinInterpolate = beamSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const glowScale = glowPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.07],
  });
  const logoSize = Math.min(width * 0.72, 310);

  return (
    <Animated.View
      testID="game-start-intro"
      style={[styles.overlay, { opacity: overlayOpacity }]}
      pointerEvents="auto"
    >
      <Animated.View
        testID="game-start-beams"
        pointerEvents="none"
        style={[
          styles.beamContainer,
          {
            width: svgSize,
            height: svgSize,
            transform: [{ rotate: spinInterpolate }],
          },
        ]}
      >
        <Svg width={svgSize} height={svgSize}>
          <Defs>
            <RadialGradient id="beamGrad" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#FFE885" stopOpacity="0.65" />
              <Stop offset="45%" stopColor="#FFD24C" stopOpacity="0.28" />
              <Stop offset="100%" stopColor="#0A3A96" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          {beams.map((pts, idx) => (
            <Polygon key={idx} points={pts} fill="url(#beamGrad)" />
          ))}
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.glowWrap,
          {
            width: logoSize * 1.45,
            height: logoSize * 1.45,
            transform: [{ scale: glowScale }],
          },
        ]}
      >
        <Svg width={logoSize * 1.45} height={logoSize * 1.45}>
          <Defs>
            <RadialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#FFF6B8" stopOpacity="0.82" />
              <Stop offset="45%" stopColor="#FFD44D" stopOpacity="0.38" />
              <Stop offset="100%" stopColor="#FFD44D" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle
            cx={(logoSize * 1.45) / 2}
            cy={(logoSize * 1.45) / 2}
            r={(logoSize * 1.45) / 2}
            fill="url(#centerGlow)"
          />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[styles.logoWrap, { transform: [{ scale: logoScale }] }]}
      >
        <Image
          testID="game-start-logo"
          source={START_IMAGE}
          resizeMode="contain"
          style={{ width: logoSize, height: logoSize }}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    zIndex: 999,
    elevation: 99,
  },
  beamContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
