import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../components/HomeAnimations';
import { FONTS } from '../theme/typography';

const BACKGROUND = require('../assets/background.png');
const LUDO_LOGO = require('../assets/Ludo Dice loading screen.png');
const TOKEN_RED = require('../assets/LUDO_ASSETS/assets/images/piles/Red.png');
const TOKEN_BLUE = require('../assets/LUDO_ASSETS/assets/images/piles/Blue.png');
const TOKEN_GREEN = require('../assets/LUDO_ASSETS/assets/images/piles/Green.png');
const TOKEN_YELLOW = require('../assets/LUDO_ASSETS/assets/images/piles/Yellow.png');

// Sirf development mein preview chalta hai; release build mein apne aap band
const PREVIEW_MODE = true;

export const LOADING_MIN_MS = PREVIEW_MODE ? 5000 : 2200;
export const LOADING_MAX_WAIT_MS = PREVIEW_MODE ? 5000 : 3800;
const FILL_DONE_MS = 260;
const EXIT_MS = 320;
const ORBIT_MS = 5200;
const TIP_MS = 2400;

const TOKENS = [
  { key: 'red', source: TOKEN_RED },
  { key: 'blue', source: TOKEN_BLUE },
  { key: 'green', source: TOKEN_GREEN },
  { key: 'yellow', source: TOKEN_YELLOW },
] as const;

const CELLS = 11;
const HOPS = CELLS - 1;
const COLORS = ['#FF4B5C', '#3AA0FF', '#39E75F', '#FFD44D'];
const RAYS = Array.from({ length: 8 }, (_, i) => i * 22.5);
const SPARKS = Array.from({ length: 16 }, (_, i) => ({
  x: ((i * 37) % 100) / 100,
  size: 3 + (i % 4),
  phase: ((i * 61) % 100) / 100,
}));
const BURST = Array.from({ length: 20 }, (_, i) => (i / 20) * Math.PI * 2);
const HOP_INPUT = Array.from({ length: HOPS * 2 + 1 }, (_, i) => i / (HOPS * 2));

// Percent alag component mein, taaki har % par poori screen re-render na ho
function Percent({ progress }: { progress: Animated.Value }) {
  const [percent, setPercent] = useState(0);
  useEffect(() => {
    const id = progress.addListener(({ value }) =>
      setPercent(Math.round(value * 100)),
    );
    return () => progress.removeListener(id);
  }, [progress]);
  return <Text style={styles.percent}>{percent}%</Text>;
}

const TIPS = [
  'Roll a six to bring a token out',
  'Tokens on a star square are safe',
  'Land on a rival to send it back',
];

// Orbit ke points: ek hi Animated value se chaaron token ghoomte hain
const STEPS = 72;
const INPUT = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);

function orbitPath(
  orbit: Animated.Value,
  phase: number,
  rx: number,
  ry: number,
) {
  const angles = INPUT.map(t => (t + phase) * Math.PI * 2);
  const map = (fn: (a: number) => number) =>
    orbit.interpolate({ inputRange: INPUT, outputRange: angles.map(fn) });

  return {
    translateX: map(a => Math.cos(a) * rx),
    translateY: map(a => Math.sin(a) * ry),
    scale: map(a => 0.92 + Math.sin(a) * 0.22),
    front: map(a => (Math.sin(a) >= 0 ? 1 : 0)),
    back: map(a => (Math.sin(a) >= 0 ? 0 : 0.6)),
  };
}

type LoadingScreenProps = {
  isReady: boolean;
  onFadeStart?: () => void;
  onFinish: () => void;
};

export default function LoadingScreen({
  isReady,
  onFadeStart,
  onFinish,
}: LoadingScreenProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const exit = useRef(new Animated.Value(0)).current;
  const intro = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const orbit = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const tipOpacity = useRef(new Animated.Value(1)).current;

  const rays = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const drop = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const impact = useRef(new Animated.Value(0)).current;
  const enter = useRef(TOKENS.map(() => new Animated.Value(0))).current;
  const [tipIndex, setTipIndex] = useState(0);

  const startRef = useRef(Date.now());
  const minElapsedRef = useRef(false);
  const readyRef = useRef(isReady);
  readyRef.current = isReady;
  const finishedRef = useRef(false);
  const onFadeStartRef = useRef(onFadeStart);
  onFadeStartRef.current = onFadeStart;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const finishAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    return () => {
      finishAnimRef.current?.stop();
    };
  }, []);

  const triggerFinishRef = useRef<() => void>(() => {});
  triggerFinishRef.current = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFadeStartRef.current?.();
    if (reducedMotion) {
      onFinishRef.current();
      return;
    }
    // Pehle bar 100% tak, phir screen zoom hokar fade out
    finishAnimRef.current = Animated.sequence([
      Animated.timing(progress, {
        toValue: 1,
        duration: FILL_DONE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(burst, {
          toValue: 1,
          duration: 520,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(exit, {
          toValue: 1,
          duration: EXIT_MS,
          delay: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);
    finishAnimRef.current.start(({ finished }) => {
      if (finished) {
        onFinishRef.current();
      }
    });
  };

  useEffect(() => {
    if (minElapsedRef.current && readyRef.current) {
      triggerFinishRef.current();
    }
  }, [isReady]);

  // Timers alag rakhe hain taaki reducedMotion badalne par reset na hon
  useEffect(() => {
    const passed = Date.now() - startRef.current;
    const minTimer = setTimeout(() => {
      minElapsedRef.current = true;
      if (readyRef.current) triggerFinishRef.current();
    }, Math.max(0, LOADING_MIN_MS - passed));
    const maxTimer = setTimeout(
      () => triggerFinishRef.current(),
      Math.max(0, LOADING_MAX_WAIT_MS - passed),
    );
    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      intro.setValue(1);
      drop.setValue(1);
      enter.forEach(v => v.setValue(1));
      reveal.setValue(1);
      progress.setValue(0.7);
      return;
    }

    const loop = (value: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.timing(value, {
          toValue: 1,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );

    const animations = [
      // Scene 1: logo girta hai. Scene 2: takkar. Scene 3: tokens aate hain
      Animated.sequence([
        Animated.timing(drop, {
          toValue: 1,
          duration: 480,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.parallel([
          Animated.sequence([
            Animated.timing(squash, {
              toValue: 1,
              duration: 90,
              useNativeDriver: true,
            }),
            Animated.spring(squash, {
              toValue: 0,
              friction: 3,
              tension: 140,
              useNativeDriver: true,
            }),
          ]),
          Animated.timing(impact, {
            toValue: 1,
            duration: 700,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(intro, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.stagger(
            130,
            enter.map(v =>
              Animated.spring(v, {
                toValue: 1,
                friction: 6,
                tension: 45,
                useNativeDriver: true,
              }),
            ),
          ),
        ]),
      ]),
      Animated.timing(reveal, {
        toValue: 1,
        duration: 900,
        delay: 650,
        useNativeDriver: true,
      }),
      Animated.loop(
        Animated.sequence(
          [1, 0].map(toValue =>
            Animated.timing(zoom, {
              toValue,
              duration: 7000,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
          ),
        ),
      ),
      loop(orbit, ORBIT_MS),
      loop(rays, 14000),
      loop(float, 4200),
      loop(wave, 2200),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 0,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ),
    ];

    if (PREVIEW_MODE) {
      animations.push(loop(progress, 6000));
    } else if (!finishedRef.current) {
      animations.push(
        Animated.sequence([
          Animated.timing(progress, {
            toValue: 0.9,
            duration: LOADING_MIN_MS,
            easing: Easing.bezier(0.3, 0.1, 0.3, 1),
            useNativeDriver: true,
          }),
          Animated.timing(progress, {
            toValue: 0.98,
            duration: Math.max(1, LOADING_MAX_WAIT_MS - LOADING_MIN_MS),
            useNativeDriver: true,
          }),
        ]),
      );
    }

    animations.forEach(a => a.start());
    return () => animations.forEach(a => a.stop());
  }, [
    drop, enter, float, impact, intro, orbit, progress,
    pulse, rays, reducedMotion, reveal, squash, wave, zoom,
  ]);

  useEffect(() => {
    if (reducedMotion) return;
    let active = true;
    let fadeOutAnim: Animated.CompositeAnimation | null = null;
    let fadeInAnim: Animated.CompositeAnimation | null = null;
    const timer = setInterval(() => {
      if (!active) return;
      fadeOutAnim = Animated.timing(tipOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      });
      fadeOutAnim.start(({ finished }) => {
        if (!active || !finished) return;
        setTipIndex(i => (i + 1) % TIPS.length);
        fadeInAnim = Animated.timing(tipOpacity, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        });
        fadeInAnim.start();
      });
    }, TIP_MS);
    return () => {
      active = false;
      clearInterval(timer);
      fadeOutAnim?.stop();
      fadeInAnim?.stop();
    };
  }, [reducedMotion, tipOpacity]);

  const availW = Math.max(1, width);
  const availH = Math.max(1, height - insets.top - insets.bottom);
  const logoSize = Math.max(140, Math.min(availW * 0.5, availH * 0.28, 210));
  const tokenSize = Math.max(34, Math.min(availW * 0.11, 46));
  const rx = Math.min(availW * 0.41, logoSize * 0.85);
  const ry = logoSize * 0.5;
  const stageHeight = ry * 2 + tokenSize + 24;
  const trackWidth = Math.min(availW * 0.76, 300);
  const cell = trackWidth / CELLS;
  const runner = cell * 1.5;

  const paths = useMemo(
    () => TOKENS.map((_, i) => orbitPath(orbit, i / TOKENS.length, rx, ry)),
    [orbit, rx, ry],
  );

  const renderTokens = (layer: 'front' | 'back') =>
    TOKENS.map((t, i) => {
      const p = paths[i];
      const fromX = (i === 0 || i === 3 ? -1 : 1) * availW * 0.7;
      const fromY = (i < 2 ? -1 : 1) * availH * 0.4;
      const flyIn = (from: number) =>
        enter[i].interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
      return (
        <Animated.View
          key={`${layer}-${t.key}`}
          testID={layer === 'front' ? `loading-token-${t.key}` : undefined}
          pointerEvents="none"
          style={[
            styles.absolute,
            {
              opacity: p[layer],
              transform: [
                { translateX: Animated.add(p.translateX, flyIn(fromX)) },
                { translateY: Animated.add(p.translateY, flyIn(fromY)) },
                { scale: p.scale },
              ],
            },
          ]}
        >
          <Animated.Image
            source={t.source}
            resizeMode="contain"
            style={{
              width: tokenSize,
              height: tokenSize,
              opacity: enter[i],
              transform: [
                {
                  rotate: enter[i].interpolate({
                    inputRange: [0, 1],
                    outputRange: ['-720deg', '0deg'],
                  }),
                },
              ],
            }}
          />
        </Animated.View>
      );
    });

  return (
    <Animated.View
      testID="loading-screen"
      style={[
        styles.root,
        {
          opacity: exit.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 0],
          }),
        },
      ]}
    >
      <StatusBar hidden />
      <View style={styles.fill} pointerEvents="none">
        <Animated.Image
          testID="loading-bg-image"
          source={BACKGROUND}
          resizeMode="cover"
          fadeDuration={0}
          style={[
            styles.bgImage,
            {
              transform: [
                {
                  scale: zoom.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1.02, 1.12],
                  }),
                },
              ],
            },
          ]}
        />
      </View>
      <View style={[styles.fill, styles.scrim]} pointerEvents="none" />

      {!reducedMotion &&
        SPARKS.map((sp, i) => {
          const t = Animated.modulo(Animated.add(float, sp.phase), 1);
          return (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                styles.absolute,
                {
                  left: sp.x * availW,
                  top: 0,
                  width: sp.size,
                  height: sp.size,
                  borderRadius: sp.size / 2,
                  backgroundColor: COLORS[i % 4],
                  opacity: t.interpolate({
                    inputRange: [0, 0.2, 0.8, 1],
                    outputRange: [0, 0.8, 0.5, 0],
                  }),
                  transform: [
                    {
                      translateY: t.interpolate({
                        inputRange: [0, 1],
                        outputRange: [height, height * 0.15],
                      }),
                    },
                  ],
                },
              ]}
            />
          );
        })}

      <Animated.View
        testID="loading-token-row"
        style={[
          styles.stage,
          {
            width: availW,
            height: stageHeight,
            marginTop: insets.top + Math.max(32, availH * 0.12),
            transform: [
              {
                translateY: squash.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 10],
                }),
              },
              {
                scale: exit.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.2],
                }),
              },
            ],
          },
        ]}
      >
        {/* Ghoomti hui roshni ki kirnein */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.absolute,
            styles.center,
            {
              opacity: intro,
              width: logoSize * 1.9,
              height: logoSize * 1.9,
              transform: [
                {
                  rotate: rays.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            },
          ]}
        >
          {RAYS.map(deg => (
            <View
              key={deg}
              style={[
                styles.ray,
                { height: logoSize * 1.9, transform: [{ rotate: `${deg}deg` }] },
              ]}
            />
          ))}
        </Animated.View>

        {/* Takkar ki shockwave */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.absolute,
            styles.shock,
            {
              width: logoSize,
              height: logoSize,
              borderRadius: logoSize / 2,
              opacity: impact.interpolate({
                inputRange: [0, 0.05, 1],
                outputRange: [0, 0.9, 0],
              }),
              transform: [
                {
                  scale: impact.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.3, 2.8],
                  }),
                },
              ],
            },
          ]}
        />

        {/* Phailti hui rings */}
        {[0, 0.5].map(phase => {
          const t = Animated.modulo(Animated.add(wave, phase), 1);
          return (
            <Animated.View
              key={phase}
              pointerEvents="none"
              style={[
                styles.absolute,
                styles.ring,
                {
                  width: logoSize,
                  height: logoSize,
                  borderRadius: logoSize / 2,
                  opacity: t.interpolate({
                    inputRange: [0, 0.15, 1],
                    outputRange: [0, 0.6, 0],
                  }),
                  transform: [
                    {
                      scale: t.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.7, 1.7],
                      }),
                    },
                  ],
                },
              ]}
            />
          );
        })}

        {/* Logo ke peeche soft golden glow */}
        {[1.5, 1.22, 0.96].map(ratio => (
          <Animated.View
            key={ratio}
            pointerEvents="none"
            style={[
              styles.absolute,
              styles.halo,
              {
                width: logoSize * ratio,
                height: logoSize * ratio,
                borderRadius: (logoSize * ratio) / 2,
                opacity: pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.5, 1],
                }),
                transform: [
                  {
                    scale: pulse.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.95, 1.05],
                    }),
                  },
                ],
              },
            ]}
          />
        ))}

        {renderTokens('back')}

        <Animated.View
          style={{
            transform: [
              {
                translateY: drop.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-height * 0.55, 0],
                }),
              },
              {
                scaleX: squash.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.2],
                }),
              },
              {
                scaleY: squash.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0.8],
                }),
              },
            ],
          }}
        >
        <Animated.Image
          testID="loading-logo-image"
          source={LUDO_LOGO}
          resizeMode="contain"
          accessibilityLabel="Ludo Dice logo"
          style={{
            width: logoSize,
            height: logoSize,
            transform: [
              {
                translateY: pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [4, -6],
                }),
              },
            ],
          }}
        />
        </Animated.View>

        {renderTokens('front')}

        {/* Finish par rang-birangi aatishbazi */}
        {BURST.map((angle, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={[
              styles.absolute,
              styles.confetti,
              {
                backgroundColor: COLORS[i % 4],
                opacity: burst.interpolate({
                  inputRange: [0, 0.05, 0.7, 1],
                  outputRange: [0, 1, 1, 0],
                }),
                transform: [
                  {
                    translateX: burst.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, Math.cos(angle) * availW * 0.55],
                    }),
                  },
                  {
                    translateY: burst.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, Math.sin(angle) * availW * 0.55],
                    }),
                  },
                  { rotate: `${i * 37}deg` },
                ],
              },
            ]}
          />
        ))}
      </Animated.View>

      <Animated.View
        style={[
          styles.bottom,
          {
            marginBottom: insets.bottom + Math.max(36, availH * 0.07),
            opacity: reveal,
            transform: [
              {
                translateY: reveal.interpolate({
                  inputRange: [0, 1],
                  outputRange: [28, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View
          testID="loading-progress-track"
          style={[styles.track, { width: trackWidth, height: runner + 30 }]}
        >
          {Array.from({ length: CELLS }, (_, i) => (
            <Animated.View
              key={i}
              style={[
                styles.cell,
                {
                  width: cell,
                  height: cell,
                  transform: [
                    {
                      translateY: reveal.interpolate({
                        inputRange: [i * 0.06, i * 0.06 + 0.35],
                        outputRange: [40, 0],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                },
              ]}
            >
              <Animated.View
                style={[
                  styles.fill,
                  {
                    backgroundColor: i === HOPS ? '#FFC531' : COLORS[i % 4],
                    opacity: progress.interpolate({
                      inputRange: [(i - 0.6) / HOPS, i / HOPS],
                      outputRange: [0, 1],
                      extrapolate: 'clamp',
                    }),
                  },
                ]}
              />
              {i === HOPS && <Text style={styles.star}>★</Text>}
            </Animated.View>
          ))}
          {/* Token jo har ghar par koodta hai */}
          <Animated.View
            testID="loading-progress-fill"
            style={[
              styles.runner,
              {
                bottom: cell * 0.55,
                left: (cell - runner) / 2,
                width: runner,
                height: runner,
                transform: [
                  {
                    translateX: progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0, cell * HOPS],
                    }),
                  },
                  {
                    translateY: progress.interpolate({
                      inputRange: HOP_INPUT,
                      outputRange: HOP_INPUT.map((_, i) => (i % 2 ? -18 : 0)),
                    }),
                  },
                  {
                    scaleY: progress.interpolate({
                      inputRange: HOP_INPUT,
                      outputRange: HOP_INPUT.map((_, i) => (i % 2 ? 1.15 : 0.85)),
                    }),
                  },
                ],
              },
            ]}
          >
            <Image
              source={TOKEN_RED}
              resizeMode="contain"
              style={{ width: runner, height: runner }}
            />
          </Animated.View>
        </View>

        <View style={[styles.labelRow, { width: trackWidth }]}>
          <Text style={styles.loadingLabel}>Loading Ludo Dice...</Text>
          <Percent progress={progress} />
        </View>

        <Animated.Text style={[styles.tip, { opacity: tipOpacity }]}>
          {TIPS[tipIndex]}
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    zIndex: 998,
    elevation: 98,
  },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  bgImage: { width: '100%', height: '100%' },
  scrim: { backgroundColor: 'rgba(0, 0, 0, 0.25)' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  absolute: { position: 'absolute' },
  halo: { backgroundColor: 'rgba(255, 196, 64, 0.07)' },
  bottom: { alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  ray: {
    position: 'absolute',
    width: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 212, 77, 0.07)',
  },
  ring: { borderWidth: 2, borderColor: '#FFD44D' },
  shock: { borderWidth: 6, borderColor: '#FFFFFF' },
  confetti: { width: 8, height: 14, borderRadius: 2 },
  track: { flexDirection: 'row', alignItems: 'flex-end' },
  cell: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.55)',
    borderRadius: 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: { color: '#FFFFFF', fontSize: 15 },
  runner: { position: 'absolute' },
  labelRow: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  loadingLabel: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#F5E7B2',
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  percent: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#FFD44D',
    fontVariant: ['tabular-nums'],
  },
  tip: {
    marginTop: 22,
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.72)',
    textAlign: 'center',
  },
});