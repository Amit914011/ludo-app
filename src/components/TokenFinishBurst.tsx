import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { PColor, tokenXY } from '../game/gameLogic';
import { useReducedMotion } from './HomeAnimations';

const PLAYER_WINNER_LOTTIE = require('../assets/animations/playerwinner.json');

const COLOR_RING: Record<PColor, string> = {
  red: '#E0262B',
  green: '#12A34A',
  yellow: '#F8D31C',
  blue: '#1E9FF0',
};

export type TokenFinishEvent = {
  id: number;
  color: PColor;
  tokenIndex: number;
};

export default function TokenFinishBurst({
  event,
  unit,
  onComplete,
}: {
  event: TokenFinishEvent;
  unit: number;
  onComplete: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const doneRef = useRef(false);
  const mountedRef = useRef(true);
  const scaleAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0.6)).current;
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finishOnce = useCallback(() => {
    if (doneRef.current || !mountedRef.current) {
      return;
    }
    doneRef.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    mountedRef.current = true;
    doneRef.current = false;

    if (reducedMotion) {
      scaleAnim.setValue(1);
      fallbackTimerRef.current = setTimeout(finishOnce, 700);
      return () => {
        mountedRef.current = false;
        if (fallbackTimerRef.current) {
          clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = null;
        }
      };
    }

    scaleAnim.setValue(0.6);
    Animated.spring(scaleAnim, {
      toValue: 1,
      speed: 20,
      bounciness: 10,
      useNativeDriver: true,
    }).start();

    return () => {
      mountedRef.current = false;
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      scaleAnim.stopAnimation();
    };
  }, [event.id, reducedMotion, scaleAnim, finishOnce]);

  const [tx, ty] = tokenXY(event.color, event.tokenIndex, 57);
  const size = Math.max(76, unit * 3.6);
  const left = tx * unit - size / 2;
  const top = ty * unit - size / 2;
  const ringSize = Math.max(28, unit * 1.45);

  return (
    <View
      pointerEvents="none"
      accessibilityLabel="Token Finish Burst"
      style={[
        styles.container,
        {
          left,
          top,
          width: size,
          height: size,
        },
      ]}
    >
      <Animated.View
        style={[
          styles.ring,
          {
            width: ringSize,
            height: ringSize,
            borderRadius: ringSize / 2,
            borderColor: COLOR_RING[event.color],
            transform: [{ scale: scaleAnim }],
          },
        ]}
      />
      {!reducedMotion && (
        <LottieView
          source={PLAYER_WINNER_LOTTIE}
          autoPlay
          loop={false}
          resizeMode="contain"
          onAnimationFinish={finishOnce}
          onAnimationFailure={finishOnce}
          style={{ width: size, height: size }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 850,
  },
  ring: {
    position: 'absolute',
    borderWidth: 2.5,
    backgroundColor: 'rgba(255, 194, 26, 0.16)',
  },
});
