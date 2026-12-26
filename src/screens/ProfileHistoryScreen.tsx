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
import TagsBadgesScreen from './TagsBadgesScreen';
import VipClubScreen from './VipClubScreen';
import PlayerAvatar from '../components/PlayerAvatar';
import {
  fetchMatchHistoryApi,
  fetchMyProfileApi,
  type MatchHistoryEntry,
  type ProfileSummary,
} from '../services/profileLeaderboardApi';

export type ProfileHistoryScreenProps = {
  accessToken: string;
  onOpenSettings?: () => void;
  onBack: () => void;
};

export default function ProfileHistoryScreen({
  accessToken,
  onOpenSettings,
  onBack,
}: ProfileHistoryScreenProps) {
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [history, setHistory] = useState<MatchHistoryEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subView, setSubView] = useState<'none' | 'vip' | 'tags'>('none');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, h] = await Promise.all([
        fetchMyProfileApi(accessToken),
        fetchMatchHistoryApi(accessToken),
      ]);
      setProfile(p);
      setHistory(h.items);
      setNextCursor(h.nextCursor);
      setHasMore(h.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (subView !== 'none') {
        setSubView('none');
        return true;
      }
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack, subView]);

  const loadMore = async () => {
    if (!hasMore || !nextCursor) return;
    const h = await fetchMatchHistoryApi(accessToken, nextCursor);
    setHistory(prev => [...prev, ...h.items]);
    setNextCursor(h.nextCursor);
    setHasMore(h.hasMore);
  };

  if (subView === 'vip') {
    return (
      <VipClubScreen
        accessToken={accessToken}
        onBack={() => setSubView('none')}
      />
    );
  }
  if (subView === 'tags') {
    return (
      <TagsBadgesScreen
        accessToken={accessToken}
        onBack={() => setSubView('none')}
      />
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={{ width: 64 }} />
        <Text style={styles.title}>PROFILE & HISTORY</Text>
        <TouchableOpacity style={styles.headerBtn} onPress={() => void load()}>
          <Text style={styles.headerBtnText}>REFRESH</Text>
        </TouchableOpacity>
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
          data={history}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            profile ? (
              <View style={styles.profileCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                  <PlayerAvatar
                    id={profile.avatar}
                    imageUrl={profile.profileImageUrl}
                    size={54}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{profile.displayName}</Text>
                    <Text style={styles.sub}>
                      @{profile.username} • ID: {profile.playerId || '—'} • Lv.{profile.level} ({profile.xp} XP)
                    </Text>
                  </View>
                  {onOpenSettings ? (
                    <TouchableOpacity
                      testID="profile-open-settings-btn"
                      style={styles.headerBtn}
                      onPress={onOpenSettings}
                    >
                      <Text style={styles.headerBtnText}>EDIT / PHOTO</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{profile.stats.matchesPlayed}</Text>
                    <Text style={styles.statLbl}>PLAYED</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{profile.stats.wins}</Text>
                    <Text style={styles.statLbl}>WINS</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{profile.stats.winRate}%</Text>
                    <Text style={styles.statLbl}>WIN RATE</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{profile.stats.bestStreak}</Text>
                    <Text style={styles.statLbl}>BEST STREAK</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  <TouchableOpacity
                    accessibilityLabel="Open VIP Club"
                    style={{ flex: 1, backgroundColor: '#F5C542', borderRadius: 8, paddingVertical: 8, alignItems: 'center' }}
                    onPress={() => setSubView('vip')}
                  >
                    <Text style={{ color: '#071E54', fontWeight: '900', fontSize: 12 }}>
                      VIP CLUB (TIER {profile.vipTier ?? 0})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityLabel="Open Tags and Badges"
                    style={{ flex: 1, backgroundColor: '#1E3A8A', borderWidth: 1, borderColor: '#D4AF37', borderRadius: 8, paddingVertical: 8, alignItems: 'center' }}
                    onPress={() => setSubView('tags')}
                  >
                    <Text style={{ color: '#FFE49E', fontWeight: '900', fontSize: 12 }}>
                      TAGS & BADGES
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No completed online matches yet.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View>
                <Text style={styles.rowTitle}>
                  {item.kind === 'private' ? 'Private Room' : 'Quick Match'} (
                  {item.tier.toUpperCase()})
                </Text>
                <Text style={styles.sub}>
                  {item.status.toUpperCase()} •{' '}
                  {new Date(item.settledAt).toLocaleDateString()}
                </Text>
              </View>
              <View style={styles.rightCol}>
                <Text style={styles.rankBadge}>
                  {item.myRank ? `#${item.myRank}` : '—'}
                </Text>
                {item.myCoinsReward > 0 && (
                  <Text style={styles.prizeText}>+{item.myCoinsReward}C</Text>
                )}
              </View>
            </View>
          )}
          ListFooterComponent={
            hasMore ? (
              <TouchableOpacity
                style={styles.loadMoreBtn}
                onPress={() => void loadMore()}
              >
                <Text style={styles.loadMoreText}>LOAD MORE</Text>
              </TouchableOpacity>
            ) : undefined
          }
        />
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
  title: { color: '#FFE49E', fontWeight: '900', fontSize: 16 },
  listContent: { padding: 14, gap: 8 },
  profileCard: {
    backgroundColor: '#0B3F8F',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#F5C542',
    padding: 16,
    gap: 8,
    marginBottom: 8,
  },
  name: { color: '#FFFFFF', fontWeight: '900', fontSize: 18 },
  sub: { color: '#B8D0F5', fontWeight: '600', fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  statBox: {
    flex: 1,
    backgroundColor: '#072C68',
    borderRadius: 8,
    padding: 8,
    alignItems: 'center',
  },
  statVal: { color: '#F5C542', fontWeight: '900', fontSize: 15 },
  statLbl: { color: '#B8D0F5', fontWeight: '800', fontSize: 9, marginTop: 2 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0B3F8F',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1F6FD6',
    padding: 12,
  },
  rowTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  rightCol: { alignItems: 'flex-end' },
  rankBadge: { color: '#F5C542', fontWeight: '900', fontSize: 15 },
  prizeText: { color: '#4ADE80', fontWeight: '800', fontSize: 12 },
  emptyText: { color: '#B8D0F5', textAlign: 'center', padding: 24 },
  loadMoreBtn: {
    backgroundColor: '#1452B3',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D4AF37',
    padding: 12,
    alignItems: 'center',
  },
  loadMoreText: { color: '#FFE49E', fontWeight: '900', fontSize: 12 },
  errorBanner: { margin: 12, backgroundColor: '#69131D', padding: 10, borderRadius: 8 },
  errorText: { color: '#FEE2E2', fontWeight: '700', fontSize: 12 },
});
