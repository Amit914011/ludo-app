import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { FONTS } from '../theme/typography';

const BACKGROUND = require('../assets/background.png');
const LUDO_IMAGE = require('../assets/ludoUI.png');

const PLAYER_ICONS: Record<2 | 3 | 4, ReturnType<typeof require>> = {
  2: require('../assets/Player Icon/Player 2.png'),
  3: require('../assets/Player Icon/Player 3.png'),
  4: require('../assets/Player Icon/Player 4.png'),
};

type PlayerColor = 'blue' | 'red' | 'green' | 'yellow';

type Props = {
  mode: 'computer' | 'local';
  onBack: () => void;
  onStart: (
    mode: 'computer' | 'local',
    players: 2 | 3 | 4,
    color: PlayerColor,
  ) => void;
};

const GOLD = '#FFC21A';

const COLORS: {
  key: PlayerColor;
  main: string;
  light: string;
  dark: string;
}[] = [
  { key: 'blue', main: '#1EA0F0', light: '#7AD0FF', dark: '#0A5FA8' },
  { key: 'red', main: '#C81818', light: '#FF6A6A', dark: '#780808' },
  { key: 'green', main: '#0F8A3C', light: '#4FD07A', dark: '#06501F' },
  { key: 'yellow', main: '#F2D21B', light: '#FFF37A', dark: '#B39500' },
];

/* ---------- Map-pin marker ---------- */
const Pin = ({
  color,
  size,
}: {
  color: (typeof COLORS)[number];
  size: number;
}) => (
  <Svg width={size} height={size * 1.3} viewBox="0 0 100 130">
    <Defs>
      <LinearGradient id="pinBody" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" />
        <Stop offset="1" stopColor="#B4BFD2" />
      </LinearGradient>
      <RadialGradient id={`dot_${color.key}`} cx="0.35" cy="0.3" r="0.9">
        <Stop offset="0" stopColor={color.light} />
        <Stop offset="0.55" stopColor={color.main} />
        <Stop offset="1" stopColor={color.dark} />
      </RadialGradient>
    </Defs>
    <Path
      d="M50 126 C50 126 6 72 6 46 A44 44 0 0 1 94 46 C94 72 50 126 50 126 Z"
      fill="url(#pinBody)"
      stroke="#8E99AE"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <Circle
      cx="50"
      cy="46"
      r="28"
      fill={`url(#dot_${color.key})`}
      stroke={color.dark}
      strokeWidth="3"
    />
    <Ellipse cx="41" cy="34" rx="10" ry="6" fill="#FFFFFF" opacity={0.35} />
  </Svg>
);

const Tick = ({
  size,
  color = '#FFFFFF',
}: {
  size: number;
  color?: string;
}) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Path
      d="M20 54 L42 76 L80 26"
      stroke={color}
      strokeWidth="15"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

const BackIcon = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Path
      d="M30 40 L12 58 L30 76 M12 58 L66 58 C84 58 90 44 82 32 C76 24 66 22 56 22 L40 22"
      stroke={GOLD}
      strokeWidth="11"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

/* ---------- Transparent gold-bordered panel ---------- */
const Panel = ({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: any;
}) => <View style={[styles.panel, style]}>{children}</View>;

export default function PlayerSelectionScreen({
  mode,
  onBack,
  onStart,
}: Props) {
  const { width, height } = useWindowDimensions();
  const s = Math.min(width, height) / 1080; // scale from shortest edge so landscape stays proportional

  const [players, setPlayers] = useState<2 | 3 | 4>(4);
  const [color, setColor] = useState<PlayerColor>('green');

  const titleStyle = {
    color: GOLD,
    fontFamily: FONTS.display,
    fontSize: 74 * s,
    fontWeight: '900' as const,
    textAlign: 'center' as const,
    textShadowColor: '#7A4A00',
    textShadowOffset: { width: 0, height: 4 * s },
    textShadowRadius: 6 * s,
    letterSpacing: 1,
  };

  return (
    <View style={styles.root}>
      <StatusBar hidden />

      {/* dimmed background */}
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
            width: Math.max(width, height * (756 / 1344)),
            height: Math.max(height, width * (1344 / 756)),
          }}
        />
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: 'rgba(2, 8, 28, 0.82)' },
        ]}
      />

      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* LUDO IMAGE (above the mode badge) */}
          <Image
            source={LUDO_IMAGE}
            resizeMode="contain"
            style={{
              width: 760 * s,
              height: 560 * s,
              alignSelf: 'center',
              marginBottom: 30 * s,
            }}
            accessibilityLabel="Ludo board"
          />

          {/* mode badge */}
          <View
            style={[
              styles.modeBadge,
              {
                borderWidth: 3 * s,
                borderRadius: 40 * s,
                paddingHorizontal: 34 * s,
                paddingVertical: 12 * s,
                marginBottom: 30 * s,
              },
            ]}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontFamily: FONTS.display,
                fontSize: 34 * s,
                fontWeight: '900',
                letterSpacing: 1,
              }}
            >
              {mode === 'computer'
                ? '🤖  PLAY WITH COMPUTER'
                : '👥  LOCAL MULTIPLAYER'}
            </Text>
          </View>

          {/* ===== SELECT YOUR COLOR ===== */}
          <Panel
            style={{
              marginHorizontal: 74 * s,
              borderWidth: 4 * s,
              paddingTop: 30 * s,
              paddingBottom: 60 * s,
            }}
          >
            <Text style={titleStyle}>SELECT YOUR COLOR</Text>

            <View
              style={[
                styles.row,
                { marginTop: 34 * s, paddingHorizontal: 40 * s },
              ]}
            >
              {COLORS.map(c => (
                <TouchableOpacity
                  key={c.key}
                  style={styles.colorCell}
                  activeOpacity={0.8}
                  onPress={() => setColor(c.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.key} color`}
                  accessibilityState={{ selected: color === c.key }}
                >
                  <Pin color={c} size={120 * s} />
                </TouchableOpacity>
              ))}
            </View>

            <View
              style={[
                styles.row,
                { marginTop: 44 * s, paddingHorizontal: 40 * s },
              ]}
            >
              {COLORS.map(c => {
                const selected = color === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={styles.colorCell}
                    activeOpacity={0.8}
                    onPress={() => setColor(c.key)}
                  >
                    <View
                      style={{
                        width: 130 * s,
                        height: 130 * s,
                        borderRadius: 65 * s,
                        borderWidth: selected ? 5 * s : 3 * s,
                        borderColor: selected ? '#D8FFE4' : c.main,
                        backgroundColor: selected ? c.main : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                        elevation: selected ? 6 : 0,
                      }}
                    >
                      {selected && <Tick size={84 * s} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Panel>

          {/* ===== SELECT PLAYER ===== */}
          <Panel
            style={{
              marginHorizontal: 74 * s,
              marginTop: 14 * s,
              borderWidth: 4 * s,
              paddingTop: 22 * s,
              paddingBottom: 34 * s,
            }}
          >
            <Text style={titleStyle}>SELECT PLAYER</Text>

            <View
              style={[
                styles.playerRow,
                {
                  marginTop: 22 * s,
                  paddingHorizontal: 28 * s,
                },
              ]}
            >
              {([2, 3, 4] as const).map(count => {
                const selected = players === count;
                return (
                  <TouchableOpacity
                    key={count}
                    activeOpacity={0.8}
                    onPress={() => setPlayers(count)}
                    style={styles.playerOption}
                    accessibilityRole="button"
                    accessibilityLabel={`${count} players`}
                    accessibilityState={{ selected }}
                  >
                    <View
                      style={
                        selected
                          ? {
                              shadowColor: GOLD,
                              shadowOpacity: 0.9,
                              shadowRadius: 12,
                              shadowOffset: { width: 0, height: 0 },
                            }
                          : { opacity: 0.85 }
                      }
                    >
                      <Image
                        source={PLAYER_ICONS[count]}
                        resizeMode="contain"
                        style={{
                          width: 125 * s,
                          height: 94 * s,
                        }}
                      />
                    </View>
                    <Text
                      style={{
                        color: selected ? GOLD : '#FFFFFF',
                        fontFamily: FONTS.display,
                        fontSize: 56 * s,
                        fontWeight: '900',
                        marginTop: 6 * s,
                        textShadowColor: '#021743',
                        textShadowOffset: { width: 0, height: 3 * s },
                        textShadowRadius: 4 * s,
                      }}
                    >
                      {count}
                    </Text>
                    <View
                      style={{
                        width: 64 * s,
                        height: 64 * s,
                        borderRadius: 32 * s,
                        borderWidth: 5 * s,
                        borderColor: selected ? GOLD : '#93B4E8',
                        backgroundColor: selected ? '#052F78' : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginTop: 8 * s,
                        elevation: selected ? 6 : 0,
                      }}
                    >
                      {selected && <Tick size={42 * s} color={GOLD} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Panel>

          {/* ===== PLAY BUTTON ===== */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onStart(mode, players, color)}
            accessibilityRole="button"
            accessibilityLabel="Play"
            style={{
              alignSelf: 'center',
              marginTop: 40 * s,
              width: 300 * s,
              height: 100 * s,
              borderRadius: 50 * s,
              borderWidth: 6 * s,
              borderColor: GOLD,
              backgroundColor: '#1F63D6',
              alignItems: 'center',
              justifyContent: 'center',
              elevation: 12,
              shadowColor: GOLD,
              shadowOpacity: 0.9,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 0 },
            }}
          >
            <Text
              style={{
                color: '#FFFFFF',
                fontFamily: FONTS.display,
                fontSize: 62 * s,
                fontWeight: '900',
                fontStyle: 'italic',
                textShadowColor: '#02204F',
                textShadowOffset: { width: 2 * s, height: 3 * s },
                textShadowRadius: 3 * s,
              }}
            >
              Play
            </Text>
          </TouchableOpacity>

          {/* space so the content never hides behind the back button */}
          <View style={{ height: 150 * s }} />
        </ScrollView>

        {/* ===== BACK BUTTON (bottom-left) ===== */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={{
            position: 'absolute',
            left: 22 * s,
            bottom: 22 * s,
            width: 112 * s,
            height: 112 * s,
            borderRadius: 56 * s,
            borderWidth: Math.max(2, 4.5 * s),
            borderColor: GOLD,
            backgroundColor: '#0A47A0',
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 8,
          }}
        >
          <BackIcon size={58 * s} />
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#061638',
    overflow: 'hidden',
  },
  safe: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingTop: 10,
  },
  modeBadge: {
    alignSelf: 'center',
    backgroundColor: 'rgba(10, 71, 160, 0.9)',
    borderColor: GOLD,
  },
  panel: {
    borderColor: GOLD,
    borderRadius: 10,
    borderWidth: 4,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
  },
  colorCell: {
    flex: 1,
    alignItems: 'center',
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  playerOption: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
