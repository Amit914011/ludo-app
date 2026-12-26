import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ArcadeBackButton from '../components/ArcadeBackButton';
import {
  fetchTournamentDetail,
  fetchTournaments,
  registerTournament,
  unregisterTournament,
  type TournamentEntryItem,
  type TournamentItem,
} from '../services/tournamentsApi';

type TournamentsScreenProps = {
  accessToken: string;
  currentUserId: string;
  onBack: () => void;
};

type ListTab = 'upcoming' | 'live' | 'finished';

export default function TournamentsScreen({
  accessToken,
  currentUserId,
  onBack,
}: TournamentsScreenProps) {
  const [tab, setTab] = useState<ListTab>('upcoming');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveCoinsEnabled, setLiveCoinsEnabled] = useState(false);
  const [items, setItems] = useState<TournamentItem[]>([]);
  const [selected, setSelected] = useState<TournamentItem | null>(null);
  const [entries, setEntries] = useState<TournamentEntryItem[]>([]);
  const [myEntry, setMyEntry] = useState<TournamentEntryItem | null>(null);
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchTournaments(accessToken);
      setLiveCoinsEnabled(Boolean(data.liveCoinTournamentsEnabled));
      setItems(data.tournaments || []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load tournaments.',
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selected) {
        setSelected(null);
        return true;
      }
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack, selected]);

  const openDetail = async (t: TournamentItem) => {
    setBusy(true);
    try {
      const d = await fetchTournamentDetail(accessToken, t.tournamentId);
      setSelected(d.tournament);
      setEntries(d.entries);
      setMyEntry(d.myEntry);
    } catch (err) {
      Alert.alert(
        'Tournament',
        err instanceof Error ? err.message : 'Unable to load details.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async () => {
    if (!selected) return;
    if (selected.entryType === 'coins' && !liveCoinsEnabled) {
      Alert.alert(
        'Not Available Yet',
        'Coin-entry tournaments are currently disabled.',
      );
      return;
    }
    Alert.alert(
      'Confirm Registration',
      `Join ${selected.title}? Entry: ${selected.entryType === 'free' ? 'FREE' : `${selected.entryFee} Coins`}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Register',
          onPress: async () => {
            setBusy(true);
            try {
              await registerTournament(accessToken, selected.tournamentId);
              await openDetail(selected);
              await loadList();
            } catch (err) {
              Alert.alert(
                'Error',
                err instanceof Error ? err.message : 'Registration failed.',
              );
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const handleUnregister = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await unregisterTournament(accessToken, selected.tournamentId);
      await openDetail(selected);
      await loadList();
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Unable to unregister.',
      );
    } finally {
      setBusy(false);
    }
  };

  const filtered = items.filter(t => {
    if (tab === 'upcoming') {
      return t.state === 'SCHEDULED' || t.state === 'REGISTRATION_OPEN';
    }
    if (tab === 'live') {
      return t.state === 'LOCKED' || t.state === 'RUNNING' || t.state === 'SETTLING';
    }
    return t.state === 'COMPLETED' || t.state === 'CANCELLED';
  });

  if (selected) {
    const myReadyMatch = selected.rounds
      .flatMap(r => r.matches)
      .find(
        m =>
          m.status === 'ready' &&
          (m.p1UserId === currentUserId || m.p2UserId === currentUserId),
      );
    const nameOf = (uid: string | null) => {
      if (!uid) return 'TBD';
      const e = entries.find(x => x.userId === uid);
      return e ? e.displayName : uid.slice(0, 6);
    };

    return (
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.headerSpacer} />
          <Text style={styles.title} numberOfLines={1}>
            {selected.title}
          </Text>
          <TouchableOpacity
            accessibilityLabel="Refresh tournament"
            style={styles.backBtn}
            onPress={() => void openDetail(selected)}
          >
            <Text style={styles.backText}>SYNC</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.list}>
          {myReadyMatch ? (
            <View style={styles.readyBanner}>
              <Text style={styles.readyTitle}>YOUR MATCH IS READY</Text>
              <Text style={styles.readySub}>
                {nameOf(myReadyMatch.p1UserId)} vs {nameOf(myReadyMatch.p2UserId)}
              </Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Published Rules</Text>
            <Text style={styles.meta}>
              Format: {selected.format} • Mode: {selected.rulesetId}
            </Text>
            <Text style={styles.meta}>
              Entry:{' '}
              {selected.entryType === 'free'
                ? 'FREE'
                : `${selected.entryFee} Coins${!liveCoinsEnabled ? ' (Not available yet)' : ''}`}
            </Text>
            <Text style={styles.meta}>
              Players: {selected.registeredCount}/{selected.capacity} (Min:{' '}
              {selected.minPlayers})
            </Text>
            <Text style={styles.meta}>
              Prize Split: {selected.prizeSplit.join('% / ')}% • No-show grace:{' '}
              {selected.schedule?.noShowGraceSec ?? 60}s
            </Text>
            {selected.state === 'REGISTRATION_OPEN' && (
              <View style={styles.actions}>
                {myEntry ? (
                  <TouchableOpacity
                    accessibilityLabel="Unregister from tournament"
                    style={styles.dangerBtn}
                    disabled={busy}
                    onPress={() => void handleUnregister()}
                  >
                    <Text style={styles.dangerText}>UNREGISTER</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    accessibilityLabel="Register for tournament"
                    style={[
                      styles.goldBtn,
                      selected.entryType === 'coins' &&
                        !liveCoinsEnabled &&
                        styles.disabledBtn,
                    ]}
                    disabled={busy}
                    onPress={() => void handleRegister()}
                  >
                    <Text style={styles.goldText}>
                      {selected.entryType === 'coins' && !liveCoinsEnabled
                        ? 'NOT AVAILABLE YET'
                        : 'REGISTER NOW'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          {selected.rounds.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Bracket</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.bracketRow}>
                  {selected.rounds.map(r => (
                    <View key={r.roundNumber} style={styles.roundCol}>
                      <Text style={styles.roundLabel}>{r.label}</Text>
                      {r.matches.map(m => {
                        const mine =
                          m.p1UserId === currentUserId ||
                          m.p2UserId === currentUserId;
                        return (
                          <View
                            key={m.matchId}
                            style={[
                              styles.matchBox,
                              mine && styles.matchBoxMine,
                            ]}
                          >
                            <Text style={styles.matchSlot} numberOfLines={1}>
                              {m.isThirdPlace ? '3rd Place' : m.bye ? 'BYE' : m.status.toUpperCase()}
                            </Text>
                            <Text
                              style={[
                                styles.matchPlayer,
                                m.winnerUserId === m.p1UserId && styles.winnerText,
                              ]}
                              numberOfLines={1}
                            >
                              {nameOf(m.p1UserId)}
                            </Text>
                            <Text
                              style={[
                                styles.matchPlayer,
                                m.winnerUserId === m.p2UserId && styles.winnerText,
                              ]}
                              numberOfLines={1}
                            >
                              {nameOf(m.p2UserId)}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}

          {selected.state === 'COMPLETED' && selected.winners && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Final Podium</Text>
              <Text style={styles.meta}>🥇 1st: {nameOf(selected.winners.first)}</Text>
              <Text style={styles.meta}>🥈 2nd: {nameOf(selected.winners.second)}</Text>
              {selected.winners.third ? (
                <Text style={styles.meta}>
                  🥉 3rd: {nameOf(selected.winners.third)}
                </Text>
              ) : null}
            </View>
          )}
        </ScrollView>

        <ArcadeBackButton
          testID="tournament-detail-back-btn"
          onPress={() => setSelected(null)}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text style={styles.title}>TOURNAMENTS</Text>
        <TouchableOpacity
          accessibilityLabel="Refresh tournaments"
          style={styles.backBtn}
          onPress={() => void loadList()}
        >
          <Text style={styles.backText}>REFRESH</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {(
          [
            ['upcoming', 'Upcoming'],
            ['live', 'Live'],
            ['finished', 'Finished'],
          ] as [ListTab, string][]
        ).map(([k, label]) => (
          <TouchableOpacity
            key={k}
            accessibilityLabel={`${label} tournaments`}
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
          {filtered.length === 0 ? (
            <Text style={styles.empty}>No {tab} tournaments right now.</Text>
          ) : (
            filtered.map(t => {
              const pct = Math.min(
                100,
                Math.round((t.registeredCount / Math.max(1, t.capacity)) * 100),
              );
              return (
                <TouchableOpacity
                  key={t.tournamentId}
                  accessibilityLabel={`Open tournament ${t.title}`}
                  style={styles.card}
                  onPress={() => void openDetail(t)}
                >
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>{t.title}</Text>
                    <Text style={styles.badge}>
                      {t.entryType === 'free'
                        ? 'FREE'
                        : `${t.entryFee} COINS`}
                    </Text>
                  </View>
                  <Text style={styles.meta}>
                    {t.format} • {t.rulesetId} • {t.state}
                  </Text>
                  <View style={styles.capBarBg}>
                    <View style={[styles.capBarFill, { width: `${pct}%` }]} />
                  </View>
                  <Text style={styles.meta}>
                    {t.registeredCount}/{t.capacity} Players
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}

      <ArcadeBackButton testID="tournaments-back-btn" onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#071E54', paddingTop: 18, paddingHorizontal: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerSpacer: { width: 64 },
  backBtn: { backgroundColor: '#0B3F8F', borderWidth: 1.5, borderColor: '#D4AF37', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  backText: { color: '#FFE49E', fontWeight: '900', fontSize: 12 },
  title: { color: '#F5C542', fontWeight: '900', fontSize: 17, flex: 1, textAlign: 'center' },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tabBtn: { flex: 1, backgroundColor: '#0A286E', borderRadius: 8, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#1E40AF' },
  tabBtnActive: { backgroundColor: '#D4AF37', borderColor: '#FFF3B0' },
  tabText: { color: '#CBD5E1', fontWeight: '800', fontSize: 12 },
  tabTextActive: { color: '#071E54' },
  errorText: { color: '#FCA5A5', textAlign: 'center', marginBottom: 8, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { paddingBottom: 96, gap: 10 },
  empty: { color: '#94A3B8', textAlign: 'center', marginTop: 24, fontWeight: '600' },
  card: { backgroundColor: '#0B2B78', borderWidth: 1.5, borderColor: '#D4AF37', borderRadius: 12, padding: 12, gap: 6 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: '#FFFFFF', fontWeight: '900', fontSize: 15, flex: 1 },
  badge: { backgroundColor: '#F5C542', color: '#071E54', fontWeight: '900', fontSize: 11, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  sectionTitle: { color: '#F5C542', fontWeight: '900', fontSize: 14, marginBottom: 4 },
  meta: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  capBarBg: { height: 6, backgroundColor: '#05153D', borderRadius: 3, overflow: 'hidden', marginVertical: 4 },
  capBarFill: { height: 6, backgroundColor: '#22C55E' },
  actions: { flexDirection: 'row', marginTop: 8 },
  goldBtn: { backgroundColor: '#F5C542', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 9 },
  disabledBtn: { opacity: 0.6 },
  goldText: { color: '#071E54', fontWeight: '900', fontSize: 12 },
  dangerBtn: { backgroundColor: '#7F1D1D', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 9 },
  dangerText: { color: '#FEE2E2', fontWeight: '900', fontSize: 12 },
  readyBanner: { backgroundColor: '#14532D', borderWidth: 1.5, borderColor: '#4ADE80', borderRadius: 10, padding: 12, alignItems: 'center' },
  readyTitle: { color: '#86EFAC', fontWeight: '900', fontSize: 14 },
  readySub: { color: '#FFFFFF', fontWeight: '700', fontSize: 12, marginTop: 2 },
  bracketRow: { flexDirection: 'row', gap: 12, paddingVertical: 6 },
  roundCol: { width: 136, gap: 8 },
  roundLabel: { color: '#FFE49E', fontWeight: '900', fontSize: 12, textAlign: 'center' },
  matchBox: { backgroundColor: '#05153D', borderWidth: 1, borderColor: '#264E9E', borderRadius: 8, padding: 8, gap: 2 },
  matchBoxMine: { borderColor: '#F5C542', borderWidth: 1.5 },
  matchSlot: { color: '#94A3B8', fontSize: 10, fontWeight: '800' },
  matchPlayer: { color: '#E2E8F0', fontSize: 12, fontWeight: '700' },
  winnerText: { color: '#F5C542', fontWeight: '900' },
});
