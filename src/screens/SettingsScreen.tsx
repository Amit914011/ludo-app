import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Modal,
  NativeModules,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useToast } from '../components/ArenaToast';
import PlayerAvatar, { AVATARS } from '../components/PlayerAvatar';
import { t, type AppLanguage } from '../i18n/translations';
import {
  changePasswordRequest,
  getUserProfileRequest,
  removeProfilePhotoRequest,
  updateUserProfileRequest,
  uploadProfilePhotoRequest,
  type AuthUser,
} from '../services/serviceApi';
import {
  fetchFeatureFlags,
  requestDeleteAccountApi,
  useSettings,
  type FeatureFlags,
} from '../services/settingsStorage';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

type PendingPhoto = {
  uri: string;
  mimeType: string;
  dataBase64: string;
};

type SettingsScreenProps = {
  accessToken: string;
  currentAvatar?: string;
  onProfileUpdated?: () => Promise<void> | void;
  onBack: () => void;
  onLogout: () => Promise<void> | void;
};

export default function SettingsScreen({
  accessToken,
  currentAvatar = 'default',
  onProfileUpdated,
  onBack,
  onLogout,
}: SettingsScreenProps) {
  const { settings, updateSettings } = useSettings(accessToken);
  const { showToast } = useToast();
  const lang = settings.language;
  const [flags, setFlags] = useState<FeatureFlags | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [selectedAvatar, setSelectedAvatar] = useState(currentAvatar || 'default');
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<PendingPhoto | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [avatarStatus, setAvatarStatus] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  useEffect(() => {
    fetchFeatureFlags().then(setFlags).catch(() => {});
    let active = true;
    setProfileLoading(true);
    setProfileError(null);
    getUserProfileRequest(accessToken)
      .then(res => {
        if (!active) return;
        const payload = res?.data as
          | { user?: AuthUser }
          | AuthUser
          | undefined;
        const u: AuthUser | undefined =
          payload && typeof payload === 'object' && 'user' in payload
            ? payload.user
            : (payload as AuthUser | undefined);
        if (u) {
          setEmail(u.email || '');
          setPlayerId(u.playerId ?? null);
          setDisplayName(u.displayName || u.username || '');
          setUsername(u.username || '');
          if (u.avatar) setSelectedAvatar(u.avatar);
          setProfileImageUrl(u.profileImageUrl ?? null);
        }
      })
      .catch(err => {
        if (!active) return;
        setProfileError(
          err instanceof Error ? err.message : 'Profile loading failed.',
        );
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const handleSaveProfileInfo = async () => {
    if (savingProfile) return;
    const cleanDisplay = displayName.trim();
    const cleanUser = username.trim().toLowerCase();
    if (!cleanDisplay) {
      showToast({
        variant: 'error',
        title: 'Profile',
        message: 'Display name cannot be empty.',
      });
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUser)) {
      showToast({
        variant: 'error',
        title: 'Profile',
        message: 'Username must be 3-24 lowercase letters, numbers, or underscores.',
      });
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfileRequest(accessToken, {
        displayName: cleanDisplay,
        username: cleanUser,
      });
      setDisplayName(cleanDisplay);
      setUsername(cleanUser);
      await onProfileUpdated?.();
      showToast({
        variant: 'success',
        title: 'Profile Saved',
        message: 'Your profile details have been updated.',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Profile Error',
        message: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePickPhoto = async () => {
    if (uploadingPhoto) return;
    try {
      let launchImageLibrary:
        | ((opts: Record<string, unknown>) => Promise<{
            didCancel?: boolean;
            errorMessage?: string;
            assets?: {
              uri?: string;
              type?: string;
              fileSize?: number;
              base64?: string;
            }[];
          }>)
        | undefined;
      if (NativeModules?.ImagePickerManager || NativeModules?.ImagePicker) {
        // Optional native gallery picker if linked in the Android binary
        const picker = require('react-native-image-picker') as {
          launchImageLibrary?: typeof launchImageLibrary;
        };
        launchImageLibrary = picker?.launchImageLibrary;
      }
      if (!launchImageLibrary) {
        showToast({
          variant: 'info',
          title: 'Gallery Picker Unavailable',
          message:
            'Link react-native-image-picker in the Android build to pick photos from gallery.',
        });
        return;
      }
      const res = await launchImageLibrary({
        mediaType: 'photo',
        includeBase64: true,
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.85,
      });
      if (res.didCancel) return;
      if (res.errorMessage) {
        showToast({
          variant: 'error',
          title: 'Gallery Error',
          message: res.errorMessage,
        });
        return;
      }
      const asset = res.assets?.[0];
      if (!asset?.uri || !asset.base64) {
        showToast({
          variant: 'error',
          title: 'Invalid Image',
          message: 'Unable to read the selected image.',
        });
        return;
      }
      const mime = (asset.type || 'image/jpeg').toLowerCase();
      if (!ALLOWED_PHOTO_TYPES.has(mime)) {
        showToast({
          variant: 'error',
          title: 'Unsupported Format',
          message: 'Image format is unsupported. Use JPG, PNG, or WEBP.',
        });
        return;
      }
      if ((asset.fileSize ?? 0) > MAX_PHOTO_BYTES) {
        showToast({
          variant: 'error',
          title: 'Image Too Large',
          message: 'Image exceeds the 2 MB maximum size.',
        });
        return;
      }
      setPendingPhoto({
        uri: asset.uri,
        mimeType: mime,
        dataBase64: asset.base64,
      });
    } catch {
      showToast({
        variant: 'info',
        title: 'Gallery Picker Unavailable',
        message:
          'Link react-native-image-picker in the Android build to pick photos from gallery.',
      });
    }
  };

  const handleConfirmUploadPhoto = async () => {
    if (!pendingPhoto || uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      const res = await uploadProfilePhotoRequest(accessToken, {
        mimeType: pendingPhoto.mimeType,
        dataBase64: pendingPhoto.dataBase64,
      });
      const payload = res?.data as { user?: AuthUser } | AuthUser | undefined;
      const updatedUser =
        payload && typeof payload === 'object' && 'user' in payload
          ? payload.user
          : (payload as AuthUser | undefined);
      setProfileImageUrl(updatedUser?.profileImageUrl ?? null);
      setPendingPhoto(null);
      await onProfileUpdated?.();
      showToast({
        variant: 'success',
        title: 'Photo Updated',
        message: 'Your profile photo is now saved.',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Upload Failed',
        message:
          err instanceof Error
            ? err.message
            : 'Upload failed; your previous photo remains intact.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      await removeProfilePhotoRequest(accessToken);
      setProfileImageUrl(null);
      setPendingPhoto(null);
      await onProfileUpdated?.();
      showToast({
        variant: 'success',
        title: 'Photo Removed',
        message: 'Reverted to your selected avatar.',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Remove Failed',
        message: err instanceof Error ? err.message : 'Unable to remove photo.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleChangePassword = async () => {
    if (savingPassword) return;
    if (!currentPassword || newPassword.length < 8) {
      showToast({
        variant: 'error',
        title: 'Password',
        message: 'Enter your current password and a new password (8+ chars).',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({
        variant: 'error',
        title: 'Password',
        message: 'New passwords do not match.',
      });
      return;
    }
    setSavingPassword(true);
    try {
      await changePasswordRequest(accessToken, {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast({
        variant: 'success',
        title: 'Password Updated',
        message: 'Your password has been changed.',
      });
    } catch (err) {
      showToast({
        variant: 'error',
        title: 'Password Error',
        message: err instanceof Error ? err.message : 'Unable to change password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSaveAvatar = async () => {
    if (savingAvatar) return;
    setSavingAvatar(true);
    setAvatarStatus(null);
    try {
      await updateUserProfileRequest(accessToken, { avatar: selectedAvatar });
      setAvatarStatus('Avatar saved!');
      await onProfileUpdated?.();
    } catch (err) {
      setAvatarStatus(
        err instanceof Error ? err.message : 'Unable to save avatar.',
      );
    } finally {
      setSavingAvatar(false);
    }
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showDeleteModal) {
        setShowDeleteModal(false);
        return true;
      }
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack, showDeleteModal]);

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
        <View style={{ width: 64 }} />
        <Text style={styles.title}>{t('settingsTitle', lang)}</Text>
        <View style={{ width: 64 }} />
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Profile & Account</Text>
          {profileLoading ? (
            <ActivityIndicator color="#F5C542" />
          ) : profileError ? (
            <Text testID="settings-profile-error" style={styles.errorText}>
              {profileError}
            </Text>
          ) : (
            <>
              <Text style={styles.meta}>
                Email: {email || '—'} {playerId ? `• ID: ${playerId}` : ''}
              </Text>
              <Text style={styles.inputLabel}>Display Name</Text>
              <TextInput
                testID="settings-displayname-input"
                style={styles.input}
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Display Name"
                placeholderTextColor="#94A3B8"
                maxLength={40}
              />
              <Text style={styles.inputLabel}>Username</Text>
              <TextInput
                testID="settings-username-input"
                style={styles.input}
                value={username}
                onChangeText={setUsername}
                placeholder="username"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                maxLength={24}
              />
              <TouchableOpacity
                testID="settings-save-profile-btn"
                disabled={savingProfile}
                onPress={() => void handleSaveProfileInfo()}
                style={styles.goldBtn}
              >
                <Text style={styles.goldBtnText}>
                  {savingProfile ? 'Saving…' : 'Save Profile'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Profile Photo & Avatar</Text>
          <View style={styles.avatarHeader}>
            <PlayerAvatar
              id={selectedAvatar}
              imageUrl={pendingPhoto?.uri ?? profileImageUrl}
              size={60}
              testID="settings-current-avatar"
            />
            <Text style={[styles.meta, { flex: 1 }]}>
              {profileImageUrl
                ? 'Custom photo active. Removing it reverts to your selected avatar.'
                : 'Select an in-game avatar or upload a custom photo (JPG/PNG/WEBP, max 2 MB).'}
            </Text>
          </View>

          {pendingPhoto ? (
            <View testID="settings-photo-preview" style={styles.previewBox}>
              <Image
                source={{ uri: pendingPhoto.uri }}
                style={styles.previewImg}
                resizeMode="cover"
              />
              <View style={[styles.langRow, { flex: 1 }]}>
                <TouchableOpacity
                  testID="settings-cancel-photo-btn"
                  disabled={uploadingPhoto}
                  style={styles.langBtn}
                  onPress={() => setPendingPhoto(null)}
                >
                  <Text style={styles.langText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID="settings-confirm-photo-btn"
                  disabled={uploadingPhoto}
                  style={[styles.goldBtn, { flex: 1, paddingVertical: 10 }]}
                  onPress={() => void handleConfirmUploadPhoto()}
                >
                  <Text style={styles.goldBtnText}>
                    {uploadingPhoto ? 'Uploading…' : 'Confirm Upload'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.langRow}>
              <TouchableOpacity
                testID="settings-pick-photo-btn"
                disabled={uploadingPhoto}
                style={styles.langBtn}
                onPress={() => void handlePickPhoto()}
              >
                <Text style={styles.langText}>Choose Photo</Text>
              </TouchableOpacity>
              {profileImageUrl ? (
                <TouchableOpacity
                  testID="settings-remove-photo-btn"
                  disabled={uploadingPhoto}
                  style={[styles.dangerBtn, { flex: 1, marginTop: 0, paddingVertical: 10 }]}
                  onPress={() => void handleRemovePhoto()}
                >
                  <Text style={styles.dangerBtnText}>Remove Photo</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}

          <View style={styles.avatarRow}>
            {AVATARS.map(av => {
              const on = selectedAvatar === av.id;
              return (
                <TouchableOpacity
                  key={av.id}
                  testID={`settings-avatar-${av.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    setSelectedAvatar(av.id);
                    setAvatarStatus(null);
                  }}
                  style={[styles.avatarChoice, on && styles.avatarChoiceOn]}
                >
                  <PlayerAvatar id={av.id} size={40} />
                  <Text style={styles.avatarChoiceText}>{av.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {avatarStatus ? (
            <Text testID="settings-avatar-status" style={styles.sub}>
              {avatarStatus}
            </Text>
          ) : null}
          <TouchableOpacity
            testID="settings-save-avatar-btn"
            disabled={savingAvatar}
            onPress={() => void handleSaveAvatar()}
            style={styles.goldBtn}
          >
            <Text style={styles.goldBtnText}>
              {savingAvatar ? 'Saving…' : 'Save Avatar'}
            </Text>
          </TouchableOpacity>
        </View>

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

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Account Security</Text>
          <TextInput
            testID="settings-current-password"
            style={styles.input}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Current Password"
            placeholderTextColor="#94A3B8"
            secureTextEntry
          />
          <TextInput
            testID="settings-new-password"
            style={styles.input}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="New Password (min 8 chars)"
            placeholderTextColor="#94A3B8"
            secureTextEntry
          />
          <TextInput
            testID="settings-confirm-password"
            style={styles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirm New Password"
            placeholderTextColor="#94A3B8"
            secureTextEntry
          />
          <TouchableOpacity
            testID="settings-change-password-btn"
            disabled={savingPassword}
            style={styles.goldBtn}
            onPress={() => void handleChangePassword()}
          >
            <Text style={styles.goldBtnText}>
              {savingPassword ? 'Updating…' : 'Change Password'}
            </Text>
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
  avatarHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarRow: { flexDirection: 'row', gap: 8 },
  avatarChoice: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: '#1E40AF', backgroundColor: '#0A286E' },
  avatarChoiceOn: { borderColor: '#F5C542', backgroundColor: '#1E3A8A' },
  avatarChoiceText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  inputLabel: { color: '#93C5FD', fontSize: 11, fontWeight: '800', marginTop: 2 },
  errorText: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  previewBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 10, backgroundColor: '#0A286E' },
  previewImg: { width: 48, height: 48, borderRadius: 10 },
});
