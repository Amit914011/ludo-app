import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Easing,
  Image,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';

import PlayerSelectionScreen from './PlayerSelectionScreen';
import GameScreen from './GameScreen';
import OnlineGameScreen from './OnlineGameScreen';
import FriendsScreen from './FriendsScreen';
import LeaderboardScreen from './LeaderboardScreen';
import OnlineLobbyScreen from './OnlineLobbyScreen';
import ProfileHistoryScreen from './ProfileHistoryScreen';
import RewardsHubScreen, { type RewardsTab } from './RewardsHubScreen';
import SettingsScreen from './SettingsScreen';
import ShopScreen from './ShopScreen';
import WalletHistoryScreen from './WalletHistoryScreen';
import { type MatchStartEvent } from '../services/realtimeClient';
import ExitConfirmationModal from '../components/ExitConfirmationModal';
import AccountActions from '../components/home/AccountActions';
import GameModeCard from '../components/home/GameModeCard';
import HomeActions from '../components/home/HomeActions';
import HomeHeader from '../components/home/HomeHeader';
import HomeLogo from '../components/home/HomeLogo';
import HomeRewards from '../components/home/HomeRewards';
import PlayerStats, {
  showPlayerStatsAlert,
} from '../components/home/PlayerStats';
import WalletBar from '../components/home/WalletBar';
import {
  BASE_BLUE,
  DESIGN_H,
  DESIGN_W,
  GOLD,
  type HomeGameMode as GameMode,
  type HomePlayerColor as PlayerColor,
  type HomeScreenName as ScreenName,
  type HomeScreenUser,
  makeGoldFrame,
  TOP_PADDING,
} from '../components/home/homeLayout';
import {
  PressableBounce,
  useReducedMotion,
} from '../components/HomeAnimations';

import {
  ExitIcon,
  FriendsHeartIcon,
  FriendsIcon,
  KidsIcon,
  OnlineIcon,
  PhoneVsIcon,
} from '../components/LudoArt';

const BACKGROUND = require('../assets/backgroundImage.webp');

type HomeScreenProps = {
  user: HomeScreenUser | null;
  entryMode?: 'offline' | 'online';
  accessToken?: string | null;
  onAuthExpired?: () => void;
  onLogout: () => Promise<void> | void;
  onSwitchMode?: () => void;
};

export default function HomeScreen({
  user,
  entryMode = 'online',
  accessToken = null,
  onAuthExpired,
  onLogout,
  onSwitchMode,
}: HomeScreenProps) {
  const { width, height } = useWindowDimensions();

  const s = width / DESIGN_W;
  const usableHeight = Math.max(1, height - TOP_PADDING);
  const sy = usableHeight / DESIGN_H;

  const reducedMotion = useReducedMotion();
  const enterAnim = useRef(new Animated.Value(0)).current;

  const [selectedMode, setSelectedMode] = useState<GameMode>('computer');
  const [currentScreen, setCurrentScreen] = useState<
    | ScreenName
    | 'onlineQuickMatch'
    | 'onlinePrivateRoom'
    | 'onlineGame'
    | 'walletHistory'
    | 'rewardsHub'
    | 'shop'
    | 'leaderboard'
    | 'profileHistory'
    | 'friends'
    | 'settings'
  >('home');
  const [rewardsTab, setRewardsTab] = useState<RewardsTab>('daily');
  const [activeOnlineMatch, setActiveOnlineMatch] =
    useState<MatchStartEvent | null>(null);
  const [selectedPlayers, setSelectedPlayers] = useState<2 | 4>(4);
  const [selectedColor, setSelectedColor] = useState<PlayerColor>('green');
  const [showExitModal, setShowExitModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [modeNotice, setModeNotice] = useState<
    null | 'onlineOnly' | 'offlineOnly'
  >(null);
  const [bgFailed, setBgFailed] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isOfflineMode = entryMode === 'offline';

  useEffect(() => {
    setModeNotice(null);
    setShowLogoutModal(false);
  }, [entryMode]);

  const playerName =
    user?.displayName?.trim() || user?.username?.trim() || 'Player';

  const coins = user?.wallet?.coins ?? 0;
  const gems = user?.wallet?.gems ?? 0;
  const level = user?.level ?? 1;
  const experience = user?.experience ?? 0;
  const rating = user?.competitive?.rating ?? 1000;

  // Smooth right-to-left foreground entrance over full-screen static background
  useEffect(() => {
    if (reducedMotion) {
      enterAnim.setValue(1);
      return;
    }

    enterAnim.setValue(0);
    const animation = Animated.timing(enterAnim, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });

    animation.start();

    return () => animation.stop();
  }, [enterAnim, reducedMotion]);

  // Android back button
  useEffect(() => {
    const handleBackPress = () => {
      if (isLoggingOut) {
        return true;
      }

      if (modeNotice !== null) {
        setModeNotice(null);
        return true;
      }

      if (showLogoutModal) {
        setShowLogoutModal(false);
        return true;
      }

      if (showExitModal) {
        setShowExitModal(false);
        return true;
      }

      if (
        currentScreen === 'game' ||
        currentScreen === 'onlineQuickMatch' ||
        currentScreen === 'onlinePrivateRoom' ||
        currentScreen === 'onlineGame' ||
        currentScreen === 'walletHistory' ||
        currentScreen === 'rewardsHub' ||
        currentScreen === 'shop' ||
        currentScreen === 'leaderboard' ||
        currentScreen === 'profileHistory'
      ) {
        return false;
      }

      if (currentScreen === 'playerSelection') {
        setCurrentScreen('home');
        return true;
      }

      setShowExitModal(true);
      return true;
    };

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackPress,
    );

    return () => subscription.remove();
  }, [currentScreen, modeNotice, showLogoutModal, showExitModal, isLoggingOut]);

  const openModeNotice = (notice: 'onlineOnly' | 'offlineOnly') => {
    setModeNotice(prev => (prev === null ? notice : prev));
  };

  const selectMode = (mode: GameMode) => {
    if (!isOfflineMode) {
      openModeNotice('offlineOnly');
      return;
    }
    setSelectedMode(mode);
    setCurrentScreen('playerSelection');
  };

  const handleOnlineMultiplayerPress = () => {
    if (isOfflineMode) {
      openModeNotice('onlineOnly');
      return;
    }
    setCurrentScreen('onlineQuickMatch');
  };

  const handlePlayWithFriendsPress = () => {
    if (isOfflineMode) {
      openModeNotice('onlineOnly');
      return;
    }
    setCurrentScreen('onlinePrivateRoom');
  };

  const confirmExit = () => {
    setShowExitModal(false);
    BackHandler.exitApp();
  };

  const soon = (title: string, msg: string) => {
    Alert.alert(title, msg);
  };

  // Display the user's account and gameplay statistics.
  const showPlayerStats = () => {
    showPlayerStatsAlert(user);
  };

  // Logout confirmation and action
  const askLogout = () => {
    if (isLoggingOut || showLogoutModal) {
      return;
    }

    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    if (isLoggingOut) {
      return;
    }

    setShowLogoutModal(false);

    try {
      setIsLoggingOut(true);
      await onLogout();
    } catch (error) {
      console.error('Logout failed:', error);

      Alert.alert(
        'Logout',
        'Unable to complete logout. Please try again.',
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Settings screen (online & logged in)
  if (!isOfflineMode && currentScreen === 'settings' && accessToken) {
    return (
      <>
        <StatusBar hidden />

        <SettingsScreen
          accessToken={accessToken}
          onBack={() => setCurrentScreen('home')}
          onLogout={onLogout}
        />
      </>
    );
  }

  // Friends & Social screen
  if (!isOfflineMode && currentScreen === 'friends' && accessToken) {
    return (
      <>
        <StatusBar hidden />

        <FriendsScreen
          accessToken={accessToken}
          onBack={() => setCurrentScreen('home')}
        />
      </>
    );
  }

  // Leaderboard screen
  if (!isOfflineMode && currentScreen === 'leaderboard' && accessToken) {
    return (
      <>
        <StatusBar hidden />

        <LeaderboardScreen
          accessToken={accessToken}
          onBack={() => setCurrentScreen('home')}
        />
      </>
    );
  }

  // Profile & Match History screen
  if (!isOfflineMode && currentScreen === 'profileHistory' && accessToken) {
    return (
      <>
        <StatusBar hidden />

        <ProfileHistoryScreen
          accessToken={accessToken}
          onBack={() => setCurrentScreen('home')}
        />
      </>
    );
  }

  // Cosmetic Shop screen
  if (!isOfflineMode && currentScreen === 'shop' && accessToken) {
    return (
      <>
        <StatusBar hidden />

        <ShopScreen
          accessToken={accessToken}
          userGems={gems}
          onOpenWalletHistory={() => setCurrentScreen('walletHistory')}
          onBack={() => setCurrentScreen('home')}
        />
      </>
    );
  }

  // Rewards, Spin, Missions & Achievements screen
  if (!isOfflineMode && currentScreen === 'rewardsHub' && accessToken) {
    return (
      <>
        <StatusBar hidden />

        <RewardsHubScreen
          accessToken={accessToken}
          initialTab={rewardsTab}
          onBack={() => setCurrentScreen('home')}
        />
      </>
    );
  }

  // Wallet & Transaction History screen
  if (!isOfflineMode && currentScreen === 'walletHistory' && accessToken) {
    return (
      <>
        <StatusBar hidden />

        <WalletHistoryScreen
          accessToken={accessToken}
          onBack={() => setCurrentScreen('home')}
          onAuthExpired={onAuthExpired}
        />
      </>
    );
  }

  // Online game screen
  if (!isOfflineMode && currentScreen === 'onlineGame' && activeOnlineMatch) {
    return (
      <>
        <StatusBar hidden />

        <OnlineGameScreen
          initialMatch={activeOnlineMatch}
          currentUserId={user?.id || user?._id || ''}
          accessToken={accessToken}
          onExit={() => {
            setActiveOnlineMatch(null);
            setCurrentScreen('home');
          }}
          onRematch={() => {
            setActiveOnlineMatch(null);
            setCurrentScreen('onlineQuickMatch');
          }}
        />
      </>
    );
  }

  // Online lobby screen (Quick Match / Private Room)
  if (
    !isOfflineMode &&
    (currentScreen === 'onlineQuickMatch' ||
      currentScreen === 'onlinePrivateRoom')
  ) {
    return (
      <>
        <StatusBar hidden />

        <OnlineLobbyScreen
          initialMode={
            currentScreen === 'onlineQuickMatch'
              ? 'quickMatch'
              : 'privateRoom'
          }
          currentUserId={user?.id || user?._id || ''}
          accessToken={accessToken}
          userCoins={coins}
          onBack={() => setCurrentScreen('home')}
          onMatchStart={match => {
            setActiveOnlineMatch(match);
            setCurrentScreen('onlineGame');
          }}
        />
      </>
    );
  }

  // Player selection screen
  if (currentScreen === 'playerSelection') {
    return (
      <>
        <StatusBar hidden />

        <PlayerSelectionScreen
          mode={selectedMode}
          onBack={() => setCurrentScreen('home')}
          onStart={(mode, count, color) => {
            setSelectedMode(mode);
            setSelectedPlayers(count);
            setSelectedColor(color);
            setCurrentScreen('game');
          }}
        />

        <ExitConfirmationModal
          visible={showExitModal}
          onCancel={() => setShowExitModal(false)}
          onConfirm={confirmExit}
        />
      </>
    );
  }

  // Game screen
  if (currentScreen === 'game') {
    return (
      <>
        <StatusBar hidden />

        <GameScreen
          mode={selectedMode}
          players={selectedPlayers}
          humanColor={selectedColor}
          onBack={() => setCurrentScreen('playerSelection')}
          onHome={() => setCurrentScreen('home')}
        />

        <ExitConfirmationModal
          visible={showExitModal}
          onCancel={() => setShowExitModal(false)}
          onConfirm={confirmExit}
        />
      </>
    );
  }

  /* Design units -> screen dimensions */
  const goldFrame = makeGoldFrame(s, sy);

  return (
    <View style={{ flex: 1, backgroundColor: BASE_BLUE }}>
      <StatusBar hidden />

      {/* Background */}
      {!bgFailed && (
        <Image
          source={BACKGROUND}
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
          onError={() => setBgFailed(true)}
        />
      )}

      {/* Background tint */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: 'rgba(7, 9, 10, 0.27)' },
        ]}
      />

      {/* All UI content */}
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: TOP_PADDING,
          width,
          height: usableHeight,
          opacity: enterAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.35, 1],
          }),
          transform: [
            {
              translateX: enterAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [Math.min(64, width * 0.16), 0],
              }),
            },
          ],
        }}
      >
        <HomeHeader
          s={s}
          sy={sy}
          playerName={playerName}
          rating={rating}
          onPressProfile={() => {
            if (!isOfflineMode && accessToken) {
              setCurrentScreen('profileHistory');
              return;
            }
            showPlayerStats();
          }}
        />

        <WalletBar
          s={s}
          sy={sy}
          coins={coins}
          gems={gems}
          onPressStore={() => {
            if (isOfflineMode) {
              openModeNotice('onlineOnly');
              return;
            }
            if (accessToken) {
              setCurrentScreen('shop');
              return;
            }
            soon('Store', 'Coins and rewards store will be added later.');
          }}
        />

        <HomeLogo s={s} sy={sy} />

        {/* Side buttons */}
        <PressableBounce
          activeOpacity={0.85}
          onPress={() => setShowExitModal(true)}
          style={goldFrame(14, 244, 78, 68, 20)}
        >
          <ExitIcon size={44 * s} />
        </PressableBounce>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            if (!isOfflineMode && accessToken) {
              setCurrentScreen('friends');
            } else {
              soon('Friends', 'Friends list is available in Online mode.');
            }
          }}
          style={goldFrame(618, 240, 92, 76, 22)}
        >
          <FriendsIcon size={56 * s} />
        </TouchableOpacity>

        <PlayerStats
          s={s}
          sy={sy}
          level={level}
          experience={experience}
          onPressStats={() => {
            if (!isOfflineMode && accessToken) {
              setCurrentScreen('profileHistory');
              return;
            }
            showPlayerStats();
          }}
        />

        {/* Game mode cards */}
        {isOfflineMode ? (
          <>
            <GameModeCard
              x={116}
              y={612}
              s={s}
              sy={sy}
              title="COMPUTER"
              players="191,292"
              alertX={319}
              onPress={() => selectMode('computer')}
              icon={<PhoneVsIcon size={74 * s} />}
            />

            <GameModeCard
              x={379}
              y={612}
              s={s}
              sy={sy}
              title={'LOCAL\nMULTIPLAYER'}
              players="219,763"
              alertX={367}
              onPress={() => selectMode('local')}
              icon={<KidsIcon size={72 * s} />}
            />
          </>
        ) : (
          <>
            <GameModeCard
              x={116}
              y={612}
              s={s}
              sy={sy}
              title={'ONLINE\nMULTIPLAYER'}
              players="33,561"
              onPress={handleOnlineMultiplayerPress}
              icon={<OnlineIcon size={74 * s} />}
            />

            <GameModeCard
              x={379}
              y={612}
              s={s}
              sy={sy}
              title={'PLAY WITH\nFRIENDS'}
              players="6,224"
              onPress={handlePlayWithFriendsPress}
              icon={<FriendsHeartIcon size={74 * s} />}
            />
          </>
        )}

        {/* Bottom buttons */}
        <HomeActions
          s={s}
          sy={sy}
          onPressLeaderboard={() => {
            if (!isOfflineMode && accessToken) {
              setCurrentScreen('leaderboard');
              return;
            }
            soon(
              'Leaderboard',
              'Leaderboard will be available in a future update.',
            );
          }}
          onPressSettings={() => {
            if (!isOfflineMode && accessToken) {
              setCurrentScreen('settings');
              return;
            }
            soon('Settings', 'Game settings will be added in a future update.');
          }}
          onPressRules={() =>
            soon(
              'Game Rules',
              'Roll a six to release a token. Move around the board and bring your tokens home to win.',
            )
          }
        />

        <HomeRewards
          s={s}
          sy={sy}
          onPressFreeCoins={() => {
            if (!isOfflineMode && accessToken) {
              setRewardsTab('daily');
              setCurrentScreen('rewardsHub');
              return;
            }
            soon('Free Coins', 'Watch video rewards will be added later.');
          }}
          onPressSpinWheel={() => {
            if (!isOfflineMode && accessToken) {
              setRewardsTab('spin');
              setCurrentScreen('rewardsHub');
              return;
            }
            soon('Spin', 'Daily spin wheel will be added later.');
          }}
        />

        {/* Logout / Switch Mode button */}
        <AccountActions
          s={s}
          sy={sy}
          entryMode={entryMode}
          isLoggingOut={isLoggingOut}
          onPressLogout={
            entryMode === 'offline' && onSwitchMode ? onSwitchMode : askLogout
          }
        />
      </Animated.View>

      {/* Mode restriction popup */}
      <Modal
        visible={modeNotice !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setModeNotice(null)}
      >
        <View style={styles.noticeOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setModeNotice(null)}
            accessibilityLabel="Close mode notice"
          />
          <View style={styles.noticeCard}>
            <Text style={styles.noticeTitle}>
              {modeNotice === 'onlineOnly'
                ? 'Online Feature'
                : 'Offline Feature'}
            </Text>
            <Text style={styles.noticeMessage}>
              {modeNotice === 'onlineOnly'
                ? 'This feature is available only in Online Mode. Please switch to Online Mode to continue.'
                : 'This feature is available only in Offline Mode. Please switch to Offline Mode to continue.'}
            </Text>
            <Pressable
              onPress={() => setModeNotice(null)}
              accessibilityRole="button"
              accessibilityLabel="OK"
              style={({ pressed }) => [
                styles.noticeBtn,
                pressed && styles.noticeBtnPressed,
              ]}
            >
              <Text style={styles.noticeBtnText}>OK</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Logout confirmation */}
      <ExitConfirmationModal
        visible={showLogoutModal}
        onCancel={() => setShowLogoutModal(false)}
        onConfirm={() => void confirmLogout()}
        title="Confirm Logout"
        message="Are you sure you want to log out of Ludo Arena?"
        subtitle=""
        cancelText="Stay"
        confirmText="Logout"
      />

      {/* Exit confirmation */}
      <ExitConfirmationModal
        visible={showExitModal}
        onCancel={() => setShowExitModal(false)}
        onConfirm={confirmExit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  noticeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 3, 15, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  noticeCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#0B3F8F',
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: GOLD,
    paddingHorizontal: 22,
    paddingVertical: 22,
    alignItems: 'center',
    elevation: 14,
  },
  noticeTitle: {
    color: GOLD,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 10,
  },
  noticeMessage: {
    color: '#EAF2FF',
    fontSize: 14.5,
    lineHeight: 21,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 18,
  },
  noticeBtn: {
    minWidth: 112,
    backgroundColor: GOLD,
    borderRadius: 12,
    paddingHorizontal: 26,
    paddingVertical: 10,
    alignItems: 'center',
  },
  noticeBtnPressed: {
    opacity: 0.85,
  },
  noticeBtnText: {
    color: '#0A275C',
    fontSize: 15,
    fontWeight: '900',
  },
});
