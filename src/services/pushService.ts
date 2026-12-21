import { SOCKET_BASE_URL } from './api';

export interface PushAdapter {
  getDeviceToken(): Promise<string | null>;
}

const NoopPushAdapter: PushAdapter = {
  async getDeviceToken() {
    return null;
  },
};

let activeAdapter: PushAdapter = NoopPushAdapter;

export function setPushAdapter(adapter: PushAdapter) {
  activeAdapter = adapter;
}

export async function syncDevicePushToken(accessToken: string): Promise<void> {
  try {
    const token = await activeAdapter.getDeviceToken();
    if (!token) return;
    await fetch(`${SOCKET_BASE_URL}/api/v1/devices/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ token, platform: 'android' }),
    });
  } catch {
    // Quiet failure when Firebase/push is not configured
  }
}
