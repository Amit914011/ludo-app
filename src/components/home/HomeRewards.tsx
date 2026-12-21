import React from 'react';
import { Text, View } from 'react-native';
import {
  BounceItem,
  PressableBounce,
  PulseItem,
  SlowSpinItem,
} from '../HomeAnimations';
import { CoinStack, PlayButton, SpinWheel } from '../LudoArt';
import { GOLD, makeBox, makeTxt } from './homeLayout';

export type HomeRewardsProps = {
  s: number;
  sy: number;
  onPressFreeCoins: () => void;
  onPressSpinWheel: () => void;
};

export default function HomeRewards({
  s,
  sy,
  onPressFreeCoins,
  onPressSpinWheel,
}: HomeRewardsProps) {
  const box = makeBox(s, sy);
  const txt = makeTxt(s);

  return (
    <>
      {/* Free coins */}
      <PressableBounce
        activeOpacity={0.85}
        onPress={onPressFreeCoins}
        style={box(10, 1130, 130, 150)}
      >
        <View style={{ alignItems: 'center' }}>
          <PulseItem maxScale={1.06} duration={900} pauseMs={2200} delay={1100}>
            <PlayButton width={96 * s} height={78 * s} />
          </PulseItem>

          <View style={{ marginTop: -16 * s }}>
            <BounceItem height={2.5 * sy} pauseMs={2800} delay={1300}>
              <CoinStack width={120 * s} height={46 * s} />
            </BounceItem>
          </View>

          <View
            style={{
              marginTop: -4 * s,
              backgroundColor: '#0B3F8F',
              borderWidth: 2 * s,
              borderColor: GOLD,
              borderRadius: 8 * s,
              paddingHorizontal: 8 * s,
            }}
          >
            <Text style={txt(18, '#FFF', { textShadowRadius: 0 })}>
              +300 COINS
            </Text>
          </View>
        </View>
      </PressableBounce>

      <View
        pointerEvents="none"
        style={box(118, 1152, 36, 36, {
          borderRadius: 18 * s,
          backgroundColor: '#D62A2A',
          borderWidth: 3 * s,
          borderColor: '#FFF',
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <Text style={txt(22, '#FFF', { textShadowRadius: 0 })}>5</Text>
      </View>

      {/* Footer */}
      <View
        pointerEvents="none"
        style={box(190, 1214, 340, 60, {
          alignItems: 'center',
        })}
      >
        <Text style={{ fontSize: 30 * s }}>👑</Text>

        <Text style={txt(26, '#FFF')}>
          © LUDO <Text style={{ color: GOLD }}>ARENA</Text>
          <Text style={txt(20, '#CFE2FF')}> v1.0.0</Text>
        </Text>
      </View>

      {/* Spin wheel */}
      <PressableBounce
        activeOpacity={0.85}
        onPress={onPressSpinWheel}
        style={box(590, 1140, 120, 135)}
      >
        <View style={{ alignItems: 'center' }}>
          <SlowSpinItem duration={7000}>
            <SpinWheel size={104 * s} />
          </SlowSpinItem>

          <View style={{ marginTop: -10 * s }}>
            <BounceItem height={2.5 * sy} pauseMs={3000} delay={1500}>
              <CoinStack width={124 * s} height={46 * s} />
            </BounceItem>
          </View>
        </View>
      </PressableBounce>
    </>
  );
}
