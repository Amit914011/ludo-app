import React from 'react';
import { Animated, TouchableOpacity, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { PColor } from '../game/gameLogic';
import { RING_RED, THEME } from '../game/ludoTheme';

export type TokenAnim = {
  x: Animated.Value;
  y: Animated.Value;
  hop: Animated.Value;
  tx: number;
  ty: number;
  u: number;
  tX?: any;
  tY?: any;
};

export const TokenPin = React.memo(function TokenPin({
  color,
  size,
}: {
  color: PColor;
  size: number;
}) {
  const t = THEME[color];
  return (
    <Svg width={size} height={size * 1.25} viewBox="0 0 100 125">
      <Defs>
        <RadialGradient id={`tp_${color}`} cx="0.35" cy="0.3" r="0.9">
          <Stop offset="0" stopColor={t.light} />
          <Stop offset="0.6" stopColor={t.main} />
          <Stop offset="1" stopColor={t.dark} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="50" cy="117" rx="24" ry="6" fill="#000000" opacity={0.25} />
      <Path
        d="M50 120 C50 120 6 70 6 44 A44 44 0 0 1 94 44 C94 70 50 120 50 120 Z"
        fill="#FFFFFF"
        stroke="#7D8799"
        strokeWidth="4"
      />
      <Circle
        cx="50"
        cy="44"
        r="27"
        fill={`url(#tp_${color})`}
        stroke={t.dark}
        strokeWidth="3"
      />
    </Svg>
  );
});

export type TokenSelectionRingProps = {
  x: number;
  y: number;
  unit: number;
  tipOffset: number;
  ringRadius: number;
  ringRotate: Animated.AnimatedInterpolation<string>;
};

export const TokenSelectionRing = React.memo(function TokenSelectionRing({
  x,
  y,
  unit,
  tipOffset,
  ringRadius,
  ringRotate,
}: TokenSelectionRingProps) {
  return (
    <View
      style={{
        position: 'absolute',
        left: x * unit - ringRadius,
        top: y * unit + tipOffset - ringRadius,
        width: ringRadius * 2,
        height: ringRadius * 2,
        transform: [{ scaleY: 0.78 }],
      }}
    >
      <Animated.View
        style={{
          width: ringRadius * 2,
          height: ringRadius * 2,
          transform: [{ rotate: ringRotate }],
        }}
      >
        <Svg
          width={ringRadius * 2}
          height={ringRadius * 2}
          viewBox="0 0 100 100"
        >
          <Circle cx="50" cy="50" r="42" fill="rgba(229,37,42,0.16)" />
          <Circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={RING_RED}
            strokeWidth="10"
          />
          <Circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="#FFD2D2"
            strokeWidth="5"
            strokeDasharray="14 30"
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
});

export type BoardTokenProps = {
  color: PColor;
  tokenIndex: number;
  anim: TokenAnim;
  width: number;
  height: number;
  zIndex: number;
  movable: boolean;
  canTap: boolean;
  tokenPulse: Animated.Value | Animated.AnimatedInterpolation<number>;
  onPress: (color: PColor, tokenIndex: number) => void;
};

export const BoardToken = React.memo(function BoardToken({
  color,
  tokenIndex,
  anim,
  width,
  height,
  zIndex,
  movable,
  canTap,
  tokenPulse,
  onPress,
}: BoardTokenProps) {
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width,
        height,
        transform: [
          { translateX: anim.tX },
          { translateY: anim.tY },
          { scale: movable ? tokenPulse : 1 },
        ],
        zIndex,
      }}
    >
      <TouchableOpacity
        disabled={!canTap}
        activeOpacity={0.8}
        onPress={() => onPress(color, tokenIndex)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel={`${color} token ${tokenIndex + 1}`}
      >
        <TokenPin color={color} size={width} />
      </TouchableOpacity>
    </Animated.View>
  );
});

export default BoardToken;
