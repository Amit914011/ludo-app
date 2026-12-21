
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import EntryScreen from './src/screens/EntryScreen';
import HomeScreen from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import RegisterScreen from './src/screens/RegisterScreen';

import {
  getPreferredEntryMode,
  savePreferredEntryMode,
  type EntryMode,
} from './src/services/entryModeStorage';

import {
  getUserProfileRequest,
  logoutUserRequest,
  type AuthUser,
} from './src/services/serviceApi';

import { ApiRequestError } from './src/services/api';

import {
  clearSavedAuthToken,
  getSavedAuthToken,
  saveAuthToken,
} from './src/services/authStorage';
import { realtimeClient } from './src/services/realtimeClient';

type AppScreen = 'entry' | 'login' | 'register' | 'onboarding' | 'home';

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
  const [currentScreen, setCurrentScreen] =
    useState<AppScreen>('entry');

  const [entryMode, setEntryMode] = useState<EntryMode | null>(null);
  const [preferredMode, setPreferredMode] = useState<EntryMode | null>(null);

  const [accessToken, setAccessToken] =
    useState<string | null>(null);

  const [user, setUser] = useState<AuthUser | null>(null);

  const [isInitializing, setIsInitializing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [sessionError, setSessionError] =
    useState<string | null>(null);

  const [requiresSessionRetry, setRequiresSessionRetry] =
    useState(false);

  useEffect(() => {
    let active = true;
    void getPreferredEntryMode().then(saved => {
      if (active && saved) {
        setPreferredMode(saved);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (isLoggingOut || isInitializing) {
          return true;
        }
        if (currentScreen === 'login' || currentScreen === 'register') {
          setSessionError(null);
          setCurrentScreen('entry');
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, [currentScreen, isLoggingOut, isInitializing]);

  const onlineCheckLock = useRef(false);

  const initializeSession = useCallback(async () => {
    if (onlineCheckLock.current) {
      return;
    }
    onlineCheckLock.current = true;
    setIsInitializing(true);
    setSessionError(null);
    setRequiresSessionRetry(false);

    try {
      const savedToken = await getSavedAuthToken();

      if (!savedToken) {
        setAccessToken(null);
        setUser(null);
        setCurrentScreen('login');
        return;
      }

      const response = await getUserProfileRequest(savedToken);

      const payload = response as unknown as {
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

      const authenticatedUser = normalizeAuthUser(
        profile ?? payload?.user,
      );

      if (!authenticatedUser) {
        throw new Error(
          'The server returned an unexpected user profile. Please retry.',
        );
      }

      setAccessToken(savedToken);
      setUser(authenticatedUser);
      setEntryMode('online');
      setCurrentScreen(
        authenticatedUser.onboardingCompleted === false ? 'onboarding' : 'home',
      );
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        (error.statusCode === 401 || error.statusCode === 403)
      ) {
        try {
          await clearSavedAuthToken();

          setAccessToken(null);
          setUser(null);
          setEntryMode('online');
          setCurrentScreen('login');
        } catch {
          setSessionError(
            'Unable to clear the expired session securely. Please retry.',
          );
          setRequiresSessionRetry(true);
        }

        return;
      }

      setSessionError(
        error instanceof Error
          ? error.message
          : 'Unable to verify your session. Please try again.',
      );

      setRequiresSessionRetry(false);
    } finally {
      onlineCheckLock.current = false;
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (
        nextState === 'active' &&
        entryMode === 'online' &&
        accessToken !== null &&
        (currentScreen === 'home' || currentScreen === 'onboarding')
      ) {
        void getUserProfileRequest(accessToken).catch(async error => {
          if (
            error instanceof ApiRequestError &&
            (error.statusCode === 401 || error.statusCode === 403)
          ) {
            await clearSavedAuthToken().catch(() => {});
            setAccessToken(null);
            setUser(null);
            setCurrentScreen('login');
          }
        });
      }
    });

    return () => subscription.remove();
  }, [accessToken, currentScreen, entryMode]);

  useEffect(() => {
    realtimeClient.setCallbacks({
      onAuthError: () => {
        if (entryMode !== 'online') return;
        void clearSavedAuthToken().catch(() => {});
        setAccessToken(null);
        setUser(null);
        setSessionError('Session expired. Please log in again.');
        setCurrentScreen('login');
      },
    });

    if (
      entryMode === 'online' &&
      accessToken !== null &&
      (currentScreen === 'home' || currentScreen === 'onboarding')
    ) {
      realtimeClient.connect(accessToken);
    } else {
      realtimeClient.disconnect();
    }
  }, [accessToken, currentScreen, entryMode]);

  useEffect(() => () => realtimeClient.disconnect(), []);

  const handleSelectOffline = () => {
    onlineCheckLock.current = false;
    realtimeClient.disconnect();
    setSessionError(null);
    setRequiresSessionRetry(false);
    setIsInitializing(false);
    setEntryMode('offline');
    setPreferredMode('offline');
    void savePreferredEntryMode('offline');
    setCurrentScreen('home');
  };

  const handleSelectOnline = () => {
    if (onlineCheckLock.current) {
      return;
    }
    setPreferredMode('online');
    void savePreferredEntryMode('online');
    setEntryMode('online');
    void initializeSession();
  };

  const handleSwitchMode = () => {
    setSessionError(null);
    setRequiresSessionRetry(false);
    setCurrentScreen('entry');
  };

  const handleAuthSuccess = async (
    token: string,
    authenticatedUser: AuthUser,
  ) => {
    setSessionError(null);

    try {
      await saveAuthToken(token);

      const normalizedUser = normalizeAuthUser(authenticatedUser);

      if (!normalizedUser) {
        throw new Error('Invalid authenticated user data.');
      }

      setAccessToken(token);
      setUser(normalizedUser);
      setEntryMode('online');
      setPreferredMode('online');
      void savePreferredEntryMode('online');
      setCurrentScreen(
        normalizedUser.onboardingCompleted === false ? 'onboarding' : 'home',
      );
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
      realtimeClient.disconnect();
      // Clear the local session first so the app returns to Login.
      await clearSavedAuthToken();

      setAccessToken(null);
      setUser(null);
      setEntryMode('online');
      setCurrentScreen('login');
      setRequiresSessionRetry(false);

      // Notify the backend. Local logout remains effective even
      // if this request fails because the network is unavailable.
      if (tokenToLogout) {
        try {
          await logoutUserRequest(tokenToLogout);
        } catch (error) {
          console.warn(
            'Backend logout request failed:',
            error instanceof Error ? error.message : error,
          );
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
      <StatusBar barStyle="light-content" />

      {isInitializing && currentScreen !== 'entry' ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#C6A15B" />

          <Text style={styles.loadingText}>
            Checking your session...
          </Text>
        </View>
      ) : requiresSessionRetry ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.errorTitle}>
            Unable to verify your session
          </Text>

          <Text style={styles.errorText}>
            {sessionError ??
              'Please check your connection and try again.'}
          </Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => void initializeSession()}
            activeOpacity={0.8}
          >
            <Text style={styles.retryButtonText}>
              Retry
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backToEntryButton}
            onPress={handleSwitchMode}
            activeOpacity={0.8}
          >
            <Text style={styles.backToEntryText}>
              Back to Mode Selection
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {sessionError !== null && currentScreen !== 'entry' && (
            <View style={styles.inlineError}>
              <Text style={styles.inlineErrorText}>
                {sessionError}
              </Text>
            </View>
          )}

          {currentScreen === 'entry' && (
            <EntryScreen
              preferredMode={preferredMode}
              isCheckingOnline={isInitializing}
              onlineError={sessionError}
              onSelectOffline={handleSelectOffline}
              onSelectOnline={handleSelectOnline}
              onRetryOnline={() => void initializeSession()}
              onClearOnlineError={() => setSessionError(null)}
            />
          )}

          {currentScreen === 'login' && (
            <LoginScreen
              onLoginSuccess={handleAuthSuccess}
              onRegisterPress={() => {
                setSessionError(null);
                setCurrentScreen('register');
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
            entryMode === 'online' &&
            accessToken !== null &&
            user !== null && (
              <OnboardingScreen
                user={user}
                accessToken={accessToken}
                onComplete={updatedUser => {
                  setUser(updatedUser);
                  setCurrentScreen('home');
                }}
                onSwitchOffline={handleSelectOffline}
                onLogout={handleLogout}
              />
            )}

          {currentScreen === 'home' && entryMode === 'offline' && (
            <HomeScreen
              user={null}
              entryMode="offline"
              onLogout={handleLogout}
              onSwitchMode={handleSwitchMode}
            />
          )}

          {currentScreen === 'home' &&
            entryMode === 'online' &&
            accessToken !== null &&
            user !== null && (
              <HomeScreen
                user={user}
                entryMode="online"
                accessToken={accessToken}
                onAuthExpired={() => {
                  void clearSavedAuthToken();
                  setAccessToken(null);
                  setUser(null);
                  setCurrentScreen('login');
                }}
                onLogout={handleLogout}
                onSwitchMode={handleSwitchMode}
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
