import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { t, type AppLanguage } from '../i18n/translations';
import {
  fetchFeatureFlags,
  requestDeleteAccountApi,
  useSettings,
  type FeatureFlags,
} from '../services/settingsStorage';

type SettingsScreenProps = {
  accessToken: string;
  onBack: () => void;
  onLogout: () => Promise<void> | void;
};

export default function SettingsScreen({
  accessToken,
  onBack,
  onLogout,
}: SettingsScreenProps) {
  const { settings, updateSettings } = useSettings(accessToken);
  const lang = settings.language;
  const [flags, setFlags] = useState<FeatureFlags | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  useEffect(() => {
    fetchFeatureFlags().then(setFlags).catch(() => {});
  }, []);

  const setLang = (nextLang: AppLanguage) => {
    void updateSettings({ language: nextLang });
  };

  const handleConfirmDelete = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      Alert.alert(t('deleteAccount', lang), 'Please type DELETE to confirm.');
      return;
    }
    try {
      const res = await requestDeleteAccountApi(accessToken);
      setShowDeleteModal(false);
      Alert.alert(
        t('deleteAccount', lang),
        `Scheduled for ${new Date(res.scheduledFor).toLocaleDateString()}. Logging back in cancels this request.`,
      );
      await onLogout();
    } catch (err) {
      Alert.alert(
        t('deleteAccount', lang),
        err instanceof Error ? err.message : 'Unable to request deletion.',
      );
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityLabel={t('back', lang)}
          style={styles.backBtn}
          onPress={onBack}
        >
          <Text style={styles.backText}>{t('back', lang)}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{t('settingsTitle', lang)}</Text>
        <View style={{ width: 64 }} />
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>{t('soundEffects', lang)}</Text>
            <Switch
              value={settings.soundEnabled}
              onValueChange={v => void updateSettings({ soundEnabled: v })}
              trackColor={{ false: '#334155', true: '#D4AF37' }}
            />
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{t('backgroundMusic', lang)}</Text>
            <Switch
              value={settings.musicEnabled}
              onValueChange={v => void updateSettings({ musicEnabled: v })}
              trackColor={{ false: '#334155', true: '#D4AF37' }}
            />
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{t('vibration', lang)}</Text>
            <Switch
              value={settings.vibrationEnabled}
              onValueChange={v => void updateSettings({ vibrationEnabled: v })}
              trackColor={{ false: '#334155', true: '#D4AF37' }}
            />
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{t('showOnlineStatus', lang)}</Text>
            <Switch
              value={settings.showOnlineStatus}
              onValueChange={v => void updateSettings({ showOnlineStatus: v })}
              trackColor={{ false: '#334155', true: '#D4AF37' }}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('language', lang)}</Text>
          <View style={styles.langRow}>
            <TouchableOpacity
              accessibilityLabel="Switch language to English"
              style={[styles.langBtn, lang === 'en' && styles.langBtnActive]}
              onPress={() => setLang('en')}
            >
              <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>
                English
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel="Switch language to Hindi"
              style={[styles.langBtn, lang === 'hi' && styles.langBtnActive]}
              onPress={() => setLang('hi')}
            >
              <Text style={[styles.langText, lang === 'hi' && styles.langTextActive]}>
                हिन्दी
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('notifications', lang)}</Text>
          {(
            [
              ['friend_invite', t('notifFriendInvite', lang)],
              ['tournament_starting', t('notifTournamentStarting', lang)],
              ['daily_reward_ready', t('notifDailyReward', lang)],
              ['match_found', t('notifMatchFound', lang)],
            ] as const
          ).map(([k, lbl]) => (
            <View key={k} style={styles.row}>
              <Text style={styles.label}>{lbl}</Text>
              <Switch
                value={settings.notifications[k]}
                onValueChange={v =>
                  void updateSettings({
                    notifications: { ...settings.notifications, [k]: v },
                  })
                }
                trackColor={{ false: '#334155', true: '#D4AF37' }}
              />
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <TouchableOpacity
            accessibilityLabel={t('helpSupport', lang)}
            style={styles.infoRow}
            onPress={() =>
              Alert.alert(
                t('helpSupport', lang),
                flags?.supportInfo || t('comingSoon', lang),
              )
            }
          >
            <Text style={styles.label}>{t('helpSupport', lang)}</Text>
            <Text style={styles.sub}>{flags?.supportInfo ? 'View' : t('comingSoon', lang)}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityLabel={t('termsPrivacy', lang)}
            style={styles.infoRow}
            onPress={() =>
              Alert.alert(
                t('termsPrivacy', lang),
                flags?.termsUrl || flags?.privacyUrl || t('comingSoon', lang),
              )
            }
          >
            <Text style={styles.label}>{t('termsPrivacy', lang)}</Text>
            <Text style={styles.sub}>{flags?.termsUrl ? 'View' : t('comingSoon', lang)}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          accessibilityLabel={t('logout', lang)}
          style={styles.goldBtn}
          onPress={() => void onLogout()}
        >
          <Text style={styles.goldBtnText}>{t('logout', lang)}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityLabel={t('deleteAccount', lang)}
          style={styles.dangerBtn}
          onPress={() => setShowDeleteModal(true)}
        >
          <Text style={styles.dangerBtnText}>{t('deleteAccount', lang)}</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={showDeleteModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>{t('deleteAccount', lang)}</Text>
            <Text style={styles.meta}>{t('deleteWarning', lang)}</Text>
            <TextInput
              style={styles.input}
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              placeholder="DELETE"
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
            />
            <View style={styles.langRow}>
              <TouchableOpacity
                style={styles.langBtn}
                onPress={() => setShowDeleteModal(false)}
              >
                <Text style={styles.langText}>{t('cancel', lang)}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dangerBtn, { flex: 1, marginTop: 0 }]}
                onPress={() => void handleConfirmDelete()}
              >
                <Text style={styles.dangerBtnText}>{t('deleteConfirmBtn', lang)}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#071E54', paddingTop: 18, paddingHorizontal: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  backBtn: { backgroundColor: '#0B3F8F', borderWidth: 1.5, borderColor: '#D4AF37', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  backText: { color: '#FFE49E', fontWeight: '900', fontSize: 12 },
  title: { color: '#F5C542', fontWeight: '900', fontSize: 17 },
  list: { paddingBottom: 32, gap: 12 },
  card: { backgroundColor: '#0B2B78', borderWidth: 1.5, borderColor: '#D4AF37', borderRadius: 12, padding: 12, gap: 10 },
  sectionTitle: { color: '#F5C542', fontWeight: '900', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  label: { color: '#FFFFFF', fontWeight: '700', fontSize: 13, flex: 1, paddingRight: 8 },
  sub: { color: '#93C5FD', fontWeight: '700', fontSize: 12 },
  meta: { color: '#CBD5E1', fontSize: 12, lineHeight: 18 },
  langRow: { flexDirection: 'row', gap: 8 },
  langBtn: { flex: 1, backgroundColor: '#0A286E', borderWidth: 1, borderColor: '#1E40AF', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  langBtnActive: { backgroundColor: '#F5C542', borderColor: '#FFF3B0' },
  langText: { color: '#E2E8F0', fontWeight: '800', fontSize: 13 },
  langTextActive: { color: '#071E54' },
  goldBtn: { backgroundColor: '#F5C542', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  goldBtnText: { color: '#071E54', fontWeight: '900', fontSize: 14 },
  dangerBtn: { backgroundColor: '#7F1D1D', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  dangerBtnText: { color: '#FEE2E2', fontWeight: '900', fontSize: 13 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#0B2B78', borderWidth: 2, borderColor: '#D4AF37', borderRadius: 14, padding: 16, gap: 12 },
  input: { backgroundColor: '#05153D', borderWidth: 1, borderColor: '#3B82F6', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, color: '#FFFFFF', fontWeight: '700' },
});
