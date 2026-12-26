import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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

import {
  FloatingItem,
  PressableBounce,
  useReducedMotion,
} from '../components/HomeAnimations';
import { Crown, Pawn, TrophyIcon } from '../components/LudoArt';
import { GameMode, PColor } from '../game/gameLogic';
import { getMatchPerformanceRating } from '../game/matchResults';

const BACKGROUND = require('../assets/background.png');

/* =====================================================================
   CONSTANTS
===================================================================== */
const GOLD = '#FFC21A';
const GOLD_DARK = '#D98E00';
const GOLD_LIGHT = '#FFE9A6';
const IVORY = '#FFF8E7';

const COLOR_STYLES: Record<PColor, { main: string; light: string; label: string }> = {
  red: { main: '#E0262B', light: '#FF8A8A', label: 'Red' },
  green: { main: '#12A34A', light: '#6BE394', label: 'Green' },
  yellow: { main: '#F8D31C', light: '#FFF58A', label: 'Yellow' },
  blue: { main: '#1E9FF0', light: '#8ED6FF', label: 'Blue' },
};

const RANK_BADGE_COLORS = [
  { bg: '#FFC21A', border: '#FFF0A8', text: '#102D61', medal: '👑' }, // 1st
  { bg: '#D8E2F0', border: '#FFFFFF', text: '#162848', medal: '🥈' }, // 2nd
  { bg: '#DF9358', border: '#FFD0A8', text: '#241206', medal: '🥉' }, // 3rd
  { bg: '#3E5E96', border: '#7D9CD1', text: '#FFFFFF', medal: '✦' }, // 4th
];

// podium step looks: 1st gold, 2nd silver, 3rd bronze
const PODIUM = [
  { light: '#FFF3B8', main: '#FFC21A', dark: '#A87000', text: '#4A2E00', h: 108 },
  { light: '#FFFFFF', main: '#C9D1DE', dark: '#69748C', text: '#26303F', h: 80 },
  { light: '#FFD9B5', main: '#D68A4A', dark: '#7E4318', text: '#3F1E06', h: 62 },
] as const;

const pct = (n: number) => `${n}%` as `${number}%`;

/* ---------- deterministic particle data (no Math.random) ---------- */
const BURSTS = [
  { left: 16, top: 12, delay: 0 },
  { left: 84, top: 16, delay: 420 },
  { left: 50, top: 7, delay: 900 },
  { left: 12, top: 34, delay: 1300 },
  { left: 88, top: 38, delay: 1700 },
] as const;

const DUST = Array.from({ length: 14 }, (_, i) => ({
  left: 4 + ((i * 53) % 92),
  delay: (i * 230) % 2200,
  duration: 3600 + ((i * 131) % 1800),
  size: 3 + (i % 3) * 1.6,
  sway: 10 + ((i * 5) % 16),
}));

const FOIL = Array.from({ length: 18 }, (_, i) => ({
  left: 3 + ((i * 37) % 94),
  delay: (i * 211) % 1900,
  duration: 3400 + ((i * 173) % 1500),
  w: 6 + (i % 3) * 2,
  h: 11 + (i % 2) * 5,
  sway: (i % 2 ? 1 : -1) * (12 + ((i * 7) % 16)),
}));

const SPARKLES = [
  { left: 20, top: 14, delay: 0, size: 18 },
  { left: 80, top: 12, delay: 380, size: 16 },
  { left: 8, top: 30, delay: 760, size: 14 },
  { left: 92, top: 28, delay: 250, size: 15 },
  { left: 36, top: 8, delay: 560, size: 13 },
  { left: 64, top: 24, delay: 900, size: 14 },
  { left: 28, top: 44, delay: 1100, size: 12 },
  { left: 74, top: 46, delay: 640, size: 13 },
] as const;

/* =====================================================================
   TYPES
===================================================================== */
export type WinnerRankingEntry = {
  color: PColor;
  name: string;
  isWinner: boolean;
  isHuman?: boolean;
};

export type WinnerScreenProps = {
  mode: GameMode;
  rankings: WinnerRankingEntry[];
  onPlayAgain: () => void;
  onHome: () => void;
  onlineRewards?: {
    coins?: number;
    xp?: number;
    refunded?: boolean;
  } | null;
};

/* =====================================================================
   BACKDROP: spotlight cone, vignette, rotating light rays
===================================================================== */
function Backdrop({
  W,
  H,
  reducedMotion,
}: {
  W: number;
  H: number;
  reducedMotion: boolean;
}) {
  const fade = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0);
    const intro = Animated.timing(fade, {
      toValue: 1,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    const rot = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 24000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const pls = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    intro.start();
    rot.start();
    pls.start();
    return () => {
      intro.stop();
      rot.stop();
      pls.stop();
    };
  }, [reducedMotion, fade, spin, pulse]);

  const raysSize = Math.max(W, H) * 1.05;
  const rc = raysSize / 2;
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const half = 0.07;
    const p = (ang: number) =>
      `${(rc + rc * Math.cos(ang)).toFixed(1)},${(rc + rc * Math.sin(ang)).toFixed(1)}`;
    return `${rc},${rc} ${p(a - half)} ${p(a + half)}`;
  });
  const heroY = Math.min(190, H * 0.24);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* soft royal glow behind everything */}
      <Svg width={W} height={H} style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="ws_vig" cx="50%" cy="30%" r="80%">
            <Stop offset="0" stopColor="#0B3F9E" stopOpacity="0.55" />
            <Stop offset="0.55" stopColor="#031A52" stopOpacity="0.2" />
            <Stop offset="1" stopColor="#000000" stopOpacity="0.8" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} fill="url(#ws_vig)" />
      </Svg>

      {/* spotlight cone from the top */}
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: W,
          height: H * 0.7,
          opacity: Animated.multiply(
            fade,
            pulse.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }),
          ),
        }}
      >
        <Svg width={W} height={H * 0.7}>
          <Defs>
            <LinearGradient id="ws_cone" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={GOLD_LIGHT} stopOpacity="0.5" />
              <Stop offset="0.6" stopColor={GOLD} stopOpacity="0.12" />
              <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Polygon
            points={`${W / 2 - 22},0 ${W / 2 + 22},0 ${W * 0.97},${H * 0.7} ${W * 0.03},${H * 0.7}`}
            fill="url(#ws_cone)"
          />
        </Svg>
      </Animated.View>

      {/* rotating golden rays centred on the crown */}
      {!reducedMotion && (
        <Animated.View
          style={{
            position: 'absolute',
            left: W / 2 - rc,
            top: heroY - rc,
            width: raysSize,
            height: raysSize,
            opacity: Animated.multiply(fade, 0.9),
            transform: [
              {
                rotate: spin.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '360deg'],
                }),
              },
            ],
          }}
        >
          <Svg width={raysSize} height={raysSize}>
            <Defs>
              <RadialGradient
                id="ws_ray"
                cx={rc}
                cy={rc}
                r={rc}
                gradientUnits="userSpaceOnUse"
              >
                <Stop offset="0" stopColor={GOLD_LIGHT} stopOpacity="0.5" />
                <Stop offset="0.55" stopColor={GOLD} stopOpacity="0.14" />
                <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            {rays.map((pts, i) => (
              <Polygon key={i} points={pts} fill="url(#ws_ray)" />
            ))}
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

/* =====================================================================
   PARTICLES
===================================================================== */
function GoldBurst({
  left,
  top,
  delay,
  color,
  radius,
  reducedMotion,
}: {
  left: number;
  top: number;
  delay: number;
  color: string;
  radius: number;
  reducedMotion: boolean;
}) {
  const burst = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      burst.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(burst, {
          toValue: 1,
          duration: 1400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(burst, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(900),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [reducedMotion, delay, burst]);

  if (reducedMotion) {
    return null;
  }

  return (
    <View pointerEvents="none" style={[styles.origin, { left: pct(left), top: pct(top) }]}>
      <Animated.View
        style={[
          styles.burstRing,
          {
            borderColor: color,
            opacity: burst.interpolate({
              inputRange: [0, 0.15, 0.8, 1],
              outputRange: [0, 0.8, 0.15, 0],
            }),
            transform: [
              { scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.2, 2.1] }) },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.burstCore,
          {
            backgroundColor: color,
            opacity: burst.interpolate({ inputRange: [0, 0.1, 0.4], outputRange: [0, 1, 0] }),
            transform: [
              { scale: burst.interpolate({ inputRange: [0, 0.4], outputRange: [0.4, 2.4] }) },
            ],
          },
        ]}
      />
      {Array.from({ length: 10 }, (_, i) => (
        <Animated.View
          key={i}
          style={[
            styles.streak,
            {
              backgroundColor: i % 2 ? '#FFFFFF' : color,
              opacity: burst.interpolate({
                inputRange: [0, 0.12, 0.7, 1],
                outputRange: [0, 1, 0.55, 0],
              }),
              transform: [
                { rotate: `${i * 36}deg` },
                {
                  translateY: burst.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-radius * 0.2, -radius],
                  }),
                },
                {
                  scaleY: burst.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [0.4, 1.15, 0.2],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

function GoldDust({
  left,
  delay,
  duration,
  size,
  sway,
  H,
  reducedMotion,
}: {
  left: number;
  delay: number;
  duration: number;
  size: number;
  sway: number;
  H: number;
  reducedMotion: boolean;
}) {
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      rise.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(rise, {
          toValue: 1,
          duration,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(rise, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [reducedMotion, delay, duration, rise]);

  if (reducedMotion) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: pct(left),
        top: H * 0.96,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: GOLD_LIGHT,
        opacity: rise.interpolate({
          inputRange: [0, 0.12, 0.8, 1],
          outputRange: [0, 0.95, 0.5, 0],
        }),
        transform: [
          {
            translateY: rise.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -H * 0.9],
            }),
          },
          {
            translateX: rise.interpolate({
              inputRange: [0, 0.25, 0.5, 0.75, 1],
              outputRange: [0, sway, 0, -sway, 0],
            }),
          },
        ],
      }}
    />
  );
}

function FoilPiece({
  left,
  delay,
  duration,
  w,
  h,
  sway,
  color,
  H,
  reducedMotion,
}: {
  left: number;
  delay: number;
  duration: number;
  w: number;
  h: number;
  sway: number;
  color: string;
  H: number;
  reducedMotion: boolean;
}) {
  const fall = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      fall.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(fall, {
          toValue: 1,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(fall, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [reducedMotion, delay, duration, fall]);

  if (reducedMotion) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: pct(left),
        width: w,
        height: h,
        borderRadius: 1.5,
        backgroundColor: color,
        opacity: fall.interpolate({
          inputRange: [0, 0.06, 0.88, 1],
          outputRange: [0, 1, 0.8, 0],
        }),
        transform: [
          { perspective: 420 },
          {
            translateY: fall.interpolate({
              inputRange: [0, 1],
              outputRange: [-24, H + 10],
            }),
          },
          {
            translateX: fall.interpolate({
              inputRange: [0, 0.25, 0.5, 0.75, 1],
              outputRange: [0, sway, 0, -sway, 0],
            }),
          },
          {
            rotateX: fall.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '1080deg'],
            }),
          },
          {
            rotateZ: fall.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '240deg'],
            }),
          },
        ],
      }}
    />
  );
}

function Sparkle({
  left,
  top,
  delay,
  size,
  reducedMotion,
}: {
  left: number;
  top: number;
  delay: number;
  size: number;
  reducedMotion: boolean;
}) {
  const twinkle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      twinkle.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(twinkle, {
          toValue: 1,
          duration: 560,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(twinkle, {
          toValue: 0,
          duration: 560,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.delay(360),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [reducedMotion, delay, twinkle]);

  if (reducedMotion) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: pct(left),
        top: pct(top),
        width: size,
        height: size,
        marginLeft: -size / 2,
        marginTop: -size / 2,
        opacity: twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.1, 1] }),
        transform: [
          { scale: twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.3] }) },
          {
            rotate: twinkle.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }),
          },
        ],
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 20 20">
        <Path
          d="M10 0 L12.2 7.8 L20 10 L12.2 12.2 L10 20 L7.8 12.2 L0 10 L7.8 7.8 Z"
          fill={GOLD_LIGHT}
        />
      </Svg>
    </Animated.View>
  );
}

/* =====================================================================
   HERO: crown, letter-by-letter title
===================================================================== */
function TitleLetters({
  text,
  fontSize,
  reducedMotion,
}: {
  text: string;
  fontSize: number;
  reducedMotion: boolean;
}) {
  const letters = useRef(
    Array.from({ length: text.length }, () => new Animated.Value(reducedMotion ? 1 : 0)),
  ).current;

  useEffect(() => {
    if (reducedMotion) {
      letters.forEach(l => l.setValue(1));
      return;
    }
    letters.forEach(l => l.setValue(0));
    const anim = Animated.stagger(
      55,
      letters.map(l =>
        Animated.spring(l, {
          toValue: 1,
          speed: 14,
          bounciness: 12,
          useNativeDriver: true,
        }),
      ),
    );
    const t = setTimeout(() => anim.start(), 450);
    return () => {
      clearTimeout(t);
      anim.stop();
    };
  }, [reducedMotion, letters]);

  return (
    <View style={styles.titleRow}>
      {text.split('').map((ch, i) =>
        ch === ' ' ? (
          <View key={i} style={{ width: fontSize * 0.35 }} />
        ) : (
          <Animated.Text
            key={i}
            style={[
              styles.victoryLetter,
              {
                fontSize,
                opacity: letters[i],
                transform: [
                  {
                    translateY: letters[i].interpolate({
                      inputRange: [0, 1],
                      outputRange: [28, 0],
                    }),
                  },
                  {
                    scale: letters[i].interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.3, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            {ch}
          </Animated.Text>
        ),
      )}
    </View>
  );
}

/* =====================================================================
   WINNER STARS: fly in from outside the screen, start BIG, then
   slam ("dham") into their spot and shrink to normal size
===================================================================== */
const STAR_SIZES = [26, 32, 40, 32, 26] as const;
const STAR_LIFT = [10, 3, 0, 3, 10] as const; // small arc, middle star highest
// where each star comes from, as a fraction of the screen (x, y)
const STAR_FROM = [
  [-1.0, -0.15],
  [-0.6, -0.8],
  [0, -0.95],
  [0.6, -0.8],
  [1.0, -0.15],
] as const;
const STAR_FILL_ORDER = [2, 1, 3, 0, 4]; // which slots get filled first

const STAR_PATH =
  'M10 0.5 L12.29 6.85 L19.04 7.06 L13.71 11.2 L15.58 17.69 L10 13.9 L4.42 17.69 L6.29 11.2 L0.96 7.06 L7.71 6.85 Z';

function StarShape({ size, filled }: { size: number; filled: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Defs>
        <LinearGradient id="ws_star" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF3B8" />
          <Stop offset="0.5" stopColor={GOLD} />
          <Stop offset="1" stopColor={GOLD_DARK} />
        </LinearGradient>
      </Defs>
      <Path
        d={STAR_PATH}
        fill={filled ? 'url(#ws_star)' : 'rgba(255,255,255,0.08)'}
        stroke={filled ? '#FFE48A' : '#4F72B3'}
        strokeWidth={filled ? 0.9 : 0.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function StarSlam({
  index,
  size,
  lift,
  W,
  H,
  fx,
  fy,
  delay,
  reducedMotion,
  onImpact,
}: {
  index: number;
  size: number;
  lift: number;
  W: number;
  H: number;
  fx: number; // which side it leans in from (-1 left ... +1 right)
  fy: number; // (-1 top ...)
  delay: number;
  reducedMotion: boolean;
  onImpact: () => void;
}) {
  // the star is drawn as wide as the whole phone screen, then scaled DOWN to its real size.
  // (drawing it big and shrinking keeps it perfectly sharp while it is huge)
  const BIG = W;
  const slot = size + 8;
  const holder = useRef<React.ComponentRef<typeof View> | null>(null);

  const fly = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const ox = useRef(new Animated.Value(0)).current; // start offset to the screen centre (x)
  const oy = useRef(new Animated.Value(0)).current; // start offset to the screen centre (y)

  useEffect(() => {
    if (reducedMotion) {
      fly.setValue(1);
      return;
    }
    fly.setValue(0);
    squash.setValue(0);
    ring.setValue(0);

    const running: {
      flight: Animated.CompositeAnimation | null;
      impact: Animated.CompositeAnimation | null;
    } = { flight: null, impact: null };

    const launch = (cx: number, cy: number) => {
      // distance from this star's final spot to the middle of the screen
      ox.setValue(W / 2 - cx + fx * W * 0.25);
      oy.setValue(H / 2 - cy + fy * H * 0.12);

      // slow while huge, very fast at the end = a real slam
      running.flight = Animated.timing(fly, {
        toValue: 1,
        duration: 560,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      });
      running.flight.start(({ finished }) => {
        if (!finished) {
          return;
        }
        onImpact(); // thud on the winner area
        running.impact = Animated.parallel([
          Animated.sequence([
            Animated.timing(squash, {
              toValue: 1,
              duration: 70,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.spring(squash, {
              toValue: 0,
              speed: 20,
              bounciness: 16,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(ring, {
            toValue: 1,
            duration: 560,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]);
        running.impact.start();
      });
    };

    const timer = setTimeout(() => {
      if (holder.current) {
        holder.current.measureInWindow(
          (x: number, y: number, w: number, h: number) => {
            if (w > 0 && h > 0) {
              launch(x + w / 2, y + h / 2);
            } else {
              launch(W / 2, H * 0.3);
            }
          },
        );
      } else {
        launch(W / 2, H * 0.3);
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      if (running.flight) running.flight.stop();
      if (running.impact) running.impact.stop();
    };
  }, [reducedMotion, delay, W, H, fx, fy, fly, squash, ring, ox, oy, onImpact]);

  const spin = index % 2 ? '-540deg' : '540deg';
  const endScale = size / BIG;

  return (
    <View
      ref={holder}
      collapsable={false}
      style={{
        width: slot,
        height: slot,
        marginTop: lift,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {!reducedMotion && (
        <>
          {/* shock ring + white flash at the moment of impact */}
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 2,
              borderColor: GOLD_LIGHT,
              opacity: ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }),
              transform: [
                { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.4] }) },
              ],
            }}
          />
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: size * 1.3,
              height: size * 1.3,
              borderRadius: size,
              backgroundColor: '#FFFFFF',
              opacity: ring.interpolate({
                inputRange: [0, 0.08, 0.35],
                outputRange: [0, 0.55, 0],
              }),
              transform: [
                { scale: ring.interpolate({ inputRange: [0, 0.35], outputRange: [0.4, 1.3] }) },
              ],
            }}
          />
        </>
      )}

      {/* the star: screen-sized at the start -> shrinks into its small spot */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (slot - BIG) / 2,
          top: (slot - BIG) / 2,
          width: BIG,
          height: BIG,
          opacity: fly.interpolate({
            inputRange: [0, 0.1, 0.6, 1],
            outputRange: [0, 0.6, 0.9, 1],
          }),
          transform: [
            {
              translateX: Animated.multiply(
                ox,
                fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              ),
            },
            {
              translateY: Animated.multiply(
                oy,
                fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              ),
            },
            {
              scale: Animated.multiply(
                fly.interpolate({ inputRange: [0, 1], outputRange: [1, endScale] }),
                squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] }),
              ),
            },
            { rotate: fly.interpolate({ inputRange: [0, 1], outputRange: [spin, '0deg'] }) },
          ],
        }}
      >
        <StarShape size={BIG} filled />
      </Animated.View>
    </View>
  );
}

function WinnerStars({
  filledCount,
  W,
  H,
  startDelay,
  reducedMotion,
  onImpact,
}: {
  filledCount: number;
  W: number;
  H: number;
  startDelay: number;
  reducedMotion: boolean;
  onImpact: () => void;
}) {
  const filledSlots = STAR_FILL_ORDER.slice(0, Math.max(0, Math.min(5, filledCount))).sort(
    (a, b) => a - b,
  );

  return (
    <View style={styles.slamStarsRow}>
      {STAR_SIZES.map((size, i) => {
        const order = filledSlots.indexOf(i);
        if (order < 0) {
          return (
            <View
              key={i}
              style={{
                width: size + 8,
                height: size + 8,
                marginTop: STAR_LIFT[i],
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.45,
              }}
            >
              <StarShape size={size} filled={false} />
            </View>
          );
        }
        return (
          <StarSlam
            key={i}
            index={i}
            size={size}
            lift={STAR_LIFT[i]}
            W={W}
            H={H}
            fx={STAR_FROM[i][0]}
            fy={STAR_FROM[i][1]}
            delay={startDelay + order * 290}
            reducedMotion={reducedMotion}
            onImpact={onImpact}
          />
        );
      })}
    </View>
  );
}

/* =====================================================================
   PODIUM
===================================================================== */
function PodiumColumn({
  entry,
  place,
  stepW,
  delay,
  reducedMotion,
}: {
  entry: WinnerRankingEntry;
  place: 1 | 2 | 3;
  stepW: number;
  delay: number;
  reducedMotion: boolean;
}) {
  const st = PODIUM[place - 1];
  const theme = COLOR_STYLES[entry.color];
  const h = st.h;

  const grow = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const drop = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      grow.setValue(1);
      drop.setValue(1);
      return;
    }
    grow.setValue(0);
    drop.setValue(0);

    const entrance = Animated.sequence([
      Animated.delay(delay),
      Animated.timing(grow, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(drop, {
        toValue: 1,
        speed: 12,
        bounciness: 14,
        useNativeDriver: true,
      }),
    ]);
    entrance.start();

    let glowLoop: Animated.CompositeAnimation | null = null;
    if (place === 1) {
      glowLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(glow, {
            toValue: 1,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(glow, {
            toValue: 0,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      );
      glowLoop.start();
    }

    return () => {
      entrance.stop();
      if (glowLoop) glowLoop.stop();
    };
  }, [reducedMotion, delay, place, grow, drop, glow]);

  const gradId = `ws_step_${place}`;
  const pawnH = place === 1 ? 54 : 46;
  const pawnW = place === 1 ? 42 : 36;

  return (
    <View style={{ width: stepW, marginHorizontal: 4, alignItems: 'center' }}>
      {/* winner glow disc */}
      {place === 1 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: h - 16,
            width: stepW * 1.5,
            height: stepW * 1.5,
            opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.95] }),
            transform: [
              { scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.12] }) },
            ],
          }}
        >
          <Svg width={stepW * 1.5} height={stepW * 1.5}>
            <Defs>
              <RadialGradient id="ws_discglow" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={GOLD_LIGHT} stopOpacity="0.8" />
                <Stop offset="0.5" stopColor={GOLD} stopOpacity="0.25" />
                <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle
              cx={stepW * 0.75}
              cy={stepW * 0.75}
              r={stepW * 0.75}
              fill="url(#ws_discglow)"
            />
          </Svg>
        </Animated.View>
      )}

      {/* pawn drops onto the step */}
      <Animated.View
        style={{
          alignItems: 'center',
          marginBottom: -2,
          opacity: drop.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
          transform: [
            {
              translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-80, 0] }),
            },
          ],
        }}
      >
        {place === 1 && (
          <Animated.View
            style={{
              marginBottom: 2,
              transform: [
                { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
              ],
            }}
          >
            <Crown width={38} height={28} />
          </Animated.View>
        )}
        <Pawn color={entry.color} width={pawnW} height={pawnH} />
      </Animated.View>

      {/* step (grows up from the floor) */}
      <Animated.View
        style={{
          width: stepW,
          height: h,
          transform: [
            { translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [h / 2, 0] }) },
            { scaleY: grow },
          ],
        }}
      >
        <View style={[styles.stepBody, { width: stepW, height: h }]}>
          <Svg width={stepW} height={h} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={st.light} />
                <Stop offset="0.35" stopColor={st.main} />
                <Stop offset="1" stopColor={st.dark} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={stepW} height={h + 14} rx={12} fill={`url(#${gradId})`} />
            <Rect x={0} y={0} width={stepW} height={7} rx={4} fill="#FFFFFF" opacity={0.4} />
            <Rect
              x={stepW * 0.12}
              y={10}
              width={stepW * 0.18}
              height={h}
              fill="#FFFFFF"
              opacity={0.14}
            />
          </Svg>
          <Text style={[styles.stepNumber, { color: st.text }]}>{place}</Text>
          <Text style={[styles.stepName, { color: st.text }]} numberOfLines={1}>
            {entry.name}
          </Text>
          <View style={[styles.stepAccent, { backgroundColor: theme.main }]} />
        </View>
      </Animated.View>
    </View>
  );
}

/* =====================================================================
   STANDINGS ROW (stars + animated rating bar)
===================================================================== */
function AnimatedRatingRow({
  entry,
  index,
  reducedMotion,
}: {
  entry: WinnerRankingEntry;
  index: number;
  reducedMotion: boolean;
}) {
  const rank = index + 1;
  const rating = getMatchPerformanceRating(rank);
  const badge = RANK_BADGE_COLORS[index] ?? RANK_BADGE_COLORS[3];
  const cTheme = COLOR_STYLES[entry.color];
  const isFirst = rank === 1;

  const cardAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const barAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const starAnims = useRef(
    Array.from({ length: 5 }, () => new Animated.Value(reducedMotion ? 1 : 0)),
  ).current;

  useEffect(() => {
    if (reducedMotion) {
      cardAnim.setValue(1);
      barAnim.setValue(1);
      starAnims.forEach(s => s.setValue(1));
      return;
    }

    cardAnim.setValue(0);
    barAnim.setValue(0);
    starAnims.forEach(s => s.setValue(0));

    const baseDelay = 1700 + index * 120;
    const sequence = Animated.parallel([
      Animated.sequence([
        Animated.delay(baseDelay),
        Animated.timing(cardAnim, {
          toValue: 1,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(baseDelay + 200),
        Animated.timing(barAnim, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
      Animated.stagger(
        70,
        starAnims.map((s, starIdx) =>
          Animated.sequence([
            Animated.delay(baseDelay + 160 + starIdx * 30),
            Animated.spring(s, {
              toValue: 1,
              speed: 18,
              bounciness: 10,
              useNativeDriver: true,
            }),
          ]),
        ),
      ),
    ]);

    sequence.start();
    return () => sequence.stop();
  }, [reducedMotion, index, cardAnim, barAnim, starAnims]);

  const progressWidth = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', `${Math.round(rating.progressRatio * 100)}%`],
  });

  return (
    <Animated.View
      style={[
        styles.rankRow,
        isFirst && styles.rankRowFirst,
        {
          opacity: cardAnim,
          transform: [
            {
              translateY: cardAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [18, 0],
              }),
            },
          ],
        },
      ]}
    >
      <View style={styles.rankTopLine}>
        <View
          style={[
            styles.ordinalBadge,
            { backgroundColor: badge.bg, borderColor: badge.border },
          ]}
        >
          <Text style={[styles.ordinalText, { color: badge.text }]}>
            {badge.medal} {rating.ordinal}
          </Text>
        </View>

        <View style={styles.pawnCell}>
          <Pawn color={entry.color} width={22} height={28} />
        </View>

        <View style={styles.rankNameCol}>
          <Text style={[styles.rankName, isFirst && styles.rankNameFirst]} numberOfLines={1}>
            {entry.name}
          </Text>
          <View style={styles.roleMetaRow}>
            <Text style={[styles.rankColorTag, { color: cTheme.light }]}>{cTheme.label}</Text>
            <Text style={styles.roleSeparator}>•</Text>
            <Text style={[styles.roleLabel, isFirst && styles.roleLabelWinner]}>
              {rating.roleLabel}
            </Text>
          </View>
          {rating.statusMessage ? (
            <Text style={styles.statusMessage}>{rating.statusMessage}</Text>
          ) : null}
        </View>

        <View style={[styles.pointsPill, isFirst && styles.pointsPillWinner]}>
          <Text style={[styles.pointsText, isFirst && styles.pointsTextWinner]}>
            {rating.pointsLabel} PTS
          </Text>
        </View>
      </View>

      <View style={styles.ratingBox}>
        <View style={styles.ratingHeaderRow}>
          <Text style={styles.ratingLabel}>This Match Rating</Text>
          <View style={styles.starsRow}>
            {[0, 1, 2, 3, 4].map(starIdx => {
              const filled = starIdx < rating.stars;
              return (
                <Animated.Text
                  key={starIdx}
                  style={[
                    styles.starIcon,
                    filled ? styles.starFilled : styles.starEmpty,
                    {
                      opacity: starAnims[starIdx],
                      transform: [
                        {
                          scale: starAnims[starIdx].interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.5, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  {filled ? '★' : '☆'}
                </Animated.Text>
              );
            })}
            <Text style={styles.starRatioText}>{rating.starRatioLabel}</Text>
          </View>
        </View>

        <View style={styles.ratingTrack}>
          <Animated.View
            style={[
              styles.ratingFill,
              isFirst && styles.ratingFillWinner,
              { width: progressWidth },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
}

/* =====================================================================
   SCREEN
===================================================================== */
export default function WinnerScreen({
  mode,
  rankings,
  onPlayAgain,
  onHome,
  onlineRewards = null,
}: WinnerScreenProps) {
  const reducedMotion = useReducedMotion();
  const { width: W, height: H } = useWindowDimensions();

  const enterAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const crownDrop = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const crownGlow = useRef(new Animated.Value(0)).current;
  const subReveal = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const nameReveal = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const btnReveal = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const actionLock = useRef(false);

  // every time a star lands, the winner area gets a small "thud"
  const triggerShake = React.useCallback(() => {
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, {
        toValue: 1,
        duration: 60,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(shake, {
        toValue: 0,
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [shake]);

  const winnerRating = getMatchPerformanceRating(1);

  const champion = rankings[0];
  const championTheme = champion ? COLOR_STYLES[champion.color] : COLOR_STYLES.yellow;

  useEffect(() => {
    actionLock.current = false;

    if (reducedMotion) {
      enterAnim.setValue(1);
      crownDrop.setValue(1);
      subReveal.setValue(1);
      nameReveal.setValue(1);
      btnReveal.setValue(1);
      return;
    }

    enterAnim.setValue(0);
    crownDrop.setValue(0);
    subReveal.setValue(0);
    nameReveal.setValue(0);
    btnReveal.setValue(0);

    const entrance = Animated.parallel([
      Animated.timing(enterAnim, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(150),
        Animated.spring(crownDrop, {
          toValue: 1,
          speed: 9,
          bounciness: 14,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(900),
        Animated.timing(subReveal, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(1150),
        Animated.timing(nameReveal, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(2300),
        Animated.timing(btnReveal, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);
    entrance.start();

    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(crownGlow, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(crownGlow, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    glowLoop.start();

    const shineLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(2800),
        Animated.timing(shine, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(shine, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(1600),
      ]),
    );
    shineLoop.start();

    return () => {
      entrance.stop();
      glowLoop.stop();
      shineLoop.stop();
    };
  }, [reducedMotion, enterAnim, crownDrop, crownGlow, subReveal, nameReveal, btnReveal, shine]);

  const handlePlayAgain = () => {
    if (actionLock.current) {
      return;
    }
    actionLock.current = true;
    onPlayAgain();
  };

  const handleHome = () => {
    if (actionLock.current) {
      return;
    }
    actionLock.current = true;
    onHome();
  };

  const victoryHeading = champion
    ? champion.isHuman && mode === 'computer'
      ? 'YOU WIN!'
      : 'VICTORY!'
    : 'MATCH COMPLETE';

  const titleSize = Math.min(40, (W - 48) / (victoryHeading.length * 0.74));
  const stepW = Math.min(106, (W - 56) / 3);
  const burstRadius = Math.max(40, W * 0.16);
  const burstColors = [GOLD_LIGHT, '#FFFFFF', championTheme.light, GOLD, GOLD_LIGHT];
  const foilColors = [GOLD_LIGHT, GOLD, IVORY, '#C9D1DE', championTheme.main, championTheme.light];
  const btnW = (Math.min(W, 480) - 32 - 12) / 2;

  // podium order: 2nd, 1st, 3rd
  const top3 = rankings.slice(0, 3);
  const podium: { entry: WinnerRankingEntry; place: 1 | 2 | 3 }[] = [];
  if (top3[1]) podium.push({ entry: top3[1], place: 2 });
  if (top3[0]) podium.push({ entry: top3[0], place: 1 });
  if (top3[2]) podium.push({ entry: top3[2], place: 3 });
  const podiumDelay = (place: 1 | 2 | 3) => (place === 3 ? 650 : place === 2 ? 830 : 1020);

  return (
    <View style={styles.root}>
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
        <Image
          source={BACKGROUND}
          resizeMode="cover"
          style={{
            width: Math.max(W, H * (756 / 1344)),
            height: Math.max(H, W * (1344 / 756)),
          }}
        />
      </View>
      <View pointerEvents="none" style={styles.bgOverlay} />

      <Backdrop W={W} H={H} reducedMotion={reducedMotion} />

      {/* full-screen luxury celebration: streak fireworks, gold dust, foil confetti, sparkles */}
      <View pointerEvents="none" style={styles.celebrationLayer}>
        {BURSTS.map((b, idx) => (
          <GoldBurst
            key={`gb_${idx}`}
            left={b.left}
            top={b.top}
            delay={b.delay}
            color={burstColors[idx % burstColors.length]}
            radius={burstRadius}
            reducedMotion={reducedMotion}
          />
        ))}
        {DUST.map((d, idx) => (
          <GoldDust
            key={`gd_${idx}`}
            left={d.left}
            delay={d.delay}
            duration={d.duration}
            size={d.size}
            sway={d.sway}
            H={H}
            reducedMotion={reducedMotion}
          />
        ))}
        {FOIL.map((f, idx) => (
          <FoilPiece
            key={`gf_${idx}`}
            left={f.left}
            delay={f.delay}
            duration={f.duration}
            w={f.w}
            h={f.h}
            sway={f.sway}
            color={foilColors[idx % foilColors.length]}
            H={H}
            reducedMotion={reducedMotion}
          />
        ))}
        {SPARKLES.map((sp, idx) => (
          <Sparkle
            key={`gs_${idx}`}
            left={sp.left}
            top={sp.top}
            delay={sp.delay}
            size={sp.size}
            reducedMotion={reducedMotion}
          />
        ))}
      </View>

      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Animated.View style={[styles.contentWrap, { opacity: enterAnim }]}>
            {/* ================= HERO ================= */}
            <View style={styles.heroSection}>
              <Animated.View style={[styles.gameOverWrap, { opacity: subReveal }]}>
                <View style={styles.gameOverLine} />
                <Text style={styles.gameOverText}>GAME OVER</Text>
                <View style={styles.gameOverLine} />
              </Animated.View>

              {/* crown drops in with a golden aura */}
              <Animated.View
                style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: crownDrop.interpolate({
                    inputRange: [0, 0.3, 1],
                    outputRange: [0, 1, 1],
                  }),
                  transform: [
                    {
                      translateY: crownDrop.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-130, 0],
                      }),
                    },
                    {
                      scale: crownDrop.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.5, 1],
                      }),
                    },
                  ],
                }}
              >
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.crownAura,
                    {
                      opacity: crownGlow.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.5, 1],
                      }),
                      transform: [
                        {
                          scale: crownGlow.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.92, 1.12],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Svg width={190} height={190}>
                    <Defs>
                      <RadialGradient id="ws_aura" cx="50%" cy="50%" r="50%">
                        <Stop offset="0" stopColor={GOLD_LIGHT} stopOpacity="0.85" />
                        <Stop offset="0.45" stopColor={GOLD} stopOpacity="0.3" />
                        <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
                      </RadialGradient>
                    </Defs>
                    <Circle cx={95} cy={95} r={95} fill="url(#ws_aura)" />
                  </Svg>
                </Animated.View>

                <FloatingItem amplitude={4} duration={1800}>
                  <Crown width={104} height={76} />
                </FloatingItem>
              </Animated.View>

              <TitleLetters
                key={victoryHeading}
                text={victoryHeading}
                fontSize={titleSize}
                reducedMotion={reducedMotion}
              />

              {/* champion label with trophies */}
              <Animated.View
                style={[
                  styles.championRow,
                  {
                    opacity: subReveal,
                    transform: [
                      {
                        translateY: subReveal.interpolate({
                          inputRange: [0, 1],
                          outputRange: [10, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <TrophyIcon size={22} />
                <View style={styles.championBadge}>
                  <Text style={styles.championBadgeText}>CHAMPION OF THE MATCH</Text>
                </View>
                <TrophyIcon size={22} />
              </Animated.View>

              {champion && (
                <Animated.View
                  style={{
                    alignItems: 'center',
                    transform: [
                      {
                        translateY: shake.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, 5],
                        }),
                      },
                    ],
                  }}
                >
                  {/* stars fly in from outside the screen and slam in above the name */}
                  <WinnerStars
                    filledCount={winnerRating.stars}
                    W={W}
                    H={H}
                    startDelay={1250}
                    reducedMotion={reducedMotion}
                    onImpact={triggerShake}
                  />
                <Animated.View
                  style={[
                    styles.winnerBanner,
                    {
                      borderColor: championTheme.main,
                      opacity: nameReveal,
                      transform: [
                        {
                          scale: nameReveal.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.85, 1],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Text style={styles.winnerName} numberOfLines={1}>
                    {champion.name}
                  </Text>
                  <Text style={[styles.winnerColorLabel, { color: championTheme.light }]}>
                    {championTheme.label} Team • WINNER
                  </Text>
                </Animated.View>
                </Animated.View>
              )}
            </View>

            {/* ================= PODIUM ================= */}
            {onlineRewards && (
              <View
                testID="winner-online-rewards"
                style={{
                  flexDirection: 'row',
                  alignSelf: 'center',
                  backgroundColor: 'rgba(11, 63, 143, 0.92)',
                  borderWidth: 1.5,
                  borderColor: GOLD,
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  marginBottom: 10,
                  gap: 14,
                }}
              >
                {typeof onlineRewards.coins === 'number' && (
                  <Text style={{ color: GOLD, fontWeight: '900', fontSize: 13 }}>
                    {onlineRewards.refunded
                      ? `REFUND: +${onlineRewards.coins} COINS`
                      : `PRIZE: +${onlineRewards.coins} COINS`}
                  </Text>
                )}
                {typeof onlineRewards.xp === 'number' && onlineRewards.xp > 0 && (
                  <Text style={{ color: '#93C5FD', fontWeight: '900', fontSize: 13 }}>
                    +{onlineRewards.xp} XP
                  </Text>
                )}
              </View>
            )}

            {podium.length > 0 && (
              <View style={styles.podiumSection}>
                <View style={styles.podiumRow}>
                  {podium.map(p => (
                    <PodiumColumn
                      key={p.entry.color}
                      entry={p.entry}
                      place={p.place}
                      stepW={stepW}
                      delay={podiumDelay(p.place)}
                      reducedMotion={reducedMotion}
                    />
                  ))}
                </View>
                <View style={styles.podiumFloor} />
              </View>
            )}

            {/* ================= STANDINGS ================= */}
            <View style={styles.rankingsCard}>
              <Svg
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                style={StyleSheet.absoluteFill}
              >
                <Defs>
                  <RadialGradient id="winnerCardGlow" cx="0.5" cy="0.2" r="0.9">
                    <Stop offset="0" stopColor="#0B5CD6" />
                    <Stop offset="0.65" stopColor="#063C93" />
                    <Stop offset="1" stopColor="#03225E" />
                  </RadialGradient>
                  <LinearGradient id="winnerCardGloss" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.14" />
                    <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#winnerCardGlow)" />
                <Rect width="100%" height="22%" fill="url(#winnerCardGloss)" />
              </Svg>

              <Text style={styles.rankingsHeading}>FINAL STANDINGS & MATCH RATING</Text>

              {rankings.map((entry, idx) => (
                <AnimatedRatingRow
                  key={entry.color}
                  entry={entry}
                  index={idx}
                  reducedMotion={reducedMotion}
                />
              ))}
            </View>

            {/* ================= ACTIONS ================= */}
            <Animated.View
              style={[
                styles.actionsRow,
                {
                  opacity: btnReveal,
                  transform: [
                    {
                      translateY: btnReveal.interpolate({
                        inputRange: [0, 1],
                        outputRange: [16, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              <PressableBounce
                onPress={handlePlayAgain}
                accessibilityLabel="Play Again"
                style={styles.playAgainBtn}
              >
                <Text style={styles.playAgainText}>PLAY AGAIN</Text>
                {!reducedMotion && (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.shine,
                      {
                        transform: [
                          {
                            translateX: shine.interpolate({
                              inputRange: [0, 1],
                              outputRange: [-70, btnW + 30],
                            }),
                          },
                          { rotate: '20deg' },
                        ],
                      },
                    ]}
                  />
                )}
              </PressableBounce>

              <PressableBounce
                onPress={handleHome}
                accessibilityLabel="Home"
                style={styles.homeBtn}
              >
                <Text style={styles.homeText}>HOME</Text>
              </PressableBounce>
            </Animated.View>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

/* =====================================================================
   STYLES
===================================================================== */
const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#020B27',
    overflow: 'hidden',
    zIndex: 999,
  },
  bgOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(2, 10, 38, 0.86)',
  },
  celebrationLayer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  origin: {
    position: 'absolute',
    width: 1,
    height: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  burstRing: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
  },
  burstCore: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  streak: {
    position: 'absolute',
    width: 2.5,
    height: 20,
    marginLeft: -1.25,
    marginTop: -10,
    borderRadius: 2,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  contentWrap: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },

  /* hero */
  heroSection: {
    alignItems: 'center',
    marginBottom: 10,
  },
  gameOverWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  gameOverLine: {
    width: 34,
    height: 1.5,
    backgroundColor: GOLD,
    opacity: 0.7,
  },
  gameOverText: {
    color: GOLD_LIGHT,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 6,
    marginHorizontal: 10,
    opacity: 0.9,
  },
  crownAura: {
    position: 'absolute',
    width: 190,
    height: 190,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  victoryLetter: {
    color: GOLD,
    fontWeight: '900',
    letterSpacing: 2,
    marginHorizontal: 1,
    textShadowColor: '#4A2A00',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 8,
  },
  championRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  championBadge: {
    marginHorizontal: 8,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 71, 160, 0.9)',
    borderWidth: 1.5,
    borderColor: GOLD,
  },
  championBadgeText: {
    color: '#FFE694',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.8,
  },
  winnerBanner: {
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(6, 48, 122, 0.9)',
    borderWidth: 2.5,
    elevation: 6,
    shadowColor: GOLD,
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  winnerName: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    maxWidth: 260,
  },
  winnerColorLabel: {
    fontSize: 11,
    fontWeight: '800',
    marginTop: 1,
    letterSpacing: 0.6,
  },

  slamStarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    height: 58,
    marginTop: 10,
  },

  /* podium */
  podiumSection: {
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 16,
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  stepBody: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    paddingTop: 12,
  },
  stepNumber: {
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 34,
    textShadowColor: 'rgba(255,255,255,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  stepName: {
    fontSize: 11,
    fontWeight: '900',
    marginTop: 1,
    paddingHorizontal: 6,
    letterSpacing: 0.3,
  },
  stepAccent: {
    width: 22,
    height: 3,
    borderRadius: 2,
    marginTop: 4,
  },
  podiumFloor: {
    width: '96%',
    height: 4,
    borderRadius: 2,
    backgroundColor: GOLD,
    opacity: 0.9,
    shadowColor: GOLD,
    shadowOpacity: 0.8,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },

  /* standings */
  rankingsCard: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 3,
    borderColor: GOLD,
    overflow: 'hidden',
    padding: 14,
    backgroundColor: '#052F78',
    elevation: 10,
    shadowColor: GOLD,
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  rankingsHeading: {
    color: GOLD,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.5,
    textAlign: 'center',
    marginBottom: 10,
  },
  rankRow: {
    backgroundColor: 'rgba(3, 24, 69, 0.78)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(130, 175, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginBottom: 8,
  },
  rankRowFirst: {
    backgroundColor: 'rgba(255, 194, 26, 0.16)',
    borderColor: GOLD,
    borderWidth: 2,
  },
  rankTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ordinalBadge: {
    minWidth: 58,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ordinalText: {
    fontSize: 12,
    fontWeight: '900',
  },
  pawnCell: {
    marginHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNameCol: {
    flex: 1,
  },
  rankName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  rankNameFirst: {
    color: '#FFF6D1',
    fontWeight: '900',
  },
  roleMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  rankColorTag: {
    fontSize: 11,
    fontWeight: '800',
  },
  roleSeparator: {
    color: '#88A9E0',
    fontSize: 10,
    marginHorizontal: 5,
  },
  roleLabel: {
    color: '#CFE2FF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  roleLabelWinner: {
    color: GOLD,
  },
  statusMessage: {
    color: '#B5CCF2',
    fontSize: 10,
    fontStyle: 'italic',
    marginTop: 2,
  },
  pointsPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#0A3E91',
    borderWidth: 1,
    borderColor: '#4E7FD4',
    marginLeft: 6,
  },
  pointsPillWinner: {
    backgroundColor: GOLD,
    borderColor: '#FFF0A8',
  },
  pointsText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  pointsTextWinner: {
    color: '#102D61',
  },
  ratingBox: {
    marginTop: 7,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(130, 175, 255, 0.16)',
  },
  ratingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  ratingLabel: {
    color: '#A9C7F5',
    fontSize: 10,
    fontWeight: '700',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starIcon: {
    fontSize: 13,
    marginLeft: 2,
  },
  starFilled: {
    color: GOLD,
  },
  starEmpty: {
    color: '#4F72B3',
  },
  starRatioText: {
    color: '#FFE694',
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 6,
  },
  ratingTrack: {
    height: 6,
    width: '100%',
    borderRadius: 4,
    backgroundColor: '#03153A',
    overflow: 'hidden',
  },
  ratingFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#4AA8FF',
  },
  ratingFillWinner: {
    backgroundColor: GOLD,
  },

  /* buttons */
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  playAgainBtn: {
    flex: 1,
    minHeight: 54,
    backgroundColor: GOLD,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#FFE88D',
    borderBottomColor: GOLD_DARK,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 10,
    shadowColor: GOLD,
    shadowOpacity: 0.6,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  playAgainText: {
    color: '#102D61',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
  shine: {
    position: 'absolute',
    top: -14,
    left: 0,
    width: 34,
    height: 90,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  homeBtn: {
    flex: 1,
    minHeight: 54,
    backgroundColor: '#0A47A0',
    borderRadius: 16,
    borderWidth: 3,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  homeText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
});