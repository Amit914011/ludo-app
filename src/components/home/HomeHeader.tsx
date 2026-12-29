import React from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  BounceItem,
  OnlineStatusRipple,
  PressableBounce,
  PulseItem,
} from '../HomeAnimations';
import PlayerAvatar from '../PlayerAvatar';
import { FONTS } from '../../theme/typography';
import { formatNumber, GOLD, makeBox, makeTxt } from './homeLayout';

const INDIA_FLAG = require('../../assets/indiaflage.png');
const COIN_ICON = require('../../assets/home/coin.png');
const GEM_ICON = require('../../assets/home/gem.png');
const PLUS_ICON = require('../../assets/home/plus.png');
const SETTING_ICON = require('../../assets/home/setting.png');
const LEAGUE_EMBLEM = require('../../assets/home/league.png');
const PASS_EMBLEM = require('../../assets/home/pass.png');
const RANK_EMBLEM = require('../../assets/home/rank.png');

export type HomeHeaderProps = {
  s: number;
  sy: number;
  playerName: string;
  avatarId?: string;
  profileImageUrl?: string | null;
  level: number;
  rating: number;
  coins: number;
  gems: number;
  isOnline?: boolean;
  onPressProfile: () => void;
  onPressStore: () => void;
  onPressSettings: () => void;
  onPressLeaderboard: () => void;
  onPressPass: () => void;
};

export default function HomeHeader({
  s,
  sy,
  avatarId = 'default',
  profileImageUrl = null,
  level,
  coins,
  gems,
  isOnline = false,
  onPressProfile,
  onPressStore,
  onPressSettings,
  onPressLeaderboard,
  onPressPass,
}: HomeHeaderProps) {
  const box = makeBox(s, sy);
  const txt = makeTxt(s);

  return (
    <>
      {/* Top header shifted upward by 10 dp */}
      <View style={{ marginTop: -10 }}>
        {/* Subtle bottom separator line */}
        <View
          pointerEvents="none"
          style={box(0, 0, 720, 72, {
            backgroundColor: 'transparent',
            borderBottomWidth: 1,
            borderBottomColor: 'rgba(186, 230, 253, 0.25)',
          })}
        />

        {/* Profile Avatar + Level Shield + Online Dot */}
        <PressableBounce
          activeOpacity={0.85}
          onPress={onPressProfile}
          accessibilityLabel="Profile"
          style={{
            position: 'absolute',
            left: 38 * s,
            top: 8 * sy,
            width: 78 * s,
            height: 78 * s,
            borderWidth: 3.5 * s,
            borderColor: GOLD,
            borderRadius: 14 * s,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0B3F8F',
            zIndex: 8,
          }}
        >
          <PlayerAvatar
            id={avatarId}
            imageUrl={profileImageUrl}
            size={72 * s}
            borderRadius={10 * s}
            testID="home-profile-avatar"
          />
        </PressableBounce>

        {/* Level shield badge over top-left of avatar */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 12 * s,
            top: 6 * sy,
            width: 44 * s,
            height: 48 * sy,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
          }}
        >
          <Svg width={44 * s} height={48 * sy} viewBox="0 0 44 48">
            <Path
              d="M4 6 L22 2 L40 6 L38 28 C36 38 22 46 22 46 C22 46 8 38 6 28 Z"
              fill="#1D4ED8"
              stroke="#FFD44D"
              strokeWidth="3"
            />
          </Svg>
          <Text
            style={{
              position: 'absolute',
              color: '#FFFFFF',
              fontSize: 19 * s,
              fontFamily: FONTS.arena,
              includeFontPadding: false,
            }}
          >
            {level}
          </Text>
        </View>

        {isOnline && (
          <OnlineStatusRipple
            size={18 * s}
            style={box(104, 4, 18, 18, { zIndex: 11 })}
          />
        )}

        {/* Country flag */}
        <View
          style={box(134, 16, 62, 42, {
            borderRadius: 6 * s,
            borderWidth: 2 * s,
            borderColor: '#FFFFFF',
            overflow: 'hidden',
            zIndex: 8,
          })}
        >
          <Image
            source={INDIA_FLAG}
            resizeMode="cover"
            style={{ width: '100%', height: '100%' }}
          />
        </View>

        {/* Separate Coin Section */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onPressStore}
          accessibilityLabel="Coins store"
          style={box(208, 8, 200, 56, {
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: 'rgba(10, 36, 98, 0.88)',
            borderWidth: 1.5 * s,
            borderColor: 'rgba(255, 212, 77, 0.72)',
            borderRadius: 28 * s,
            paddingLeft: 8 * s,
            paddingRight: 8 * s,
            shadowColor: '#38BDF8',
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.55,
            shadowRadius: 6 * s,
            elevation: 6,
            overflow: 'hidden',
            zIndex: 8,
          })}
        >
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 2 * sy,
              left: 10 * s,
              right: 10 * s,
              height: 15 * sy,
              borderRadius: 10 * s,
              backgroundColor: 'rgba(255, 255, 255, 0.14)',
            }}
          />
          <BounceItem height={2.5 * sy} pauseMs={2400} delay={200}>
            <Image
              source={COIN_ICON}
              resizeMode="contain"
              style={{ width: 56 * s, height: 56 * s }}
            />
          </BounceItem>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              txt(32, '#FFFFFF', {
                textAlign: 'center',
                flex: 1,
                includeFontPadding: false,
              }),
            ]}
          >
            {formatNumber(coins)}
          </Text>
          <View style={{ marginLeft: 'auto' }}>
            <PulseItem
              maxScale={1.08}
              duration={1100}
              pauseMs={1600}
              delay={400}
            >
              <Image
                source={PLUS_ICON}
                resizeMode="contain"
                style={{ width: 36 * s, height: 36 * s }}
              />
            </PulseItem>
          </View>
        </TouchableOpacity>

        {/* Separate Gem Section */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onPressStore}
          accessibilityLabel="Gems store"
          style={box(416, 8, 194, 56, {
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: 'rgba(10, 36, 98, 0.88)',
            borderWidth: 1.5 * s,
            borderColor: 'rgba(255, 212, 77, 0.72)',
            borderRadius: 28 * s,
            paddingLeft: 8 * s,
            paddingRight: 8 * s,
            shadowColor: '#38BDF8',
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.55,
            shadowRadius: 6 * s,
            elevation: 6,
            overflow: 'hidden',
            zIndex: 8,
          })}
        >
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 2 * sy,
              left: 10 * s,
              right: 10 * s,
              height: 15 * sy,
              borderRadius: 10 * s,
              backgroundColor: 'rgba(255, 255, 255, 0.14)',
            }}
          />
          <PulseItem maxScale={1.07} duration={1000} pauseMs={2000} delay={500}>
            <Image
              source={GEM_ICON}
              resizeMode="contain"
              style={{ width: 54 * s, height: 54 * s }}
            />
          </PulseItem>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              txt(32, '#FFFFFF', {
                textAlign: 'center',
                flex: 1,
                includeFontPadding: false,
              }),
            ]}
          >
            {formatNumber(gems)}
          </Text>
          <View style={{ marginLeft: 'auto' }}>
            <PulseItem
              maxScale={1.08}
              duration={1100}
              pauseMs={1600}
              delay={800}
            >
              <Image
                source={PLUS_ICON}
                resizeMode="contain"
                style={{ width: 36 * s, height: 36 * s }}
              />
            </PulseItem>
          </View>
        </TouchableOpacity>

        {/* Top-right Settings Image */}
        <PressableBounce
          accessibilityLabel="Settings"
          activeOpacity={0.85}
          onPress={onPressSettings}
          style={box(618, 4, 86, 70, {
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9,
          })}
        >
          <Image
            source={SETTING_ICON}
            resizeMode="contain"
            style={{
              width: 64 * s,
              height: 64 * s,
            }}
          />
        </PressableBounce>
      </View>

      {/* Left Widget 1: League Emblem */}
      <TouchableOpacity
        testID="home-league-btn"
        activeOpacity={0.85}
        onPress={onPressLeaderboard}
        style={box(12, 92, 142, 140, {
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 8,
        })}
      >
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Image
            source={LEAGUE_EMBLEM}
            resizeMode="contain"
            style={{
              width: 138 * s,
              height: 132 * sy,
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 6 * s,
              right: 6 * s,
              bottom: 22 * sy,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={txt(28, '#FFFFFF', {
                fontFamily: FONTS.display,
                fontWeight: '800',
                textAlign: 'center',
                textShadowColor: 'rgba(0, 0, 0, 0.8)',
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 2,
              })}
            >
              LEAGUE
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Left Widget 2: PASS Ticket */}
      <TouchableOpacity
        testID="home-pass-btn"
        activeOpacity={0.85}
        onPress={onPressPass}
        style={box(12, 256, 142, 128, {
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 8,
        })}
      >
        <Image
          source={PASS_EMBLEM}
          resizeMode="contain"
          style={{
            width: 134 * s,
            height: 124 * sy,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 10 * s,
            right: 10 * s,
            bottom: 20 * sy,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={txt(30, '#FFFFFF', {
              fontFamily: FONTS.display,
              fontWeight: '800',
              textAlign: 'center',
              textShadowColor: 'rgba(0, 0, 0, 0.8)',
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 2,
            })}
          >
            30 D 24H
          </Text>
        </View>
      </TouchableOpacity>

      {/* Right Widget: Rank Globe Emblem */}
      <TouchableOpacity
        testID="home-rank-btn"
        activeOpacity={0.85}
        onPress={onPressLeaderboard}
        style={box(566, 92, 142, 164, {
          alignItems: 'center',
          justifyContent: 'flex-start',
          zIndex: 8,
        })}
      >
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Image
            source={RANK_EMBLEM}
            resizeMode="contain"
            style={{
              width: 138 * s,
              height: 132 * sy,
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 14 * s,
              right: 14 * s,
              bottom: 23 * sy,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={txt(36, '#5c0101', {
                fontFamily: FONTS.display,
                fontWeight: '900',
                textAlign: 'center',
                textShadowColor: 'rgba(255, 255, 255, 0.7)',
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 1,
              })}
            >
              RANK
            </Text>
          </View>
        </View>
        <Text
          numberOfLines={1}
          style={txt(34, GOLD, {
            fontFamily: FONTS.display,
            fontWeight: '900',
            marginTop: -26 * sy,
            textShadowColor: 'rgba(0, 0, 0, 0.85)',
            textShadowOffset: { width: 0, height: 1 },
            textShadowRadius: 2,
          })}
        >
          NO. 1
        </Text>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 6 * s,
            top: 2 * sy,
            width: 32 * s,
            height: 32 * s,
            borderRadius: 16 * s,
            backgroundColor: '#E11D48',
            borderWidth: 2.5 * s,
            borderColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={txt(18, '#FFFFFF', { fontFamily: FONTS.arena })}>!</Text>
        </View>
      </TouchableOpacity>
    </>
  );
}
