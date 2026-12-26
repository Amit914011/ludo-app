import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { PColor } from '../game/gameLogic';
import { GOLD } from '../game/ludoTheme';
import { FONTS } from '../theme/typography';
import Dice3D from './Dice';
import { useReducedMotion } from './HomeAnimations';
import PlayerAvatar from './PlayerAvatar';

export type OnlineReferencePanelProps = {
  color: PColor;
  side: 'left' | 'right';
  position: 'top' | 'bottom';
  active: boolean;
  displayName: string;
  avatarId?: string;
  profileImageUrl?: string | null;
  coins?: number;
  level?: number;
  isTurn: boolean;
  isSelf?: boolean;
  canRoll?: boolean;
  diceValue?: number;
  diceRolling?: boolean;
  onRoll?: () => void;
  onRollComplete?: (value: number) => void;
  finishRank: number;
  statusLabel?: string;
  voiceStatus?: 'unmuted' | 'muted' | 'disconnected';
  onToggleMic?: () => void;
  arrowAnim: Animated.Value;
  panelWidth?: number;
};

const VB_W = 124;
const VB_H = 86;

// Shared horizontal geometry constants (left-oriented) so upper and lower inward bends
// turn at the exact same horizontal distance from the avatar-side edge.
const OUTER_X = 4;
const INNER_X = 108;
const STEP_START_X = 62;
const STEP_MID_X = 68;
const STEP_END_X = 74;

function buildSilhouettePath(isLeft: boolean): string {
  const x = (lx: number) => (isLeft ? lx : VB_W - lx);
  return [
    `M ${x(OUTER_X + 6)} 14`,
    `L ${x(STEP_START_X)} 14`,
    `Q ${x(STEP_MID_X - 1)} 14 ${x(STEP_MID_X)} 19`,
    `Q ${x(STEP_MID_X + 1)} 24 ${x(STEP_END_X)} 24`,
    `L ${x(INNER_X - 7)} 24`,
    `Q ${x(INNER_X)} 24 ${x(INNER_X)} 31`,
    `L ${x(INNER_X)} 62`,
    `Q ${x(INNER_X)} 69 ${x(INNER_X - 8)} 69`,
    `L ${x(STEP_END_X)} 69`,
    `Q ${x(STEP_MID_X + 1)} 69 ${x(STEP_MID_X)} 75.5`,
    `Q ${x(STEP_MID_X - 1)} 82 ${x(STEP_START_X)} 82`,
    `L ${x(OUTER_X + 6)} 82`,
    `Q ${x(OUTER_X)} 82 ${x(OUTER_X)} 75`,
    `L ${x(OUTER_X)} 20`,
    `Q ${x(OUTER_X)} 14 ${x(OUTER_X + 6)} 14`,
    'Z',
  ].join(' ');
}

const LEFT_SILHOUETTE_PATH = buildSilhouettePath(true);
const RIGHT_SILHOUETTE_PATH = buildSilhouettePath(false);

const CoinStackIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Ellipse cx="10" cy="17" rx="7" ry="3.2" fill="#D97706" stroke="#92400E" strokeWidth="1.2" />
    <Ellipse cx="10" cy="13.5" rx="7" ry="3.2" fill="#F59E0B" stroke="#92400E" strokeWidth="1.2" />
    <Ellipse cx="10" cy="10" rx="7" ry="3.2" fill="#FCD34D" stroke="#B45309" strokeWidth="1.2" />
    <Circle cx="16.5" cy="16.5" r="4.8" fill="#FBBF24" stroke="#92400E" strokeWidth="1.2" />
    <Circle cx="16.5" cy="16.5" r="2.6" fill="#FDE68A" />
  </Svg>
);

const OnlineReferencePanel = React.memo(function OnlineReferencePanel({
  color,
  side,
  position,
  active,
  displayName,
  avatarId = 'default',
  profileImageUrl = null,
  coins,
  level,
  isTurn,
  isSelf = false,
  canRoll = false,
  diceValue = 1,
  diceRolling = false,
  onRoll,
  onRollComplete,
  finishRank,
  statusLabel,
  voiceStatus,
  onToggleMic,
  arrowAnim,
  panelWidth = 154,
}: OnlineReferencePanelProps) {
  const scale = panelWidth / VB_W;
  const cardHeight = Math.round(VB_H * scale);
  const coinBarHeight = 16;
  const totalHeight = cardHeight + coinBarHeight;
  const reducedMotion = useReducedMotion();
  const dicePulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!canRoll || diceRolling || !isTurn || !active || reducedMotion) {
      dicePulse.stopAnimation();
      dicePulse.setValue(1);
      return;
    }
    dicePulse.stopAnimation();
    dicePulse.setValue(1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(dicePulse, {
          toValue: 1.08,
          duration: 650,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(dicePulse, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [active, canRoll, dicePulse, diceRolling, isTurn, reducedMotion]);

  if (!active) {
    return <View style={{ width: panelWidth, height: totalHeight }} />;
  }

  const isLeft = side === 'left';
  const pathD = isLeft ? LEFT_SILHOUETTE_PATH : RIGHT_SILHOUETTE_PATH;

  const avatarX = (isLeft ? 13 : VB_W - 13 - 42) * scale;
  const avatarY = 22 * scale;
  const avatarSize = Math.round(42 * scale);
  const avatarInner = Math.round(36 * scale);

  const nameLeft = (isLeft ? 6 : VB_W - 6 - 56) * scale;
  const nameWidth = 56 * scale;
  const nameTop = 65 * scale;

  // Lvl sits OUTSIDE the stepped-up bottom-inner gold border
  const lvlLeft = (isLeft ? 68 : VB_W - 68 - 46) * scale;
  const lvlWidth = 46 * scale;
  const lvlTop = 71 * scale;

  const slotVx = isLeft ? 65 : VB_W - 65 - 40;
  const slotLeft = slotVx * scale;
  const slotTop = 27 * scale;
  const slotSize = Math.round(40 * scale);

const giftCx = isLeft ? 75 : VB_W - 75;
const giftCy = 15;

  const formattedCoins =
    typeof coins === 'number' ? coins.toLocaleString() : '—';

  const coinsRow = (
    <View
      testID={`online-player-coins-${color}`}
      style={[
        styles.coinsRow,
        !isLeft && styles.coinsRowRight,
        { height: coinBarHeight },
      ]}
    >
      <CoinStackIcon size={14} />
      <Text style={styles.coinsText} numberOfLines={1}>
        {formattedCoins}
      </Text>
    </View>
  );

  return (
    <View
      testID={`online-player-card-${color}`}
      style={[styles.outerCol, { width: panelWidth, height: totalHeight }]}
    >
      {position === 'top' && coinsRow}

      <View style={[styles.cardWrap, { width: panelWidth, height: cardHeight }]}>
        <Svg
          width={panelWidth}
          height={cardHeight}
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id={`panelBg_${color}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#0C56C9" />
              <Stop offset="1" stopColor="#073284" />
            </LinearGradient>
            <LinearGradient id={`slotBg_${color}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F7E3EE" />
              <Stop offset="1" stopColor="#E4BFC8" />
            </LinearGradient>
          </Defs>

          {/* Outer dark rim */}
          <Path
            d={pathD}
            fill="none"
            stroke="#051438"
            strokeWidth={4.5}
            strokeLinejoin="round"
          />
          {/* Main royal-blue panel + cream-gold border */}
          <Path
            d={pathD}
            fill={`url(#panelBg_${color})`}
            stroke={isTurn ? '#FFF3B0' : '#EAE4B8'}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />

          {/* Gift circle OUTSIDE the top-inner card border */}
      <G transform={`translate(${giftCx} ${giftCy}) scale(0.6) translate(${-giftCx} ${-giftCy})`}>
            <Circle
              cx={giftCx}
              cy={giftCy}
              r={11.5}
              fill="#5B1316"
              stroke="#EAE4B8"
              strokeWidth={1.6}
            />
            <Rect
              x={giftCx - 5.5}
              y={giftCy - 3.5}
              width={11}
              height={8.5}
              rx={1.5}
              fill="#DC2626"
            />
            <Rect
              x={giftCx - 6.5}
              y={giftCy - 5.5}
              width={13}
              height={3}
              rx={1}
              fill="#EF4444"
            />
            <Path
              d={`M ${giftCx} ${giftCy - 5.5} L ${giftCx} ${giftCy + 5}`}
              stroke={GOLD}
              strokeWidth={2.2}
            />
            <Path
              d={`M ${giftCx - 3} ${giftCy - 7.5} Q ${giftCx} ${giftCy - 4} ${giftCx + 3} ${giftCy - 7.5}`}
              stroke="#FDE047"
              strokeWidth={1.6}
              fill="none"
            />
          </G>

          {/* Decorative non-interactive pink-lavender dice slot */}
          <Rect
            x={slotVx}
            y={27}
            width={40}
            height={38}
            rx={7}
            fill={`url(#slotBg_${color})`}
            stroke="#D6E4FF"
            strokeWidth={1.2}
          />
        </Svg>

        {/* Square avatar frame */}
        <View
          style={[
            styles.avatarBox,
            {
              left: avatarX,
              top: avatarY,
              width: avatarSize,
              height: avatarSize,
              borderColor: isTurn ? '#39E75F' : '#1E3A8A',
              borderWidth: isTurn ? 3 : 1.5,
              opacity: finishRank > 0 ? 0.65 : 1,
            },
          ]}
        >
          <PlayerAvatar
            id={avatarId}
            imageUrl={profileImageUrl}
            size={avatarInner}
            borderRadius={4}
            testID={`online-player-photo-${color}`}
          />
          {voiceStatus ? (
            isSelf && onToggleMic ? (
              <Pressable
                testID={`online-voice-status-${color}`}
                onPress={onToggleMic}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`${displayName} voice ${voiceStatus}`}
                style={({ pressed }) => [
                  styles.voiceBadge,
                  isLeft ? styles.voiceBadgeLeft : styles.voiceBadgeRight,
                  voiceStatus === 'unmuted'
                    ? styles.voiceBadgeUnmuted
                    : voiceStatus === 'muted'
                      ? styles.voiceBadgeMuted
                      : styles.voiceBadgeDisconnected,
                  pressed && { opacity: 0.78, transform: [{ scale: 0.94 }] },
                ]}
              >
                <Svg width={11} height={11} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 2.5 C10.3 2.5 9 3.8 9 5.5 V11.5 C9 13.2 10.3 14.5 12 14.5 C13.7 14.5 15 13.2 15 11.5 V5.5 C15 3.8 13.7 2.5 12 2.5 Z"
                    fill={voiceStatus === 'disconnected' ? '#94A3B8' : '#FFFFFF'}
                  />
                  <Path
                    d="M6.5 11.5 C6.5 14.5 9 17 12 17 C15 17 17.5 14.5 17.5 11.5 M12 17 V20.5 M8.5 20.5 H15.5"
                    stroke={voiceStatus === 'disconnected' ? '#94A3B8' : '#FFFFFF'}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                  />
                  {voiceStatus !== 'unmuted' && (
                    <Line
                      x1={4}
                      y1={4}
                      x2={20}
                      y2={20}
                      stroke={voiceStatus === 'muted' ? '#FCA5A5' : '#64748B'}
                      strokeWidth={2.6}
                      strokeLinecap="round"
                    />
                  )}
                </Svg>
              </Pressable>
            ) : (
              <View
                testID={`online-voice-status-${color}`}
                pointerEvents="none"
                accessibilityLabel={`${displayName} voice ${voiceStatus}`}
                style={[
                  styles.voiceBadge,
                  isLeft ? styles.voiceBadgeLeft : styles.voiceBadgeRight,
                  voiceStatus === 'unmuted'
                    ? styles.voiceBadgeUnmuted
                    : voiceStatus === 'muted'
                      ? styles.voiceBadgeMuted
                      : styles.voiceBadgeDisconnected,
                ]}
              >
                <Svg width={11} height={11} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 2.5 C10.3 2.5 9 3.8 9 5.5 V11.5 C9 13.2 10.3 14.5 12 14.5 C13.7 14.5 15 13.2 15 11.5 V5.5 C15 3.8 13.7 2.5 12 2.5 Z"
                    fill={voiceStatus === 'disconnected' ? '#94A3B8' : '#FFFFFF'}
                  />
                  <Path
                    d="M6.5 11.5 C6.5 14.5 9 17 12 17 C15 17 17.5 14.5 17.5 11.5 M12 17 V20.5 M8.5 20.5 H15.5"
                    stroke={voiceStatus === 'disconnected' ? '#94A3B8' : '#FFFFFF'}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                  />
                  {voiceStatus !== 'unmuted' && (
                    <Line
                      x1={4}
                      y1={4}
                      x2={20}
                      y2={20}
                      stroke={voiceStatus === 'muted' ? '#FCA5A5' : '#64748B'}
                      strokeWidth={2.6}
                      strokeLinecap="round"
                    />
                  )}
                </Svg>
              </View>
            )
          ) : null}
          {statusLabel ? (
            <View style={styles.statusTag}>
              <Text style={styles.statusText} numberOfLines={1}>
                {statusLabel}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Dice rendered inside every active player's card dice slot */}
        {finishRank === 0 && (
          <Pressable
            testID={isSelf ? 'online-roll-btn' : `online-dice-${color}`}
            disabled={!canRoll}
            onPress={onRoll}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${displayName} dice`}
            style={[
              styles.diceSlotPressable,
              {
                left: slotLeft,
                top: slotTop,
                width: slotSize,
                height: slotSize,
              },
            ]}
          >
            <Animated.View
              testID={canRoll ? 'online-dice-pulse' : undefined}
              pointerEvents="none"
              style={[
                styles.diceSlotCenter,
                {
                  opacity: isTurn ? 1 : 0.78,
                  transform: [{ scale: dicePulse }],
                },
              ]}
            >
              <Dice3D
                value={diceValue}
                rolling={diceRolling}
                size={Math.round(slotSize * 1.65)}
                onRollComplete={isTurn ? onRollComplete : undefined}
              />
            </Animated.View>
          </Pressable>
        )}

        {/* Rank badge inside decorative slot only when player finished */}
        {finishRank > 0 && (
          <View
            pointerEvents="none"
            style={[
              styles.rankOverlay,
              {
                left: slotLeft,
                top: slotTop,
                width: slotSize,
                height: slotSize,
              },
            ]}
          >
            <Text style={styles.rankText}>
              {finishRank === 1 ? '1ST' : finishRank === 2 ? '2ND' : '3RD'}
            </Text>
          </View>
        )}

        {/* Username inside extended bottom-outer tab */}
        <View
          pointerEvents="none"
          style={[
            styles.nameWrap,
            { left: nameLeft, top: nameTop, width: nameWidth },
          ]}
        >
          <Text
            style={styles.nameText}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {displayName}
          </Text>
        </View>

        {/* Level label OUTSIDE the stepped-up bottom-inner border */}
        <View
          pointerEvents="none"
          style={[
            styles.lvlWrap,
            { left: lvlLeft, top: lvlTop, width: lvlWidth },
          ]}
        >
          <Text style={styles.lvlText} numberOfLines={1}>
            {`Lvl ${typeof level === 'number' ? level : '—'}`}
          </Text>
        </View>

        {/* Animated active-player arrow beside the avatar */}
        {isTurn && finishRank === 0 && (
          <Animated.View
            testID={`online-turn-arrow-${color}`}
            pointerEvents="none"
            style={[
              styles.arrowWrap,
              isLeft
                ? { right: -15, top: avatarY + avatarSize / 2 - 14 }
                : { left: -15, top: avatarY + avatarSize / 2 - 14 },
              {
                transform: [
                  {
                    translateX: arrowAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: isLeft ? [0, -5] : [0, 5],
                    }),
                  },
                ],
              },
            ]}
          >
            <Text style={styles.arrowText}>{isLeft ? '◀' : '▶'}</Text>
          </Animated.View>
        )}
      </View>

      {position === 'bottom' && coinsRow}
    </View>
  );
});

const styles = StyleSheet.create({
  outerCol: {
    flexDirection: 'column',
    justifyContent: 'center',
  },
  coinsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
  },
  coinsRowRight: {
    justifyContent: 'flex-end',
  },
  coinsText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  cardWrap: {
    position: 'relative',
  },
  avatarBox: {
    position: 'absolute',
    borderRadius: 5,
    backgroundColor: '#8B6BAE',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  statusTag: {
    position: 'absolute',
    bottom: -6,
    backgroundColor: '#061638',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 5,
    paddingHorizontal: 3,
  },
  statusText: {
    color: '#E0F2FE',
    fontSize: 7.5,
    fontFamily: FONTS.bold,
  },
  voiceBadge: {
    position: 'absolute',
    top: -6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
  },
  voiceBadgeLeft: { left: -6 },
  voiceBadgeRight: { right: -6 },
  voiceBadgeUnmuted: {
    backgroundColor: '#16A34A',
    borderColor: '#86EFAC',
  },
  voiceBadgeMuted: {
    backgroundColor: '#991B1B',
    borderColor: '#FCA5A5',
  },
  voiceBadgeDisconnected: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderColor: '#64748B',
  },
  rankOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  diceSlotPressable: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  diceSlotCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  rankText: {
    color: '#071E54',
    fontFamily: FONTS.display,
    fontSize: 14,
  },
  nameWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 10,
    textAlign: 'center',
  },
  lvlWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lvlText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  arrowWrap: {
    position: 'absolute',
    width: 24,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    color: GOLD,
    fontSize: 22,
    fontWeight: '900',
  },
});

export default OnlineReferencePanel;
