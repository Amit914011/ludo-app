import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { FloatingItem, PulseItem } from '../HomeAnimations';

const LUDO_BOARD_IMG = require('../../assets/home/ludo_board.png');
const PAWN_RED = require('../../assets/LUDO_ASSETS/assets/images/piles/Red.png');
const PAWN_BLUE = require('../../assets/LUDO_ASSETS/assets/images/piles/Blue.png');
const PAWN_GREEN = require('../../assets/LUDO_ASSETS/assets/images/piles/Green.png');
const PAWN_YELLOW = require('../../assets/LUDO_ASSETS/assets/images/piles/Yellow.png');

export type HomeHeroBoardProps = {
  s: number;
  sy: number;
};

const Sparkle = ({
  x,
  y,
  size,
  s,
  sy,
}: {
  x: number;
  y: number;
  size: number;
  s: number;
  sy: number;
}) => (
  <View
    pointerEvents="none"
    style={{
      position: 'absolute',
      left: x * s,
      top: y * sy,
      width: size * s,
      height: size * s,
    }}
  >
    <Svg width="100%" height="100%" viewBox="0 0 24 24">
      <Path
        d="M12 0 L14.8 9.2 L24 12 L14.8 14.8 L12 24 L9.2 14.8 L0 12 L9.2 9.2 Z"
        fill="#FFE680"
      />
    </Svg>
  </View>
);

const MiniCrystalDie = ({
  x,
  y,
  size,
  color,
  s,
  sy,
}: {
  x: number;
  y: number;
  size: number;
  color: 'pink' | 'cyan';
  s: number;
  sy: number;
}) => {
  const fill = color === 'pink' ? '#D946EF' : '#38BDF8';
  const stroke = color === 'pink' ? '#F5D0FE' : '#BAE6FD';
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x * s,
        top: y * sy,
        width: size * s,
        height: size * s,
      }}
    >
      <FloatingItem amplitude={4 * sy} duration={2400}>
        <Svg width={size * s} height={size * s} viewBox="0 0 48 48">
          <Rect
            x="6"
            y="6"
            width="36"
            height="36"
            rx="9"
            fill={fill}
            fillOpacity={0.78}
            stroke={stroke}
            strokeWidth="2.5"
          />
          <Circle cx="16" cy="16" r="3" fill="#FFF" fillOpacity={0.9} />
          <Circle cx="32" cy="16" r="3" fill="#FFF" fillOpacity={0.9} />
          <Circle cx="24" cy="24" r="3" fill="#FFF" fillOpacity={0.9} />
          <Circle cx="16" cy="32" r="3" fill="#FFF" fillOpacity={0.9} />
          <Circle cx="32" cy="32" r="3" fill="#FFF" fillOpacity={0.9} />
        </Svg>
      </FloatingItem>
    </View>
  );
};

export default function HomeHeroBoard({ s, sy }: HomeHeroBoardProps) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Radial royal-blue light rays */}
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 720 1280"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <RadialGradient id="heroBgGlow" cx="50%" cy="28%" r="55%">
            <Stop offset="0%" stopColor="#1E6BFF" stopOpacity="0.45" />
            <Stop offset="55%" stopColor="#0A2E7A" stopOpacity="0.18" />
            <Stop offset="100%" stopColor="#041030" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="720" height="1280" fill="url(#heroBgGlow)" />
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(deg => {
          const rad1 = ((deg - 7) * Math.PI) / 180;
          const rad2 = ((deg + 7) * Math.PI) / 180;
          const cx = 360;
          const cy = 320;
          const r = 980;
          const x1 = (cx + Math.cos(rad1) * r).toFixed(1);
          const y1 = (cy + Math.sin(rad1) * r).toFixed(1);
          const x2 = (cx + Math.cos(rad2) * r).toFixed(1);
          const y2 = (cy + Math.sin(rad2) * r).toFixed(1);
          return (
            <Polygon
              key={deg}
              points={`${cx},${cy} ${x1},${y1} ${x2},${y2}`}
              fill="#60A5FA"
              fillOpacity={0.08}
            />
          );
        })}
      </Svg>

      {/* Decorative sparkles */}
      <Sparkle x={175} y={130} size={18} s={s} sy={sy} />
      <Sparkle x={538} y={134} size={18} s={s} sy={sy} />
      <Sparkle x={148} y={322} size={22} s={s} sy={sy} />
      <Sparkle x={578} y={310} size={20} s={s} sy={sy} />
      <Sparkle x={645} y={454} size={24} s={s} sy={sy} />
      <Sparkle x={52} y={796} size={22} s={s} sy={sy} />
      <Sparkle x={640} y={962} size={22} s={s} sy={sy} />

      {/* Floating crystal dice */}
      <MiniCrystalDie x={130} y={248} size={50} color="pink" s={s} sy={sy} />
      <MiniCrystalDie x={548} y={272} size={48} color="pink" s={s} sy={sy} />
      <MiniCrystalDie x={60} y={392} size={62} color="cyan" s={s} sy={sy} />
      <MiniCrystalDie x={14} y={472} size={46} color="cyan" s={s} sy={sy} />
      <MiniCrystalDie x={642} y={362} size={60} color="pink" s={s} sy={sy} />
      <MiniCrystalDie x={578} y={442} size={42} color="cyan" s={s} sy={sy} />

      {/* Perspective 3D Ludo board */}
      <Image
        source={LUDO_BOARD_IMG}
        resizeMode="contain"
        style={{
          position: 'absolute',
          left: 72 * s,
          top: 374 * sy,
          width: 576 * s,
          height: 174 * sy,
          zIndex: 2,
        }}
      />

      {/* 4 Glossy 3D Ludo Pawns */}
      <Image
        source={PAWN_GREEN}
        resizeMode="contain"
        style={{
          position: 'absolute',
          left: 178 * s,
          top: 298 * sy,
          width: 72 * s,
          height: 82 * sy,
          zIndex: 3,
        }}
      />
      <Image
        source={PAWN_RED}
        resizeMode="contain"
        style={{
          position: 'absolute',
          left: 416 * s,
          top: 292 * sy,
          width: 68 * s,
          height: 78 * sy,
          zIndex: 3,
        }}
      />
      <Image
        source={PAWN_BLUE}
        resizeMode="contain"
        style={{
          position: 'absolute',
          left: 196 * s,
          top: 372 * sy,
          width: 82 * s,
          height: 94 * sy,
          zIndex: 6,
        }}
      />
      <Image
        source={PAWN_YELLOW}
        resizeMode="contain"
        style={{
          position: 'absolute',
          left: 468 * s,
          top: 368 * sy,
          width: 82 * s,
          height: 94 * sy,
          zIndex: 6,
        }}
      />

      {/* Large 3D White & Red Dice */}
      <View
        style={{
          position: 'absolute',
          left: 236 * s,
          top: 294 * sy,
          width: 120 * s,
          height: 120 * sy,
          zIndex: 5,
        }}
      >
        <PulseItem maxScale={1.04} duration={1800} pauseMs={800}>
          <Svg width={120 * s} height={120 * s} viewBox="0 0 120 120">
            <Defs>
              <LinearGradient id="whiteDieGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FFFFFF" />
                <Stop offset="100%" stopColor="#CBD5E1" />
              </LinearGradient>
            </Defs>
            <Polygon
              points="18,32 76,12 106,42 48,62"
              fill="#FFFFFF"
              stroke="#94A3B8"
              strokeWidth="2"
            />
            <Polygon
              points="18,32 48,62 48,108 18,78"
              fill="url(#whiteDieGrad)"
              stroke="#94A3B8"
              strokeWidth="2"
            />
            <Polygon
              points="48,62 106,42 106,88 48,108"
              fill="#E2E8F0"
              stroke="#94A3B8"
              strokeWidth="2"
            />
            <Circle cx="62" cy="36" r="5" fill="#0F172A" />
            <Circle cx="44" cy="38" r="4.5" fill="#0F172A" />
            <Circle cx="80" cy="34" r="4.5" fill="#0F172A" />
            <Circle cx="62" cy="76" r="5" fill="#0F172A" />
            <Circle cx="90" cy="64" r="5" fill="#0F172A" />
            <Circle cx="76" cy="70" r="5" fill="#0F172A" />
            <Circle cx="62" cy="92" r="5" fill="#0F172A" />
            <Circle cx="90" cy="80" r="5" fill="#0F172A" />
          </Svg>
        </PulseItem>
      </View>

      <View
        style={{
          position: 'absolute',
          left: 330 * s,
          top: 320 * sy,
          width: 136 * s,
          height: 136 * sy,
          zIndex: 7,
        }}
      >
        <PulseItem maxScale={1.05} duration={1800} pauseMs={1000}>
          <Svg width={136 * s} height={136 * s} viewBox="0 0 136 136">
            <Defs>
              <LinearGradient id="redDieTop" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FF5252" />
                <Stop offset="100%" stopColor="#DC2626" />
              </LinearGradient>
              <LinearGradient id="redDieSide" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#DC2626" />
                <Stop offset="100%" stopColor="#7F1D1D" />
              </LinearGradient>
            </Defs>
            <Polygon
              points="14,44 74,14 122,42 62,72"
              fill="url(#redDieTop)"
              stroke="#FCA5A5"
              strokeWidth="2"
            />
            <Polygon
              points="14,44 62,72 62,124 14,96"
              fill="url(#redDieSide)"
              stroke="#991B1B"
              strokeWidth="2"
            />
            <Polygon
              points="62,72 122,42 122,94 62,124"
              fill="#B91C1C"
              stroke="#991B1B"
              strokeWidth="2"
            />
            {/* Top pips */}
            <Circle cx="68" cy="42" r="5" fill="#FFF" />
            <Circle cx="46" cy="42" r="4.5" fill="#FFF" />
            <Circle cx="90" cy="42" r="4.5" fill="#FFF" />
            {/* Front-left 6 pips */}
            <Circle cx="26" cy="64" r="4.8" fill="#FFF" />
            <Circle cx="26" cy="84" r="4.8" fill="#FFF" />
            <Circle cx="38" cy="72" r="4.8" fill="#FFF" />
            <Circle cx="38" cy="92" r="4.8" fill="#FFF" />
            <Circle cx="50" cy="80" r="4.8" fill="#FFF" />
            <Circle cx="50" cy="100" r="4.8" fill="#FFF" />
            {/* Front-right 5 pips */}
            <Circle cx="76" cy="80" r="4.8" fill="#FFF" />
            <Circle cx="108" cy="64" r="4.8" fill="#FFF" />
            <Circle cx="92" cy="82" r="4.8" fill="#FFF" />
            <Circle cx="76" cy="104" r="4.8" fill="#FFF" />
            <Circle cx="108" cy="88" r="4.8" fill="#FFF" />
          </Svg>
        </PulseItem>
      </View>
    </View>
  );
}
