import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useReducedMotion } from '../components/HomeAnimations';
import {
  claimAchievementApi,
  claimDailyRewardApi,
  claimMissionApi,
  claimRefillApi,
  fetchAchievementsApi,
  fetchMissionsApi,
  fetchRewardsStatus,
  spinWheelApi,
  type AchievementItem,
  type MissionItem,
  type RewardsStatus,
} from '../services/rewardsApi';

export type RewardsTab = 'daily' | 'spin' | 'missions' | 'achievements';

export type RewardsHubScreenProps = {
  accessToken: string;
  initialTab?: RewardsTab;
  onBack: () => void;
};

const SPIN_SEGMENTS = [
  '100 Coins',
  '250 Coins',
  '500 Coins',
  '2 Gems',
  '5 Gems',
  '1,000 Coins',
];

export default function RewardsHubScreen({
  accessToken,
  initialTab = 'daily',
  onBack,
}: RewardsHubScreenProps) {
  const reducedMotion = useReducedMotion();
  const [tab, setTab] = useState<RewardsTab>(initialTab);
  const [status, setStatus] = useState<RewardsStatus | null>(null);
  const [missions, setMissions] = useState<MissionItem[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const spinAnim = useRef(new Animated.Value(0)).current;

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [st, ms, ach] = await Promise.all([
        fetchRewardsStatus(accessToken),
        fetchMissionsApi(accessToken),
        fetchAchievementsApi(accessToken),
      ]);
      setStatus(st);
      setMissions(ms);
      setAchievements(ach);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load rewards data.',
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

  const handleDailyClaim = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const res = await claimDailyRewardApi(accessToken);
      setBanner(
        `Day ${res.streakDay} claimed: +${res.reward.coins} Coins${
          res.reward.gems > 0 ? ` +${res.reward.gems} Gems` : ''
        }!`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Daily claim failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSpin = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const res = await spinWheelApi(accessToken);
      const targetDeg = 720 + res.segmentIndex * 60;
      if (!reducedMotion) {
        spinAnim.setValue(0);
        await new Promise<void>(resolve => {
          Animated.timing(spinAnim, {
            toValue: targetDeg,
            duration: 1600,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start(() => resolve());
        });
      }
      setBanner(`Spin Result: ${res.reward.label}!`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Spin failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefill = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const res = await claimRefillApi(accessToken);
      setBanner(`Safety-Net Refill: +${res.coinsAdded} Coins!`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refill not eligible.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimMission = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await claimMissionApi(accessToken, id);
      setBanner(
        `Mission claimed: +${res.reward.coins} Coins, +${res.reward.gems} Gems!`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Claim failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimAchievement = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await claimAchievementApi(accessToken, id);
      setBanner(
        `Achievement claimed: +${res.reward.coins} Coins, +${res.reward.gems} Gems!`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Claim failed.');
    } finally {
      setBusy(false);
    }
  };

  const wheelSpinStyle = {
    transform: [
      {
        rotate: spinAnim.interpolate({
          inputRange: [0, 1080],
          outputRange: ['0deg', '1080deg'],
        }),
      },
    ],
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="rewards-back-btn"
          accessibilityLabel="Back from rewards"
          style={styles.headerBtn}
          onPress={onBack}
        >
          <Text style={styles.headerBtnText}>BACK</Text>
        </TouchableOpacity>
        <Text style={styles.title}>REWARDS & MISSIONS</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.tabRow}>
        {(['daily', 'spin', 'missions', 'achievements'] as RewardsTab[]).map(
          t => (
            <TouchableOpacity
              key={t}
              testID={`rewards-tab-${t}`}
              style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
              onPress={() => setTab(t)}
            >
              <Text style={styles.tabText}>{t.toUpperCase()}</Text>
            </TouchableOpacity>
          ),
        )}
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
        {banner && (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>{banner}</Text>
          </View>
        )}

        {loading ? (
          <ActivityIndicator size="large" color="#F5C542" />
        ) : tab === 'daily' && status ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              7-DAY DAILY STREAK ({status.resetTimezone})
            </Text>
            <View style={styles.calendarGrid}>
              {status.calendar.map(day => {
                const isToday = day.day === status.currentStreakDay;
                return (
                  <View
                    key={day.day}
                    style={[
                      styles.dayTile,
                      isToday && styles.dayTileCurrent,
                    ]}
                  >
                    <Text style={styles.dayLabel}>DAY {day.day}</Text>
                    <Text style={styles.dayReward}>{day.coins}C</Text>
                    {day.gems > 0 && (
                      <Text style={styles.dayGems}>+{day.gems}G</Text>
                    )}
                  </View>
                );
              })}
            </View>
            <TouchableOpacity
              testID="claim-daily-btn"
              style={[
                styles.primaryBtn,
                (status.dailyClaimedToday || busy) && styles.disabledBtn,
              ]}
              disabled={status.dailyClaimedToday || busy}
              onPress={() => void handleDailyClaim()}
            >
              <Text style={styles.primaryBtnText}>
                {status.dailyClaimedToday ? 'CLAIMED TODAY' : 'CLAIM DAILY'}
              </Text>
            </TouchableOpacity>

            <View style={styles.divider} />
            <Text style={styles.mutedText}>
              Video Ad Rewards (+300 Coins): Disabled pending policy review.
            </Text>
            <TouchableOpacity
              testID="claim-refill-btn"
              style={[
                styles.secondaryBtn,
                (status.refillClaimedToday || busy) && styles.disabledBtn,
              ]}
              disabled={status.refillClaimedToday || busy}
              onPress={() => void handleRefill()}
            >
              <Text style={styles.secondaryBtnText}>
                {status.refillClaimedToday
                  ? 'REFILL USED TODAY'
                  : 'LOW-BALANCE REFILL (+100 COINS)'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : tab === 'spin' ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              DAILY SPIN WHEEL (Remaining: {status?.spinsRemaining ?? 0})
            </Text>
            <Animated.View style={[styles.wheelCircle, wheelSpinStyle]}>
              {SPIN_SEGMENTS.map(seg => (
                <Text key={seg} style={styles.wheelLabel}>
                  {seg}
                </Text>
              ))}
            </Animated.View>
            <TouchableOpacity
              testID="spin-wheel-btn"
              style={[
                styles.primaryBtn,
                ((status?.spinsRemaining ?? 0) <= 0 || busy) &&
                  styles.disabledBtn,
              ]}
              disabled={(status?.spinsRemaining ?? 0) <= 0 || busy}
              onPress={() => void handleSpin()}
            >
              <Text style={styles.primaryBtnText}>
                {(status?.spinsRemaining ?? 0) > 0
                  ? 'SPIN NOW'
                  : 'NO SPINS LEFT TODAY'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : tab === 'missions' ? (
          <View style={styles.listGap}>
            {missions.map(m => (
              <View key={m.id} style={styles.card}>
                <Text style={styles.cardTitle}>{m.title}</Text>
                <Text style={styles.mutedText}>
                  {m.scope.toUpperCase()} • Progress: {m.progress}/{m.target} •
                  Reward: {m.reward.coins}C + {m.reward.gems}G
                </Text>
                <TouchableOpacity
                  testID={`claim-mission-${m.id}`}
                  style={[
                    styles.primaryBtn,
                    (!m.completed || m.claimed || busy) && styles.disabledBtn,
                  ]}
                  disabled={!m.completed || m.claimed || busy}
                  onPress={() => void handleClaimMission(m.id)}
                >
                  <Text style={styles.primaryBtnText}>
                    {m.claimed
                      ? 'CLAIMED'
                      : m.completed
                        ? 'CLAIM'
                        : 'IN PROGRESS'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.listGap}>
            {achievements.map(a => (
              <View key={a.id} style={styles.card}>
                <Text style={styles.cardTitle}>{a.title}</Text>
                <Text style={styles.mutedText}>
                  Progress: {a.progress}/{a.target} • Reward: {a.reward.coins}C +{' '}
                  {a.reward.gems}G
                </Text>
                <TouchableOpacity
                  testID={`claim-ach-${a.id}`}
                  style={[
                    styles.primaryBtn,
                    (!a.unlocked || a.claimed || busy) && styles.disabledBtn,
                  ]}
                  disabled={!a.unlocked || a.claimed || busy}
                  onPress={() => void handleClaimAchievement(a.id)}
                >
                  <Text style={styles.primaryBtnText}>
                    {a.claimed ? 'CLAIMED' : a.unlocked ? 'CLAIM' : 'LOCKED'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#071E54' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#D4AF37',
    backgroundColor: '#05153D',
  },
  headerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    backgroundColor: '#0B3F8F',
  },
  headerBtnText: { color: '#FFE49E', fontWeight: '800', fontSize: 12 },
  title: { color: '#FFE49E', fontWeight: '900', fontSize: 17 },
  headerSpacer: { width: 52 },
  tabRow: { flexDirection: 'row', padding: 12, gap: 6 },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2B6FC9',
    backgroundColor: '#0B3F8F',
    alignItems: 'center',
  },
  tabBtnActive: { borderColor: '#F5C542', backgroundColor: '#1452B3' },
  tabText: { color: '#FFFFFF', fontWeight: '800', fontSize: 10 },
  content: { padding: 14, gap: 12 },
  listGap: { gap: 10 },
  card: {
    backgroundColor: '#0B3F8F',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    padding: 16,
    gap: 10,
  },
  cardTitle: { color: '#FFE49E', fontWeight: '900', fontSize: 14 },
  mutedText: { color: '#B8D0F5', fontWeight: '600', fontSize: 12 },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayTile: {
    width: '22%',
    backgroundColor: '#072C68',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2B6FC9',
    padding: 8,
    alignItems: 'center',
  },
  dayTileCurrent: { borderColor: '#F5C542', backgroundColor: '#1452B3' },
  dayLabel: { color: '#FFE49E', fontWeight: '800', fontSize: 10 },
  dayReward: { color: '#FFFFFF', fontWeight: '900', fontSize: 12, marginTop: 2 },
  dayGems: { color: '#38BDF8', fontWeight: '800', fontSize: 10 },
  wheelCircle: {
    alignSelf: 'center',
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 4,
    borderColor: '#F5C542',
    backgroundColor: '#072C68',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    gap: 2,
  },
  wheelLabel: { color: '#FFE49E', fontWeight: '800', fontSize: 11 },
  primaryBtn: {
    backgroundColor: '#F5C542',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#071E54', fontWeight: '900', fontSize: 13 },
  secondaryBtn: {
    backgroundColor: '#1452B3',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D4AF37',
    paddingVertical: 11,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#FFE49E', fontWeight: '800', fontSize: 12 },
  disabledBtn: { opacity: 0.5 },
  divider: { height: 1, backgroundColor: 'rgba(212,175,55,0.35)' },
  errorBanner: {
    backgroundColor: '#69131D',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#F87171',
  },
  errorText: { color: '#FEE2E2', fontWeight: '700', fontSize: 12 },
  successBanner: {
    backgroundColor: '#125B3A',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#4ADE80',
  },
  successText: { color: '#DCFCE7', fontWeight: '700', fontSize: 12 },
});
