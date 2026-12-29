import React, { useEffect } from 'react';
import {
  BackHandler,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONTS } from '../theme/typography';
import HomeBottomNavigation, { type HomeNavTab } from '../components/home/HomeBottomNavigation';
import { GOLD } from '../components/home/homeLayout';

const NAV_SOCIAL = require('../assets/home/nav-social.png');

type SocialScreenProps = {
  isAuthenticated: boolean;
  friendsCount?: number | null;
  onBack: () => void;
  onOpenFriends: () => void;
  onSelectTab?: (tab: HomeNavTab) => void;
};

export default function SocialScreen({
  isAuthenticated,
  friendsCount = null,
  onBack,
  onOpenFriends,
  onSelectTab,
}: SocialScreenProps) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  return (
    <View
      testID="social-screen"
      style={[
        styles.container,
        { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 16) },
      ]}
    >
      <StatusBar hidden={false} barStyle="light-content" />
      <View style={styles.header}>
        <TouchableOpacity
          testID="social-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to Home"
          activeOpacity={0.85}
          onPress={onBack}
          style={styles.backBtn}
        >
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>SOCIAL</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.content}>
        <View style={styles.emptyCard}>
          <Image source={NAV_SOCIAL} resizeMode="contain" style={styles.emptyIcon} />
          <Text style={styles.emptyTitle}>Friends & Community</Text>
          <Text style={styles.emptySubtitle}>
            {isAuthenticated
              ? friendsCount && friendsCount > 0
                ? `${friendsCount} friend${friendsCount === 1 ? '' : 's'} currently online.`
                : 'Connect with friends, manage requests, and invite players.'
              : 'Sign in to connect with friends and access social features.'}
          </Text>
          <TouchableOpacity
            testID="social-open-friends-btn"
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={onOpenFriends}
            style={styles.actionBtn}
          >
            <Text style={styles.actionBtnText}>
              {isAuthenticated ? 'Open Friends & Chat' : 'Sign In to Connect'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {onSelectTab && (
        <HomeBottomNavigation
          activeTab="social"
          safeBottom={Math.max(insets.bottom, 6)}
          onSelectTab={onSelectTab}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#061638',
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 194, 26, 0.35)',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(13, 46, 118, 0.9)',
    borderWidth: 1.5,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    color: GOLD,
    fontSize: 20,
    fontFamily: FONTS.display,
    includeFontPadding: false,
  },
  title: {
    color: GOLD,
    fontSize: 22,
    fontFamily: FONTS.display,
    letterSpacing: 1,
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: 'rgba(11, 41, 108, 0.85)',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(255, 194, 26, 0.65)',
    padding: 28,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 84,
    height: 84,
    marginBottom: 14,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontFamily: FONTS.display,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#CBD5E1',
    fontSize: 14,
    fontFamily: FONTS.medium,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  actionBtn: {
    backgroundColor: GOLD,
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  actionBtnText: {
    color: '#1E1B18',
    fontSize: 15,
    fontFamily: FONTS.display,
  },
});
