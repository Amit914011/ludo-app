import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
import { realtimeClient, type MatchStartEvent } from '../services/realtimeClient';
import { fetchFriends } from '../services/socialApi';
import { fetchLiveStats } from '../services/walletApi';
import { useSettings } from '../services/settingsStorage';
import { startHomeMusic, stopHomeMusic } from '../utils/soundEffects';
import ExitConfirmationModal from '../components/ExitConfirmationModal';
import GameStartIntro from '../components/GameStartIntro';
import LoginRequiredModal from '../components/LoginRequiredModal';
import OnlineErrorBoundary from '../components/OnlineErrorBoundary';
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
  DESIGN_H,
  DESIGN_W,
  formatNumber,
  GOLD,
  type HomeGameMode as GameMode,
  type HomePlayerColor as PlayerColor,
  type HomeScreenName as ScreenName,
  type HomeScreenUser,
  makeGoldFrame,
} from '../components/home/homeLayout';
import { PressableBounce } from '../components/HomeAnimations';
import PlayerAvatar from '../components/PlayerAvatar';
import { FONTS } from '../theme/typography';

import {
  ExitIcon,
  FriendsIcon,
} from '../components/LudoArt';

const BACKGROUND = require('../assets/background.png');
const LUDO_UI = require('../assets/ludoUI.png');
const COMPUTER_IMG = require('../assets/Computer.png');
const LOCAL_IMG = require('../assets/Local Multiplayer.png');
const ONLINE_IMG = require('../assets/Online Multiplayer.png');
const FRIENDS_IMG = require('../assets/Play with friends.png');

export type HomePendingTarget = 'onlineQuickMatch' | 'onlinePrivateRoom';

type HomeScreenProps = {
  user: HomeScreenUser | null;
  entryMode?: 'offline' | 'online';
  accessToken?: string | null;
  pendingTarget?: HomePendingTarget | null;
  onConsumePendingTarget?: () => void;
  onRequireAuth?: (target?: HomePendingTarget) => void;
  onRefreshUser?: () => Promise<void> | void;
  onAuthExpired?: () => void;
  onLogout: () => Promise<void> | void;
  onSwitchMode?: () => void;
};

export default function HomeScreen({
  user,
  accessToken = null,
  pendingTarget = null,
  onConsumePendingTarget,
  onRequireAuth,
  onRefreshUser,
  onAuthExpired,
  onLogout,
}: HomeScreenProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const safeTop = Math.max(insets.top, 8);
  const safeBottom = Math.max(insets.bottom, 6);
  const availW = Math.max(1, width);
  const availH = Math.max(1, height - safeTop - safeBottom);
  const isLandscape = availW > availH;
  const s = Math.min(availW / DESIGN_W, availH / DESIGN_H);
  const sy = availH / DESIGN_H;
  const stageW = DESIGN_W * s;
  const offsetX = (availW - stageW) / 2;

  const [selectedMode, setSelectedMode] = useState<GameMode>('computer');
  type HomeSubScreen =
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
    | 'settings';
  const [currentScreen, setCurrentScreen] = useState<HomeSubScreen>('home');
  const screenHistoryRef = useRef<HomeSubScreen[]>([]);

  const navigateTo = (next: HomeSubScreen) => {
    setCurrentScreen(prev => {
      if (prev !== next) {
        screenHistoryRef.current.push(prev);
      }
      return next;
    });
  };

  const navigateBack = () => {
    const prev = screenHistoryRef.current.pop();
    setCurrentScreen(prev ?? 'home');
  };
  const [rewardsTab, setRewardsTab] = useState<RewardsTab>('daily');
  const [activeOnlineMatch, setActiveOnlineMatch] =
    useState<MatchStartEvent | null>(null);
  const [exitedMatchIds, setExitedMatchIds] = useState<string[]>([]);
  const [selectedPlayers, setSelectedPlayers] = useState<2 | 4>(4);
  const [selectedColor, setSelectedColor] = useState<PlayerColor>('green');
  const [showGameStartIntro, setShowGameStartIntro] = useState(false);
  const lastIntroMatchIdRef = useRef<string | null>(null);
  const handleGameIntroComplete = useCallback(() => {
    setShowGameStartIntro(false);
  }, []);
  const [showExitModal, setShowExitModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loginPromptState, setLoginPromptState] = useState<{
    visible: boolean;
    target?: HomePendingTarget;
  }>({ visible: false });
  const [modeNotice, setModeNotice] = useState<
    null | 'onlineOnly' | 'offlineOnly'
  >(null);
  const [bgFailed, setBgFailed] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [onlinePlayers, setOnlinePlayers] = useState<number | null>(null);
  const [onlineFriendsCount, setOnlineFriendsCount] = useState<number | null>(
    null,
  );
  const { settings } = useSettings(accessToken);
  const [isAppActive, setIsAppActive] = useState(
    () =>
      AppState.currentState !== 'background' &&
      AppState.currentState !== 'inactive',
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      setIsAppActive(
        nextState !== 'background' && nextState !== 'inactive',
      );
    });
    return () => {
      sub.remove();
    };
  }, []);

  const shouldPlayHomeMusic =
    currentScreen === 'home' && settings.musicEnabled && isAppActive;

  useEffect(() => {
    if (shouldPlayHomeMusic) {
      startHomeMusic(true);
    } else {
      stopHomeMusic();
    }
  }, [shouldPlayHomeMusic]);

  useEffect(() => {
    return () => {
      stopHomeMusic();
    };
  }, []);
  const prevScreenRef = useRef<string>('home');

  const isAuthenticated = Boolean(accessToken && user);
  const isOfflineMode = !isAuthenticated;

  const refreshHomeStats = useCallback(async () => {
    try {
      const live = await fetchLiveStats();
      setOnlinePlayers(live.onlinePlayers);
    } catch {
      // Keep descriptive fallback when offline
    }

    if (isAuthenticated && accessToken) {
      try {
        const bundle = await fetchFriends(accessToken);
        const activeCount = bundle.friends.filter(
          f => f.presence !== 'offline',
        ).length;
        setOnlineFriendsCount(activeCount);
      } catch {
        // Ignore transient friend fetch error
      }
    } else {
      setOnlineFriendsCount(null);
    }
  }, [accessToken, isAuthenticated]);

  useEffect(() => {
    setModeNotice(null);
    setShowLogoutModal(false);
    if (!isAuthenticated) {
      setOnlineFriendsCount(null);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void refreshHomeStats();
    const offPresence = realtimeClient.onPresenceStats?.(evt => {
      setOnlinePlayers(evt.onlinePlayers);
    });
    const offMatchActive = realtimeClient.onMatchActive?.(evt => {
      if (
        isOfflineMode ||
        !evt?.matchId ||
        evt.state?.phase === 'over'
      ) {
        return;
      }
      if (exitedMatchIds.includes(evt.matchId)) {
        return;
      }
      setActiveOnlineMatch(prev => prev ?? evt);
      if (lastIntroMatchIdRef.current !== evt.matchId) {
        lastIntroMatchIdRef.current = evt.matchId;
        setShowGameStartIntro(true);
      }
      setCurrentScreen('onlineGame');
    });
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        void refreshHomeStats();
      }
    });
    return () => {
      offPresence?.();
      offMatchActive?.();
      sub.remove();
    };
  }, [exitedMatchIds, isOfflineMode, refreshHomeStats]);

  useEffect(() => {
    if (pendingTarget && isAuthenticated) {
      setCurrentScreen(pendingTarget);
      onConsumePendingTarget?.();
    }
  }, [pendingTarget, isAuthenticated, onConsumePendingTarget]);

  useEffect(() => {
    const prev = prevScreenRef.current;
    prevScreenRef.current = currentScreen;
    if (currentScreen === 'home') {
      setModeNotice(null);
      setShowLogoutModal(false);
      if (prev !== 'home') {
        if (isAuthenticated) {
          void onRefreshUser?.();
        }
        void refreshHomeStats();
      }
    }
  }, [currentScreen, isAuthenticated, onRefreshUser, refreshHomeStats]);

  const playerName =
    user?.displayName?.trim() || user?.username?.trim() || 'Player';

  const coins = user?.wallet?.coins ?? 0;
  const gems = user?.wallet?.gems ?? 0;
  const level = user?.level ?? 1;
  const experience = user?.experience ?? 0;
  const rating = user?.competitive?.rating ?? 1000;

  // Android back button
  useEffect(() => {
    const handleBackPress = () => {
      if (isLoggingOut) {
        return true;
      }

      if (loginPromptState.visible) {
        setLoginPromptState({ visible: false });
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
        currentScreen === 'profileHistory' ||
        currentScreen === 'friends' ||
        currentScreen === 'settings'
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
  }, [
    currentScreen,
    loginPromptState.visible,
    modeNotice,
    showLogoutModal,
    showExitModal,
    isLoggingOut,
  ]);

  const openLoginPrompt = (target?: HomePendingTarget) => {
    setLoginPromptState({ visible: true, target });
  };

  const handleConfirmLoginPrompt = () => {
    const target = loginPromptState.target;
    setLoginPromptState({ visible: false });
    onRequireAuth?.(target);
  };

  const openModeNotice = (notice: 'onlineOnly' | 'offlineOnly') => {
    setModeNotice(prev => (prev === null ? notice : prev));
  };

  const selectMode = (mode: GameMode) => {
    setSelectedMode(mode);
    setCurrentScreen('playerSelection');
  };

  const handleOnlineMultiplayerPress = () => {
    if (!isAuthenticated) {
      openLoginPrompt('onlineQuickMatch');
      return;
    }
    setCurrentScreen('onlineQuickMatch');
  };

  const handlePlayWithFriendsPress = () => {
    if (!isAuthenticated) {
      openLoginPrompt('onlinePrivateRoom');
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
      if (__DEV__) {
        console.error('Logout failed:', error);
      }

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
          currentAvatar={user?.avatar || 'default'}
          onProfileUpdated={onRefreshUser}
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
          onOpenSettings={() => setCurrentScreen('settings')}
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
          onOpenWalletHistory={() => navigateTo('walletHistory')}
          onBack={navigateBack}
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
          onBack={navigateBack}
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

        <OnlineErrorBoundary
          accessToken={accessToken}
          screenName="OnlineGameScreen"
          onReconnect={() => {
            void realtimeClient.resyncMatch({
              matchId: activeOnlineMatch.matchId,
              lastSeq: 0,
            });
          }}
          onBackToHome={() => {
            if (activeOnlineMatch?.matchId) {
              const exitedId = activeOnlineMatch.matchId;
              setExitedMatchIds(prev =>
                prev.includes(exitedId) ? prev : [...prev, exitedId],
              );
              void realtimeClient.leaveMatch({ matchId: exitedId });
            }
            setActiveOnlineMatch(null);
            setCurrentScreen('home');
          }}
        >
          <OnlineGameScreen
            initialMatch={activeOnlineMatch}
            currentUserId={user?.id || user?._id || ''}
            accessToken={accessToken}
            onExit={() => {
              if (activeOnlineMatch?.matchId) {
                const exitedId = activeOnlineMatch.matchId;
                setExitedMatchIds(prev =>
                  prev.includes(exitedId) ? prev : [...prev, exitedId],
                );
              }
              setActiveOnlineMatch(null);
              setShowGameStartIntro(false);
              lastIntroMatchIdRef.current = null;
              setCurrentScreen('home');
              void onRefreshUser?.();
            }}
            onRematch={() => {
              setActiveOnlineMatch(null);
              setShowGameStartIntro(false);
              lastIntroMatchIdRef.current = null;
              setCurrentScreen('onlineQuickMatch');
              void onRefreshUser?.();
            }}
          />
        </OnlineErrorBoundary>
        {showGameStartIntro && (
          <GameStartIntro
            soundEnabled={settings.soundEnabled}
            onComplete={handleGameIntroComplete}
          />
        )}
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
          exitedMatchIds={exitedMatchIds}
          onBack={() => setCurrentScreen('home')}
          onMatchStart={match => {
            setExitedMatchIds(prev => prev.filter(id => id !== match.matchId));
            setActiveOnlineMatch(match);
            if (lastIntroMatchIdRef.current !== match.matchId) {
              lastIntroMatchIdRef.current = match.matchId;
              setShowGameStartIntro(true);
            }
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
            setShowGameStartIntro(true);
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
          onBack={() => {
            setShowGameStartIntro(false);
            setCurrentScreen('playerSelection');
          }}
          onHome={() => {
            setShowGameStartIntro(false);
            setCurrentScreen('home');
          }}
        />
        {showGameStartIntro && (
          <GameStartIntro
            soundEnabled={settings.soundEnabled}
            onComplete={handleGameIntroComplete}
          />
        )}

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
    <View style={{ flex: 1, backgroundColor: '#061638', overflow: 'hidden' }}>
      <StatusBar hidden barStyle="light-content" />

      {/* Background */}
      {!bgFailed && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            },
          ]}
        >
          <Image
            source={BACKGROUND}
            resizeMode="cover"
            style={{
              width: Math.max(width, height * (756 / 1344)),
              height: Math.max(height, width * (1344 / 756)),
            }}
            onError={() => setBgFailed(true)}
          />
        </View>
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
      {isLandscape ? (
        <View
          testID="home-landscape-layout"
          style={[
            styles.landscapeWrap,
            {
              paddingTop: safeTop,
              paddingBottom: safeBottom,
              paddingLeft: Math.max(insets.left, 14),
              paddingRight: Math.max(insets.right, 14),
            },
          ]}
        >
          {/* Top bar */}
          <View style={styles.landscapeTopBar}>
            <PressableBounce
              activeOpacity={0.85}
              onPress={() => setShowExitModal(true)}
              style={styles.landscapeIconBtn}
            >
              <ExitIcon size={22} />
            </PressableBounce>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                if (!isOfflineMode && accessToken) {
                  setCurrentScreen('profileHistory');
                  return;
                }
                showPlayerStats();
              }}
              style={[styles.landscapePill, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}
            >
              <PlayerAvatar
                id={user?.avatar || 'default'}
                imageUrl={user?.profileImageUrl || null}
                size={28}
                borderRadius={8}
              />
              <View>
                <Text style={styles.landscapePillTitle} numberOfLines={1}>
                  {playerName}
                </Text>
                <Text style={styles.landscapePillSub}>
                  Lv.{level} • ★{rating}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                if (!isAuthenticated) {
                  openLoginPrompt();
                  return;
                }
                setCurrentScreen('shop');
              }}
              style={styles.landscapePill}
            >
              <Text style={styles.landscapePillTitle}>
                🪙 {formatNumber(coins)}
              </Text>
              <Text style={styles.landscapePillSub}>
                💎 {formatNumber(gems)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                if (!isAuthenticated) {
                  openLoginPrompt();
                  return;
                }
                setCurrentScreen('friends');
              }}
              style={styles.landscapeIconBtn}
            >
              <FriendsIcon size={24} />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={isAuthenticated && isLoggingOut}
              onPress={
                isAuthenticated
                  ? askLogout
                  : () => {
                      onRequireAuth?.();
                    }
              }
              accessibilityRole="button"
              accessibilityLabel={isAuthenticated ? 'Logout' : 'Login'}
              style={[
                styles.landscapeAuthBtn,
                {
                  backgroundColor: isAuthenticated ? '#8E1825' : '#0B3F8F',
                  opacity: isAuthenticated && isLoggingOut ? 0.6 : 1,
                },
              ]}
            >
              <Text style={styles.landscapeAuthText}>
                {!isAuthenticated
                  ? '↪ Login'
                  : isLoggingOut
                    ? 'Logging out...'
                    : '↪ Logout'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Main 2-column body */}
          <View style={styles.landscapeBody}>
            <View style={styles.landscapeLeftCol}>
              <Image
                source={LUDO_UI}
                resizeMode="contain"
                style={styles.landscapeLogo}
              />
              <View style={styles.landscapeQuickRow}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    if (!isAuthenticated) {
                      openLoginPrompt();
                      return;
                    }
                    setCurrentScreen('leaderboard');
                  }}
                  style={styles.landscapeQuickChip}
                >
                  <Text style={styles.landscapeQuickText}>Ranks</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    if (!isAuthenticated) {
                      openLoginPrompt();
                      return;
                    }
                    setCurrentScreen('settings');
                  }}
                  style={styles.landscapeQuickChip}
                >
                  <Text style={styles.landscapeQuickText}>Settings</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() =>
                    soon(
                      'Game Rules',
                      'Roll a six to release a token. Move around the board and bring your tokens home to win.',
                    )
                  }
                  style={styles.landscapeQuickChip}
                >
                  <Text style={styles.landscapeQuickText}>Rules</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    if (!isAuthenticated) {
                      openLoginPrompt();
                      return;
                    }
                    setRewardsTab('daily');
                    setCurrentScreen('rewardsHub');
                  }}
                  style={styles.landscapeQuickChip}
                >
                  <Text style={styles.landscapeQuickText}>Coins</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    if (!isAuthenticated) {
                      openLoginPrompt();
                      return;
                    }
                    setRewardsTab('spin');
                    setCurrentScreen('rewardsHub');
                  }}
                  style={styles.landscapeQuickChip}
                >
                  <Text style={styles.landscapeQuickText}>Spin</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.landscapeRightCol}>
              <View style={styles.landscapeCardRow}>
                <TouchableOpacity
                  activeOpacity={0.84}
                  onPress={() => selectMode('computer')}
                  style={styles.landscapeModeCard}
                >
                  <View pointerEvents="none" style={styles.landscapeGlassRim} />
                  <Image
                    source={COMPUTER_IMG}
                    resizeMode="contain"
                    style={styles.landscapeCardImage}
                  />
                  <Text style={styles.landscapeCardTitle}>COMPUTER</Text>
                  <Text style={styles.landscapeCardSub}>Play vs AI</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.84}
                  onPress={() => selectMode('local')}
                  style={styles.landscapeModeCard}
                >
                  <View pointerEvents="none" style={styles.landscapeGlassRim} />
                  <Image
                    source={LOCAL_IMG}
                    resizeMode="contain"
                    style={styles.landscapeCardImage}
                  />
                  <Text style={styles.landscapeCardTitle}>
                    {'LOCAL\nMULTIPLAYER'}
                  </Text>
                  <Text style={styles.landscapeCardSub}>Pass & Play</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.landscapeCardRow}>
                <TouchableOpacity
                  activeOpacity={0.84}
                  onPress={handleOnlineMultiplayerPress}
                  style={styles.landscapeModeCard}
                >
                  <View pointerEvents="none" style={styles.landscapeGlassRim} />
                  <Image
                    source={ONLINE_IMG}
                    resizeMode="contain"
                    style={styles.landscapeCardImage}
                  />
                  <Text style={styles.landscapeCardTitle}>
                    {'ONLINE\nMULTIPLAYER'}
                  </Text>
                  <View style={styles.landscapeSubRow}>
                    {onlinePlayers !== null && (
                      <View style={styles.landscapeOnlineDot} />
                    )}
                    <Text style={styles.landscapeCardSub}>
                      {onlinePlayers !== null
                        ? `${formatNumber(onlinePlayers)} Online`
                        : 'Quick Match'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.84}
                  onPress={handlePlayWithFriendsPress}
                  style={styles.landscapeModeCard}
                >
                  <View pointerEvents="none" style={styles.landscapeGlassRim} />
                  <Image
                    source={FRIENDS_IMG}
                    resizeMode="contain"
                    style={styles.landscapeCardImage}
                  />
                  <Text style={styles.landscapeCardTitle}>
                    {'PLAY WITH\nFRIENDS'}
                  </Text>
                  <View style={styles.landscapeSubRow}>
                    {isAuthenticated && onlineFriendsCount !== null && (
                      <View style={styles.landscapeOnlineDot} />
                    )}
                    <Text style={styles.landscapeCardSub}>
                      {isAuthenticated && onlineFriendsCount !== null
                        ? `${formatNumber(onlineFriendsCount)} Friends Online`
                        : 'Private Rooms'}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      ) : (
      <View
        style={{
          position: 'absolute',
          left: offsetX,
          top: safeTop,
          width: stageW,
          height: availH,
        }}
      >
        <HomeHeader
          s={s}
          sy={sy}
          playerName={playerName}
          avatarId={user?.avatar || 'default'}
          profileImageUrl={user?.profileImageUrl || null}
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
            if (!isAuthenticated) {
              openLoginPrompt();
              return;
            }
            setCurrentScreen('shop');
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
            if (!isAuthenticated) {
              openLoginPrompt();
              return;
            }
            setCurrentScreen('friends');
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

        {/* Game mode cards (all 4 modes directly accessible) */}
        <GameModeCard
          x={116}
          y={558}
          s={s}
          sy={sy}
          title="COMPUTER"
          subtitle="Play vs AI"
          alertX={319}
          onPress={() => selectMode('computer')}
          image={COMPUTER_IMG}
        />

        <GameModeCard
          x={379}
          y={558}
          s={s}
          sy={sy}
          title={'LOCAL\nMULTIPLAYER'}
          subtitle="Pass & Play"
          alertX={367}
          onPress={() => selectMode('local')}
          image={LOCAL_IMG}
        />

        <GameModeCard
          x={116}
          y={764}
          s={s}
          sy={sy}
          title={'ONLINE\nMULTIPLAYER'}
          subtitle={
            onlinePlayers !== null
              ? `${formatNumber(onlinePlayers)} Online`
              : 'Quick Match'
          }
          showDot={onlinePlayers !== null}
          onPress={handleOnlineMultiplayerPress}
          image={ONLINE_IMG}
        />

        <GameModeCard
          x={379}
          y={764}
          s={s}
          sy={sy}
          title={'PLAY WITH\nFRIENDS'}
          subtitle={
            isAuthenticated && onlineFriendsCount !== null
              ? `${formatNumber(onlineFriendsCount)} Friends Online`
              : 'Private Rooms'
          }
          showDot={isAuthenticated && onlineFriendsCount !== null}
          onPress={handlePlayWithFriendsPress}
          image={FRIENDS_IMG}
        />

        {/* Bottom buttons */}
        <HomeActions
          s={s}
          sy={sy}
          onPressLeaderboard={() => {
            if (!isAuthenticated) {
              openLoginPrompt();
              return;
            }
            setCurrentScreen('leaderboard');
          }}
          onPressSettings={() => {
            if (!isAuthenticated) {
              openLoginPrompt();
              return;
            }
            setCurrentScreen('settings');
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
            if (!isAuthenticated) {
              openLoginPrompt();
              return;
            }
            setRewardsTab('daily');
            setCurrentScreen('rewardsHub');
          }}
          onPressSpinWheel={() => {
            if (!isAuthenticated) {
              openLoginPrompt();
              return;
            }
            setRewardsTab('spin');
            setCurrentScreen('rewardsHub');
          }}
        />

        {/* Logout / Login button */}
        <AccountActions
          s={s}
          sy={sy}
          isAuthenticated={isAuthenticated}
          isLoggingOut={isLoggingOut}
          onPressAuthAction={
            isAuthenticated
              ? askLogout
              : () => {
                  onRequireAuth?.();
                }
          }
        />
      </View>
      )}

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
        message="Are you sure you want to log out of Ludo Dice?"
        subtitle=""
        cancelText="Stay"
        confirmText="Logout"
      />

      {/* Login required popup */}
      <LoginRequiredModal
        visible={loginPromptState.visible}
        onLoginNow={handleConfirmLoginPrompt}
        onClose={() => setLoginPromptState({ visible: false })}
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
    fontFamily: FONTS.heading,
    textAlign: 'center',
    marginBottom: 10,
  },
  noticeMessage: {
    color: '#EAF2FF',
    fontSize: 14.5,
    fontFamily: FONTS.medium,
    lineHeight: 21,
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
    fontFamily: FONTS.button,
  },
  landscapeWrap: {
    flex: 1,
    justifyContent: 'space-between',
  },
  landscapeTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  landscapeIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: GOLD,
    backgroundColor: '#0B4AA6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  landscapePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0B4AA6',
    borderWidth: 2,
    borderColor: GOLD,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  landscapePillTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: FONTS.bold,
    flexShrink: 1,
  },
  landscapePillSub: {
    color: '#FFE26A',
    fontSize: 11,
    fontFamily: FONTS.semibold,
  },
  landscapeAuthBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  landscapeAuthText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: FONTS.button,
  },
  landscapeBody: {
    flex: 1,
    flexDirection: 'row',
    gap: 14,
    alignItems: 'stretch',
  },
  landscapeLeftCol: {
    width: '34%',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  landscapeLogo: {
    width: '100%',
    flex: 1,
    maxHeight: 160,
  },
  landscapeQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  landscapeQuickChip: {
    backgroundColor: '#0B4AA6',
    borderWidth: 1.5,
    borderColor: GOLD,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  landscapeQuickText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontFamily: FONTS.semibold,
  },
  landscapeRightCol: {
    flex: 1,
    gap: 10,
    justifyContent: 'center',
  },
  landscapeCardRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  landscapeModeCard: {
    flex: 1,
    backgroundColor: 'rgba(8, 28, 78, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(186, 220, 255, 0.36)',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#020B24',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  landscapeGlassRim: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1.5,
    backgroundColor: 'rgba(255, 214, 102, 0.42)',
  },
  landscapeCardImage: {
    width: 78,
    height: 44,
    marginBottom: 4,
  },
  landscapeCardTitle: {
    color: '#FFF8E7',
    fontSize: 12,
    fontFamily: FONTS.bold,
    lineHeight: 14,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  landscapeSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  landscapeOnlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#3CE05A',
    marginRight: 5,
  },
  landscapeCardSub: {
    color: 'rgba(226, 238, 255, 0.88)',
    fontSize: 10.5,
    fontFamily: FONTS.medium,
    textAlign: 'center',
  },
});
