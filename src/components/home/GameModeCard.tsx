import React from 'react';
import {
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { FONTS } from '../../theme/typography';
import { AlertBadge, makeBox } from './homeLayout';

export type GameModeCardProps = {
  x: number;
  y: number;
  s: number;
  sy: number;
  title: string;
  subtitle: string;
  showDot?: boolean;
  image?: ImageSourcePropType;
  icon?: React.ReactNode;
  alertX?: number;
  onPress: () => void;
};

export default function GameModeCard({
  x,
  y,
  s,
  sy,
  title,
  subtitle,
  showDot = false,
  image,
  icon,
  alertX,
  onPress,
}: GameModeCardProps) {
  const box = makeBox(s, sy);
  const gradId = `glass_${x}_${y}`;
  const glowId = `glow_${x}_${y}`;

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.84}
        onPress={onPress}
        style={box(x, y, 225, 154, {
          backgroundColor: 'rgba(8, 28, 78, 0.72)',
          borderWidth: Math.max(1, 1.8 * s),
          borderColor: 'rgba(186, 220, 255, 0.36)',
          borderRadius: 24 * s,
          overflow: 'hidden',
          elevation: 10,
          shadowColor: '#020B24',
          shadowOpacity: 0.42,
          shadowRadius: 12 * s,
          shadowOffset: { width: 0, height: 6 * s },
        })}
      >
        {/* Translucent frosted-glass sheen & subtle golden radial backdrop */}
        <Svg
          pointerEvents="none"
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.14" />
              <Stop offset="0.45" stopColor="#3B82F6" stopOpacity="0.06" />
              <Stop offset="1" stopColor="#041030" stopOpacity="0.32" />
            </LinearGradient>
            <RadialGradient id={glowId} cx="50%" cy="38%" r="48%">
              <Stop offset="0" stopColor="#FFC21A" stopOpacity="0.16" />
              <Stop offset="1" stopColor="#FFC21A" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradId})`} />
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${glowId})`} />
        </Svg>

        {/* Subtle warm-gold top glass rim highlight */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 18 * s,
            right: 18 * s,
            height: Math.max(1, 1.5 * s),
            backgroundColor: 'rgba(255, 214, 102, 0.42)',
            borderBottomLeftRadius: 2 * s,
            borderBottomRightRadius: 2 * s,
          }}
        />

        {/* Primary visual: supplied PNG artwork */}
        <View
          style={{
            height: 84 * s,
            paddingTop: 10 * s,
            paddingHorizontal: 14 * s,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {image ? (
            <Image
              source={image}
              resizeMode="contain"
              style={{
                width: 132 * s,
                height: 70 * s,
              }}
            />
          ) : (
            icon
          )}
        </View>

        {/* Refined uppercase title */}
        <View
          style={{
            flex: 1,
            paddingHorizontal: 8 * s,
            paddingBottom: 6 * s,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            style={{
              color: '#FFF8E7',
              fontSize: 25 * s,
              fontFamily: FONTS.bold,
              lineHeight: 27 * s,
              letterSpacing: 0.7 * s,
              textAlign: 'center',
              includeFontPadding: false,
              textShadowColor: 'rgba(2, 10, 32, 0.75)',
              textShadowOffset: { width: 0, height: 1.5 * s },
              textShadowRadius: 3 * s,
            }}
          >
            {title}
          </Text>
        </View>
      </TouchableOpacity>

      {alertX !== undefined && <AlertBadge x={alertX} y={y - 6} s={s} sy={sy} />}

      <View
        pointerEvents="none"
        style={box(x, y + 160, 225, 26, {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        {showDot && (
          <View
            style={{
              width: 12 * s,
              height: 12 * s,
              borderRadius: 6 * s,
              backgroundColor: '#3CE05A',
              marginRight: 7 * s,
            }}
          />
        )}

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            color: 'rgba(226, 238, 255, 0.88)',
            fontSize: 18 * s,
            fontFamily: FONTS.medium,
            letterSpacing: 0.3 * s,
            textAlign: 'center',
            includeFontPadding: false,
            textShadowColor: 'rgba(2, 10, 32, 0.75)',
            textShadowOffset: { width: 0, height: 1 * s },
            textShadowRadius: 2 * s,
          }}
        >
          {subtitle}
        </Text>
      </View>
    </>
  );
}
