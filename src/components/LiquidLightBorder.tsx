import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from './HomeAnimations';

type LiquidLightBorderProps = {
  children: React.ReactNode;
  active?: boolean;
  borderRadius?: number;
  borderWidth?: number;
  durationMs?: number;
  innerBackgroundColor?: string;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
  gradientId?: string;
};

export default function LiquidLightBorder({
  children,
  active = true,
  borderRadius = 16,
  borderWidth = 2,
  durationMs = 3400,
  innerBackgroundColor = 'rgba(6, 22, 62, 0.68)',
  style,
  innerStyle,
  gradientId = 'liquidSweep',
}: LiquidLightBorderProps) {
  const reducedMotion = useReducedMotion();
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active || reducedMotion) {
      spin.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: durationMs,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [active, durationMs, reducedMotion, spin]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View
      style={[
        styles.outer,
        {
          borderRadius,
          padding: borderWidth,
          backgroundColor: active ? 'rgba(56, 189, 248, 0.18)' : 'rgba(147, 197, 253, 0.2)',
        },
        style,
      ]}
    >
      {active && (
        <View pointerEvents="none" style={styles.sweepClip}>
          <Animated.View style={[styles.sweepSpinner, { transform: [{ rotate }] }]}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100">
              <Defs>
                <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#38BDF8" stopOpacity="0" />
                  <Stop offset="0.34" stopColor="#38BDF8" stopOpacity="0" />
                  <Stop offset="0.43" stopColor="#38BDF8" stopOpacity="0.95" />
                  <Stop offset="0.5" stopColor="#FFF7D6" stopOpacity="1" />
                  <Stop offset="0.57" stopColor="#FFC21A" stopOpacity="0.95" />
                  <Stop offset="0.66" stopColor="#FFC21A" stopOpacity="0" />
                  <Stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradientId})`} />
            </Svg>
          </Animated.View>
        </View>
      )}
      <View
        style={[
          styles.inner,
          {
            borderRadius: Math.max(4, borderRadius - borderWidth),
            backgroundColor: innerBackgroundColor,
          },
          innerStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { overflow: 'hidden', position: 'relative' },
  sweepClip: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  sweepSpinner: { width: 560, height: 560 },
  inner: { overflow: 'hidden' },
});