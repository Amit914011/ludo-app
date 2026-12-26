import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { PColor } from '../game/gameLogic';
import { GOLD, THEME } from '../game/ludoTheme';
import { FONTS } from '../theme/typography';
import Dice3D, { DICE_BORDER, DICE_SVG, DICE_TILE } from './Dice';
import PlayerAvatar from './PlayerAvatar';
import { TokenPin } from './Token';

export type PlayerPanelProps = {
  color: PColor;
  side: 'left' | 'right';
  active: boolean;
  playerName: string;
  finishRank: number;
  isTurn: boolean;
  canRoll: boolean;
  zooming: boolean;
  zoomScale: Animated.Value | Animated.AnimatedInterpolation<number>;
  diceValue: number;
  diceRolling: boolean;
  onRoll: () => void;
  avatarId?: string;
  statusLabel?: string;
  diceTestID?: string;
};

const PlayerPanel = React.memo(function PlayerPanel({
  color,
  side,
  active,
  playerName,
  finishRank,
  isTurn,
  canRoll,
  zooming,
  zoomScale,
  diceValue,
  diceRolling,
  onRoll,
  avatarId,
  statusLabel,
  diceTestID,
}: PlayerPanelProps) {
  if (!active) {
    return <View style={styles.panelSpacer} />;
  }

  const t = THEME[color];
  const playerDone = finishRank > 0;

  const avatar = (
    <View
      style={[
        styles.avatarBox,
        {
          borderColor: playerDone || isTurn ? GOLD : '#2B6FC9',
          opacity: playerDone ? 0.72 : 1,
        },
      ]}
    >
      {avatarId ? (
        <PlayerAvatar id={avatarId} size={42} />
      ) : (
        <TokenPin color={color} size={32} />
      )}
      {statusLabel ? (
        <View style={styles.statusTag}>
          <Text style={styles.statusTagText} numberOfLines={1}>
            {statusLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );

  const diceBox = playerDone ? (
    <View
      pointerEvents="none"
      accessibilityLabel={`${playerName} finished rank ${finishRank}`}
      style={[
        styles.diceBox,
        styles.finishedBadgeBox,
        { borderColor: GOLD },
      ]}
    >
      <Text style={styles.finishedRankText}>
        {finishRank === 1 ? '1ST' : finishRank === 2 ? '2ND' : '3RD'}
      </Text>
    </View>
  ) : (
    <Pressable
      testID={diceTestID}
      disabled={!canRoll}
      onPress={onRoll}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`${playerName} dice`}
    >
      <Animated.View
        style={[
          styles.diceBox,
          {
            backgroundColor: isTurn ? `${t.main}99` : `${t.main}44`,
            borderColor: isTurn ? GOLD : 'rgba(255,255,255,0.35)',
            transform: [{ scale: zooming ? zoomScale : 1 }],
          },
        ]}
      >
        <View pointerEvents="none" style={styles.diceSvgWrap}>
          <Dice3D value={diceValue} rolling={diceRolling} size={DICE_SVG} />
        </View>
      </Animated.View>
    </Pressable>
  );

  const arrow = (
    <Text style={[styles.arrow, { opacity: isTurn ? 1 : 0 }]}>
      {side === 'left' ? '◀' : '▶'}
    </Text>
  );

  return (
    <View style={styles.panel}>
      {side === 'left' ? (
        <>
          {avatar}
          {diceBox}
          {arrow}
        </>
      ) : (
        <>
          {arrow}
          {diceBox}
          {avatar}
        </>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  panel: {
    flex: 1,
    maxWidth: 172,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelSpacer: { flex: 1, maxWidth: 172, height: 70 },
  avatarBox: {
    width: 56,
    height: 62,
    borderRadius: 10,
    borderWidth: 3,
    backgroundColor: '#0B3F8F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  diceBox: {
    width: DICE_TILE,
    height: DICE_TILE,
    borderRadius: 12,
    borderWidth: DICE_BORDER,
    marginHorizontal: 6,
    overflow: 'visible',
  },
  diceSvgWrap: {
    position: 'absolute',
    width: DICE_SVG,
    height: DICE_SVG,
    left: (DICE_TILE - DICE_BORDER * 2 - DICE_SVG) / 2,
    top: (DICE_TILE - DICE_BORDER * 2 - DICE_SVG) / 2,
  },
  arrow: { color: '#FF9A1F', fontSize: 22, width: 24, textAlign: 'center' },
  finishedBadgeBox: {
    backgroundColor: 'rgba(10, 71, 160, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.78,
  },
  finishedRankText: {
    color: GOLD,
    fontSize: 16,
    fontFamily: FONTS.display,
    letterSpacing: 0.6,
    includeFontPadding: false,
  },
  statusTag: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: '#061638',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  statusTagText: {
    color: '#E0F2FE',
    fontSize: 8.5,
    fontFamily: FONTS.bold,
  },
});

export default PlayerPanel;
