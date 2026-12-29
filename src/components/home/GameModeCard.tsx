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
import { GOLD, makeBox, makeTxt } from './homeLayout';

export type GameModeCardProps = {
  x: number;
  y: number;
  s: number;
  sy: number;
  width?: number;
  height?: number;
  title: string;
  subtitle?: string;
  showDot?: boolean;
  variant?: 'blue' | 'purple';
  badgeCount?: number;
  image?: ImageSourcePropType;
  icon?: React.ReactNode;
  onPress: () => void;
};

export default function GameModeCard({
  x,
  y,
  s,
  sy,
  width = 162,
  height = 206,
  title,
  subtitle,
  showDot = false,
  variant = 'blue',
  badgeCount,
  image,
  icon,
  onPress,
}: GameModeCardProps) {
  const box = makeBox(s, sy);
  const txt = makeTxt(s);

  if (image) {
    return (
      <View style={box(x, y, width, height)}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onPress}
          accessibilityLabel={title.replace(/\n/g, ' ')}
          style={{ flex: 1 }}
        >
          <Image
            source={image}
            resizeMode="contain"
            style={{ width: '100%', height: '100%' }}
          />
          {subtitle ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 8 * s,
                right: 8 * s,
                bottom: 10 * sy,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {showDot && (
                <View
                  style={{
                    width: 8 * s,
                    height: 8 * s,
                    borderRadius: 4 * s,
                    backgroundColor: '#39E75F',
                    marginRight: 4 * s,
                  }}
                />
              )}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={txt(13, '#DCEBFF', { fontFamily: FONTS.medium })}
              >
                {subtitle}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>

        {badgeCount !== undefined && badgeCount > 0 && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              right: -4 * s,
              top: 10 * sy,
              minWidth: 36 * s,
              height: 36 * s,
              borderRadius: 18 * s,
              backgroundColor: '#E11D48',
              borderWidth: 2.5 * s,
              borderColor: '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 6 * s,
              elevation: 14,
            }}
          >
            <Text style={txt(18, '#FFFFFF', { fontFamily: FONTS.arena })}>
              {badgeCount}
            </Text>
          </View>
        )}
      </View>
    );
  }

  const gradId = `cardGrad_${x}_${y}`;
  const glowId = `cardGlow_${x}_${y}`;

  const topColor = variant === 'purple' ? '#D946EF' : '#2E8BFF';
  const midColor = variant === 'purple' ? '#86198F' : '#0F4CC2';
  const botColor = variant === 'purple' ? '#4A044E' : '#061F5E';

  return (
    <View style={box(x, y, width, height)}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        style={{
          flex: 1,
          borderRadius: 28 * s,
          borderWidth: 4.5 * s,
          borderColor: GOLD,
          overflow: 'hidden',
          backgroundColor: botColor,
          elevation: 12,
          shadowColor: variant === 'purple' ? '#D946EF' : '#1D4ED8',
          shadowOpacity: 0.55,
          shadowRadius: 12 * s,
          shadowOffset: { width: 0, height: 6 * s },
        }}
      >
        <Svg
          pointerEvents="none"
          width={width * s}
          height={height * sy}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={topColor} />
              <Stop offset="52%" stopColor={midColor} />
              <Stop offset="100%" stopColor={botColor} />
            </LinearGradient>
            <RadialGradient id={glowId} cx="50%" cy="34%" r="52%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradId})`} />
          <Rect x="0" y="0" width="100" height="100" fill={`url(#${glowId})`} />
          {/* Glossy top highlight */}
          <Rect
            x="6"
            y="4"
            width="88"
            height="28"
            rx="12"
            fill="#FFFFFF"
            fillOpacity={0.22}
          />
        </Svg>

        {/* Icon / Illustration */}
        <View
          style={{
            height: Math.round(height * 0.54) * sy,
            paddingTop: 12 * sy,
            paddingHorizontal: 10 * s,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {image ? (
            <Image
              source={image}
              resizeMode="contain"
             style={{ width: 130 * s, height: 105 * sy }}
            />
          ) : (
            icon
          )}
        </View>

        {/* Card Title */}
        <View
          style={{
            flex: 1,
            paddingHorizontal: 6 * s,
            paddingBottom: 10 * sy,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            style={{
              color: '#FFFFFF',
              fontSize: 21 * s,
              fontFamily: FONTS.arena,
              lineHeight: 24 * s,
              letterSpacing: 0.4 * s,
              textAlign: 'center',
              includeFontPadding: false,
              textShadowColor: 'rgba(0, 0, 0, 0.85)',
              textShadowOffset: { width: 0, height: 1.5 * s },
              textShadowRadius: 3 * s,
            }}
          >
            {title}
          </Text>

          {subtitle ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 2 * sy,
              }}
            >
              {showDot && (
                <View
                  style={{
                    width: 8 * s,
                    height: 8 * s,
                    borderRadius: 4 * s,
                    backgroundColor: '#39E75F',
                    marginRight: 4 * s,
                  }}
                />
              )}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={txt(13, '#DCEBFF', { fontFamily: FONTS.medium })}
              >
                {subtitle}
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>

      {badgeCount !== undefined && badgeCount > 0 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: -6 * s,
            top: -8 * sy,
            minWidth: 38 * s,
            height: 38 * s,
            borderRadius: 19 * s,
            backgroundColor: '#E11D48',
            borderWidth: 3 * s,
            borderColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 6 * s,
            elevation: 14,
          }}
        >
          <Text style={txt(20, '#FFFFFF', { fontFamily: FONTS.arena })}>
            {badgeCount}
          </Text>
        </View>
      )}
    </View>
  );
}
