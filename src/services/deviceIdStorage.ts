import * as Keychain from 'react-native-keychain';

const DEVICE_ID_SERVICE = 'com.ludoarena.deviceId';

function generateUuidLike(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function getOrCreateDeviceId(): Promise<string> {
  try {
    const creds = await Keychain.getGenericPassword({ service: DEVICE_ID_SERVICE });
    if (creds && 'password' in creds && creds.password) {
      return creds.password;
    }
    const nextId = generateUuidLike();
    await Keychain.setGenericPassword('device-id', nextId, {
      service: DEVICE_ID_SERVICE,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    return nextId;
  } catch {
    return generateUuidLike();
  }
}
