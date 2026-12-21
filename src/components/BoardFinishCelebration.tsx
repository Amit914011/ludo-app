import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import LottieView from 'lottie-react-native';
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
import { PColor } from '../game/gameLogic';
import { useReducedMotion } from './HomeAnimations';
import { Crown, Pawn, TrophyIcon } from './LudoArt';

const PLAYER_WINNER_LOTTIE = require('../assets/animations/playerwinner.json');

/* =====================================================================
   CONSTANTS  (timings are unchanged so the existing tests keep passing)
===================================================================== */
const GOLD = '#FFC21A';
const GOLD_LIGHT = '#FFE9A6';
const GOLD_DEEP = '#B8860B';
const IVORY = '#FFF8E7';

const CARD_DELAY_MS = 1000;
const BLAST_DURATION_MS = 3300; // 3.3s active blast + 280ms fade-out ≈ 3.58s total

const COLOR_MAP: Record<PColor, { main: string; light: string; label: string }> = {
  red: { main: '#E0262B', light: '#FF8A8A', label: 'Red' },
  green: { main: '#12A34A', light: '#6BE394', label: 'Green' },
  yellow: { main: '#F8D31C', light: '#FFF58A', label: 'Yellow' },
  blue: { main: '#1E9FF0', light: '#8ED6FF', label: 'Blue' },
};

const PLACE_LABELS = ['1ST PLACE', '2ND PLACE', '3RD PLACE', '4TH PLACE'] as const;
const CAPTIONS = ['CHAMPION', 'RUNNER-UP', 'WELL PLAYED', 'WELL PLAYED'] as const;

// gold / silver / bronze / steel medals
const MEDALS = [
  { light: '#FFF3B8', main: '#FFC21A', dark: '#A87000', text: '#5A3A00', rim: '#FFE48A' },
  { light: '#FFFFFF', main: '#C9D1DE', dark: '#6E7890', text: '#2D3646', rim: '#EEF2F8' },
  { light: '#FFD9B5', main: '#D68A4A', dark: '#85481A', text: '#4A2508', rim: '#F0B988' },
  { light: '#D4E6FF', main: '#6E9EE0', dark: '#2F5A9A', text: '#10294F', rim: '#A9C8F2' },
] as const;

export type BoardFinishEvent = {
  color: PColor;
  rank: number;
  name: string;
};

const pct = (n: number) => `${n}%` as `${number}%`;

/* =====================================================================
   DETERMINISTIC PARTICLE DATA (no Math.random -> stable renders)
===================================================================== */
const BURSTS = [
  { left: 20, top: 24, delay: 0 },
  { left: 80, top: 26, delay: 280 },
  { left: 22, top: 76, delay: 560 },
  { left: 79, top: 74, delay: 840 },
  { left: 50, top: 14, delay: 1150 },
] as const;

const DUST = Array.from({ length: 12 }, (_, i) => ({
  left: 5 + ((i * 53) % 90),
  delay: (i * 210) % 1800,
  duration: 2800 + ((i * 97) % 1200),
  size: 3 + (i % 3) * 1.6,
  sway: 8 + ((i * 5) % 14),
}));

const FOIL = Array.from({ length: 14 }, (_, i) => ({
  left: 6 + ((i * 37) % 86),
  delay: (i * 173) % 900,
  duration: 2300 + ((i * 131) % 900),
  w: 6 + (i % 3) * 2,
  h: 10 + (i % 2) * 5,
  sway: (i % 2 ? 1 : -1) * (10 + ((i * 7) % 12)),
}));

const SPARKLES = [
  { left: 14, top: 34, delay: 0, size: 16 },
  { left: 86, top: 36, delay: 260, size: 16 },
  { left: 32, top: 12, delay: 520, size: 14 },
  { left: 68, top: 86, delay: 180, size: 14 },
  { left: 50, top: 17, delay: 400, size: 18 },
  { left: 50, top: 84, delay: 620, size: 15 },
] as const;

/* =====================================================================
   BACKGROUND LAYERS
===================================================================== */

// slowly rotating golden light rays behind the card
function LightRays({
  size,
  reveal,
  reducedMotion,
}: {
  size: number;
  reveal: Animated.Value;
  reducedMotion: boolean;
}) {
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      return;
    }
    const anim = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 18000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [reducedMotion, spin]);

  if (reducedMotion) {
    return null;
  }

  const c = size / 2;
  const R = size / 2;
  const half = 0.075;
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const p = (ang: number) =>
      `${(c + R * Math.cos(ang)).toFixed(1)},${(c + R * Math.sin(ang)).toFixed(1)}`;
    return `${c},${c} ${p(a - half)} ${p(a + half)}`;
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        opacity: reveal.interpolate({ inputRange: [0, 1], outputRange: [0, 0.9] }),
        transform: [
          {
            rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }),
          },
        ],
      }}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient
            id="bfc_ray"
            cx={c}
            cy={c}
            r={R}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={GOLD_LIGHT} stopOpacity="0.6" />
            <Stop offset="0.6" stopColor={GOLD} stopOpacity="0.16" />
            <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        {rays.map((pts, i) => (
          <Polygon key={i} points={pts} fill="url(#bfc_ray)" />
        ))}
      </Svg>
    </Animated.View>
  );
}

// opening flash + two shock-wave rings (plays once at 0s)
function IntroFlash({
  size,
  intro,
  accent,
}: {
  size: number;
  intro: Animated.Value;
  accent: string;
}) {
  const d = size * 0.9;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: d,
          height: d,
          opacity: intro.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 0] }),
          transform: [
            { scale: intro.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1.5] }) },
          ],
        }}
      >
        <Svg width={d} height={d}>
          <Defs>
            <RadialGradient id="bfc_flash" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
              <Stop offset="0.35" stopColor={GOLD_LIGHT} stopOpacity="0.55" />
              <Stop offset="1" stopColor={GOLD} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={d / 2} cy={d / 2} r={d / 2} fill="url(#bfc_flash)" />
        </Svg>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.shock,
          {
            width: d * 0.5,
            height: d * 0.5,
            borderRadius: d * 0.25,
            borderColor: GOLD_LIGHT,
            opacity: intro.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }),
            transform: [
              { scale: intro.interpolate({ inputRange: [0, 1], outputRange: [0.2, 2.5] }) },
            ],
          },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.shock,
          {
            width: d * 0.5,
            height: d * 0.5,
            borderRadius: d * 0.25,
            borderColor: accent,
            opacity: intro.interpolate({
              inputRange: [0, 0.25, 1],
              outputRange: [0, 0.8, 0],
            }),
            transform: [
              {
                scale: intro.interpolate({
                  inputRange: [0, 0.25, 1],
                  outputRange: [0.1, 0.3, 2.1],
                }),
              },
            ],
          },
        ]}
      />
    </>
  );
}

/* =====================================================================
   PARTICLES
===================================================================== */

// refined firework: thin light streaks + shock ring + core flash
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
          duration: 1150,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(burst, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(500),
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
              { scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1.9] }) },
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
              { scale: burst.interpolate({ inputRange: [0, 0.4], outputRange: [0.4, 2.2] }) },
            ],
          },
        ]}
      />
      {Array.from({ length: 8 }, (_, i) => (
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
                { rotate: `${i * 45}deg` },
                {
                  translateY: burst.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-radius * 0.2, -radius],
                  }),
                },
                {
                  scaleY: burst.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [0.4, 1.1, 0.2],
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

// slow rising gold dust
function GoldDust({
  left,
  delay,
  duration,
  size,
  sway,
  boardSize,
  reducedMotion,
}: {
  left: number;
  delay: number;
  duration: number;
  size: number;
  sway: number;
  boardSize: number;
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
        top: boardSize * 0.9,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: GOLD_LIGHT,
        opacity: rise.interpolate({
          inputRange: [0, 0.15, 0.8, 1],
          outputRange: [0, 0.95, 0.5, 0],
        }),
        transform: [
          {
            translateY: rise.interpolate({
              inputRange: [0, 1],
              outputRange: [0, -boardSize * 0.85],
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

// gold / ivory foil confetti that flips as it falls
function FoilPiece({
  left,
  delay,
  duration,
  w,
  h,
  sway,
  color,
  boardSize,
  reducedMotion,
}: {
  left: number;
  delay: number;
  duration: number;
  w: number;
  h: number;
  sway: number;
  color: string;
  boardSize: number;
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
          inputRange: [0, 0.08, 0.85, 1],
          outputRange: [0, 1, 0.8, 0],
        }),
        transform: [
          { perspective: 400 },
          {
            translateY: fall.interpolate({
              inputRange: [0, 1],
              outputRange: [-16, boardSize * 0.98],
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
              outputRange: ['0deg', '900deg'],
            }),
          },
          {
            rotateZ: fall.interpolate({
              inputRange: [0, 1],
              outputRange: ['0deg', '200deg'],
            }),
          },
        ],
      }}
    />
  );
}

// four-point gold sparkle that twinkles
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
          duration: 520,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(twinkle, {
          toValue: 0,
          duration: 520,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.delay(300),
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
          { scale: twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.25] }) },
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
   WINNER CARD PIECES
===================================================================== */
function Medal({ rank, size }: { rank: number; size: number }) {
  const m = MEDALS[Math.min(Math.max(rank, 1), 4) - 1];
  const id = `bfc_medal_${Math.min(Math.max(rank, 1), 4)}`;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="0.35" cy="0.3" r="0.85">
            <Stop offset="0" stopColor={m.light} />
            <Stop offset="0.55" stopColor={m.main} />
            <Stop offset="1" stopColor={m.dark} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="47" fill={m.dark} />
        <Circle cx="50" cy="50" r="43" fill={m.rim} />
        <Circle cx="50" cy="50" r="38" fill={`url(#${id})`} />
        <Circle cx="50" cy="50" r="31" fill="none" stroke={m.rim} strokeWidth="2" opacity={0.7} />
      </Svg>
      <Text
        style={{
          position: 'absolute',
          color: m.text,
          fontSize: size * 0.42,
          fontWeight: '900',
          marginTop: -1,
        }}
      >
        {rank}
      </Text>
    </View>
  );
}

/* =====================================================================
   MAIN COMPONENT
===================================================================== */
export default function BoardFinishCelebration({
  event,
  boardSize,
  onComplete,
}: {
  event: BoardFinishEvent;
  boardSize: number;
  onComplete?: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [cardVisible, setCardVisible] = useState(reducedMotion);
  const [lottieError, setLottieError] = useState(false);

  const overlayAnim = useRef(new Animated.Value(1)).current;
  const cardAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const cardSpring = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const intro = useRef(new Animated.Value(0)).current;
  const shimmer = useRef(new Animated.Value(0)).current;
  const crownPulse = useRef(new Animated.Value(0)).current;

  const lottieDoneRef = useRef(reducedMotion);
  const blastTimerDoneRef = useRef(false);
  const dismissedRef = useRef(false);
  const mountedRef = useRef(true);

  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const theme = COLOR_MAP[event.color];
  const rankIdx = Math.min(Math.max(event.rank, 1), 4) - 1;
  const placeLabel = PLACE_LABELS[event.rank - 1] ?? `${event.rank}TH PLACE`;
  const caption = CAPTIONS[rankIdx];

  const lottieSize = Math.max(180, boardSize * 0.94);
  const burstRadius = Math.max(30, boardSize * 0.15);
  const cardW = Math.min(boardSize * 0.92, 320);
  const cardH = 94;

  const foilColors = [GOLD_LIGHT, GOLD, IVORY, '#C9D1DE', theme.main, theme.light];
  const burstColors = [GOLD_LIGHT, '#FFFFFF', theme.light, GOLD, GOLD_LIGHT];

  const tryDismiss = useCallback(() => {
    if (
      dismissedRef.current ||
      !mountedRef.current ||
      !lottieDoneRef.current ||
      !blastTimerDoneRef.current
    ) {
      return;
    }

    dismissedRef.current = true;

    if (reducedMotion) {
      onComplete?.();
      return;
    }

    Animated.timing(overlayAnim, {
      toValue: 0,
      duration: 280,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && mountedRef.current) {
        onComplete?.();
      }
    });
  }, [reducedMotion, overlayAnim, onComplete]);

  const handleLottieFinish = useCallback(() => {
    lottieDoneRef.current = true;
    tryDismiss();
  }, [tryDismiss]);

  const handleLottieFailure = useCallback(() => {
    if (mountedRef.current) {
      setLottieError(true);
    }
    lottieDoneRef.current = true;
    tryDismiss();
  }, [tryDismiss]);

  useEffect(() => {
    mountedRef.current = true;
    dismissedRef.current = false;
    lottieDoneRef.current = reducedMotion;
    blastTimerDoneRef.current = false;
    overlayAnim.setValue(1);

    if (reducedMotion) {
      setCardVisible(true);
      cardAnim.setValue(1);
      cardSpring.setValue(1);
      blastTimerRef.current = setTimeout(() => {
        blastTimerDoneRef.current = true;
        tryDismiss();
      }, 2200);

      return () => {
        mountedRef.current = false;
        if (blastTimerRef.current) {
          clearTimeout(blastTimerRef.current);
          blastTimerRef.current = null;
        }
      };
    }

    setCardVisible(false);
    cardAnim.setValue(0);
    cardSpring.setValue(0);

    // 0.0s: opening flash + shock-wave rings
    intro.setValue(0);
    Animated.timing(intro, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    // 1.0s: winner card glides in with a soft spring
    delayTimerRef.current = setTimeout(() => {
      if (!mountedRef.current) {
        return;
      }
      setCardVisible(true);

      Animated.parallel([
        Animated.timing(cardAnim, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(cardSpring, {
          toValue: 1,
          tension: 70,
          friction: 7,
          useNativeDriver: true,
        }),
      ]).start();
    }, CARD_DELAY_MS);

    // Full-board victory blast lasts ~3.3s before fading out smoothly.
    blastTimerRef.current = setTimeout(() => {
      blastTimerDoneRef.current = true;
      tryDismiss();
    }, BLAST_DURATION_MS);

    return () => {
      mountedRef.current = false;
      if (delayTimerRef.current) {
        clearTimeout(delayTimerRef.current);
        delayTimerRef.current = null;
      }
      if (blastTimerRef.current) {
        clearTimeout(blastTimerRef.current);
        blastTimerRef.current = null;
      }
      cardAnim.stopAnimation();
      cardSpring.stopAnimation();
      overlayAnim.stopAnimation();
      intro.stopAnimation();
    };
  }, [event.color, event.rank, reducedMotion, cardAnim, cardSpring, overlayAnim, intro, tryDismiss]);

  // card extras: light sweep across the glass + gentle crown glow
  useEffect(() => {
    if (!cardVisible || reducedMotion) {
      return;
    }
    const sweep = Animated.loop(
      Animated.sequence([
        Animated.delay(350),
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(900),
      ]),
    );
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(crownPulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(crownPulse, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    sweep.start();
    glow.start();
    return () => {
      sweep.stop();
      glow.stop();
    };
  }, [cardVisible, reducedMotion, shimmer, crownPulse]);

  const raysSize = boardSize * 1.15;

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLabel="Board Finish Celebration"
      style={[styles.overlay, { opacity: overlayAnim }]}
    >
      {/* centred light: rays + opening flash */}
      <View pointerEvents="none" style={styles.centerLayer}>
        <LightRays size={raysSize} reveal={cardAnim} reducedMotion={reducedMotion} />
        {!reducedMotion && <IntroFlash size={boardSize} intro={intro} accent={theme.main} />}
      </View>

      {/* full-board luxury blast: streak fireworks, gold dust, foil confetti, sparkles */}
      <View pointerEvents="none" style={styles.blastLayer}>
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
            boardSize={boardSize}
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
            boardSize={boardSize}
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

      {/* centred Lottie celebration */}
      {!reducedMotion && !lottieError && (
        <View style={styles.lottieLayer}>
          <LottieView
            source={PLAYER_WINNER_LOTTIE}
            autoPlay
            loop={false}
            resizeMode="contain"
            onAnimationFinish={handleLottieFinish}
            onAnimationFailure={handleLottieFailure}
            style={{ width: lottieSize, height: lottieSize }}
          />
        </View>
      )}

      {/* luxury winner card enters at 1.0s above the blast */}
      {cardVisible && (
        <Animated.View
          accessibilityLabel="Board Finish Winner Card"
          style={[
            styles.cardWrap,
            {
              width: cardW,
              height: cardH,
              opacity: cardAnim,
              transform: [
                {
                  translateY: cardSpring.interpolate({
                    inputRange: [0, 1],
                    outputRange: [28, 0],
                  }),
                },
                {
                  scale: cardSpring.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.6, 1],
                  }),
                },
              ],
            },
          ]}
        >
          {/* glass body */}
          <View style={[styles.cardBody, { width: cardW, height: cardH }]}>
            <Svg width={cardW} height={cardH} style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="bfc_bg" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#12409A" />
                  <Stop offset="1" stopColor="#041A4A" />
                </LinearGradient>
                <LinearGradient id="bfc_border" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#FFF3B8" />
                  <Stop offset="0.35" stopColor={GOLD} />
                  <Stop offset="0.7" stopColor={GOLD_DEEP} />
                  <Stop offset="1" stopColor="#FFE48A" />
                </LinearGradient>
                <LinearGradient id="bfc_gloss" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.24" />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect
                x={1.5}
                y={1.5}
                width={cardW - 3}
                height={cardH - 3}
                rx={22}
                fill="url(#bfc_bg)"
                stroke="url(#bfc_border)"
                strokeWidth={3}
              />
              <Rect
                x={7}
                y={7}
                width={cardW - 14}
                height={cardH - 14}
                rx={17}
                fill="none"
                stroke={GOLD_LIGHT}
                strokeOpacity={0.22}
                strokeWidth={1}
              />
              <Rect
                x={5}
                y={5}
                width={cardW - 10}
                height={cardH * 0.46}
                rx={17}
                fill="url(#bfc_gloss)"
              />
            </Svg>

            {/* light sweep */}
            {!reducedMotion && (
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: -6,
                  left: 0,
                  width: 70,
                  height: cardH + 12,
                  transform: [
                    {
                      translateX: shimmer.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-90, cardW + 20],
                      }),
                    },
                    { rotate: '18deg' },
                  ],
                }}
              >
                <Svg width={70} height={cardH + 12}>
                  <Defs>
                    <LinearGradient id="bfc_sweep" x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                      <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.38" />
                      <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                    </LinearGradient>
                  </Defs>
                  <Rect x={0} y={0} width={70} height={cardH + 12} fill="url(#bfc_sweep)" />
                </Svg>
              </Animated.View>
            )}

            {/* content */}
            <View style={styles.row}>
              <Medal rank={event.rank} size={58} />

              <View style={styles.textCol}>
                <Text style={styles.captionText}>{caption}</Text>
                <Text style={styles.placeText}>{placeLabel}</Text>
                <View style={styles.nameRow}>
                  <Text style={styles.nameText} numberOfLines={1}>
                    {event.name} ({theme.label})
                  </Text>
                </View>
                <View style={[styles.accentLine, { backgroundColor: theme.main }]} />
              </View>

              <View
                style={[
                  styles.pawnDisc,
                  { backgroundColor: `${theme.main}33`, borderColor: theme.light },
                ]}
              >
                <Pawn color={event.color} width={24} height={32} />
              </View>
            </View>
          </View>

          {/* crown / trophy floating above the card */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.crownWrap,
              {
                transform: [
                  {
                    scale: crownPulse.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 1.1],
                    }),
                  },
                  {
                    translateY: crownPulse.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, -3],
                    }),
                  },
                ],
              },
            ]}
          >
            {event.rank === 1 ? (
              <Crown width={56} height={41} />
            ) : (
              <TrophyIcon size={40} />
            )}
          </Animated.View>
        </Animated.View>
      )}
    </Animated.View>
  );
}

/* =====================================================================
   STYLES
===================================================================== */
const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(2, 10, 36, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    zIndex: 900,
  },
  centerLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },
  blastLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
  },
  lottieLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  shock: {
    position: 'absolute',
    borderWidth: 2,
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
    height: 18,
    marginLeft: -1.25,
    marginTop: -9,
    borderRadius: 2,
  },

  cardWrap: {
    zIndex: 3,
    marginTop: 26,
    overflow: 'visible',
    elevation: 18,
    shadowColor: GOLD,
    shadowOpacity: 0.55,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  cardBody: {
    borderRadius: 22,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  textCol: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  captionText: {
    color: GOLD_LIGHT,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 3,
    opacity: 0.85,
  },
  placeText: {
    color: GOLD,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 1,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  nameText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  accentLine: {
    width: 38,
    height: 3,
    borderRadius: 2,
    marginTop: 5,
  },
  pawnDisc: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crownWrap: {
    position: 'absolute',
    top: -34,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});