import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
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
import { KidsIcon, OnlineIcon } from '../components/LudoArt';
import { useReducedMotion } from '../components/HomeAnimations';
import { type EntryMode } from '../services/entryModeStorage';

type EntryScreenProps = {
  preferredMode: EntryMode | null;
  isCheckingOnline: boolean;
  onlineError: string | null;
  onSelectOffline: () => void;
  onSelectOnline: () => void;
  onRetryOnline: () => void;
  onClearOnlineError: () => void;
};

export default function EntryScreen({
  preferredMode,
  isCheckingOnline,
  onlineError,
  onSelectOffline,
  onSelectOnline,
  onRetryOnline,
  onClearOnlineError,
}: EntryScreenProps) {
  const reducedMotion = useReducedMotion();
  const fadeAnim = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      fadeAnim.setValue(1);
      return;
    }

    fadeAnim.setValue(0);
    const anim = Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();

    return () => anim.stop();
  }, [fadeAnim, reducedMotion]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <LudoAuthBackground />

      <SafeAreaView style={styles.safe}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
            <LudoAuthHeader tagline="Choose how you want to play" />

            <View style={styles.card}>
              {/* Option A: Play Offline */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={onSelectOffline}
                accessibilityRole="button"
                accessibilityLabel="Play Offline"
                accessibilityHint="Play anytime, even without an internet connection."
                style={[styles.modeButton, styles.offlineButton]}
              >
                <View style={styles.iconBox}>
                  <KidsIcon size={40} />
                </View>

                <View style={styles.textCol}>
                  <View style={styles.titleRow}>
                    <Text style={styles.modeTitle}>Play Offline</Text>
                    {preferredMode === 'offline' && (
                      <View style={styles.lastUsedBadge}>
                        <Text style={styles.lastUsedText}>Last Used</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.modeSubtitle}>
                    Play anytime, even without an internet connection.
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Option B: Play Online */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isCheckingOnline}
                onPress={onSelectOnline}
                accessibilityRole="button"
                accessibilityLabel="Play Online"
                accessibilityHint="Sign in to access the online experience."
                style={[
                  styles.modeButton,
                  styles.onlineButton,
                  isCheckingOnline && styles.buttonDisabled,
                ]}
              >
                <View style={styles.iconBox}>
                  {isCheckingOnline ? (
                    <ActivityIndicator size="small" color={LUDO_GOLD} />
                  ) : (
                    <OnlineIcon size={40} />
                  )}
                </View>

                <View style={styles.textCol}>
                  <View style={styles.titleRow}>
                    <Text style={styles.modeTitle}>
                      {isCheckingOnline ? 'Checking Session...' : 'Play Online'}
                    </Text>
                    {preferredMode === 'online' && !isCheckingOnline && (
                      <View style={styles.lastUsedBadge}>
                        <Text style={styles.lastUsedText}>Last Used</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.modeSubtitle}>
                    Sign in to access the online experience.
                  </Text>
                </View>
              </TouchableOpacity>

              {onlineError !== null && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{onlineError}</Text>
                  <View style={styles.errorActions}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={onRetryOnline}
                      accessibilityRole="button"
                      accessibilityLabel="Retry Online Connection"
                      style={styles.retryBtn}
                    >
                      <Text style={styles.retryBtnText}>Retry Online</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={onClearOnlineError}
                      accessibilityRole="button"
                      accessibilityLabel="Dismiss Error"
                      style={styles.dismissBtn}
                    >
                      <Text style={styles.dismissBtnText}>Dismiss</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <Text style={styles.onlineNote}>
                Note: Play Online signs you into your Ludo Arena account.
                Real-time online multiplayer rooms are coming in a future
                update.
              </Text>
            </View>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#05235A',
  },
  safe: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  card: {
    backgroundColor: 'rgba(11, 63, 143, 0.94)',
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: LUDO_GOLD,
    padding: 18,
    gap: 14,
    elevation: 10,
  },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 2,
    padding: 14,
    gap: 14,
    minHeight: 88,
  },
  offlineButton: {
    backgroundColor: '#0A47A0',
    borderColor: LUDO_GOLD,
  },
  onlineButton: {
    backgroundColor: '#07357C',
    borderColor: '#4B8BF5',
  },
  buttonDisabled: {
    opacity: 0.72,
  },
  iconBox: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: '#042357',
    borderWidth: 1.5,
    borderColor: LUDO_GOLD_DARK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  modeTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  modeSubtitle: {
    color: '#D5E5FF',
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
  },
  lastUsedBadge: {
    backgroundColor: LUDO_GOLD,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  lastUsedText: {
    color: '#0A275C',
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  errorBox: {
    backgroundColor: 'rgba(142, 24, 37, 0.92)',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FF8A8A',
    padding: 12,
    gap: 10,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  errorActions: {
    flexDirection: 'row',
    gap: 10,
  },
  retryBtn: {
    backgroundColor: LUDO_GOLD,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryBtnText: {
    color: '#0A275C',
    fontSize: 13,
    fontWeight: '900',
  },
  dismissBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dismissBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  onlineNote: {
    color: '#B8D0F8',
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 2,
  },
});
