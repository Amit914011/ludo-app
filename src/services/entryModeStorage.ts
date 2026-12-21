import * as Keychain from 'react-native-keychain';

export type EntryMode = 'offline' | 'online';

const ENTRY_MODE_SERVICE = 'com.ludoarena.entryMode';

export async function savePreferredEntryMode(mode: EntryMode): Promise<void> {
  try {
    await Keychain.setGenericPassword('entry-mode', mode, {
      service: ENTRY_MODE_SERVICE,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  } catch {
    // Non-critical preference; ignore storage failures safely.
  }
}

export async function getPreferredEntryMode(): Promise<EntryMode | null> {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: ENTRY_MODE_SERVICE,
    });

    if (!credentials) {
      return null;
    }

    if (credentials.password === 'offline' || credentials.password === 'online') {
      return credentials.password;
    }

    return null;
  } catch {
    return null;
  }
}
