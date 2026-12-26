import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Platform, ScrollView,
  StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Clipboard from '@react-native-clipboard/clipboard';
import { LudoAuthBackground } from '../components/LudoAuthChrome';
import LiquidLightBorder from '../components/LiquidLightBorder';
import PlayerAvatar, { AVATARS } from '../components/PlayerAvatar';
import { useReducedMotion } from '../components/HomeAnimations';
import { type AuthUser, updateUserProfileRequest } from '../services/serviceApi';

const GOLD = '#FFC21A';

type OnboardingScreenProps = {
  user: AuthUser;
  accessToken: string;
  onComplete: (updatedUser: AuthUser) => void;
  onSwitchOffline: () => void;
  onLogout: () => Promise<void> | void;
};

export default function OnboardingScreen({
  user, accessToken, onComplete, onSwitchOffline, onLogout,
}: OnboardingScreenProps) {
  const [displayName, setDisplayName] = useState(user.displayName?.trim() || user.username || '');
  const [selectedAvatar, setSelectedAvatar] = useState(user.avatar || 'default');
  const [countryCode, setCountryCode] = useState(user.countryCode || '');
  const [acceptedTerms, setAcceptedTerms] = useState(Boolean(user.termsAcceptedAt));
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const submitLock = useRef(false);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyPlayerId = () => {
    if (!user.playerId) return;
    try {
      Clipboard.setString(String(user.playerId));
      setCopied(true);
    } catch {
      // Clipboard unavailable; ignore gracefully
    }
  };

  const reduced = useReducedMotion();
  const enter = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter]);

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 3000, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, spin]);

  const chooseAvatar = (id: string) => {
    setSelectedAvatar(id);
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true }).start();
  };

  const current = AVATARS.find(a => a.id === selectedAvatar) ?? AVATARS[0];

  const handleSubmit = async () => {
    if (submitLock.current || isSaving) return;

    const cleanName = displayName.trim();
    if (cleanName.length < 2 || cleanName.length > 40) {
      setErrorMsg('Display name must be between 2 and 40 characters.');
      return;
    }
    const cleanCountry = countryCode.trim().toUpperCase();
    if (cleanCountry && !/^[A-Z]{2}$/.test(cleanCountry)) {
      setErrorMsg('Country code must be 2 letters (e.g. IN, US) or left blank.');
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
      setErrorMsg(error instanceof Error ? error.message : 'Unable to save your online profile. Please try again.');
    } finally {
      submitLock.current = false;
      setIsSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar hidden barStyle="light-content" />
      <LudoAuthBackground />

      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View
              style={[
                styles.container,
                { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] },
              ]}
            >
              {/* Selected avatar preview appears larger here */}
              <View style={styles.hero}>
                <View style={styles.stage}>
                  <Animated.View
                    style={[styles.ring, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}
                  >
                    <Svg width={140} height={140}>
                      <Circle cx={70} cy={70} r={65} stroke={current.color} strokeWidth={4} strokeDasharray="120 84" strokeLinecap="round" fill="none" />
                    </Svg>
                  </Animated.View>
                  <Animated.View style={{ transform: [{ scale: pop }] }}>
                    <PlayerAvatar id={selectedAvatar} size={116} />
                  </Animated.View>
                </View>
                <Text style={styles.heroName} numberOfLines={1}>{displayName.trim() || 'Your name'}</Text>
                <Text style={[styles.heroTag, { color: current.color }]}>
                  {current.label}{countryCode.length === 2 ? `, ${countryCode}` : ''}
                </Text>
                {user.playerId ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={copyPlayerId}
                    accessibilityRole="button"
                    accessibilityLabel="Copy Player ID"
                    style={styles.idPill}
                  >
                    <Text style={styles.playerId}>Player ID: {user.playerId}</Text>
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={copied ? '#4ADE80' : '#FF4D4D'} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                      {copied ? (
                        <Path d="M4 12.5 L9.5 18 L20 6.5" />
                      ) : (
                        <>
                          <Rect x={9} y={9} width={11} height={11} rx={2} />
                          <Path d="M5 15 H4 V4 H15 V5" />
                        </>
                      )}
                    </Svg>
                  </TouchableOpacity>
                ) : null}
                {copied && <Text style={styles.copied}>Copied!</Text>}
              </View>

              <LiquidLightBorder borderRadius={24} borderWidth={2} durationMs={5000} gradientId="onboardCard" innerBackgroundColor="#0A2258">
                <View style={styles.card}>
                  <Text style={styles.label}>Choose avatar</Text>
                  <View style={styles.row}>
                    {AVATARS.map(a => {
                      const active = selectedAvatar === a.id;
                      return (
                        <TouchableOpacity
                          key={a.id}
                          activeOpacity={0.8}
                          onPress={() => chooseAvatar(a.id)}
                          accessibilityRole="button"
                          accessibilityLabel={`Avatar ${a.label}`}
                          accessibilityState={{ selected: active }}
                          style={[styles.avatarBtn, active && { borderColor: a.color, backgroundColor: a.bg, transform: [{ translateY: -5 }] }]}
                        >
                          <PlayerAvatar id={a.id} size={48} />
                          <Text style={styles.avatarLabel}>{a.label}</Text>
                          {active && (
                            <View style={[styles.tick, { backgroundColor: a.color }]}>
                              <Text style={styles.tickText}>✓</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.label}>Display name</Text>
                  <TextInput
                    value={displayName}
                    onChangeText={setDisplayName}
                    placeholder="Enter display name"
                    placeholderTextColor="#8AA8DB"
                    maxLength={40}
                    accessibilityLabel="Display Name"
                    style={styles.input}
                  />

                  <Text style={styles.label}>Country code (optional)</Text>
                  <TextInput
                    value={countryCode}
                    onChangeText={t => setCountryCode(t.toUpperCase())}
                    placeholder="e.g. IN"
                    placeholderTextColor="#8AA8DB"
                    autoCapitalize="characters"
                    maxLength={2}
                    accessibilityLabel="Country Code"
                    style={styles.input}
                  />

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setAcceptedTerms(v => !v)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: acceptedTerms }}
                    accessibilityLabel="Accept Terms and Privacy Policy"
                    style={styles.terms}
                  >
                    <View style={[styles.checkbox, acceptedTerms && styles.checked]}>
                      {acceptedTerms && <Text style={styles.tickText}>✓</Text>}
                    </View>
                    <Text style={styles.termsText}>
                      I accept the Ludo Dice Terms & Privacy Policy (draft — final legal terms reviewed before public launch).
                    </Text>
                  </TouchableOpacity>

                  {errorMsg !== null && <Text style={styles.error}>{errorMsg}</Text>}

                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={isSaving}
                    onPress={() => void handleSubmit()}
                    accessibilityRole="button"
                    accessibilityLabel="Continue to Online Home"
                    style={[styles.submit, isSaving && styles.dim]}
                  >
                    {isSaving ? <ActivityIndicator color="#0A275C" /> : <Text style={styles.submitText}>Continue</Text>}
                  </TouchableOpacity>

                  <View style={styles.footer}>
                    <TouchableOpacity disabled={isSaving} onPress={onSwitchOffline} accessibilityRole="button" accessibilityLabel="Switch to Offline Mode">
                      <Text style={styles.link}>Play Offline Instead</Text>
                    </TouchableOpacity>
                    <TouchableOpacity disabled={isSaving} onPress={() => void onLogout()} accessibilityRole="button" accessibilityLabel="Logout from Onboarding">
                      <Text style={styles.logout}>Logout</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </LiquidLightBorder>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#05235A' },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14 },
  container: { width: '100%', maxWidth: 440, gap: 12 },
  hero: { alignItems: 'center', gap: 3 },
  stage: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute' },
  heroName: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginTop: 6 },
  heroTag: { fontSize: 13, fontWeight: '800' },
  idPill: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: '#FF4D4D', backgroundColor: 'rgba(40,0,10,0.75)' },
  playerId: { color: '#FF4D4D', fontSize: 16, fontWeight: '900', letterSpacing: 0.8 },
  copied: { color: '#4ADE80', fontSize: 12, fontWeight: '800' },
  card: { padding: 16, gap: 10 },
  label: { color: '#EAF2FF', fontSize: 13, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 8, paddingTop: 5 },
  avatarBtn: { flex: 1, alignItems: 'center', gap: 5, paddingVertical: 10, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(147,197,253,0.3)', backgroundColor: '#07357C' },
  avatarLabel: { color: '#EAF2FF', fontSize: 11, fontWeight: '800' },
  tick: { position: 'absolute', top: -6, right: -4, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tickText: { color: '#061638', fontSize: 12, fontWeight: '900' },
  input: { backgroundColor: '#042357', borderRadius: 14, borderWidth: 1.5, borderColor: '#3D78D8', color: '#FFFFFF', fontSize: 15, fontWeight: '700', paddingHorizontal: 14, paddingVertical: 11 },
  terms: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 4 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: GOLD },
  termsText: { flex: 1, color: '#D5E5FF', fontSize: 12.5, lineHeight: 17, fontWeight: '600' },
  error: { color: '#FF9A9A', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  submit: { backgroundColor: GOLD, borderRadius: 26, borderBottomWidth: 5, borderBottomColor: '#B7810A', paddingVertical: 14, alignItems: 'center' },
  submitText: { color: '#0A275C', fontSize: 17, fontWeight: '900' },
  dim: { opacity: 0.7 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  link: { color: GOLD, fontSize: 13, fontWeight: '800' },
  logout: { color: '#FFB4B4', fontSize: 13, fontWeight: '800' },
});