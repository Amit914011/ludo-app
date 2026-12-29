
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import HomeScreen, { type HomePendingTarget } from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import LoadingScreen from './src/screens/LoadingScreen';
import SplashScreen from './src/screens/SplashScreen';
import { ToastProvider } from './src/components/ArenaToast';

import {
  getUserProfileRequest,
  logoutUserRequest,
  refreshSessionRequest,
  type AuthUser,
} from './src/services/serviceApi';

import { ApiRequestError } from './src/services/api';

import {
  clearSavedAuthToken,
  getSavedAuthSession,
  saveAuthSession,
} from './src/services/authStorage';
import { realtimeClient } from './src/services/realtimeClient';
import { fetchWallet } from './src/services/walletApi';

type AppScreen = 'login' | 'register' | 'forgotPassword' | 'onboarding' | 'home';

function isAuthUser(value: unknown): value is AuthUser {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    (typeof candidate._id === 'string' ||
      typeof candidate.id === 'string') &&
    typeof candidate.username === 'string' &&
    typeof candidate.email === 'string'
  );
}

function normalizeAuthUser(value: unknown): AuthUser | null {
  if (!isAuthUser(value)) {
    return null;
  }

  const candidate = value as AuthUser & { id?: string };

  return {
    ...candidate,
    _id: candidate._id || candidate.id || '',
  };
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [showLoading, setShowLoading] = useState(false);
  const [startupReady, setStartupReady] = useState(false);
  const [currentScreen, setCurrentScreen] =
    useState<AppScreen>('home');

  const [pendingHomeTarget, setPendingHomeTarget] =
    useState<HomePendingTarget | null>(null);

  const [accessToken, setAccessToken] =
    useState<string | null>(null);

  const [user, setUser] = useState<AuthUser | null>(null);

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [isRestoringSession, setIsRestoringSession] = useState(true);

  const [sessionError, setSessionError] =
    useState<string | null>(null);

  const handleSplashFadeStart = useCallback(() => {
    setShowLoading(true);
  }, []);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
    setShowLoading(true);
  }, []);

  const handleLoadingFadeStart = useCallback(() => {
    setStartupReady(true);
  }, []);

  const handleLoadingFinish = useCallback(() => {
    setStartupReady(true);
    setShowLoading(false);
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!startupReady || isLoggingOut) {
          return true;
        }
        if (
          currentScreen === 'login' ||
          currentScreen === 'register' ||
          currentScreen === 'forgotPassword' ||
          currentScreen === 'onboarding'
        ) {
          setSessionError(null);
          if (currentScreen === 'forgotPassword' || currentScreen === 'register') {
            setCurrentScreen('login');
            return true;
          }
          setPendingHomeTarget(null);
          setCurrentScreen('home');
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [currentScreen, isLoggingOut, startupReady]);

  const onlineCheckLock = useRef(false);
  const authSessionEpochRef = useRef(0);
  const refreshInFlightRef = useRef(false);
  const refreshTokenRef = useRef<string | null>(null);
  const refreshPromiseRef = useRef<Promise<string | 'network_error' | null> | null>(
    null,
  );

  const extractProfileUser = useCallback((response: unknown): AuthUser | null => {
    const payload = response as {
      data?: { user?: AuthUser } | AuthUser;
      user?: AuthUser;
    };
    const profileData = payload?.data;
    const profile =
      profileData &&
      typeof profileData === 'object' &&
      'user' in profileData
        ? profileData.user
        : profileData;
    return normalizeAuthUser(profile ?? payload?.user);
  }, []);

  const attemptTokenRefresh = useCallback(async (): Promise<
    string | 'network_error' | null
  > => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }
    const epoch = authSessionEpochRef.current;
    const run = (async (): Promise<string | 'network_error' | null> => {
      try {
        const stored =
          refreshTokenRef.current ?? (await getSavedAuthSession())?.refreshToken;
        if (!stored || authSessionEpochRef.current !== epoch) {
          return null;
        }
        const res = await refreshSessionRequest(stored);
        if (authSessionEpochRef.current !== epoch) {
          return null;
        }
        const nextToken = res?.data?.accessToken;
        const nextUser = normalizeAuthUser(res?.data?.user);
        const nextRefresh = res?.data?.refreshToken ?? stored;
        if (!nextToken || !nextUser) {
          return null;
        }
        refreshTokenRef.current = nextRefresh;
        await saveAuthSession({
          token: nextToken,
          refreshToken: nextRefresh,
          user: nextUser,
        });
        if (authSessionEpochRef.current !== epoch) {
          return null;
        }
        setAccessToken(nextToken);
        setUser(nextUser);
        return nextToken;
      } catch (err) {
        if (
          err instanceof ApiRequestError &&
          (err.statusCode === 401 || err.statusCode === 403 || err.statusCode === 400)
        ) {
          return null;
        }
        return 'network_error';
      } finally {
        refreshPromiseRef.current = null;
      }
    })();
    refreshPromiseRef.current = run;
    return run;
  }, []);

  const refreshAuthenticatedUser = useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? accessToken;
      if (!token || refreshInFlightRef.current) {
        return;
      }

      const epoch = authSessionEpochRef.current;
      refreshInFlightRef.current = true;

      try {
        const [profileRes, walletRes] = await Promise.allSettled([
          getUserProfileRequest(token),
          fetchWallet(token),
        ]);

        if (authSessionEpochRef.current !== epoch) {
          return;
        }

        if (
          profileRes.status === 'rejected' &&
          profileRes.reason instanceof ApiRequestError &&
          (profileRes.reason.statusCode === 401 ||
            profileRes.reason.statusCode === 403)
        ) {
          const refreshed = await attemptTokenRefresh();
          if (refreshed === 'network_error' || typeof refreshed === 'string') {
            return;
          }
          await clearSavedAuthToken().catch(() => {});
          refreshTokenRef.current = null;
          if (authSessionEpochRef.current === epoch) {
            setAccessToken(null);
            setUser(null);
            setPendingHomeTarget(null);
            setCurrentScreen('home');
          }
          return;
        }

        const freshProfile =
          profileRes.status === 'fulfilled'
            ? extractProfileUser(profileRes.value)
            : null;
        const freshWallet =
          walletRes.status === 'fulfilled' ? walletRes.value : null;

        if (!freshProfile && !freshWallet) {
          return;
        }

        setUser(prev => {
          const base = freshProfile ?? prev;
          if (!base) return prev;
          const baseWithWallet = base as AuthUser & {
            wallet?: { coins?: number; gems?: number; reservedCoins?: number };
          };
          const updated = {
            ...baseWithWallet,
            ...(freshWallet
              ? {
                  wallet: {
                    ...(baseWithWallet.wallet ?? {}),
                    coins: freshWallet.coins,
                    gems: freshWallet.gems,
                    reservedCoins: freshWallet.reservedCoins,
                  },
                }
              : {}),
          } as AuthUser;
          void saveAuthSession({
            token,
            refreshToken: refreshTokenRef.current,
            user: updated,
          }).catch(() => {});
          return updated;
        });
      } finally {
        refreshInFlightRef.current = false;
      }
    },
    [accessToken, attemptTokenRefresh, extractProfileUser],
  );

  // Restore any saved online session silently on startup without blocking HomeScreen
  const restoreSavedSession = useCallback(async () => {
    if (onlineCheckLock.current) {
      return;
    }
    onlineCheckLock.current = true;
    const epoch = authSessionEpochRef.current;

    try {
      const savedSession = await getSavedAuthSession();

      if (!savedSession?.token || authSessionEpochRef.current !== epoch) {
        return;
      }

      refreshTokenRef.current = savedSession.refreshToken ?? null;
      const cachedUser = normalizeAuthUser(savedSession.user);
      if (cachedUser) {
        setAccessToken(savedSession.token);
        setUser(cachedUser);
        if (cachedUser.onboardingCompleted === false) {
          setCurrentScreen('onboarding');
        }
      }

      let activeTok = savedSession.token;
      let [profileRes, walletRes] = await Promise.allSettled([
        getUserProfileRequest(activeTok),
        fetchWallet(activeTok),
      ]);

      if (authSessionEpochRef.current !== epoch) {
        return;
      }

      if (
        profileRes.status === 'rejected' &&
        profileRes.reason instanceof ApiRequestError &&
        (profileRes.reason.statusCode === 401 ||
          profileRes.reason.statusCode === 403)
      ) {
        const refreshed = await attemptTokenRefresh();
        if (refreshed === 'network_error') {
          return;
        }
        if (!refreshed) {
          await clearSavedAuthToken().catch(() => {});
          refreshTokenRef.current = null;
          if (authSessionEpochRef.current === epoch) {
            setAccessToken(null);
            setUser(null);
          }
          return;
        }
        activeTok = refreshed;
        [profileRes, walletRes] = await Promise.allSettled([
          getUserProfileRequest(activeTok),
          fetchWallet(activeTok),
        ]);
      }

      if (authSessionEpochRef.current !== epoch) {
        return;
      }

      if (profileRes.status === 'rejected') {
        if (
          profileRes.reason instanceof ApiRequestError &&
          (profileRes.reason.statusCode === 401 ||
            profileRes.reason.statusCode === 403)
        ) {
          await clearSavedAuthToken().catch(() => {});
          refreshTokenRef.current = null;
          if (authSessionEpochRef.current === epoch) {
            setAccessToken(null);
            setUser(null);
          }
        }
        return;
      }

      const authenticatedUser = extractProfileUser(profileRes.value);

      if (!authenticatedUser) {
        return;
      }

      const freshWallet =
        walletRes.status === 'fulfilled' ? walletRes.value : null;
      const mergedUser = freshWallet
        ? ({
            ...authenticatedUser,
            wallet: {
              ...((authenticatedUser as AuthUser & { wallet?: object }).wallet ??
                {}),
              coins: freshWallet.coins,
              gems: freshWallet.gems,
              reservedCoins: freshWallet.reservedCoins,
            },
          } as AuthUser)
        : authenticatedUser;

      await saveAuthSession({
        token: activeTok,
        refreshToken: refreshTokenRef.current,
        user: mergedUser,
      }).catch(() => {});
      setAccessToken(activeTok);
      setUser(mergedUser);
      if (mergedUser.onboardingCompleted === false) {
        setCurrentScreen('onboarding');
      }
    } finally {
      onlineCheckLock.current = false;
      setIsRestoringSession(false);
    }
  }, [attemptTokenRefresh, extractProfileUser]);

  useEffect(() => {
    void restoreSavedSession();
  }, [restoreSavedSession]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (
        nextState === 'active' &&
        accessToken !== null &&
        (currentScreen === 'home' || currentScreen === 'onboarding')
      ) {
        void refreshAuthenticatedUser();
      }
    });

    return () => subscription.remove();
  }, [accessToken, currentScreen, refreshAuthenticatedUser]);

  useEffect(() => {
    realtimeClient.setCallbacks({
      onAuthError: () => {
        void (async () => {
          const refreshed = await attemptTokenRefresh();
          if (refreshed === 'network_error' || typeof refreshed === 'string') {
            return;
          }
          authSessionEpochRef.current += 1;
          refreshTokenRef.current = null;
          void clearSavedAuthToken().catch(() => {});
          setAccessToken(null);
          setUser(null);
          setPendingHomeTarget(null);
          setSessionError('Session expired. Please log in again.');
          setCurrentScreen('login');
        })();
      },
    });

    if (
      accessToken !== null &&
      (currentScreen === 'home' || currentScreen === 'onboarding')
    ) {
      realtimeClient.connect(accessToken);
      const offConn = realtimeClient.onConnectionStateChange?.(state => {
        if (state === 'connected') {
          void refreshAuthenticatedUser();
        }
      });
      const offFinish = realtimeClient.onMatchFinished?.(() => {
        void refreshAuthenticatedUser();
      });
      return () => {
        offConn?.();
        offFinish?.();
      };
    }

    realtimeClient.disconnect();
    return undefined;
  }, [accessToken, attemptTokenRefresh, currentScreen, refreshAuthenticatedUser]);

  useEffect(() => () => realtimeClient.disconnect(), []);

  const handleRequireAuth = useCallback(
    (target?: HomePendingTarget) => {
      if (isRestoringSession) {
        return;
      }
      setSessionError(null);
      setPendingHomeTarget(target ?? null);
      setCurrentScreen('login');
    },
    [isRestoringSession],
  );

  const handleConsumePendingTarget = useCallback(() => {
    setPendingHomeTarget(null);
  }, []);

  const handleAuthSuccess = async (
    token: string,
    authenticatedUser: AuthUser,
    refreshToken?: string,
  ) => {
    setSessionError(null);

    try {
      const normalizedUser = normalizeAuthUser(authenticatedUser);

      if (!normalizedUser) {
        throw new Error('Invalid authenticated user data.');
      }

      refreshTokenRef.current = refreshToken ?? null;
      await saveAuthSession({
        token,
        refreshToken: refreshToken ?? null,
        user: normalizedUser,
      });

      authSessionEpochRef.current += 1;
      setAccessToken(token);
      setUser(normalizedUser);
      setCurrentScreen(
        normalizedUser.onboardingCompleted === false ? 'onboarding' : 'home',
      );
      void refreshAuthenticatedUser(token);
    } catch (error) {
      setSessionError(
        error instanceof Error
          ? error.message
          : 'Login succeeded, but the session could not be saved securely.',
      );
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    setSessionError(null);

    const tokenToLogout = accessToken;

    try {
      authSessionEpochRef.current += 1;
      refreshTokenRef.current = null;
      realtimeClient.disconnect();
      // Clear the local session first so the user returns to unauthenticated HomeScreen.
      await clearSavedAuthToken();

      setAccessToken(null);
      setUser(null);
      setPendingHomeTarget(null);
      setCurrentScreen('home');

      // Notify the backend. Local logout remains effective even
      // if this request fails because the network is unavailable.
      if (tokenToLogout) {
        try {
          await logoutUserRequest(tokenToLogout);
        } catch (error) {
          if (__DEV__) {
            console.warn(
              'Backend logout request failed:',
              error instanceof Error ? error.message : error,
            );
          }
        }
      }
    } catch {
      setSessionError(
        'Unable to clear the saved session securely. Please try again.',
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <SafeAreaProvider style={styles.appRoot}>
      <ToastProvider>
        <StatusBar hidden barStyle="light-content" />

      {startupReady && (
      <>
        {sessionError !== null && (
          <View style={styles.inlineError}>
            <Text style={styles.inlineErrorText}>
              {sessionError}
            </Text>
          </View>
        )}

        {currentScreen === 'login' && (
          <LoginScreen
            onLoginSuccess={handleAuthSuccess}
            onRegisterPress={() => {
              setSessionError(null);
              setCurrentScreen('register');
            }}
            onForgotPasswordPress={() => {
              setSessionError(null);
              setCurrentScreen('forgotPassword');
            }}
            onGuestPress={() => {
              setSessionError(null);
              setPendingHomeTarget(null);
              setCurrentScreen('home');
            }}
          />
        )}

        {currentScreen === 'forgotPassword' && (
          <ForgotPasswordScreen
            onBack={() => {
              setSessionError(null);
              setCurrentScreen('login');
            }}
            onResetSuccess={() => {
              setSessionError(null);
              setCurrentScreen('login');
            }}
          />
        )}

        {currentScreen === 'register' && (
          <RegisterScreen
            onRegisterSuccess={handleAuthSuccess}
            onLoginPress={() => {
              setSessionError(null);
              setCurrentScreen('login');
            }}
          />
        )}

        {currentScreen === 'onboarding' &&
          accessToken !== null &&
          user !== null && (
            <OnboardingScreen
              user={user}
              accessToken={accessToken}
              onComplete={updatedUser => {
                setUser(updatedUser);
                setCurrentScreen('home');
              }}
              onSwitchOffline={() => {
                setPendingHomeTarget(null);
                setCurrentScreen('home');
              }}
              onLogout={handleLogout}
            />
          )}

        {currentScreen === 'home' && (
          <HomeScreen
            user={user}
            entryMode={accessToken && user ? 'online' : 'offline'}
            accessToken={accessToken}
            pendingTarget={pendingHomeTarget}
            onConsumePendingTarget={handleConsumePendingTarget}
            onRequireAuth={handleRequireAuth}
            onRefreshUser={refreshAuthenticatedUser}
            onAuthExpired={() => {
              authSessionEpochRef.current += 1;
              void clearSavedAuthToken();
              setAccessToken(null);
              setUser(null);
              setPendingHomeTarget(null);
              setCurrentScreen('login');
            }}
            onLogout={handleLogout}
          />
        )}
      </>
      )}

      {isLoggingOut && (
        <View style={styles.logoutOverlay}>
          <ActivityIndicator size="large" color="#C6A15B" />
          <Text style={styles.loadingText}>
            Logging out...
          </Text>
        </View>
      )}

      {showLoading && (
        <LoadingScreen
          isReady={!isRestoringSession}
          onFadeStart={handleLoadingFadeStart}
          onFinish={handleLoadingFinish}
        />
      )}
      {showSplash && (
        <SplashScreen
          onFadeStart={handleSplashFadeStart}
          onFinish={handleSplashFinish}
        />
      )}
      </ToastProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
    backgroundColor: '#061638',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#282526',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  loadingText: {
    color: '#F8F4EC',
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  errorTitle: {
    color: '#F8F4EC',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  errorText: {
    color: '#F8F4EC',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryButton: {
    backgroundColor: '#C6A15B',
    paddingVertical: 13,
    paddingHorizontal: 36,
    borderRadius: 10,
    marginTop: 24,
  },
  retryButtonText: {
    color: '#282526',
    fontWeight: '700',
    fontSize: 16,
  },
  backToEntryButton: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  backToEntryText: {
    color: '#C6A15B',
    fontSize: 14,
    fontWeight: '700',
  },
  inlineError: {
    backgroundColor: '#641F31',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  inlineErrorText: {
    color: '#FFFFFF',
    fontSize: 13,
    textAlign: 'center',
  },
  logoutOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(40, 37, 38, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
});
