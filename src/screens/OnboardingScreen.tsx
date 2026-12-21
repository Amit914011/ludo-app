import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  LUDO_GOLD,
  LUDO_GOLD_DARK,
  LudoAuthBackground,
  LudoAuthHeader,
} from '../components/LudoAuthChrome';
import { Avatar } from '../components/LudoArt';
import {
  type AuthUser,
  updateUserProfileRequest,
} from '../services/serviceApi';

const AVATAR_OPTIONS = [
  { id: 'default', label: 'Classic' },
  { id: 'royal', label: 'Royal' },
  { id: 'gold', label: 'Golden' },
  { id: 'champion', label: 'Champ' },
];

type OnboardingScreenProps = {
  user: AuthUser;
  accessToken: string;
  onComplete: (updatedUser: AuthUser) => void;
  onSwitchOffline: () => void;
  onLogout: () => Promise<void> | void;
};

export default function OnboardingScreen({
  user,
  accessToken,
  onComplete,
  onSwitchOffline,
  onLogout,
}: OnboardingScreenProps) {
  const [displayName, setDisplayName] = useState(
    user.displayName?.trim() || user.username || '',
  );
  const [selectedAvatar, setSelectedAvatar] = useState(
    user.avatar || 'default',
  );
  const [countryCode, setCountryCode] = useState(user.countryCode || '');
  const [acceptedTerms, setAcceptedTerms] = useState(
    Boolean(user.termsAcceptedAt),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const submitLock = useRef(false);

  const handleSubmit = async () => {
    if (submitLock.current || isSaving) {
      return;
    }

    const cleanName = displayName.trim();
    if (!cleanName || cleanName.length < 2 || cleanName.length > 40) {
      setErrorMsg('Display name must be between 2 and 40 characters.');
      return;
    }

    const cleanCountry = countryCode.trim().toUpperCase();
    if (cleanCountry && !/^[A-Z]{2}$/.test(cleanCountry)) {
      setErrorMsg(
        'Country code must be 2 letters (e.g. IN, US) or left blank.',
      );
      return;
    }

    if (!acceptedTerms) {
      setErrorMsg('Please accept the Terms and Privacy Policy to continue.');
      return;
    }

    submitLock.current = true;
    setIsSaving(true);
    setErrorMsg(null);

    try {
      const response = await updateUserProfileRequest(accessToken, {
        displayName: cleanName,
        avatar: selectedAvatar,
        countryCode: cleanCountry || null,
        acceptTerms: true,
        completeOnboarding: true,
      });

      const payload = response?.data;
      const updated =
        payload && typeof payload === 'object' && 'user' in payload
          ? payload.user
          : (payload as AuthUser | undefined);

      onComplete({
        ...user,
        ...(updated ?? {}),
        displayName: updated?.displayName ?? cleanName,
        avatar: updated?.avatar ?? selectedAvatar,
        countryCode: updated?.countryCode ?? (cleanCountry || null),
        onboardingCompleted: true,
      });
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Unable to save your online profile. Please try again.',
      );
    } finally {
      submitLock.current = false;
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <LudoAuthBackground />

      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <LudoAuthHeader tagline="Complete your online player profile" compact />

            <View style={styles.card}>
              {user.playerId ? (
                <View style={styles.playerIdBox}>
                  <Text style={styles.playerIdLabel}>YOUR PLAYER ID</Text>
                  <Text style={styles.playerIdValue}>{user.playerId}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>Display Name</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Enter display name"
                placeholderTextColor="#8AA8DB"
                maxLength={40}
                accessibilityLabel="Display Name"
                style={styles.input}
              />

              <Text style={styles.label}>Choose Avatar</Text>
              <View style={styles.avatarRow}>
                {AVATAR_OPTIONS.map(opt => {
                  const active = selectedAvatar === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      activeOpacity={0.8}
                      onPress={() => setSelectedAvatar(opt.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Avatar ${opt.label}`}
                      style={[
                        styles.avatarBtn,
                        active && styles.avatarBtnActive,
                      ]}
                    >
                      <Avatar size={38} />
                      <Text style={styles.avatarLabel}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Country Code (Optional)</Text>
              <TextInput
                value={countryCode}
                onChangeText={text => setCountryCode(text.toUpperCase())}
                placeholder="e.g. IN"
                placeholderTextColor="#8AA8DB"
                autoCapitalize="characters"
                maxLength={2}
                accessibilityLabel="Country Code"
                style={styles.input}
              />

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setAcceptedTerms(prev => !prev)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptedTerms }}
                accessibilityLabel="Accept Terms and Privacy Policy"
                style={styles.termsRow}
              >
                <View
                  style={[
                    styles.checkbox,
                    acceptedTerms && styles.checkboxChecked,
                  ]}
                >
                  {acceptedTerms && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.termsText}>
                  I accept the Ludo Arena Terms & Privacy Policy (draft — final
                  legal terms reviewed before public launch).
                </Text>
              </TouchableOpacity>

              {errorMsg !== null && (
                <Text style={styles.errorText}>{errorMsg}</Text>
              )}

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isSaving}
                onPress={() => void handleSubmit()}
                accessibilityRole="button"
                accessibilityLabel="Continue to Online Home"
                style={[styles.submitBtn, isSaving && styles.submitDisabled]}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#0A275C" />
                ) : (
                  <Text style={styles.submitBtnText}>Continue</Text>
                )}
              </TouchableOpacity>

              <View style={styles.footerRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={isSaving}
                  onPress={onSwitchOffline}
                  accessibilityRole="button"
                  accessibilityLabel="Switch to Offline Mode"
                >
                  <Text style={styles.linkText}>Play Offline Instead</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={isSaving}
                  onPress={() => void onLogout()}
                  accessibilityRole="button"
                  accessibilityLabel="Logout from Onboarding"
                >
                  <Text style={styles.logoutLink}>Logout</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#05235A' },
  safe: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  container: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  card: {
    backgroundColor: 'rgba(11, 63, 143, 0.94)',
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: LUDO_GOLD,
    padding: 18,
    gap: 10,
    elevation: 10,
  },
  playerIdBox: {
    backgroundColor: '#042357',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: LUDO_GOLD_DARK,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  playerIdLabel: {
    color: '#A8C4F5',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  playerIdValue: {
    color: LUDO_GOLD,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
  label: {
    color: '#EAF2FF',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  input: {
    backgroundColor: '#042357',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#3D78D8',
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  avatarBtn: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#07357C',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#3D78D8',
    paddingVertical: 8,
    gap: 4,
  },
  avatarBtnActive: {
    borderColor: LUDO_GOLD,
    backgroundColor: '#0F4EB5',
  },
  avatarLabel: {
    color: '#EAF2FF',
    fontSize: 11,
    fontWeight: '800',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: LUDO_GOLD,
    backgroundColor: '#042357',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: LUDO_GOLD,
  },
  checkmark: {
    color: '#0A275C',
    fontSize: 14,
    fontWeight: '900',
  },
  termsText: {
    flex: 1,
    color: '#D5E5FF',
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '600',
  },
  errorText: {
    color: '#FF9A9A',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  submitBtn: {
    backgroundColor: LUDO_GOLD,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  submitDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#0A275C',
    fontSize: 16,
    fontWeight: '900',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  linkText: {
    color: LUDO_GOLD,
    fontSize: 13,
    fontWeight: '800',
  },
  logoutLink: {
    color: '#FFB4B4',
    fontSize: 13,
    fontWeight: '800',
  },
});
