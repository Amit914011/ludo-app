import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useReducedMotion } from './HomeAnimations';

/* ================= PAWN ================= */
const PAWN_COLORS: Record<string, [string, string, string]> = {
  blue: ['#8FD3FF', '#1E7BE0', '#0B4090'],
  red: ['#FF9A9A', '#E12B2B', '#8E1010'],
  green: ['#9BF08F', '#32B63A', '#16701C'],
  yellow: ['#FFF08A', '#FFC400', '#C48A00'],
};

export const Pawn = ({ color, width, height }: { color: keyof typeof PAWN_COLORS; width: number; height: number }) => {
  const [l, m, d] = PAWN_COLORS[color];
  const id = `pawn_${color}`;
  return (
    <Svg width={width} height={height} viewBox="0 0 100 160">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={d} />
          <Stop offset="0.35" stopColor={l} />
          <Stop offset="0.7" stopColor={m} />
          <Stop offset="1" stopColor={d} />
        </LinearGradient>
      </Defs>
      <Ellipse cx="50" cy="146" rx="46" ry="12" fill="#000" opacity={0.25} />
      <Ellipse cx="50" cy="136" rx="46" ry="16" fill={`url(#${id})`} />
      <Path d="M38 62 C38 88 22 108 14 134 C30 148 70 148 86 134 C78 108 62 88 62 62 Z" fill={`url(#${id})`} />
      <Ellipse cx="50" cy="62" rx="20" ry="7" fill={`url(#${id})`} />
      <Circle cx="50" cy="34" r="29" fill={`url(#${id})`} />
      <Ellipse cx="40" cy="22" rx="10" ry="6" fill="#FFF" opacity={0.55} />
    </Svg>
  );
};

/* ================= DICE ================= */
export const Dice = ({ size }: { size: number }) => {
  const dots = [
    [30, 24], [70, 24],
    [30, 50], [70, 50],
    [30, 76], [70, 76],
  ];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="diceG" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#D5D9E4" />
        </LinearGradient>
      </Defs>
      <Rect x="6" y="6" width="88" height="88" rx="18" fill="url(#diceG)" stroke="#B9BFCE" strokeWidth="3" />
      {dots.map((p, i) => (
        <Circle key={i} cx={p[0]} cy={p[1]} r="8" fill="#1A1A1A" />
      ))}
    </Svg>
  );
};

/* ================= BOARD (perspective) ================= */
const pt = (u: number, v: number) => {
  const y = 20 + 130 * v;
  const left = 50 - 50 * v;
  const right = 250 + 50 * v;
  return `${left + (right - left) * u},${y}`;
};
const quad = (u1: number, v1: number, u2: number, v2: number) =>
  [pt(u1, v1), pt(u2, v1), pt(u2, v2), pt(u1, v2)].join(' ');

export const Board = ({ width, height }: { width: number; height: number }) => {
  const quadrants: [number, number, string][] = [
    [0, 0, '#E53030'],
    [0.6, 0, '#3DB544'],
    [0, 0.6, '#2D86EA'],
    [0.6, 0.6, '#FFC400'],
  ];
  return (
    <Svg width={width} height={height} viewBox="0 0 300 175">
      <Polygon points={quad(0, 0, 1, 1)} fill="#000" opacity={0.25} transform="translate(0,8)" />
      <Polygon points={quad(-0.02, -0.04, 1.02, 1.04)} fill="#1A5FC4" />
      <Polygon points={quad(0, 0, 1, 1)} fill="#FFFFFF" stroke="#C7D0E4" strokeWidth="1.5" />
      {quadrants.map(([u, v, c], i) => (
        <G key={i}>
          <Polygon points={quad(u, v, u + 0.4, v + 0.4)} fill={c} />
          <Polygon points={quad(u + 0.06, v + 0.06, u + 0.34, v + 0.34)} fill="#FFFFFF" />
          {[[0.12, 0.12], [0.23, 0.12], [0.12, 0.23], [0.23, 0.23]].map((o, k) => {
            const c1 = pt(u + o[0], v + o[1]).split(',');
            return <Circle key={k} cx={Number(c1[0])} cy={Number(c1[1])} r="4.5" fill={c} />;
          })}
        </G>
      ))}
      {/* cross lane lines */}
      {[0.4, 0.467, 0.533, 0.6].map((u, i) => (
        <G key={i}>
          <Polygon
            points={[pt(u, 0), pt(u, 0.4)].join(' ')}
            fill="none"
            stroke="#B8C3DA"
            strokeWidth="1"
          />
          <Polygon points={[pt(u, 0.6), pt(u, 1)].join(' ')} fill="none" stroke="#B8C3DA" strokeWidth="1" />
          <Polygon points={[pt(0, u), pt(0.4, u)].join(' ')} fill="none" stroke="#B8C3DA" strokeWidth="1" />
          <Polygon points={[pt(0.6, u), pt(1, u)].join(' ')} fill="none" stroke="#B8C3DA" strokeWidth="1" />
        </G>
      ))}
      <Polygon points={quad(0.4, 0.4, 0.6, 0.6)} fill="#FFD84A" stroke="#E0A800" strokeWidth="1.5" />
    </Svg>
  );
};

/* ================= CROWN ================= */
export const Crown = ({ width, height }: { width: number; height: number }) => (
  <Svg width={width} height={height} viewBox="0 0 140 110">
    <Defs>
      <LinearGradient id="crownG" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFF08A" />
        <Stop offset="0.5" stopColor="#FFC400" />
        <Stop offset="1" stopColor="#C98700" />
      </LinearGradient>
    </Defs>
    <Path
      d="M10 90 L16 30 L44 58 L70 12 L96 58 L124 30 L130 90 Z"
      fill="url(#crownG)"
      stroke="#9A6200"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <Rect x="8" y="86" width="124" height="18" rx="8" fill="url(#crownG)" stroke="#9A6200" strokeWidth="3" />
    <Circle cx="16" cy="26" r="9" fill="#FFE766" stroke="#9A6200" strokeWidth="2" />
    <Circle cx="70" cy="10" r="10" fill="#FFE766" stroke="#9A6200" strokeWidth="2" />
    <Circle cx="124" cy="26" r="9" fill="#FFE766" stroke="#9A6200" strokeWidth="2" />
    <Circle cx="70" cy="62" r="9" fill="#E53030" stroke="#7A1010" strokeWidth="2" />
    <Circle cx="38" cy="72" r="6" fill="#2D86EA" />
    <Circle cx="102" cy="72" r="6" fill="#3DB544" />
  </Svg>
);

/* ================= COIN / GEM ================= */
export const Coin = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Defs>
      <RadialGradient id="coinG" cx="0.4" cy="0.35" r="0.8">
        <Stop offset="0" stopColor="#FFF4A0" />
        <Stop offset="0.6" stopColor="#FFC400" />
        <Stop offset="1" stopColor="#C98700" />
      </RadialGradient>
    </Defs>
    <Circle cx="50" cy="50" r="46" fill="url(#coinG)" stroke="#9A6200" strokeWidth="4" />
    <Circle cx="50" cy="50" r="32" fill="none" stroke="#B87400" strokeWidth="4" />
    <SvgText x="50" y="64" fontSize="40" fontWeight="bold" fill="#B87400" textAnchor="middle">
      $
    </SvgText>
  </Svg>
);

export const CoinStack = ({ width, height }: { width: number; height: number }) => (
  <Svg width={width} height={height} viewBox="0 0 160 60">
    {[[20, 36], [58, 40], [96, 36], [130, 38], [40, 22], [78, 20], [112, 22]].map((p, i) => (
      <G key={i}>
        <Ellipse cx={p[0]} cy={p[1] + 6} rx="24" ry="10" fill="#B87400" />
        <Ellipse cx={p[0]} cy={p[1]} rx="24" ry="10" fill="#FFC400" stroke="#9A6200" strokeWidth="2" />
        <Ellipse cx={p[0]} cy={p[1]} rx="15" ry="5.5" fill="none" stroke="#E0A000" strokeWidth="2" />
      </G>
    ))}
  </Svg>
);

export const Gem = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Defs>
      <LinearGradient id="gemG" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#CFF3FF" />
        <Stop offset="0.5" stopColor="#3DB8F5" />
        <Stop offset="1" stopColor="#0B6FC8" />
      </LinearGradient>
    </Defs>
    <Polygon points="20,30 80,30 96,48 50,92 4,48" fill="url(#gemG)" stroke="#0A4F94" strokeWidth="3" strokeLinejoin="round" />
    <Polygon points="20,30 40,48 50,30" fill="#FFFFFF" opacity={0.6} />
    <Polygon points="40,48 50,92 4,48" fill="#0B6FC8" opacity={0.4} />
  </Svg>
);

/* ================= AVATAR / FLAG ================= */
export const Avatar = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Rect width="100" height="100" fill="#4FB0E6" />
    <Path d="M10 100 C14 76 30 70 50 70 C70 70 86 76 90 100 Z" fill="#E8EEF7" />
    <Rect x="42" y="58" width="16" height="16" fill="#F2B98F" />
    <Ellipse cx="50" cy="44" rx="22" ry="25" fill="#F7C9A3" />
    <Path d="M26 40 C22 14 46 10 58 14 C76 16 80 30 74 42 C70 30 60 26 46 28 C36 28 30 32 26 40 Z" fill="#7A3F1D" />
    <Circle cx="41" cy="46" r="8" fill="none" stroke="#222" strokeWidth="3" />
    <Circle cx="59" cy="46" r="8" fill="none" stroke="#222" strokeWidth="3" />
    <Line x1="49" y1="46" x2="51" y2="46" stroke="#222" strokeWidth="3" />
    <Circle cx="41" cy="46" r="2.5" fill="#222" />
    <Circle cx="59" cy="46" r="2.5" fill="#222" />
    <Path d="M42 60 Q50 66 58 60" stroke="#A34B3A" strokeWidth="3" fill="none" strokeLinecap="round" />
  </Svg>
);

export const Flag = ({ width, height }: { width: number; height: number }) => (
  <Svg width={width} height={height} viewBox="0 0 60 40">
    <Rect width="60" height="20" fill="#E70011" />
    <Rect y="20" width="60" height="20" fill="#FFFFFF" />
    <Rect width="60" height="40" fill="none" stroke="#FFFFFF" strokeWidth="2" />
  </Svg>
);

/* ================= MODE ICONS ================= */
export const PhoneVsIcon = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Rect x="24" y="4" width="52" height="92" rx="9" fill="#FFC400" stroke="#B87400" strokeWidth="3" />
    <Rect x="31" y="14" width="38" height="66" rx="4" fill="#0E3F8F" />
    <SvgText x="50" y="55" fontSize="26" fontWeight="bold" fill="#FFD84A" textAnchor="middle">
      VS
    </SvgText>
    <Circle cx="50" cy="88" r="4" fill="#B87400" />
  </Svg>
);

export const KidsIcon = ({ size }: { size: number }) => (
  <Svg width={size * 1.6} height={size} viewBox="0 0 160 100">
    <G fill="#FFC400">
      <Circle cx="38" cy="30" r="14" />
      <Path d="M18 90 C14 60 26 46 40 46 C54 46 60 56 62 70 L76 76 L74 90 Z" />
      <Circle cx="122" cy="30" r="14" />
      <Path d="M142 90 C146 60 134 46 120 46 C106 46 100 56 98 70 L84 76 L86 90 Z" />
      <Polygon points="80,72 92,82 80,92 68,82" />
    </G>
  </Svg>
);

const MiniPhone = ({ x }: { x: number }) => (
  <G>
    <Rect x={x} y="22" width="30" height="56" rx="6" fill="#FFC400" stroke="#B87400" strokeWidth="2" />
    <Rect x={x + 5} y="29" width="20" height="38" rx="3" fill="#0E3F8F" />
  </G>
);

export const OnlineIcon = ({ size }: { size: number }) => (
  <Svg width={size * 1.9} height={size} viewBox="0 0 190 100">
    <MiniPhone x={10} />
    <MiniPhone x={150} />
    {[44, 56, 68, 122, 134, 146].map((x, i) => (
      <Circle key={i} cx={x} cy="50" r="3" fill="#FFC400" opacity={0.8} />
    ))}
    <Circle cx="95" cy="50" r="28" fill="#2D86EA" stroke="#FFC400" strokeWidth="3" />
    <Path d="M80 40 C90 34 96 42 92 50 C88 58 94 66 102 64 C108 60 112 52 108 44 C104 36 98 34 90 36 Z" fill="#3DB544" />
    <Path d="M80 56 C84 54 88 58 86 62 C82 62 80 60 80 56 Z" fill="#3DB544" />
  </Svg>
);

const heart = 'M0 -6 C-12 -22 -26 -4 0 16 C26 -4 12 -22 0 -6 Z';
export const FriendsHeartIcon = ({ size }: { size: number }) => (
  <Svg width={size * 1.9} height={size} viewBox="0 0 190 100">
    <MiniPhone x={10} />
    <MiniPhone x={150} />
    {[44, 56, 68, 122, 134, 146].map((x, i) => (
      <Circle key={i} cx={x} cy="50" r="3" fill="#FFC400" opacity={0.8} />
    ))}
    <G transform="translate(80,52)">
      <Path d={heart} fill="#E53030" stroke="#8E1010" strokeWidth="2" />
    </G>
    <G transform="translate(110,52)">
      <Path d={heart} fill="#E53030" stroke="#8E1010" strokeWidth="2" />
    </G>
  </Svg>
);

/* ================= BOTTOM ICONS ================= */
export const TrophyIcon = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Path d="M38 22 L44 8 L50 18 L56 8 L62 22 Z" fill="#FFC400" stroke="#9A6200" strokeWidth="2" />
    <Rect x="38" y="24" width="24" height="46" fill="#FFC400" stroke="#9A6200" strokeWidth="2" />
    <Rect x="10" y="40" width="28" height="30" fill="#FFB000" stroke="#9A6200" strokeWidth="2" />
    <Rect x="62" y="48" width="28" height="22" fill="#FFB000" stroke="#9A6200" strokeWidth="2" />
    <Rect x="8" y="70" width="84" height="12" fill="#FFC400" stroke="#9A6200" strokeWidth="2" />
    <SvgText x="24" y="63" fontSize="20" fontWeight="bold" fill="#0E3F8F" textAnchor="middle">2</SvgText>
    <SvgText x="50" y="55" fontSize="24" fontWeight="bold" fill="#0E3F8F" textAnchor="middle">1</SvgText>
    <SvgText x="76" y="65" fontSize="18" fontWeight="bold" fill="#0E3F8F" textAnchor="middle">3</SvgText>
  </Svg>
);

const Gear = ({ cx, cy, r }: { cx: number; cy: number; r: number }) => (
  <G>
    <Circle cx={cx} cy={cy} r={r} fill="none" stroke="#FFB000" strokeWidth={r * 0.55} strokeDasharray={`${r * 0.38} ${r * 0.4}`} />
    <Circle cx={cx} cy={cy} r={r * 0.82} fill="#FFC400" stroke="#9A6200" strokeWidth="2" />
    <Circle cx={cx} cy={cy} r={r * 0.36} fill="#0E3F8F" />
  </G>
);
export const GearIcon = ({ size }: { size: number }) => {
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(0);
      return;
    }

    const anim = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 12000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    anim.start();

    return () => anim.stop();
  }, [reducedMotion, progress]);

  // 2:3 revolution ratio matches r=26 vs r=18 (~1.444) while ending on exact
  // 360-degree multiples so the continuous loop never jumps at reset.
  const largeRotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '720deg'],
  });
  const smallRotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-1080deg'],
  });

  const k = size / 100;

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 3 * k,
          top: 27 * k,
          width: 70 * k,
          height: 70 * k,
          transform: [{ rotate: largeRotate }],
        }}
      >
        <Svg width={70 * k} height={70 * k} viewBox="0 0 70 70">
          <Gear cx={35} cy={35} r={26} />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 47 * k,
          top: 7 * k,
          width: 50 * k,
          height: 50 * k,
          transform: [{ rotate: smallRotate }],
        }}
      >
        <Svg width={50 * k} height={50 * k} viewBox="0 0 50 50">
          <Gear cx={25} cy={25} r={18} />
        </Svg>
      </Animated.View>
    </View>
  );
};

export const SnakeLadderIcon = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Line x1="58" y1="10" x2="76" y2="56" stroke="#E8EEF7" strokeWidth="5" />
    <Line x1="76" y1="6" x2="94" y2="52" stroke="#E8EEF7" strokeWidth="5" />
    {[18, 30, 42].map((y, i) => (
      <Line key={i} x1={62 + i * 4} y1={y} x2={80 + i * 4} y2={y - 4} stroke="#E8EEF7" strokeWidth="4" />
    ))}
    <Path d="M14 80 C4 60 30 60 28 44 C26 28 46 30 40 18" stroke="#3DB544" strokeWidth="12" fill="none" strokeLinecap="round" />
    <Circle cx="40" cy="16" r="10" fill="#3DB544" />
    <Circle cx="43" cy="13" r="3" fill="#FFF" />
    <Circle cx="44" cy="13" r="1.5" fill="#000" />
    <Rect x="52" y="52" width="40" height="40" rx="10" fill="#E53030" stroke="#8E1010" strokeWidth="3" />
    {[[62, 62], [82, 62], [72, 72], [62, 82], [82, 82]].map((p, i) => (
      <Circle key={i} cx={p[0]} cy={p[1]} r="4" fill="#FFF" />
    ))}
  </Svg>
);

/* ================= SIDE ICONS ================= */
export const FriendsIcon = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <G fill="#FFFFFF">
      <Circle cx="50" cy="28" r="14" />
      <Path d="M24 80 C24 52 36 46 50 46 C64 46 76 52 76 80 Z" />
      <Circle cx="20" cy="36" r="10" />
      <Path d="M2 78 C2 56 10 50 20 50 C26 50 28 52 28 52 C20 60 18 68 20 78 Z" />
      <Circle cx="80" cy="36" r="10" />
      <Path d="M98 78 C98 56 90 50 80 50 C74 50 72 52 72 52 C80 60 82 68 80 78 Z" />
    </G>
  </Svg>
);

export const ExitIcon = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Path d="M50 14 L86 14 L86 86 L50 86" fill="none" stroke="#FFC400" strokeWidth="9" strokeLinejoin="round" />
    <Path d="M10 50 L48 50 M30 30 L10 50 L30 70" fill="none" stroke="#FFC400" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const PhoneThumb = ({ width, height }: { width: number; height: number }) => (
  <Svg width={width} height={height} viewBox="0 0 60 100">
    <Rect x="2" y="2" width="56" height="96" rx="8" fill="#0B1E44" stroke="#8FB4E8" strokeWidth="3" />
    <Rect x="8" y="10" width="44" height="80" rx="3" fill="#3DB544" />
    <Rect x="8" y="10" width="44" height="30" rx="3" fill="#2D86EA" />
    <Rect x="8" y="40" width="22" height="26" fill="#E53030" />
    <Rect x="30" y="40" width="22" height="26" fill="#FFC400" />
  </Svg>
);

/* ================= VIDEO / SPIN ================= */
export const PlayButton = ({ width, height }: { width: number; height: number }) => (
  <Svg width={width} height={height} viewBox="0 0 100 80">
    <Rect x="4" y="6" width="92" height="68" rx="20" fill="#E53030" stroke="#FFC400" strokeWidth="5" />
    <Polygon points="40,22 40,58 70,40" fill="#FFFFFF" />
  </Svg>
);

const sector = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} Z`;
};

export const SpinWheel = ({ size }: { size: number }) => {
  const cols = ['#E53030', '#FFC400', '#2D86EA', '#3DB544', '#E53030', '#FFC400', '#2D86EA', '#3DB544'];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="50" r="48" fill="#FFC400" stroke="#9A6200" strokeWidth="3" />
      {cols.map((c, i) => (
        <Path key={i} d={sector(50, 50, 38, i * 45, (i + 1) * 45)} fill={c} stroke="#FFF" strokeWidth="1.5" />
      ))}
      <Circle cx="50" cy="50" r="15" fill="#FFC400" stroke="#9A6200" strokeWidth="3" />
      <SvgText x="50" y="54" fontSize="11" fontWeight="bold" fill="#8E3A00" textAnchor="middle">
        SPIN
      </SvgText>
    </Svg>
  );
};