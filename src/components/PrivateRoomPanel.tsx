import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import Svg, { Path, Rect } from 'react-native-svg';
import LiquidLightBorder from './LiquidLightBorder';
import { Pawn } from './LudoArt';
import { GlowCard, Pawns, type PlayerCount } from './QuickMatchPanel';
import { FONTS } from '../theme/typography';
import type { RoomColor, RoomUpdateEvent } from '../services/realtimeClient';

const GOLD = '#FFC21A';
const BLUE = '#7DD3FC';
const COLOR_HEX: Record<RoomColor, string> = {
  red: '#E02424', green: '#16A34A', yellow: '#EAB308', blue: '#2563EB',
};

type BtnProps = {
  label: string;
  onPress: () => void;
  testID: string;
  disabled?: boolean;
  dim?: boolean;
  tone?: 'gold' | 'blue' | 'red';
};

const Btn = ({ label, onPress, testID, disabled, dim, tone = 'gold' }: BtnProps) => (
  <TouchableOpacity
    testID={testID}
    accessibilityRole="button"
    activeOpacity={0.85}
    disabled={disabled}
    onPress={onPress}
    style={[styles.btn, styles[tone], (dim || disabled) && styles.dim]}
  >
    <Text style={[styles.btnText, tone === 'gold' && styles.darkText]}>{label}</Text>
  </TouchableOpacity>
);

const Panel = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <LiquidLightBorder borderRadius={24} borderWidth={2} durationMs={4500} gradientId={id} innerBackgroundColor="#081A45">
    <View style={styles.panelBody}>{children}</View>
  </LiquidLightBorder>
);

/* ---------- create / join room ---------- */
type SetupProps = {
  roomSize: PlayerCount;
  onRoomSize: (n: PlayerCount) => void;
  selectedColor?: RoomColor | null;
  onOpenColorModal?: () => void;
  code: string;
  onCode: (t: string) => void;
  busy: boolean;
  onCreate: () => void;
  onJoin: () => void;
};

export default function PrivateRoomPanel(p: SetupProps) {
  return (
    <View testID="private-room-setup" style={styles.wrap}>
      <Text style={styles.heading}>Create a free room</Text>
      <View style={styles.row}>
        {([2, 3, 4] as const).map(n => {
          const on = p.roomSize === n;
          return (
            <GlowCard key={n} id={`pr${n}`} testID={`pr-${n}p-btn`} selected={on} onPress={() => p.onRoomSize(n)}>
              <Pawns count={n} color={on ? GOLD : BLUE} />
              <Text style={[styles.name, on && styles.goldText]}>{n} Players</Text>
              <Text style={styles.sub}>{n === 2 ? '1v1 duel' : n === 3 ? 'Triple clash' : '4-way arena'}</Text>
            </GlowCard>
          );
        })}
      </View>
      {p.onOpenColorModal && (
        <TouchableOpacity
          testID="private-room-color-pill"
          accessibilityRole="button"
          onPress={p.onOpenColorModal}
          disabled={p.busy}
          style={styles.colorRow}
        >
          {p.selectedColor ? (
            <Pawn color={p.selectedColor} width={20} height={24} />
          ) : null}
          <Text style={styles.colorRowText}>
            {p.selectedColor
              ? `Token Color: ${p.selectedColor.toUpperCase()}`
              : 'Choose Your Token Color'}
          </Text>
          <Text style={styles.colorChangeText}>
            {p.selectedColor ? 'Change' : 'Select'}
          </Text>
        </TouchableOpacity>
      )}
      <Btn testID="create-room-btn" label="Create room" disabled={p.busy} onPress={p.onCreate} />

      <Text style={styles.heading}>Join with a code</Text>
      <Panel id="joinPanel">
        <TextInput
          testID="room-code-input"
          style={styles.codeInput}
          value={p.code}
          onChangeText={t => p.onCode(t.toUpperCase())}
          placeholder="CODE"
          placeholderTextColor="#5C7BB5"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
        />
        <Btn testID="join-room-btn" tone="blue" label="Join room" disabled={p.busy} onPress={p.onJoin} />
      </Panel>
    </View>
  );
}

/* ---------- inside room ---------- */
type LobbyProps = {
  room: RoomUpdateEvent;
  currentUserId: string;
  busy: boolean;
  target: PlayerCount;
  onShare: () => void;
  onSize: (n: PlayerCount) => void;
  onKick: (userId: string) => void;
  onReady: () => void;
  onStart: () => void;
  onLeave: () => void;
};

export function RoomLobby(p: LobbyProps) {
  const { room } = p;
  const me = room.players.find(x => x.userId === p.currentUserId);
  const isHost = room.hostId === p.currentUserId;
  const waiting = room.state === 'waiting';
  const isPrivate = room.kind === 'private';
  const allReady = room.players.length >= 2 && room.players.every(x => x.ready);
  // A 3-player room is created as 4 seats on the server; the host starts with 3 players
  const three = isHost && isPrivate && p.target === 3 && room.maxPlayers === 4;
  const seats = three ? 3 : room.maxPlayers;
  const empty = Math.max(0, seats - room.players.length);

  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  const copyCode = () => {
    try {
      Clipboard.setString(room.code);
      setCopied(true);
    } catch {
      // Clipboard unavailable; ignore gracefully
    }
  };

  return (
    <View testID="room-card" style={styles.wrap}>
      <Panel id="codePanel">
        <Text style={styles.sub}>{isPrivate ? 'Room code (free play)' : 'Quick match room'}</Text>
        <View style={styles.codeRow}>
          <Text testID="room-code-display" style={styles.code}>{room.code}</Text>
          <TouchableOpacity testID="copy-room-code-btn" accessibilityRole="button" accessibilityLabel="Copy room code" onPress={copyCode} hitSlop={10} style={styles.copyBtn}>
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={copied ? '#4ADE80' : GOLD} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              {copied ? (
                <Path d="M4 12.5 L9.5 18 L20 6.5" />
              ) : (
                <>
                  <Rect x={9} y={9} width={11} height={11} rx={2} />
                  <Path d="M5 15 H4 V4 H15 V5" />
                </>
              )}
            </Svg>
          </TouchableOpacity>
        </View>
        {copied && <Text style={styles.copied}>Code copied!</Text>}
        <Text style={styles.sub}>
          {room.players.length} of {seats} players, {room.state}
        </Text>
        {isPrivate && waiting && <Btn testID="share-room-btn" label="Share code" onPress={p.onShare} />}
      </Panel>

      {isPrivate && isHost && waiting && (
        <View style={styles.row}>
          {([2, 3, 4] as const).map(n => (
            <TouchableOpacity
              key={n}
              testID={`room-size-${n}`}
              disabled={p.busy || room.players.length > n}
              onPress={() => p.onSize(n)}
              style={[styles.sizePill, seats === n && styles.sizeOn]}
            >
              <Text style={[styles.name, seats === n && styles.goldText]}>{n} Players</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {room.players.map(x => (
        <View key={x.userId} style={[styles.player, x.ready && styles.playerReady]}>
          <View style={[styles.avatar, { backgroundColor: COLOR_HEX[x.color] }]}>
            <Text style={styles.initial}>{x.displayName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {x.displayName}
              {x.userId === p.currentUserId ? ' (You)' : ''}
              {x.userId === room.hostId ? ' 👑' : ''}
            </Text>
            <Text style={[styles.status, x.ready && styles.readyText]}>
              {!x.connected ? 'Reconnecting…' : x.ready ? 'Ready' : 'Not ready'}
            </Text>
          </View>
          {isHost && isPrivate && waiting && x.userId !== p.currentUserId && (
            <TouchableOpacity testID={`kick-${x.userId}`} style={styles.kick} disabled={p.busy} onPress={() => p.onKick(x.userId)}>
              <Text style={styles.name}>Kick</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
      {Array.from({ length: empty }, (_, i) => (
        <View key={`empty${i}`} style={[styles.player, styles.emptySlot]}>
          <Text style={styles.sub}>Waiting for a player…</Text>
        </View>
      ))}

      {room.state === 'started' && (
        <View testID="match-ready-banner" style={[styles.player, styles.playerReady]}>
          <Text style={styles.name}>Match ready. ID: {room.matchId}</Text>
        </View>
      )}

      {isPrivate && waiting && (
        <>
          {me && (
            <Btn testID="toggle-ready-btn" tone="blue" label={me.ready ? 'Set not ready' : 'Mark ready'} disabled={p.busy} onPress={p.onReady} />
          )}
          {three && room.players.length > 3 && <Text style={styles.sub}>Kick one player to start a 3-player match.</Text>}
          {isHost && <Btn testID="start-room-btn" label="Start match" dim={!allReady} disabled={p.busy || (three && room.players.length !== 3)} onPress={p.onStart} />}
          <Btn testID="leave-room-btn" tone="red" label="Leave room" disabled={p.busy} onPress={p.onLeave} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 520, alignSelf: 'center', gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  panelBody: { padding: 18, gap: 10, alignItems: 'stretch' },
  heading: { color: '#FFFFFF', fontFamily: FONTS.display, fontSize: 16, marginTop: 8 },
  name: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 14, textAlign: 'center' },
  sub: { color: '#C7DCFF', fontFamily: FONTS.medium, fontSize: 12, textAlign: 'center' },
  goldText: { color: GOLD },
  code: { color: GOLD, fontFamily: FONTS.display, fontSize: 36, letterSpacing: 8, textAlign: 'center' },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  copyBtn: { padding: 9, borderRadius: 12, borderWidth: 1.5, borderColor: GOLD },
  copied: { color: '#4ADE80', fontFamily: FONTS.bold, fontSize: 12, textAlign: 'center' },
  codeInput: { backgroundColor: '#042357', borderRadius: 14, borderWidth: 1.5, borderColor: '#2B6FC9', color: GOLD, fontFamily: FONTS.display, fontSize: 26, letterSpacing: 8, textAlign: 'center', paddingVertical: 12 },
  btn: { borderRadius: 26, paddingVertical: 14, alignItems: 'center', borderBottomWidth: 5 },
  gold: { backgroundColor: GOLD, borderBottomColor: '#B7810A' },
  blue: { backgroundColor: '#1D5FD0', borderBottomColor: '#0D3577' },
  red: { backgroundColor: '#B4202F', borderBottomColor: '#6E0F1A' },
  btnText: { color: '#FFFFFF', fontFamily: FONTS.display, fontSize: 15 },
  darkText: { color: '#061638' },
  dim: { opacity: 0.55 },
  sizePill: { flex: 1, paddingVertical: 11, borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(147,197,253,0.35)', backgroundColor: '#081A45' },
  sizeOn: { borderColor: GOLD, backgroundColor: '#2B1F06' },
  player: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: 1.5, borderColor: '#2B6FC9', backgroundColor: '#0A2258' },
  playerReady: { borderColor: '#4ADE80' },
  emptySlot: { borderStyle: 'dashed', justifyContent: 'center', paddingVertical: 20 },
  avatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#FFFFFF', fontFamily: FONTS.display, fontSize: 18 },
  status: { color: '#B8D0F5', fontFamily: FONTS.medium, fontSize: 12 },
  readyText: { color: '#4ADE80' },
  kick: { backgroundColor: '#8E1825', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  colorRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderWidth: 1.5, borderColor: 'rgba(147,197,253,0.38)', backgroundColor: 'rgba(8,26,69,0.85)' },
  colorRowText: { flex: 1, color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 13 },
  colorChangeText: { color: GOLD, fontFamily: FONTS.bold, fontSize: 12.5 },
});