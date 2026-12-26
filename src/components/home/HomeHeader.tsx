import React from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import {
  OnlineStatusRipple,
  PressableBounce,
  PulseItem,
} from '../HomeAnimations';
import PlayerAvatar from '../PlayerAvatar';
import { formatNumber, GOLD, makeBox, makeTxt } from './homeLayout';

const INDIA_FLAG = require('../../assets/indiaflage.png');

export type HomeHeaderProps = {
  s: number;
  sy: number;
  playerName: string;
  avatarId?: string;
  profileImageUrl?: string | null;
  rating: number;
  onPressProfile: () => void;
};

export default function HomeHeader({
  s,
  sy,
  playerName,
  avatarId = 'default',
  profileImageUrl = null,
  rating,
  onPressProfile,
}: HomeHeaderProps) {
  const box = makeBox(s, sy);
  const txt = makeTxt(s);

  return (
    <>
      {/* Top bar */}
      <View
        style={box(0, 0, 720, 62, {
          borderBottomWidth: 6 * s,
          borderBottomColor: GOLD,
        })}
      />

      <View
        pointerEvents="none"
        style={box(0, 0, 112, 208, {
          backgroundColor: 'transparent',
          borderRightWidth: 6 * s,
          borderBottomWidth: 6 * s,
          borderColor: GOLD,
          borderBottomRightRadius: 40 * s,
        })}
      />

      {/* Player avatar: tap to view complete profile statistics */}
      <PressableBounce
        activeOpacity={0.85}
        onPress={onPressProfile}
        style={{
          position: 'absolute',
          left: 12 * s,
          top: 10 * sy,
          width: 92 * s,
          height: 92 * s,
          borderWidth: 5 * s,
          borderColor: GOLD,
          borderRadius: 16 * s,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0B3F8F',
        }}
      >
        <PulseItem maxScale={1.04} duration={1500} pauseMs={900}>
          <PlayerAvatar
            id={avatarId}
            imageUrl={profileImageUrl}
            size={82 * s}
            borderRadius={11 * s}
            testID="home-profile-avatar"
          />
        </PulseItem>
      </PressableBounce>

      <OnlineStatusRipple
        size={22 * s}
        style={box(88, 6, 22, 22, { zIndex: 5 })}
      />

      {/* Crown and competitive rating */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPressProfile}
        style={box(14, 104, 84, 100, {
          alignItems: 'center',
          justifyContent: 'flex-start',
          backgroundColor: 'transparent',
        })}
      >
        <Text
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            textAlign: 'center',
            fontSize: 48 * s,
            lineHeight: 54 * s,
            color: '#FFFFFF',
            includeFontPadding: false,
          }}
        >
          ♛
        </Text>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            position: 'absolute',
            top: 62 * s,
            left: 0,
            right: 0,
            textAlign: 'center',
            fontSize: 24 * s,
            lineHeight: 20 * s,
            fontWeight: '900',
            color: '#FFF',
            includeFontPadding: false,
          }}
        >
          {formatNumber(rating)}
        </Text>
      </TouchableOpacity>

      {/* Country flag: currently uses the existing India flag asset */}
      <View
        style={box(128, 4, 62, 42, {
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <Image
          source={INDIA_FLAG}
          resizeMode="stretch"
          style={{
            width: 58 * s,
            height: 38 * s,
            borderRadius: 4 * s,
            borderWidth: 1 * s,
            borderColor: '#FFFFFF',
          }}
        />
      </View>

      {/* Real display name */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[box(200, 4, 320, 44), txt(36)]}
      >
        {playerName}
      </Text>
    </>
  );
}
