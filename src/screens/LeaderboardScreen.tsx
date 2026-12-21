import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  fetchLeaderboardApi,
  type LeaderboardEntry,
} from '../services/profileLeaderboardApi';

export type LeaderboardScreenProps = {
  accessToken: string;
  onBack: () => void;
};

export default function LeaderboardScreen({
  accessToken,
  onBack,
}: LeaderboardScreenProps) {
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'all_time'>(
    'weekly',
  );
  const [scope, setScope] = useState<'global' | 'country' | 'friends'>(
    'global',
  );
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<LeaderboardEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboardApi(accessToken, period, scope);
      setEntries(data.entries);
      setMyRank(data.myRank);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load leaderboard.',
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, period, scope]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="lb-back-btn"
          style={styles.headerBtn}
          onPress={onBack}
        >
          <Text style={styles.headerBtnText}>BACK</Text>
        </TouchableOpacity>
        <Text style={styles.title}>LEADERBOARD</Text>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={() => void load()}
        >
          <Text style={styles.headerBtnText}>REFRESH</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabRow}>
        {(['weekly', 'monthly', 'all_time'] as const).map(p => (
          <TouchableOpacity
            key={p}
            style={[styles.tabBtn, period === p && styles.tabBtnActive]}
            onPress={() => setPeriod(p)}
          >
            <Text style={styles.tabText}>
              {p === 'all_time' ? 'ALL TIME' : p.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.scopeRow}>
        {(['global', 'country', 'friends'] as const).map(s => (
          <TouchableOpacity
            key={s}
            style={[styles.scopeBtn, scope === s && styles.tabBtnActive]}
            onPress={() => setScope(s)}
          >
            <Text style={styles.tabText}>{s.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {loading ? (
        <ActivityIndicator size="large" color="#F5C542" />
      ) : (
        <FlatList
          data={rest}
          keyExtractor={item => item.userId}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            top3.length > 0 ? (
              <View style={styles.podiumRow}>
                {top3.map(p => (
                  <View
                    key={p.userId}
                    style={[
                      styles.podiumCard,
                      p.rank === 1 && styles.podiumFirst,
                    ]}
                  >
                    <Text style={styles.podiumRank}>#{p.rank}</Text>
                    <Text style={styles.podiumName} numberOfLines={1}>
                      {p.displayName}
                    </Text>
                    <Text style={styles.podiumScore}>{p.score} pts</Text>
                  </View>
                ))}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            top3.length === 0 ? (
              <Text style={styles.emptyText}>No ranked players yet.</Text>
            ) : undefined
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.rowRank}>#{item.rank}</Text>
              <View style={styles.rowMid}>
                <Text style={styles.rowName}>{item.displayName}</Text>
                <Text style={styles.rowSub}>
                  Lv.{item.level} • {item.wins} Wins
                </Text>
              </View>
              <Text style={styles.rowScore}>{item.score}</Text>
            </View>
          )}
        />
      )}

      {myRank && (
        <View style={styles.stickyMine}>
          <Text style={styles.stickyText}>
            Your Rank: #{myRank.rank} • {myRank.score} pts ({myRank.wins} wins)
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#071E54' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#D4AF37',
    backgroundColor: '#05153D',
  },
  headerBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    backgroundColor: '#0B3F8F',
  },
  headerBtnText: { color: '#FFE49E', fontWeight: '800', fontSize: 11 },
  title: { color: '#FFE49E', fontWeight: '900', fontSize: 17 },
  tabRow: { flexDirection: 'row', paddingHorizontal: 12, paddingTop: 10, gap: 6 },
  scopeRow: { flexDirection: 'row', padding: 12, gap: 6 },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2B6FC9',
    backgroundColor: '#0B3F8F',
    alignItems: 'center',
  },
  scopeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2B6FC9',
    backgroundColor: '#072C68',
    alignItems: 'center',
  },
  tabBtnActive: { borderColor: '#F5C542', backgroundColor: '#1452B3' },
  tabText: { color: '#FFFFFF', fontWeight: '800', fontSize: 11 },
  listContent: { padding: 12, gap: 8 },
  podiumRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  podiumCard: {
    flex: 1,
    backgroundColor: '#0B3F8F',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    padding: 10,
    alignItems: 'center',
  },
  podiumFirst: { borderColor: '#FFC21A', backgroundColor: '#1452B3' },
  podiumRank: { color: '#FFC21A', fontWeight: '900', fontSize: 16 },
  podiumName: { color: '#FFFFFF', fontWeight: '800', fontSize: 12, marginTop: 4 },
  podiumScore: { color: '#B8D0F5', fontWeight: '700', fontSize: 11 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B3F8F',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1F6FD6',
    padding: 12,
    gap: 10,
  },
  rowRank: { color: '#F5C542', fontWeight: '900', fontSize: 14, width: 32 },
  rowMid: { flex: 1 },
  rowName: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  rowSub: { color: '#B8D0F5', fontWeight: '600', fontSize: 11 },
  rowScore: { color: '#FFE49E', fontWeight: '900', fontSize: 14 },
  stickyMine: {
    backgroundColor: '#05153D',
    borderTopWidth: 1.5,
    borderTopColor: '#F5C542',
    padding: 12,
    alignItems: 'center',
  },
  stickyText: { color: '#FFE49E', fontWeight: '900', fontSize: 13 },
  emptyText: { color: '#B8D0F5', textAlign: 'center', padding: 24 },
  errorBanner: { marginHorizontal: 12, backgroundColor: '#69131D', padding: 10, borderRadius: 8 },
  errorText: { color: '#FEE2E2', fontWeight: '700', fontSize: 12 },
});
