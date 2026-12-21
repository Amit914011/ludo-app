import { useCallback, useEffect, useState } from 'react';
import * as Keychain from 'react-native-keychain';
import { SOCKET_BASE_URL } from './api';
import type { AppLanguage } from '../i18n/translations';

export type UserSettingsData = {
  language: AppLanguage;
  soundEnabled: boolean;
  musicEnabled: boolean;
  vibrationEnabled: boolean;
  showOnlineStatus: boolean;
  notifications: {
    friend_invite: boolean;
    tournament_starting: boolean;
    daily_reward_ready: boolean;
    match_found: boolean;
  };
};

export const DEFAULT_USER_SETTINGS: UserSettingsData = {
  language: 'en',
  soundEnabled: true,
  musicEnabled: true,
  vibrationEnabled: true,
  showOnlineStatus: true,
  notifications: {
    friend_invite: true,
    tournament_starting: true,
    daily_reward_ready: true,
    match_found: true,
  },
};

const SETTINGS_SERVICE = 'com.ludoarena.userSettings';

export async function loadLocalSettings(): Promise<UserSettingsData> {
  try {
    const creds = await Keychain.getGenericPassword({ service: SETTINGS_SERVICE });
    if (!creds || !('password' in creds) || !creds.password) {
      return DEFAULT_USER_SETTINGS;
    }
    const parsed = JSON.parse(creds.password) as Partial<UserSettingsData>;
    return {
      ...DEFAULT_USER_SETTINGS,
      ...parsed,
      notifications: {
        ...DEFAULT_USER_SETTINGS.notifications,
        ...(parsed.notifications || {}),
      },
    };
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

export async function saveLocalSettings(settings: UserSettingsData): Promise<void> {
  try {
    await Keychain.setGenericPassword('settings', JSON.stringify(settings), {
      service: SETTINGS_SERVICE,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  } catch {
    // Non-critical local preference
  }
}

export async function fetchBackendSettings(token: string): Promise<UserSettingsData> {
  const res = await fetch(`${SOCKET_BASE_URL}/api/v1/settings`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await res.json();
  if (!res.ok || !json?.success) throw new Error(json?.message || 'Settings load failed');
  return { ...DEFAULT_USER_SETTINGS, ...json.data };
}

export async function patchBackendSettings(
  token: string,
  patch: Partial<UserSettingsData>,
): Promise<UserSettingsData> {
  const res = await fetch(`${SOCKET_BASE_URL}/api/v1/settings`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });
  const json = await res.json();
  if (!res.ok || !json?.success) throw new Error(json?.message || 'Settings update failed');
  return { ...DEFAULT_USER_SETTINGS, ...json.data };
}

export async function requestDeleteAccountApi(token: string) {
  const res = await fetch(`${SOCKET_BASE_URL}/api/v1/me`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await res.json();
  if (!res.ok || !json?.success) throw new Error(json?.message || 'Deletion request failed');
  return json.data as { status: string; scheduledFor: string };
}

export type FeatureFlags = {
  maintenanceMode: boolean;
  liveCoinTiersEnabled: boolean;
  liveCoinTournamentsEnabled: boolean;
  rewardedAdsEnabled: boolean;
  iapEnabled: boolean;
  pushEnabled: boolean;
  supportInfo: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;
};

export async function fetchFeatureFlags(): Promise<FeatureFlags> {
  const res = await fetch(`${SOCKET_BASE_URL}/api/v1/config/flags`);
  const json = await res.json();
  if (!res.ok || !json?.success) throw new Error('Flags unavailable');
  return json.data as FeatureFlags;
}

export type AnnouncementItem = {
  _id: string;
  title: string;
  body: string;
  language: string;
};

export async function fetchAnnouncements(lang: AppLanguage = 'en'): Promise<AnnouncementItem[]> {
  try {
    const res = await fetch(`${SOCKET_BASE_URL}/api/v1/announcements?lang=${lang}`);
    const json = await res.json();
    return json?.data?.announcements || [];
  } catch {
    return [];
  }
}

export async function trackAnalyticsEvent(
  token: string | null | undefined,
  eventName: 'app_open' | 'queue_join' | 'match_start' | 'match_finish' | 'return',
  props: Record<string, unknown> = {},
) {
  if (!token) return;
  try {
    await fetch(`${SOCKET_BASE_URL}/api/v1/analytics/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ events: [{ eventName, props }] }),
    });
  } catch {
    // Never affect gameplay
  }
}

export function useSettings(accessToken?: string | null) {
  const [settings, setSettings] = useState<UserSettingsData>(DEFAULT_USER_SETTINGS);

  useEffect(() => {
    let active = true;
    loadLocalSettings().then(local => {
      if (active) setSettings(local);
    });
    if (accessToken) {
      fetchBackendSettings(accessToken)
        .then(remote => {
          if (!active) return;
          setSettings(prev => {
            const merged = { ...prev, ...remote };
            void saveLocalSettings(merged);
            return merged;
          });
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [accessToken]);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettingsData>) => {
      let nextMerged: UserSettingsData = settings;
      setSettings(prev => {
        nextMerged = {
          ...prev,
          ...patch,
          notifications: {
            ...prev.notifications,
            ...(patch.notifications || {}),
          },
        };
        void saveLocalSettings(nextMerged);
        return nextMerged;
      });
      if (accessToken) {
        try {
          await patchBackendSettings(accessToken, patch);
        } catch {
          // Local state remains responsive
        }
      }
    },
    [accessToken, settings],
  );

  return { settings, updateSettings };
}
