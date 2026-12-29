import React from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { BounceItem, PulseItem } from '../HomeAnimations';
import { Coin, CoinStack } from '../LudoArt';
import { FONTS } from '../../theme/typography';
import { GOLD, makeBox, makeTxt } from './homeLayout';

const REWARD_CHEST = require('../../assets/home/reward-chest.gif');
const DAILY_REWARD_IMAGE = require('../../assets/home/daily reward.png');
const MORE_GAMES_IMAGE = require('../../assets/home/More Game.png');

export type HomeRewardsProps = {
  s: number;
  sy: number;
  onPressFreeCoins: () => void;
  onPressDailyReward: () => void;
  onPressMoreGames: () => void;
};

export default function HomeRewards({
  s,
  sy,
  onPressFreeCoins,
  onPressDailyReward,
  onPressMoreGames,
}: HomeRewardsProps) {
  const box = makeBox(s, sy);
  const txt = makeTxt(s);

  return (
    <>
      {/* Bottom-Left: Reward Chest + AD + 500 */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Watch ad reward"
        activeOpacity={0.85}
        onPress={onPressFreeCoins}
        style={box(16, 1102, 168, 174)}
      >
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <PulseItem maxScale={1.04} duration={1500} pauseMs={1600}>
            <Image
              source={REWARD_CHEST}
              resizeMode="contain"
              style={{ width: 144 * s, height: 144 * s }}
            />
          </PulseItem>

          <View
            style={{
              position: 'absolute',
              left: 0,
              bottom: 6 * sy,
            }}
          >
            <BounceItem height={2.5 * sy} pauseMs={2600}>
              <CoinStack width={68 * s} height={42 * sy} />
            </BounceItem>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: 'rgba(6, 22, 56, 0.92)',
              borderWidth: 2 * s,
              borderColor: GOLD,
              borderRadius: 16 * s,
              paddingHorizontal: 10 * s,
              paddingVertical: 2 * sy,
              marginTop: -4 * sy,
            }}
          >
            <Coin size={24 * s} />
            <Text
              style={txt(24, '#FFFFFF', {
                fontFamily: FONTS.arena,
                marginLeft: 6 * s,
              })}
            >
              500
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Bottom-Center: DAILY REWARD */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Daily Reward"
        activeOpacity={0.85}
        onPress={onPressDailyReward}
        style={box(186, 1122, 310, 152)}
      >
        <Image
          source={DAILY_REWARD_IMAGE}
          resizeMode="contain"
          style={{ width: '100%', height: '100%' }}
        />
      </TouchableOpacity>

      {/* Bottom-Right: MORE GAMES (Local Pass & Play) */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="More Games"
        activeOpacity={0.85}
        onPress={onPressMoreGames}
        style={box(488, 1122, 214, 152)}
      >
        <Image
          source={MORE_GAMES_IMAGE}
          resizeMode="contain"
          style={{ width: '100%', height: '100%' }}
        />
      </TouchableOpacity>
    </>
  );
}
