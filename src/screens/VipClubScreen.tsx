import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  claimVipPerkApi,
  fetchVipSummary,
  type VipSummary,
} from '../services/vipApi';

type VipClubScreenProps = {
  accessToken: string;
  onBack: () => void;
};

export default function VipClubScreen({
  accessToken,
  onBack,
}: VipClubScreenProps) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<VipSummary | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchVipSummary(accessToken);
      setSummary(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load VIP Club.',
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleClaim = async (perkId: string) => {
    setBusyId(perkId);
    try {
      const res = await claimVipPerkApi(accessToken, perkId);
      Alert.alert('VIP Perk Claimed', `+${res.coinsGranted} Coins added!`);
      await load();
    } catch (err) {
      Alert.alert(
        'VIP Perk',
        err instanceof Error ? err.message : 'Unable to claim perk.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const pct =
    summary && summary.nextTierPoints
      ? Math.min(
          100,
          Math.round((summary.vipPoints / summary.nextTierPoints) * 100),
        )
      : 100;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityLabel="Back"
          style={styles.backBtn}
          onPress={onBack}
        >
          <Text style={styles.backText}>BACK</Text>
        </TouchableOpacity>
        <Text style={styles.title}>VIP CLUB</Text>
        <TouchableOpacity
          accessibilityLabel="Refresh VIP Club"
          style={styles.backBtn}
          onPress={() => void load()}
        >
          <Text style={styles.backText}>SYNC</Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      {loading || !summary ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F5C542" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <View style={styles.heroCard}>
            <Text style={styles.tierTitle}>VIP TIER {summary.vipTier}</Text>
            <Text style={styles.ptsText}>
              {summary.vipPoints} VIP Points
              {summary.nextTierPoints
                ? ` / ${summary.nextTierPoints} for VIP ${summary.vipTier + 1}`
                : ' (MAX TIER)'}
            </Text>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${pct}%` }]} />
            </View>
            <Text style={styles.subNote}>
              Earn VIP points from matches, wins, missions, level-ups & tournaments. Zero gameplay advantage.
            </Text>
          </View>

          {summary.perks.map(p => (
            <View
              key={p.id}
              style={[styles.card, !p.unlocked && styles.cardLocked]}
            >
              <View style={styles.rowTop}>
                <Text style={styles.perkTitle}>
                  VIP {p.minTier} • {p.name}
                </Text>
                <Text style={styles.badge}>+{p.coins} COINS</Text>
              </View>
              <Text style={styles.meta}>{p.description}</Text>
              <TouchableOpacity
                accessibilityLabel={`Claim ${p.name}`}
                style={[
                  styles.claimBtn,
                  (!p.unlocked || p.claimedThisPeriod) && styles.claimBtnDisabled,
                ]}
                disabled={!p.unlocked || p.claimedThisPeriod || busyId === p.id}
                onPress={() => void handleClaim(p.id)}
              >
                <Text style={styles.claimText}>
                  {!p.unlocked
                    ? `UNLOCKS AT VIP ${p.minTier}`
                    : p.claimedThisPeriod
                      ? 'CLAIMED'
                      : busyId === p.id
                        ? 'CLAIMING...'
                        : `CLAIM (${p.period.toUpperCase()})`}
                </Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#071E54', paddingTop: 18, paddingHorizontal: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  backBtn: { backgroundColor: '#0B3F8F', borderWidth: 1.5, borderColor: '#D4AF37', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  backText: { color: '#FFE49E', fontWeight: '900', fontSize: 12 },
  title: { color: '#F5C542', fontWeight: '900', fontSize: 17 },
  errorText: { color: '#FCA5A5', textAlign: 'center', marginBottom: 8, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { paddingBottom: 24, gap: 10 },
  heroCard: { backgroundColor: '#0B2B78', borderWidth: 2, borderColor: '#F5C542', borderRadius: 14, padding: 14, gap: 6 },
  tierTitle: { color: '#F5C542', fontWeight: '900', fontSize: 20 },
  ptsText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  barBg: { height: 8, backgroundColor: '#05153D', borderRadius: 4, overflow: 'hidden', marginVertical: 4 },
  barFill: { height: 8, backgroundColor: '#F5C542' },
  subNote: { color: '#CBD5E1', fontSize: 11, fontWeight: '600' },
  card: { backgroundColor: '#0B2B78', borderWidth: 1.5, borderColor: '#D4AF37', borderRadius: 12, padding: 12, gap: 6 },
  cardLocked: { opacity: 0.65 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  perkTitle: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  badge: { backgroundColor: '#F5C542', color: '#071E54', fontWeight: '900', fontSize: 10, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  meta: { color: '#CBD5E1', fontSize: 12 },
  claimBtn: { backgroundColor: '#F5C542', borderRadius: 8, paddingVertical: 9, alignItems: 'center', marginTop: 4 },
  claimBtnDisabled: { backgroundColor: '#1E3A8A' },
  claimText: { color: '#071E54', fontWeight: '900', fontSize: 12 },
});
