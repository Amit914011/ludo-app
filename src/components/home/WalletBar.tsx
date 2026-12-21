import React from 'react';
import { Text, View } from 'react-native';
import { BounceItem, PressableBounce, PulseItem } from '../HomeAnimations';
import { Coin, Gem } from '../LudoArt';
import {
  AlertBadge,
  formatNumber,
  GOLD,
  makeGoldFrame,
  makePill,
  makeTxt,
} from './homeLayout';

export type WalletBarProps = {
  s: number;
  sy: number;
  coins: number;
  gems: number;
  onPressStore: () => void;
};

export default function WalletBar({
  s,
  sy,
  coins,
  gems,
  onPressStore,
}: WalletBarProps) {
  const txt = makeTxt(s);
  const pill = makePill(s, sy);
  const goldFrame = makeGoldFrame(s, sy);

  const plusBtn = (
    <View
      style={{
        width: 40 * s,
        height: 40 * s,
        borderRadius: 20 * s,
        backgroundColor: '#0B3F8F',
        borderWidth: 3 * s,
        borderColor: GOLD,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 'auto',
        marginRight: 4 * s,
      }}
    >
      <Text style={txt(32, GOLD, { marginTop: -4 * s })}>+</Text>
    </View>
  );

  return (
    <>
      {/* Real coin balance */}
      <View style={pill(535, 2, 175, 52)}>
        <BounceItem height={3.5 * sy} pauseMs={2600} delay={300}>
          <Coin size={40 * s} />
        </BounceItem>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={txt(28, '#FFF', { marginLeft: 8 * s, flexShrink: 1 })}
        >
          {formatNumber(coins)}
        </Text>
        {plusBtn}
      </View>

      {/* Real gem balance */}
      <View style={pill(530, 74, 185, 62)}>
        <PulseItem maxScale={1.09} duration={950} pauseMs={1800} delay={600}>
          <Gem size={46 * s} />
        </PulseItem>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={txt(30, '#FFF', { marginLeft: 10 * s, flexShrink: 1 })}
        >
          {formatNumber(gems)}
        </Text>
        {plusBtn}
      </View>

      {/* Store */}
      <PressableBounce
        activeOpacity={0.85}
        onPress={onPressStore}
        style={goldFrame(550, 152, 165, 62, 18)}
      >
        <BounceItem height={3 * sy} pauseMs={3200} delay={900}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 36 * s }}>🛒</Text>
            <Text style={txt(34, '#FFF', { marginLeft: 8 * s })}>Store</Text>
          </View>
        </BounceItem>
      </PressableBounce>

      <AlertBadge x={540} y={146} s={s} sy={sy} />
    </>
  );
}
