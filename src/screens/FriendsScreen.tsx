import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  acceptFriendRequest,
  blockUser,
  declineFriendRequest,
  fetchBlocks,
  fetchFriends,
  removeFriend,
  sendFriendRequest,
  unblockUser,
  updateOnlinePrivacy,
  type BlockEntry,
  type FriendRequestItem,
  type FriendSummary,
} from '../services/socialApi';

type FriendsScreenProps = {
  accessToken: string;
  onBack: () => void;
  onInviteFriend?: (friend: FriendSummary) => void;
};

type TabKey = 'friends' | 'requests' | 'add' | 'blocked';

export default function FriendsScreen({
  accessToken,
  onBack,
  onInviteFriend,
}: FriendsScreenProps) {
  const [tab, setTab] = useState<TabKey>('friends');
  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [incoming, setIncoming] = useState<FriendRequestItem[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestItem[]>([]);
  const [blocks, setBlocks] = useState<BlockEntry[]>([]);
  const [showOnlineStatus, setShowOnlineStatus] = useState(true);
  const [playerCode, setPlayerCode] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [fBundle, bBundle] = await Promise.all([
        fetchFriends(accessToken),
        fetchBlocks(accessToken),
      ]);
      setFriends(fBundle.friends);
      setIncoming(fBundle.requests.incoming);
      setOutgoing(fBundle.requests.outgoing);
      setShowOnlineStatus(fBundle.privacy.showOnlineStatus);
      setBlocks(bBundle.blocks);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load friends.',
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const handleSendRequest = async () => {
    const code = playerCode.trim().toUpperCase();
    if (!code) {
      setErrorMsg('Enter a valid Player ID.');
      return;
    }
    setBusyId('send');
    setErrorMsg(null);
    try {
      await sendFriendRequest(accessToken, code);
      setPlayerCode('');
      Alert.alert('Request Sent', `Friend request sent to ${code}.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send request.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (id: string, accept: boolean) => {
    setBusyId(id);
    try {
      if (accept) {
        await acceptFriendRequest(accessToken, id);
      } else {
        await declineFriendRequest(accessToken, id);
      }
      await loadAll();
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Action failed.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = (friend: FriendSummary) => {
    Alert.alert(
      'Remove Friend',
      `Remove ${friend.displayName} from your friends list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setBusyId(friend.userId);
            try {
              await removeFriend(accessToken, friend.userId);
              await loadAll();
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const handleBlock = (friend: FriendSummary) => {
    Alert.alert(
      'Block Player',
      `Block ${friend.displayName}? They will be removed from friends and cannot invite or chat with you.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            setBusyId(friend.userId);
            try {
              await blockUser(accessToken, friend.userId, 'Blocked by user');
              await loadAll();
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  const handleTogglePrivacy = async (val: boolean) => {
    setShowOnlineStatus(val);
    try {
      await updateOnlinePrivacy(accessToken, val);
    } catch {
      setShowOnlineStatus(!val);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="friends-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backBtn}
          onPress={onBack}
        >
          <Text style={styles.backText}>BACK</Text>
        </TouchableOpacity>
        <Text style={styles.title}>FRIENDS & SOCIAL</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => void loadAll()}>
          <Text style={styles.backText}>REFRESH</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.privacyBar}>
        <Text style={styles.privacyLabel}>Show my online status to friends</Text>
        <Switch
          value={showOnlineStatus}
          onValueChange={val => void handleTogglePrivacy(val)}
          trackColor={{ false: '#334155', true: '#D4AF37' }}
          thumbColor="#FFFFFF"
        />
      </View>

      <View style={styles.tabs}>
        {(
          [
            ['friends', `Friends (${friends.length})`],
            ['requests', `Requests (${incoming.length})`],
            ['add', 'Add by ID'],
            ['blocked', `Blocked (${blocks.length})`],
          ] as [TabKey, string][]
        ).map(([k, label]) => (
          <TouchableOpacity
            key={k}
            style={[styles.tabBtn, tab === k && styles.tabBtnActive]}
            onPress={() => setTab(k)}
          >
            <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F5C542" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {tab === 'friends' && (
            <>
              {friends.length === 0 ? (
                <Text style={styles.empty}>
                  No friends yet. Use "Add by ID" to connect with players!
                </Text>
              ) : (
                friends.map(f => (
                  <View key={f.userId} style={styles.card}>
                    <View style={styles.cardMain}>
                      <View
                        style={[
                          styles.dot,
                          f.presence === 'online'
                            ? styles.dotOnline
                            : styles.dotOffline,
                        ]}
                      />
                      <View style={styles.info}>
                        <Text style={styles.name}>{f.displayName}</Text>
                        <Text style={styles.meta}>
                          {f.playerId || f.username} • Lv.{f.level} •{' '}
                          {f.presence === 'online' ? 'Online' : 'Offline'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.actions}>
                      {onInviteFriend && (
                        <TouchableOpacity
                          style={styles.goldBtn}
                          onPress={() => onInviteFriend(f)}
                        >
                          <Text style={styles.goldBtnText}>INVITE</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.dimBtn}
                        disabled={busyId === f.userId}
                        onPress={() => handleRemove(f)}
                      >
                        <Text style={styles.dimBtnText}>REMOVE</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.dangerBtn}
                        disabled={busyId === f.userId}
                        onPress={() => handleBlock(f)}
                      >
                        <Text style={styles.dangerBtnText}>BLOCK</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          {tab === 'requests' && (
            <>
              <Text style={styles.sectionTitle}>Incoming Requests</Text>
              {incoming.length === 0 ? (
                <Text style={styles.empty}>No incoming requests.</Text>
              ) : (
                incoming.map(r => (
                  <View key={r.id} style={styles.card}>
                    <View style={styles.info}>
                      <Text style={styles.name}>{r.user.displayName}</Text>
                      <Text style={styles.meta}>
                        {r.user.playerId || r.user.username} • Lv.{r.user.level}
                      </Text>
                    </View>
                    <View style={styles.actions}>
                      <TouchableOpacity
                        style={styles.goldBtn}
                        disabled={busyId === r.id}
                        onPress={() => void handleRespond(r.id, true)}
                      >
                        <Text style={styles.goldBtnText}>ACCEPT</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.dimBtn}
                        disabled={busyId === r.id}
                        onPress={() => void handleRespond(r.id, false)}
                      >
                        <Text style={styles.dimBtnText}>DECLINE</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}

              <Text style={[styles.sectionTitle, { marginTop: 16 }]}>
                Sent Requests
              </Text>
              {outgoing.length === 0 ? (
                <Text style={styles.empty}>No pending sent requests.</Text>
              ) : (
                outgoing.map(r => (
                  <View key={r.id} style={styles.card}>
                    <View style={styles.info}>
                      <Text style={styles.name}>{r.user.displayName}</Text>
                      <Text style={styles.meta}>
                        {r.user.playerId || r.user.username} • Pending
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          {tab === 'add' && (
            <View style={styles.addCard}>
              <Text style={styles.sectionTitle}>Add Friend by Player ID</Text>
              <TextInput
                style={styles.input}
                value={playerCode}
                onChangeText={setPlayerCode}
                placeholder="Enter Player ID (e.g. LA123456)"
                placeholderTextColor="#94A3B8"
                autoCapitalize="characters"
              />
              <TouchableOpacity
                style={styles.sendBtn}
                disabled={busyId === 'send'}
                onPress={() => void handleSendRequest()}
              >
                <Text style={styles.sendBtnText}>
                  {busyId === 'send' ? 'SENDING...' : 'SEND FRIEND REQUEST'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {tab === 'blocked' && (
            <>
              {blocks.length === 0 ? (
                <Text style={styles.empty}>No blocked players.</Text>
              ) : (
                blocks.map(b => (
                  <View key={b.blockedUserId} style={styles.card}>
                    <View style={styles.info}>
                      <Text style={styles.name}>
                        {b.user?.displayName || b.blockedUserId}
                      </Text>
                      <Text style={styles.meta}>
                        {b.user?.playerId || 'Blocked user'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.dimBtn}
                      onPress={async () => {
                        await unblockUser(accessToken, b.blockedUserId);
                        await loadAll();
                      }}
                    >
                      <Text style={styles.dimBtnText}>UNBLOCK</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#071E54', paddingTop: 18, paddingHorizontal: 14 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backBtn: {
    backgroundColor: '#0B3F8F',
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  backText: { color: '#FFE49E', fontWeight: '900', fontSize: 12 },
  title: { color: '#F5C542', fontWeight: '900', fontSize: 17, letterSpacing: 0.6 },
  privacyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0A286E',
    borderWidth: 1,
    borderColor: '#264E9E',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  privacyLabel: { color: '#E2E8F0', fontWeight: '700', fontSize: 13 },
  tabs: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  tabBtn: {
    flex: 1,
    backgroundColor: '#0A286E',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E40AF',
  },
  tabBtnActive: { backgroundColor: '#D4AF37', borderColor: '#FFF3B0' },
  tabText: { color: '#CBD5E1', fontWeight: '800', fontSize: 11 },
  tabTextActive: { color: '#071E54' },
  errorText: { color: '#FCA5A5', fontWeight: '700', marginBottom: 8, textAlign: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { paddingBottom: 24, gap: 10 },
  empty: { color: '#94A3B8', textAlign: 'center', marginTop: 20, fontWeight: '600' },
  sectionTitle: { color: '#F5C542', fontWeight: '900', fontSize: 14, marginBottom: 6 },
  card: {
    backgroundColor: '#0B2B78',
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotOnline: { backgroundColor: '#22C55E' },
  dotOffline: { backgroundColor: '#64748B' },
  info: { flex: 1 },
  name: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  meta: { color: '#CBD5E1', fontSize: 12, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  goldBtn: {
    backgroundColor: '#F5C542',
    borderRadius: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  goldBtnText: { color: '#071E54', fontWeight: '900', fontSize: 11 },
  dimBtn: {
    backgroundColor: '#1E3A8A',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dimBtnText: { color: '#E2E8F0', fontWeight: '800', fontSize: 11 },
  dangerBtn: {
    backgroundColor: '#7F1D1D',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dangerBtnText: { color: '#FEE2E2', fontWeight: '800', fontSize: 11 },
  addCard: {
    backgroundColor: '#0B2B78',
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  input: {
    backgroundColor: '#05153D',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  sendBtn: {
    backgroundColor: '#F5C542',
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  sendBtnText: { color: '#071E54', fontWeight: '900', fontSize: 13 },
});
