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
  equipTagApi,
  fetchVipSummary,
  type TagCatalogueItem,
} from '../services/vipApi';

type TagsBadgesScreenProps = {
  accessToken: string;
  onBack: () => void;
};

export default function TagsBadgesScreen({
  accessToken,
  onBack,
}: TagsBadgesScreenProps) {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [items, setItems] = useState<TagCatalogueItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchVipSummary(accessToken);
      setItems(data.catalogue || []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load tags and badges.',
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggle = async (item: TagCatalogueItem) => {
    if (!item.owned) return;
    setBusyId(item.id);
    try {
      await equipTagApi(accessToken, item.id, !item.equipped);
      await load();
    } catch (err) {
      Alert.alert(
        'Equip Tag',
        err instanceof Error ? err.message : 'Unable to update tag.',
      );
    } finally {
      setBusyId(null);
    }
  };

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
        <Text style={styles.title}>TAGS & BADGES</Text>
        <TouchableOpacity
          accessibilityLabel="Refresh tags"
          style={styles.backBtn}
          onPress={() => void load()}
        >
          <Text style={styles.backText}>SYNC</Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F5C542" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {items.map(t => (
            <View
              key={t.id}
              style={[styles.card, !t.owned && styles.cardLocked]}
            >
              <View style={styles.rowTop}>
                <Text style={styles.name}>{t.name}</Text>
                <Text style={styles.kindChip}>{t.kind.toUpperCase()}</Text>
              </View>
              <Text style={styles.meta}>{t.howToEarn}</Text>
              {t.owned ? (
                <TouchableOpacity
                  accessibilityLabel={
                    t.equipped ? `Unequip ${t.name}` : `Equip ${t.name}`
                  }
                  style={[
                    styles.equipBtn,
                    t.equipped && styles.equippedBtn,
                  ]}
                  disabled={busyId === t.id}
                  onPress={() => void handleToggle(t)}
                >
                  <Text style={styles.equipText}>
                    {t.equipped ? 'EQUIPPED (TAP TO REMOVE)' : 'EQUIP'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.lockedText}>LOCKED</Text>
              )}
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
  card: { backgroundColor: '#0B2B78', borderWidth: 1.5, borderColor: '#D4AF37', borderRadius: 12, padding: 12, gap: 6 },
  cardLocked: { opacity: 0.55 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  kindChip: { backgroundColor: '#1E3A8A', color: '#93C5FD', fontWeight: '900', fontSize: 10, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  meta: { color: '#CBD5E1', fontSize: 12 },
  equipBtn: { backgroundColor: '#F5C542', borderRadius: 8, paddingVertical: 8, alignItems: 'center', marginTop: 4 },
  equippedBtn: { backgroundColor: '#22C55E' },
  equipText: { color: '#071E54', fontWeight: '900', fontSize: 12 },
  lockedText: { color: '#94A3B8', fontWeight: '900', fontSize: 11, marginTop: 4 },
});
