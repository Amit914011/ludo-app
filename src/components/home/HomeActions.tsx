import React from 'react';
import { FloatingItem, PressableBounce } from '../HomeAnimations';
import { GearIcon, SnakeLadderIcon, TrophyIcon } from '../LudoArt';
import { AlertBadge, makeGoldFrame } from './homeLayout';

export type HomeActionsProps = {
  s: number;
  sy: number;
  onPressLeaderboard: () => void;
  onPressSettings: () => void;
  onPressRules: () => void;
};

export default function HomeActions({
  s,
  sy,
  onPressLeaderboard,
  onPressSettings,
  onPressRules,
}: HomeActionsProps) {
  const goldFrame = makeGoldFrame(s, sy);

  return (
    <>
      <PressableBounce
        activeOpacity={0.85}
        onPress={onPressLeaderboard}
        style={goldFrame(125, 980, 135, 115, 34)}
      >
        <TrophyIcon size={84 * s} />
      </PressableBounce>

      <AlertBadge x={118} y={972} s={s} sy={sy} />

      <PressableBounce
        activeOpacity={0.85}
        onPress={onPressSettings}
        style={goldFrame(293, 980, 135, 115, 34)}
      >
        <GearIcon size={84 * s} />
      </PressableBounce>

      <PressableBounce
        activeOpacity={0.85}
        onPress={onPressRules}
        style={goldFrame(473, 980, 135, 115, 34)}
      >
        <FloatingItem amplitude={3 * sy} duration={2100} delay={500}>
          <SnakeLadderIcon size={84 * s} />
        </FloatingItem>
      </PressableBounce>
    </>
  );
}
