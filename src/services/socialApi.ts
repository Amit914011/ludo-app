import { SOCKET_BASE_URL } from './api';

export type FriendSummary = {
  userId: string;
  username: string;
  displayName: string;
  playerId: string | null;
  avatar: string;
  level: number;
  rating: number;
  friendshipId: string;
  presence: 'online' | 'in_match' | 'offline';
};

export type FriendRequestItem = {
  id: string;
  createdAt: string;
  user: {
    userId: string;
    username: string;
    displayName: string;
    playerId: string | null;
    avatar: string;
    level: number;
    rating: number;
  };
};

export type FriendsBundle = {
  friends: FriendSummary[];
  requests: {
    incoming: FriendRequestItem[];
    outgoing: FriendRequestItem[];
  };
  privacy: {
    showOnlineStatus: boolean;
  };
};

export type BlockEntry = {
  blockedUserId: string;
  reason: string;
  createdAt: string;
  user: {
    userId: string;
    username: string;
    displayName: string;
    playerId: string | null;
  } | null;
};

async function authJson<T>(
  path: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${SOCKET_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers || {}),
    },
  });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export function fetchFriends(accessToken: string) {
  return authJson<FriendsBundle>('/api/v1/friends', accessToken);
}

export function sendFriendRequest(accessToken: string, targetPlayerId: string) {
  return authJson<{ id: string; status: string }>(
    '/api/v1/friends/requests',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ targetPlayerId }),
    },
  );
}

export function acceptFriendRequest(accessToken: string, friendshipId: string) {
  return authJson<{ id: string; status: string }>(
    `/api/v1/friends/requests/${friendshipId}/accept`,
    accessToken,
    { method: 'POST' },
  );
}

export function declineFriendRequest(accessToken: string, friendshipId: string) {
  return authJson<{ id: string; status: string }>(
    `/api/v1/friends/requests/${friendshipId}/decline`,
    accessToken,
    { method: 'POST' },
  );
}

export function removeFriend(accessToken: string, friendUserId: string) {
  return authJson<{ ok: boolean }>(
    `/api/v1/friends/${friendUserId}`,
    accessToken,
    { method: 'DELETE' },
  );
}

export function updateOnlinePrivacy(
  accessToken: string,
  showOnlineStatus: boolean,
) {
  return authJson<{ showOnlineStatus: boolean }>(
    '/api/v1/friends/privacy',
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({ showOnlineStatus }),
    },
  );
}

export function fetchBlocks(accessToken: string) {
  return authJson<{ blocks: BlockEntry[] }>('/api/v1/blocks', accessToken);
}

export function blockUser(
  accessToken: string,
  targetUserId: string,
  reason = '',
) {
  return authJson<{ blockedUserId: string }>('/api/v1/blocks', accessToken, {
    method: 'POST',
    body: JSON.stringify({ targetUserId, reason }),
  });
}

export function unblockUser(accessToken: string, targetUserId: string) {
  return authJson<{ unblockedUserId: string }>(
    `/api/v1/blocks/${targetUserId}`,
    accessToken,
    { method: 'DELETE' },
  );
}

export function submitAbuseReport(
  accessToken: string,
  params: {
    targetUserId: string;
    matchId?: string;
    reason: string;
    details?: string;
  },
) {
  return authJson<{ id: string; status: string }>(
    '/api/v1/reports',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(params),
    },
  );
}
