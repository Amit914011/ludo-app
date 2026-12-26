import React from 'react';
import {
  Image,
  StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { FONTS } from '../theme/typography';

const BACKGROUND = require('../assets/background.png');
const LUDO_IMAGE = require('../assets/ludoUI.png');

export const LUDO_GOLD = '#FFC21A';
export const LUDO_GOLD_DARK = '#D98E00';
export const LUDO_BLUE_DEEP = '#031A4A';

const LETTERS: { letter: string; color: string }[] = [
  { letter: 'L', color: '#2D8CF0' },
  { letter: 'U', color: '#E53935' },
  { letter: 'D', color: '#43B649' },
  { letter: 'O', color: '#F7C51E' },
];

export function LudoAuthBackground() {
  const { width, height } = useWindowDimensions();
  const bgW = Math.max(width, height * (756 / 1344));
  const bgH = Math.max(height, width * (1344 / 756));
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.bgContainer]}
    >
      <Image
        source={BACKGROUND}
        resizeMode="cover"
        style={{ width: bgW, height: bgH }}
      />
      <View style={styles.bgTint} />
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 360 720"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        {/* Subtle top-left and bottom-right board grid accents */}
        <Rect
          x="14"
          y="24"
          width="66"
          height="66"
          rx="12"
          fill="#12A34A"
          opacity={0.12}
          stroke={LUDO_GOLD}
          strokeWidth="1.5"
        />
        <Circle cx="34" cy="44" r="7" fill="#FFFFFF" opacity={0.12} />
        <Circle cx="60" cy="44" r="7" fill="#FFFFFF" opacity={0.12} />
        <Circle cx="34" cy="70" r="7" fill="#FFFFFF" opacity={0.12} />
        <Circle cx="60" cy="70" r="7" fill="#FFFFFF" opacity={0.12} />

        <Rect
          x="280"
          y="630"
          width="66"
          height="66"
          rx="12"
          fill="#1E9FF0"
          opacity={0.12}
          stroke={LUDO_GOLD}
          strokeWidth="1.5"
        />
        <Circle cx="300" cy="650" r="7" fill="#FFFFFF" opacity={0.12} />
        <Circle cx="326" cy="650" r="7" fill="#FFFFFF" opacity={0.12} />
        <Circle cx="300" cy="676" r="7" fill="#FFFFFF" opacity={0.12} />
        <Circle cx="326" cy="676" r="7" fill="#FFFFFF" opacity={0.12} />

        {/* Subtle star accents */}
        <Polygon
          points="318,46 322,56 332,57 324,64 326,74 318,69 310,74 312,64 304,57 314,56"
          fill={LUDO_GOLD}
          opacity={0.16}
        />
        <Polygon
          points="38,642 42,652 52,653 44,660 46,670 38,665 30,670 32,660 24,653 34,652"
          fill={LUDO_GOLD}
          opacity={0.14}
        />
      </Svg>
    </View>
  );
}

export function LudoAuthHeader({
  tagline,
  compact = false,
}: {
  tagline: string;
  compact?: boolean;
}) {
  const { width } = useWindowDimensions();
  const scale = Math.min(1.12, Math.max(0.82, width / 390));
  const logoSize = (compact ? 64 : 88) * scale;
  const circleSize = (compact ? 32 : 38) * scale;
  const letterFont = (compact ? 18 : 22) * scale;

  return (
    <View style={[styles.header, compact && styles.headerCompact]}>
      <Image
        source={LUDO_IMAGE}
        resizeMode="contain"
        style={{ width: logoSize, height: logoSize * 0.78 }}
        accessibilityLabel="Ludo Dice logo"
      />

      <View style={styles.letterRow}>
        {LETTERS.map(item => (
          <View
            key={item.letter}
            style={[
              styles.letterCircle,
              {
                width: circleSize,
                height: circleSize,
                borderRadius: circleSize / 2,
                borderColor: item.color,
              },
            ]}
          >
            <Text
              style={[
                styles.letterText,
                { color: item.color, fontSize: letterFont },
              ]}
            >
              {item.letter}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.arenaPill}>
        <Text style={styles.arenaText}>DICE</Text>
      </View>

      <Text style={styles.tagline}>{tagline}</Text>
    </View>
  );
}

export function RoyalBlueCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.card, style]}>
      <Svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <RadialGradient id="authPanelGlow" cx="0.5" cy="0.35" r="0.85">
            <Stop offset="0" stopColor="#0B5CD6" />
            <Stop offset="0.65" stopColor="#063C93" />
            <Stop offset="1" stopColor="#03225E" />
          </RadialGradient>
          <LinearGradient id="goldRim" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFE082" stopOpacity="0.22" />
            <Stop offset="0.5" stopColor="#FFC21A" stopOpacity="0.06" />
            <Stop offset="1" stopColor="#D98E00" stopOpacity="0.18" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#authPanelGlow)" />
        <Rect width="100%" height="100%" fill="url(#goldRim)" />
      </Svg>

      {/* Subtle gold corner accents */}
      <View pointerEvents="none" style={[styles.cornerDot, styles.cornerTL]} />
      <View pointerEvents="none" style={[styles.cornerDot, styles.cornerTR]} />
      <View pointerEvents="none" style={[styles.cornerDot, styles.cornerBL]} />
      <View pointerEvents="none" style={[styles.cornerDot, styles.cornerBR]} />

      {children}
    </View>
  );
}

export function MiniDiceBadge({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        fill="#FFFFFF"
        stroke="#0A3A8A"
        strokeWidth="1.8"
      />
      <Circle cx="7.5" cy="7.5" r="2" fill="#0A3A8A" />
      <Circle cx="16.5" cy="7.5" r="2" fill="#0A3A8A" />
      <Circle cx="12" cy="12" r="2.2" fill="#C8202A" />
      <Circle cx="7.5" cy="16.5" r="2" fill="#0A3A8A" />
      <Circle cx="16.5" cy="16.5" r="2" fill="#0A3A8A" />
    </Svg>
  );
}

export function MiniTokenDots() {
  return (
    <View style={styles.tokenDotsRow} pointerEvents="none">
      {LETTERS.map(item => (
        <View
          key={item.letter}
          style={[styles.tokenDot, { backgroundColor: item.color }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bgContainer: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(2, 10, 34, 0.82)',
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  headerCompact: {
    marginBottom: 12,
  },
  letterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  letterCircle: {
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  letterText: {
    fontFamily: FONTS.display,
    includeFontPadding: false,
  },
  arenaPill: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#0A47A0',
    borderWidth: 1.5,
    borderColor: LUDO_GOLD,
  },
  arenaText: {
    color: LUDO_GOLD,
    fontSize: 12,
    fontFamily: FONTS.arena,
    letterSpacing: 3,
  },
  tagline: {
    color: '#CFE2FF',
    fontSize: 10,
    fontFamily: FONTS.semibold,
    letterSpacing: 1.8,
    textAlign: 'center',
    marginTop: 7,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderRadius: 22,
    borderWidth: 3,
    borderColor: LUDO_GOLD,
    overflow: 'hidden',
    padding: 20,
    backgroundColor: '#052F78',
    elevation: 12,
    shadowColor: LUDO_GOLD,
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  cornerDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: LUDO_GOLD,
    opacity: 0.75,
  },
  cornerTL: { top: 8, left: 8 },
  cornerTR: { top: 8, right: 8 },
  cornerBL: { bottom: 8, left: 8 },
  cornerBR: { bottom: 8, right: 8 },
  tokenDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tokenDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
});
