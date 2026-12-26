import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import LiquidLightBorder from './LiquidLightBorder';
import { useReducedMotion } from './HomeAnimations';
import { FONTS } from '../theme/typography';
import type { GameModeConfig, MatchTierConfig } from '../services/walletApi';

/** 3-player Quick Match is enabled on server and realtimeClient. */
const THREE_PLAYER_READY = true;

const GOLD = '#FFC21A';
const BLUE = '#7DD3FC';

export type PlayerCount = 2 | 3 | 4;

/* ---------- animation helper ---------- */
function useLoop(duration: number, yoyo = false, active = true) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced || !active) {
      v.setValue(0);
      return;
    }
    const step = (toValue: number) =>
      Animated.timing(v, {
        toValue,
        duration,
        easing: yoyo ? Easing.inOut(Easing.sin) : Easing.linear,
        useNativeDriver: true,
      });
    const loop = Animated.loop(
      yoyo ? Animated.sequence([step(1), step(0)]) : step(1),
    );
    loop.start();
    return () => loop.stop();
  }, [duration, yoyo, active, reduced, v]);
  return v;
}

/* ---------- icons ---------- */
type IconName = 'dice' | 'clock' | 'star' | 'coin' | 'trophy' | 'gem';

const PATHS: Record<IconName, string> = {
  dice: 'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zm3 3.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm4 4a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm4 4a1.5 1.5 0 100 3 1.5 1.5 0 000-3z',
  clock:
    'M12 2a10 10 0 100 20 10 10 0 000-20zm-1 5h2v4.6l3.2 1.9-1 1.7L11 12.700z',
  star: 'M12 2l3 6.3 6.9.9-5 4.8 1.2 6.8L12 17.5l-6.1 3.3L7.100 14l-5-4.8 6.9-.9z',
  coin: 'M12 2a10 10 0 100 20 10 10 0 000-20zm0 4l5 6-5 6-5-6z',
  trophy:
    'M6 3h12v2h3v2a5 5 0 01-4.2 4.9A6 6 0 0113 15.9V18h3v3H8v-3h3v-2.1a6 6 0 01-3.8-4A5 5 0 013 7V5h3zm-1 4a3 3 0 001 2.200V7zm13 0v2.200A3 3 0 0019 7z',
  gem: 'M6 3h12l4 6-10 12L2 9z',
};

const Icon = ({
  name,
  color,
  size = 30,
}: {
  name: IconName;
  color: string;
  size?: number;
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d={PATHS[name]} fill={color} fillRule="evenodd" />
  </Svg>
);

export const Pawns = ({
  count,
  color,
}: {
  count: PlayerCount;
  color: string;
}) => (
  <Svg width={52} height={30} viewBox="0 0 64 36">
    {Array.from({ length: count }, (_, i) => {
      const x = 32 + (i - (count - 1) / 2) * 14;
      return (
        <React.Fragment key={i}>
          <Circle cx={x} cy={9} r={6} fill={color} />
          <Path
            d={`M${x - 8} 33 Q${x - 7} 22 ${x} 15 Q${x + 7} 22 ${x + 8} 33 Z`}
            fill={color}
          />
        </React.Fragment>
      );
    })}
  </Svg>
);

/* ---------- 3D glow card ---------- */
type CardProps = {
  id: string;
  selected: boolean;
  dimmed?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
  width?: `${number}%`;
  children: React.ReactNode;
};

export function GlowCard({
  id,
  selected,
  dimmed,
  disabled,
  onPress,
  testID,
  width,
  children,
}: CardProps) {
  const press = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(selected ? 1 : 0)).current;
  const glow = useLoop(1600, true);

  useEffect(() => {
    Animated.spring(lift, {
      toValue: selected ? 1 : 0,
      friction: 6,
      useNativeDriver: true,
    }).start();
  }, [selected, lift]);

  const tilt = (toValue: number) =>
    Animated.spring(press, {
      toValue,
      friction: 6,
      useNativeDriver: true,
    }).start();

  return (
    <Animated.View
      style={[
        width ? { width } : styles.flex,
        styles.shadow,
        selected && styles.shadowOn,
        {
          transform: [
            { perspective: 700 },
            {
              rotateX: press.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', '12deg'],
              }),
            },
            {
              translateY: lift.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -4],
              }),
            },
            {
              scale: press.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 0.96],
              }),
            },
          ],
        },
      ]}
    >
      <LiquidLightBorder
        active
        borderRadius={18}
        borderWidth={selected ? 3 : 1.5}
        durationMs={selected ? 2200 : 4200}
        gradientId={`border_${id}`}
        innerBackgroundColor={selected ? '#2B1F06' : '#081A45'}
        style={styles.fill}
        innerStyle={styles.fill}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: glow.interpolate({
                inputRange: [0, 1],
                outputRange: [0.45, 1],
              }),
            },
          ]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id={`glow_${id}`} cx="50%" cy="35%" r="65%">
                <Stop
                  offset="0"
                  stopColor={selected ? GOLD : '#38BDF8'}
                  stopOpacity="0.55"
                />
                <Stop
                  offset="1"
                  stopColor={selected ? GOLD : '#38BDF8'}
                  stopOpacity="0"
                />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#glow_${id})`} />
          </Svg>
        </Animated.View>
        {/* Top highlight for a 3D feel */}
        <View pointerEvents="none" style={styles.topShine} />
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityState={{ selected, disabled: !!disabled }}
          disabled={disabled}
          onPress={onPress}
          onPressIn={() => tilt(1)}
          onPressOut={() => tilt(0)}
          style={[styles.cardBody, dimmed && styles.dim]}
        >
          {children}
        </Pressable>
        {selected && (
          <View pointerEvents="none" style={styles.check}>
            <Text style={styles.checkText}>✓</Text>
          </View>
        )}
      </LiquidLightBorder>
    </Animated.View>
  );
}

/* ---------- round GO button ---------- */
function GoButton({
  busy,
  disabled,
  onPress,
}: {
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const spin = useLoop(2400);
  const pulse = useLoop(1100, true);
  const deg = (to: string) =>
    spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', to] });
  const ring = (r: number, color: string, dash: string, w: number) => (
    <Svg width={150} height={150}>
      <Circle
        cx={75}
        cy={75}
        r={r}
        stroke={color}
        strokeWidth={w}
        strokeDasharray={dash}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
  return (
    <View style={[styles.goWrap, disabled && styles.dim]}>
      <Animated.View
        style={[
          styles.halo,
          {
            opacity: pulse.interpolate({
              inputRange: [0, 1],
              outputRange: [0.15, 0.4],
            }),
            transform: [
              {
                scale: pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.14],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[styles.abs, { transform: [{ rotate: deg('360deg') }] }]}
      >
        {ring(68, GOLD, '110 104', 4)}
      </Animated.View>
      <Animated.View
        style={[styles.abs, { transform: [{ rotate: deg('-360deg') }] }]}
      >
        {ring(60, BLUE, '40 54', 2)}
      </Animated.View>
      <Pressable
        testID="find-match-btn"
        accessibilityRole="button"
        accessibilityLabel="Find match"
        disabled={disabled || busy}
        onPress={onPress}
        style={({ pressed }) => [styles.goBtn, pressed && styles.goPressed]}
      >
        {busy ? (
          <ActivityIndicator color="#061638" />
        ) : (
          <Text style={styles.goText}>GO</Text>
        )}
      </Pressable>
    </View>
  );
}

/* ---------- main panel ---------- */
type PanelProps = {
  playerCount: PlayerCount;
  onPlayerCount: (n: PlayerCount) => void;
  modes: GameModeConfig[];
  selectedModeId: string;
  onMode: (id: string) => void;
  tiers: MatchTierConfig[];
  selectedTierId: string;
  onTier: (id: string) => void;
  tiersLoading: boolean;
  liveTiersEnabled: boolean;
  userCoins: number;
  busy: boolean;
  onGo: () => void;
};

export default function QuickMatchPanel(p: PanelProps) {
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [enter]);

  const blocked = p.playerCount === 3 && !THREE_PLAYER_READY;
  const tierIcons: IconName[] = ['coin', 'trophy', 'gem'];

  return (
    <Animated.View
      testID="quick-match-card"
      style={[
        styles.panel,
        {
          opacity: enter,
          transform: [
            {
              translateY: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [24, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Text style={styles.heading}>Select players</Text>
      <View style={styles.row}>
        {([2, 3, 4] as const).map(n => {
          const on = p.playerCount === n;
          return (
            <GlowCard
              key={n}
              id={`p${n}`}
              testID={`qm-${n}p-btn`}
              selected={on}
              onPress={() => p.onPlayerCount(n)}
            >
              <Pawns count={n} color={on ? GOLD : BLUE} />
              <Text style={[styles.title, on && styles.gold]}>{n} Player</Text>
              <Text style={styles.sub}>
                {n === 2
                  ? '1v1 duel'
                  : n === 3
                  ? 'Triple clash'
                  : '4-way arena'}
              </Text>
            </GlowCard>
          );
        })}
      </View>

      <Text style={styles.heading}>Game mode</Text>
      <View style={styles.grid}>
        {p.modes.map(m => {
          const on = p.selectedModeId === m.id;
          return (
            <GlowCard
              key={m.id}
              id={`m_${m.id}`}
              testID={`mode-card-${m.id}`}
              width={
                p.modes.length === 1
                  ? '100%'
                  : p.modes.length === 2
                  ? '48%'
                  : '31.5%'
              }
              selected={on}
              dimmed={!m.enabled}
              disabled={!m.enabled}
              onPress={() => p.onMode(m.id)}
            >
              <Icon
                name={m.timeLimitSeconds ? 'clock' : 'dice'}
                color={on ? GOLD : BLUE}
              />
              <Text style={[styles.title, on && styles.gold]}>{m.name}</Text>
              <Text style={styles.sub} numberOfLines={2}>
                {m.description}
              </Text>
              <Text style={styles.chip}>
                {!m.enabled
                  ? 'Disabled'
                  : `${m.tokensPerPlayer} tokens${
                      m.timeLimitSeconds
                        ? `, ${Math.round(m.timeLimitSeconds / 60)} min`
                        : ''
                    }`}
              </Text>
            </GlowCard>
          );
        })}
      </View>

      <Text style={styles.heading}>Select table</Text>
      {p.tiersLoading ? (
        <ActivityIndicator color={GOLD} />
      ) : (
        <View style={styles.grid}>
          {p.tiers.map((t, i) => {
            const on = p.selectedTierId === t.id;
            const paid = t.entryFee > 0;
            const short = paid && p.userCoins < t.entryFee;
            let info = 'XP only, no stake';
            if (paid) {
              info =
                p.playerCount === 2
                  ? `Winner: ${t.payouts2p[0] ?? 0}`
                  : p.playerCount === 4
                  ? `1st: ${t.payouts4p[0] ?? 0}, 2nd: ${t.payouts4p[1] ?? 0}`
                  : '3P prize not set';
              if (!p.liveTiersEnabled) info = 'Disabled right now';
              else if (short) info = 'Not enough coins';
            }
            return (
              <GlowCard
                key={t.id}
                id={`t_${t.id}`}
                testID={`tier-card-${t.id}`}
                width="48%"
                selected={on}
                dimmed={paid && (!p.liveTiersEnabled || short)}
                onPress={() => p.onTier(t.id)}
              >
                <Icon
                  name={paid ? tierIcons[i % 3] : 'star'}
                  color={on ? GOLD : BLUE}
                />
                <Text style={[styles.title, on && styles.gold]}>{t.name}</Text>
                <Text style={styles.sub}>{info}</Text>
                <Text style={styles.chip}>
                  {paid ? `${t.entryFee} coins` : 'Free'}
                </Text>
              </GlowCard>
            );
          })}
        </View>
      )}

      <GoButton busy={p.busy} disabled={blocked} onPress={p.onGo} />
      {blocked && (
        <Text style={styles.note}>
          3 player match is coming soon. Please choose 2 or 4 players for now.
        </Text>
      )}
    </Animated.View>
  );
}

/* ---------- searching screen (after GO) ---------- */
type SearchProps = {
  visible: boolean;
  found: number;
  needed: number;
  busy: boolean;
  onCancel: () => void;
};

export function MatchmakingScreen({
  visible,
  found,
  needed,
  busy,
  onCancel,
}: SearchProps) {
  const spin = useLoop(1800, false, visible);
  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View style={styles.search}>
        <View style={styles.radar}>
          <Animated.View style={[styles.abs, { transform: [{ rotate }] }]}>
            <Svg width={200} height={200}>
              <Circle
                cx={100}
                cy={100}
                r={94}
                stroke={GOLD}
                strokeWidth={5}
                strokeDasharray="150 441"
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>
          <View style={styles.radarInner}>
            <Icon name="dice" color={GOLD} size={72} />
          </View>
        </View>
        <Text style={styles.searchTitle}>Finding players…</Text>
        <Text testID="searching-count" style={styles.sub}>
          {found} of {needed} joined
        </Text>
        <View style={styles.slots}>
          {Array.from({ length: needed }, (_, i) => (
            <View key={i} style={[styles.slot, i < found && styles.slotOn]}>
              <Text style={[styles.title, i < found && styles.gold]}>
                {i < found ? '✓' : '?'}
              </Text>
            </View>
          ))}
        </View>
        <Pressable
          testID="cancel-queue-btn"
          disabled={busy}
          onPress={onCancel}
          style={[styles.cancel, busy && styles.dim]}
        >
          <Text style={styles.title}>Cancel search</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: { width: '100%', maxWidth: 520, alignSelf: 'center', gap: 12 },
  heading: {
    color: '#FFFFFF',
    fontFamily: FONTS.display,
    fontSize: 16,
    marginTop: 8,
  },
  row: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  flex: { flex: 1 },
  fill: { flexGrow: 1 },
  shadow: {
    borderRadius: 18,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  shadowOn: { shadowColor: GOLD, shadowOpacity: 0.7, elevation: 16 },
  topShine: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  cardBody: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 8,
    gap: 5,
  },
  dim: { opacity: 0.5 },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: { color: '#061638', fontSize: 12, fontWeight: '900' },
  title: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    textAlign: 'center',
  },
  gold: { color: GOLD },
  sub: {
    color: '#C7DCFF',
    fontFamily: FONTS.medium,
    fontSize: 11,
    textAlign: 'center',
  },
  chip: {
    color: '#FFE26A',
    fontFamily: FONTS.bold,
    fontSize: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,194,26,0.5)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
    marginTop: 3,
  },
  goWrap: {
    width: 150,
    height: 150,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  abs: { position: 'absolute' },
  halo: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
    backgroundColor: GOLD,
  },
  goBtn: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: GOLD,
    borderWidth: 4,
    borderColor: '#FFE9A3',
    borderBottomWidth: 8,
    borderBottomColor: '#B7810A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goPressed: {
    transform: [{ translateY: 4 }, { scale: 0.96 }],
    borderBottomWidth: 4,
  },
  goText: {
    color: '#061638',
    fontFamily: FONTS.display,
    fontSize: 34,
    letterSpacing: 1,
  },
  note: {
    color: '#FFE26A',
    fontFamily: FONTS.medium,
    fontSize: 12,
    textAlign: 'center',
  },
  search: {
    flex: 1,
    backgroundColor: '#040F2D',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  radar: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarInner: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#0B2560',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchTitle: { color: '#FFFFFF', fontFamily: FONTS.display, fontSize: 22 },
  slots: { flexDirection: 'row', gap: 12 },
  slot: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#2B6FC9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotOn: { borderColor: GOLD, backgroundColor: '#2B1F06' },
  cancel: {
    marginTop: 24,
    paddingHorizontal: 32,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: '#8E1825',
  },
});
