
import * as Keychain from 'react-native-keychain';

const AUTH_SERVICE = 'com.ludoarena.auth';

export async function saveAuthToken(token: string): Promise<void> {
  const saved = await Keychain.setGenericPassword(
    'ludo-auth',
    token,
    {
      service: AUTH_SERVICE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    },
  );

  if (!saved) {
    throw new Error('Unable to securely save the login session.');
  }
}

export async function getSavedAuthToken(): Promise<string | null> {
  const credentials = await Keychain.getGenericPassword({
    service: AUTH_SERVICE,
  });

  return credentials ? credentials.password : null;
}

export async function clearSavedAuthToken(): Promise<void> {
  await Keychain.resetGenericPassword({
    service: AUTH_SERVICE,
  });
}
