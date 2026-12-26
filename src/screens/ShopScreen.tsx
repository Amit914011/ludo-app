import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Dice3D } from '../components/Dice';
import {
  equipShopItemApi,
  fetchShopItemsApi,
  purchaseShopItemApi,
  type ShopItem,
} from '../services/shopApi';

export type ShopScreenProps = {
  accessToken: string;
  userGems?: number;
  onOpenWalletHistory?: () => void;
  onBack: () => void;
};

const CATEGORIES = [
  { key: 'all', label: 'ALL' },
  { key: 'dice_skin', label: 'DICE' },
  { key: 'board_theme', label: 'BOARD' },
  { key: 'avatar_frame', label: 'FRAMES' },
  { key: 'profile_title', label: 'TITLES' },
] as const;

export default function ShopScreen({
  accessToken,
  userGems = 0,
  onOpenWalletHistory,
  onBack,
}: ShopScreenProps) {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [category, setCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [previewItem, setPreviewItem] = useState<ShopItem | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchShopItemsApi(accessToken);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load shop.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (previewItem !== null) {
        setPreviewItem(null);
        return true;
      }
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack, previewItem]);

  const handleBuy = async (item: ShopItem) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const key = `shop-${item.id}-${Date.now()}`;
      await purchaseShopItemApi(accessToken, item.id, key);
      setBanner(`Purchased ${item.name}!`);
      setPreviewItem(null);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEquip = async (item: ShopItem) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await equipShopItemApi(accessToken, item.id);
      setBanner(`Equipped ${item.name}!`);
      await loadItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Equip failed.');
    } finally {
      setBusy(false);
    }
  };

  const filtered =
    category === 'all' ? items : items.filter(i => i.category === category);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="shop-back-btn"
          accessibilityLabel="Back from shop"
          style={styles.headerBtn}
          onPress={onBack}
        >
          <Text style={styles.headerBtnText}>BACK</Text>
        </TouchableOpacity>
        <Text style={styles.title}>COSMETIC SHOP ({userGems} GEMS)</Text>
        {onOpenWalletHistory ? (
          <TouchableOpacity
            testID="shop-ledger-btn"
            style={styles.headerBtn}
            onPress={onOpenWalletHistory}
          >
            <Text style={styles.headerBtnText}>LEDGER</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.spacer} />
        )}
      </View>

      <View style={styles.tabRow}>
        {CATEGORIES.map(c => (
          <TouchableOpacity
            key={c.key}
            style={[styles.tabBtn, category === c.key && styles.tabBtnActive]}
            onPress={() => setCategory(c.key)}
          >
            <Text style={styles.tabText}>{c.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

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
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListFooterComponent={
            <View style={styles.iapNotice}>
              <Text style={styles.mutedText}>
                Real-Money Gem Packs: Disabled pending store & legal review.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View
              testID={`shop-item-${item.id}`}
              style={[styles.card, { borderColor: item.accentColor }]}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.rarity}>{item.rarity.toUpperCase()}</Text>
              </View>
              <Text style={styles.mutedText}>
                {item.description}
                {!item.renderSupported ? ' (Preview / Coming Soon)' : ''}
              </Text>
              <View style={styles.rowBetween}>
                <Text style={styles.price}>{item.gemPrice} GEMS</Text>
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={styles.previewBtn}
                    onPress={() => setPreviewItem(item)}
                  >
                    <Text style={styles.previewText}>PREVIEW</Text>
                  </TouchableOpacity>
                  {item.owned ? (
                    <TouchableOpacity
                      style={[
                        styles.primaryBtn,
                        item.equipped && styles.disabledBtn,
                      ]}
                      disabled={item.equipped || busy}
                      onPress={() => void handleEquip(item)}
                    >
                      <Text style={styles.primaryBtnText}>
                        {item.equipped ? 'EQUIPPED' : 'EQUIP'}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={[styles.primaryBtn, busy && styles.disabledBtn]}
                      disabled={busy}
                      onPress={() => setPreviewItem(item)}
                    >
                      <Text style={styles.primaryBtnText}>BUY</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>
          )}
        />
      )}

      <Modal
        visible={previewItem !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.itemName}>{previewItem?.name}</Text>
            {previewItem?.category === 'dice_skin' && (
              <View style={styles.dicePreviewBox}>
                <Dice3D value={6} rolling={true} size={64} />
              </View>
            )}
            <Text style={styles.mutedText}>{previewItem?.description}</Text>
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.previewBtn}
                onPress={() => setPreviewItem(null)}
              >
                <Text style={styles.previewText}>CLOSE</Text>
              </TouchableOpacity>
              {previewItem && !previewItem.owned && (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  disabled={busy}
                  onPress={() => void handleBuy(previewItem)}
                >
                  <Text style={styles.primaryBtnText}>
                    BUY ({previewItem.gemPrice} GEMS)
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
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
  title: { color: '#FFE49E', fontWeight: '900', fontSize: 15 },
  spacer: { width: 52 },
  tabRow: { flexDirection: 'row', padding: 10, gap: 6 },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2B6FC9',
    backgroundColor: '#0B3F8F',
    alignItems: 'center',
  },
  tabBtnActive: { borderColor: '#F5C542', backgroundColor: '#1452B3' },
  tabText: { color: '#FFFFFF', fontWeight: '800', fontSize: 10 },
  listContent: { padding: 14, gap: 10 },
  card: {
    backgroundColor: '#0B3F8F',
    borderRadius: 14,
    borderWidth: 2,
    padding: 14,
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemName: { color: '#FFFFFF', fontWeight: '900', fontSize: 15 },
  rarity: { color: '#FFE49E', fontWeight: '800', fontSize: 10 },
  price: { color: '#38BDF8', fontWeight: '900', fontSize: 13 },
  mutedText: { color: '#B8D0F5', fontWeight: '600', fontSize: 12 },
  actionsRow: { flexDirection: 'row', gap: 8 },
  previewBtn: {
    backgroundColor: '#1452B3',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D4AF37',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  previewText: { color: '#FFE49E', fontWeight: '800', fontSize: 11 },
  primaryBtn: {
    backgroundColor: '#F5C542',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  primaryBtnText: { color: '#071E54', fontWeight: '900', fontSize: 11 },
  disabledBtn: { opacity: 0.55 },
  iapNotice: {
    marginTop: 6,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#05153D',
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 28, 0.8)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#0B3F8F',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#F5C542',
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  dicePreviewBox: { padding: 12 },
  errorBanner: {
    marginHorizontal: 14,
    marginBottom: 6,
    backgroundColor: '#69131D',
    borderRadius: 8,
    padding: 10,
  },
  errorText: { color: '#FEE2E2', fontWeight: '700', fontSize: 12 },
  successBanner: {
    marginHorizontal: 14,
    marginBottom: 6,
    backgroundColor: '#125B3A',
    borderRadius: 8,
    padding: 10,
  },
  successText: { color: '#DCFCE7', fontWeight: '700', fontSize: 12 },
});
