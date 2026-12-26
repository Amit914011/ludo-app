
import * as Keychain from 'react-native-keychain';
import type { AuthUser } from './serviceApi';

const AUTH_SERVICE = 'com.ludoarena.auth';

export type StoredAuthSession = {
  token: string;
  refreshToken?: string | null;
  user?: AuthUser | null;
};

export async function saveAuthSession(
  session: StoredAuthSession,
): Promise<void> {
  const payload = JSON.stringify({
    token: session.token,
    ...(session.refreshToken ? { refreshToken: session.refreshToken } : {}),
    ...(session.user ? { user: session.user } : {}),
  });

  const saved = await Keychain.setGenericPassword('ludo-auth', payload, {
    service: AUTH_SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });

  if (!saved) {
    throw new Error('Unable to securely save the login session.');
  }
}

export async function saveAuthToken(
  token: string,
  refreshToken?: string | null,
  user?: AuthUser | null,
): Promise<void> {
  await saveAuthSession({ token, refreshToken, user });
}

export async function getSavedAuthSession(): Promise<StoredAuthSession | null> {
  const credentials = await Keychain.getGenericPassword({
    service: AUTH_SERVICE,
  });
  if (!credentials || !credentials.password) {
    return null;
  }
  try {
    const parsed = JSON.parse(credentials.password) as Partial<StoredAuthSession>;
    if (typeof parsed?.token === 'string' && parsed.token.length > 0) {
      return {
        token: parsed.token,
        refreshToken:
          typeof parsed.refreshToken === 'string' ? parsed.refreshToken : null,
        user: parsed.user ?? null,
      };
    }
  } catch {
    // Legacy plain-token format stored in Keychain
  }
  return { token: credentials.password, refreshToken: null, user: null };
}

export async function getSavedAuthToken(): Promise<string | null> {
  const session = await getSavedAuthSession();
  return session ? session.token : null;
}

export async function clearSavedAuthToken(): Promise<void> {
  await Keychain.resetGenericPassword({
    service: AUTH_SERVICE,
  });
}
