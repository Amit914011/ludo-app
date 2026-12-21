import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (active) {
          setReduced(Boolean(enabled));
        }
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      enabled => {
        if (active) {
          setReduced(Boolean(enabled));
        }
      },
    );

    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);

  return reduced;
}

export function OnlineStatusRipple({
  size,
  style,
}: {
  size: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reducedMotion = useReducedMotion();
  const ripple1 = useRef(new Animated.Value(0)).current;
  const ripple2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      ripple1.setValue(0);
      ripple2.setValue(0);
      return;
    }

    const createRipple = (val: Animated.Value, delayMs: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delayMs),
          Animated.timing(val, {
            toValue: 1,
            duration: 1800,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
          Animated.delay(400),
        ]),
      );

    const loop1 = createRipple(ripple1, 0);
    const loop2 = createRipple(ripple2, 900);
    loop1.start();
    loop2.start();

    return () => {
      loop1.stop();
      loop2.stop();
    };
  }, [reducedMotion, ripple1, ripple2]);

  const ringStyle = (val: Animated.Value) => ({
    width: size,
    height: size,
    borderRadius: size / 2,
    transform: [
      {
        scale: val.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 2.25],
        }),
      },
    ],
    opacity: val.interpolate({
      inputRange: [0, 0.25, 1],
      outputRange: [0, 0.6, 0],
    }),
  });

  return (
    <View
      pointerEvents="none"
      style={[
        styles.rippleWrap,
        { width: size, height: size },
        style,
      ]}
    >
      {!reducedMotion && (
        <>
          <Animated.View style={[styles.rippleRing, ringStyle(ripple1)]} />
          <Animated.View style={[styles.rippleRing, ringStyle(ripple2)]} />
        </>
      )}
      <View
        style={[
          styles.statusDot,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: Math.max(2, size * 0.13),
          },
        ]}
      />
    </View>
  );
}

export function FloatingItem({
  children,
  amplitude = 4,
  duration = 1600,
  delay = 0,
}: {
  children: React.ReactNode;
  amplitude?: number;
  duration?: number;
  delay?: number;
}) {
  const reducedMotion = useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      y.setValue(0);
      return;
    }

    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(y, {
          toValue: -amplitude,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(y, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();

    return () => anim.stop();
  }, [reducedMotion, amplitude, duration, delay, y]);

  return (
    <Animated.View style={{ transform: [{ translateY: y }] }}>
      {children}
    </Animated.View>
  );
}

export function PulseItem({
  children,
  maxScale = 1.07,
  duration = 1100,
  pauseMs = 1200,
  delay = 0,
}: {
  children: React.ReactNode;
  maxScale?: number;
  duration?: number;
  pauseMs?: number;
  delay?: number;
}) {
  const reducedMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reducedMotion) {
      scale.setValue(1);
      return;
    }

    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(scale, {
          toValue: maxScale,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        ...(pauseMs > 0 ? [Animated.delay(pauseMs)] : []),
      ]),
    );
    anim.start();

    return () => anim.stop();
  }, [reducedMotion, maxScale, duration, pauseMs, delay, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      {children}
    </Animated.View>
  );
}

export function BounceItem({
  children,
  height = 4,
  pauseMs = 2400,
  delay = 0,
}: {
  children: React.ReactNode;
  height?: number;
  pauseMs?: number;
  delay?: number;
}) {
  const reducedMotion = useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      y.setValue(0);
      return;
    }

    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(y, {
          toValue: -height,
          duration: 240,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(y, {
          toValue: 0,
          duration: 260,
          easing: Easing.bounce,
          useNativeDriver: true,
        }),
        Animated.delay(pauseMs),
      ]),
    );
    anim.start();

    return () => anim.stop();
  }, [reducedMotion, height, pauseMs, delay, y]);

  return (
    <Animated.View style={{ transform: [{ translateY: y }] }}>
      {children}
    </Animated.View>
  );
}

export function SlowSpinItem({
  children,
  duration = 7000,
}: {
  children: React.ReactNode;
  duration?: number;
}) {
  const reducedMotion = useReducedMotion();
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      spin.setValue(0);
      return;
    }

    const anim = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    anim.start();

    return () => anim.stop();
  }, [reducedMotion, duration, spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      {children}
    </Animated.View>
  );
}

export function PressableBounce({
  children,
  onPress,
  style,
  disabled = false,
  activeOpacity = 0.88,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  activeOpacity?: number;
  accessibilityLabel?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () => {
    Animated.spring(scale, {
      toValue: 0.93,
      useNativeDriver: true,
      speed: 40,
      bounciness: 6,
    }).start();
  };

  const onPressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 8,
    }).start();
  };

  return (
    <TouchableOpacity
      activeOpacity={activeOpacity}
      disabled={disabled}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityLabel={accessibilityLabel}
      style={style}
    >
      <Animated.View style={[styles.pressInner, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  rippleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rippleRing: {
    position: 'absolute',
    backgroundColor: 'rgba(60, 224, 90, 0.55)',
    borderWidth: 1.5,
    borderColor: '#7CFF97',
  },
  statusDot: {
    backgroundColor: '#3CE05A',
    borderColor: '#FFFFFF',
  },
  pressInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
