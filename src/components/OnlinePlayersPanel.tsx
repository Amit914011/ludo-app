import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import LiquidLightBorder from './LiquidLightBorder';
import PlayerAvatar from './PlayerAvatar';
import { FONTS } from '../theme/typography';
import type {
  OnlinePlayerSummary,
  QuickMatchInviteSession,
} from '../services/realtimeClient';

const GOLD = '#FFC21A';

function CheckboxControl({
  checked,
  disabled,
}: {
  checked: boolean;
  disabled: boolean;
}) {
  return (
    <View
      style={[
        styles.checkboxBox,
        checked && styles.checkboxBoxChecked,
        disabled && !checked && styles.checkboxBoxDisabled,
      ]}
    >
      {checked ? (
        <Svg width={13} height={13} viewBox="0 0 24 24">
          <Path
            d="M4.5 12.5 L9.5 17.5 L19.5 6.5"
            stroke="#061638"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      ) : null}
    </View>
  );
}

type Props = {
  currentUserId: string;
  playerCount: 2 | 3 | 4;
  modeName: string;
  tierName: string;
  players: OnlinePlayerSummary[];
  selectedIds: string[];
  loading: boolean;
  busy: boolean;
  invite: QuickMatchInviteSession | null;
  onToggleSelect: (userId: string) => void;
  onRefresh: () => void;
  onConfirm: () => void;
  onCancelInvite: () => void;
  onChangeSetup: () => void;
};

const AVAILABILITY_LABEL: Record<OnlinePlayerSummary['availability'], string> = {
  available: 'Available',
  busy: 'Busy',
  in_match: 'In Match',
};

export default function OnlinePlayersPanel({
  currentUserId,
  playerCount,
  modeName,
  tierName,
  players,
  selectedIds,
  loading,
  busy,
  invite,
  onToggleSelect,
  onRefresh,
  onConfirm,
  onCancelInvite,
  onChangeSetup,
}: Props) {
  const requiredOpponents = playerCount - 1;
  const remaining = Math.max(0, requiredOpponents - selectedIds.length);
  const availablePlayers = players.filter(
    p => p.userId !== currentUserId && p.online && p.availability === 'available',
  );
  const isPendingInvite = invite !== null && invite.state === 'pending';

  return (
    <View testID="online-players-panel" style={styles.wrap}>
      <LiquidLightBorder
        borderRadius={20}
        borderWidth={1.5}
        durationMs={4500}
        gradientId="onlinePlayersHeader"
        innerBackgroundColor="rgba(8, 26, 69, 0.9)"
      >
        <View style={styles.summaryCard}>
          <View style={styles.spread}>
            <View style={styles.flex}>
              <Text style={styles.heading}>Select Opponents</Text>
              <Text style={styles.meta}>
                {playerCount} Players • {modeName} • {tierName}
              </Text>
            </View>
            <TouchableOpacity
              testID="refresh-online-players-btn"
              accessibilityRole="button"
              accessibilityLabel="Refresh online players"
              disabled={loading || busy}
              onPress={onRefresh}
              style={[styles.smallBtn, (loading || busy) && styles.dim]}
            >
              <Text style={styles.smallBtnText}>
                {loading ? 'Loading…' : 'Refresh'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.countBar}>
            <Text testID="selected-opponents-count" style={styles.countText}>
              Selected: {selectedIds.length} / {requiredOpponents}
            </Text>
            <TouchableOpacity
              testID="change-match-setup-btn"
              disabled={isPendingInvite || busy}
              onPress={onChangeSetup}
            >
              <Text style={styles.linkText}>Edit Match</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LiquidLightBorder>

      {isPendingInvite && invite ? (
        <View testID="pending-invite-panel" style={styles.card}>
          <ActivityIndicator color={GOLD} />
          <Text style={styles.headingCenter}>Waiting for Opponents…</Text>
          <Text style={styles.metaCenter}>
            Match starts only after all {requiredOpponents} selected{' '}
            {requiredOpponents === 1 ? 'player accepts' : 'players accept'}.
          </Text>
          <View style={styles.list}>
            {invite.opponents.map(op => (
              <View key={op.userId} style={styles.rowCard}>
                <PlayerAvatar
                  id={op.avatar}
                  imageUrl={op.profileImageUrl}
                  size={36}
                />
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={1}>
                    {op.displayName}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {op.playerId || `@${op.username}`}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    op.status === 'accepted'
                      ? styles.pillAvail
                      : op.status === 'rejected'
                        ? styles.pillInMatch
                        : styles.pillBusy,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {op.status === 'accepted'
                      ? 'Accepted'
                      : op.status === 'rejected'
                        ? 'Declined'
                        : 'Pending'}
                  </Text>
                </View>
              </View>
            ))}
          </View>
          <TouchableOpacity
            testID="cancel-invite-btn"
            disabled={busy}
            onPress={onCancelInvite}
            style={[styles.redBtn, busy && styles.dim]}
          >
            <Text style={styles.btnText}>Cancel Invitation</Text>
          </TouchableOpacity>
        </View>
      ) : loading && players.length === 0 ? (
        <View style={styles.card}>
          <ActivityIndicator color={GOLD} />
          <Text style={styles.metaCenter}>Loading online players…</Text>
        </View>
      ) : players.length === 0 ? (
        <View testID="no-online-players" style={styles.card}>
          <Text style={styles.headingCenter}>No Online Players Found</Text>
          <Text style={styles.metaCenter}>
            Need {requiredOpponents} eligible{' '}
            {requiredOpponents === 1 ? 'opponent' : 'opponents'} to start a{' '}
            {playerCount}-player match.
          </Text>
          <TouchableOpacity
            style={styles.blueBtn}
            disabled={loading}
            onPress={onRefresh}
          >
            <Text style={styles.btnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.list}>
          {availablePlayers.length < requiredOpponents && (
            <View style={styles.noticeBanner}>
              <Text style={styles.noticeText}>
                Only {availablePlayers.length} available{' '}
                {availablePlayers.length === 1 ? 'player' : 'players'} right now;{' '}
                {requiredOpponents} needed for {playerCount}P.
              </Text>
            </View>
          )}
          {players.map(p => {
            const isSelf = p.userId === currentUserId;
            const isSelected = selectedIds.includes(p.userId);
            const isAvailable = p.online && p.availability === 'available' && !isSelf;
            const capReached = !isSelected && selectedIds.length >= requiredOpponents;
            const disabled = !isAvailable || capReached || busy;

            return (
              <View
                key={p.userId}
                testID={`online-player-row-${p.userId}`}
                style={[
                  styles.rowCard,
                  isSelected && styles.rowSelected,
                  !isAvailable && !isSelected && styles.rowMuted,
                ]}
              >
                <TouchableOpacity
                  testID={`select-player-${p.userId}`}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`Select ${p.displayName}`}
                  accessibilityState={{ checked: isSelected, disabled }}
                  activeOpacity={0.78}
                  disabled={disabled}
                  onPress={() => onToggleSelect(p.userId)}
                  style={styles.rowTouchable}
                >
                  <View style={styles.avatarWrap}>
                    <PlayerAvatar
                      id={p.avatar}
                      imageUrl={p.profileImageUrl}
                      size={38}
                    />
                    <View
                      style={[
                        styles.onlineDot,
                        p.availability === 'available'
                          ? styles.dotAvail
                          : p.availability === 'busy'
                            ? styles.dotBusy
                            : styles.dotInMatch,
                      ]}
                    />
                  </View>

                  <View style={styles.flex}>
                    <View style={styles.nameRow}>
                      <Text style={styles.name} numberOfLines={1}>
                        {p.displayName}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          p.availability === 'available'
                            ? styles.pillAvail
                            : p.availability === 'busy'
                              ? styles.pillBusy
                              : styles.pillInMatch,
                        ]}
                      >
                        <Text style={styles.statusText}>
                          {AVAILABILITY_LABEL[p.availability]}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.sub} numberOfLines={1}>
                      {p.playerId || `@${p.username}`}
                      {typeof p.level === 'number' ? ` • Lv.${p.level}` : ''}
                      {typeof p.wins === 'number'
                        ? ` • ${p.wins} ${p.wins === 1 ? 'Win' : 'Wins'}`
                        : ''}
                      {typeof p.winRate === 'number' ? ` (${p.winRate}%)` : ''}
                    </Text>
                  </View>

                  <View style={styles.checkboxHit}>
                    <CheckboxControl checked={isSelected} disabled={disabled} />
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      )}

      {!isPendingInvite && (
        <TouchableOpacity
          testID="confirm-opponents-btn"
          accessibilityRole="button"
          disabled={remaining > 0 || busy || loading}
          onPress={onConfirm}
          style={[
            styles.goldBtn,
            (remaining > 0 || busy || loading) && styles.dim,
          ]}
        >
          <Text style={styles.goldText}>
            {remaining > 0
              ? `Select ${remaining} More ${remaining === 1 ? 'Opponent' : 'Opponents'}`
              : `Confirm & Invite (${selectedIds.length}/${requiredOpponents})`}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 520, alignSelf: 'center', gap: 10 },
  flex: { flex: 1 },
  spread: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryCard: { paddingHorizontal: 14, paddingVertical: 11, gap: 8 },
  heading: { color: '#FFFFFF', fontFamily: FONTS.display, fontSize: 14 },
  headingCenter: {
    color: '#FFFFFF',
    fontFamily: FONTS.display,
    fontSize: 14.5,
    textAlign: 'center',
  },
  meta: { color: '#B8D0F5', fontFamily: FONTS.medium, fontSize: 11 },
  metaCenter: {
    color: '#C7DCFF',
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    textAlign: 'center',
  },
  countBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(147, 197, 253, 0.18)',
  },
  countText: { color: GOLD, fontFamily: FONTS.bold, fontSize: 12 },
  linkText: { color: '#7DD3FC', fontFamily: FONTS.bold, fontSize: 11.5 },
  smallBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(20, 73, 168, 0.55)',
  },
  smallBtnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 11 },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(186,220,255,0.28)',
    backgroundColor: 'rgba(6,22,62,0.88)',
    gap: 10,
    alignItems: 'center',
  },
  list: { gap: 7, width: '100%' },
  rowCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(147,197,253,0.24)',
    backgroundColor: 'rgba(8,26,69,0.86)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 10,
  },
  rowTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowSelected: {
    borderColor: GOLD,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255, 194, 26, 0.11)',
  },
  rowMuted: {
    opacity: 0.68,
  },
  avatarWrap: { position: 'relative' },
  onlineDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#081A45',
  },
  dotAvail: { backgroundColor: '#4ADE80' },
  dotBusy: { backgroundColor: GOLD },
  dotInMatch: { backgroundColor: '#F87171' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 13, flexShrink: 1 },
  sub: { color: '#9FC0EE', fontFamily: FONTS.medium, fontSize: 10.5, marginTop: 1 },
  statusPill: { borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1.5 },
  pillAvail: { backgroundColor: 'rgba(22,163,74,0.22)', borderWidth: 1, borderColor: 'rgba(74,222,128,0.65)' },
  pillBusy: { backgroundColor: 'rgba(234,179,8,0.2)', borderWidth: 1, borderColor: 'rgba(255,194,26,0.7)' },
  pillInMatch: { backgroundColor: 'rgba(220,38,38,0.22)', borderWidth: 1, borderColor: 'rgba(248,113,113,0.7)' },
  statusText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 9.5 },
  checkboxHit: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.75,
    borderColor: '#60A5FA',
    backgroundColor: 'rgba(15, 38, 92, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    borderColor: '#FFE26A',
    backgroundColor: GOLD,
  },
  checkboxBoxDisabled: {
    borderColor: 'rgba(148, 163, 184, 0.35)',
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
  },
  noticeBanner: {
    backgroundColor: 'rgba(12,70,99,0.82)',
    borderColor: 'rgba(56,189,248,0.65)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  noticeText: { color: '#E0F2FE', fontFamily: FONTS.medium, fontSize: 11, textAlign: 'center' },
  goldBtn: {
    backgroundColor: GOLD,
    borderRadius: 22,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: '#B7810A',
  },
  goldText: { color: '#061638', fontFamily: FONTS.display, fontSize: 13.5 },
  blueBtn: {
    backgroundColor: '#1D5FD0',
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 9,
  },
  redBtn: {
    width: '100%',
    backgroundColor: '#B4202F',
    borderRadius: 20,
    paddingVertical: 11,
    alignItems: 'center',
    borderBottomWidth: 4,
    borderBottomColor: '#6E0F1A',
  },
  btnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 12.5 },
  dim: { opacity: 0.5 },
});
