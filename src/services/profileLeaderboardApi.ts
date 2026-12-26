import { apiRequest } from './api';

export type LeaderboardEntry = {
  rank: number;
  userId: string;
  displayName: string;
  playerId: string | null;
  countryCode: string | null;
  level: number;
  wins: number;
  score: number;
};

export type LeaderboardResponse = {
  type: 'weekly' | 'monthly' | 'all_time';
  scope: 'global' | 'country' | 'friends';
  entries: LeaderboardEntry[];
  myRank: LeaderboardEntry | null;
};

export type ProfileSummary = {
  id: string;
  username: string;
  displayName: string;
  playerId: string | null;
  avatar: string;
  profileImageUrl?: string | null;
  countryCode: string | null;
  level: number;
  vipTier?: number;
  xp: number;
  nextLevelXp: number | null;
  equipped: Record<string, string>;
  stats: {
    matchesPlayed: number;
    wins: number;
    losses: number;
    abandoned: number;
    currentStreak: number;
    bestStreak: number;
    winRate: number;
  };
};

export type MatchHistoryEntry = {
  id: string;
  matchId: string;
  kind: string;
  tier: string;
  entryFee: number;
  status: string;
  endedReason: string | null;
  myRank: number | null;
  myCoinsReward: number;
  playerCount: number;
  settledAt: string;
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export async function fetchLeaderboardApi(
  token: string,
  type: 'weekly' | 'monthly' | 'all_time',
  scope: 'global' | 'country' | 'friends',
) {
  const res = await apiRequest<ApiEnvelope<LeaderboardResponse>>(
    `/v1/leaderboards/${type}?scope=${scope}`,
    { method: 'GET', token },
  );
  return res.data;
}

export async function fetchMyProfileApi(token: string) {
  const res = await apiRequest<ApiEnvelope<ProfileSummary>>('/v1/me', {
    method: 'GET',
    token,
  });
  return res.data;
}

export async function fetchMatchHistoryApi(
  token: string,
  cursor?: string | null,
) {
  const qs = cursor ? `?limit=15&cursor=${cursor}` : '?limit=15';
  const res = await apiRequest<
    ApiEnvelope<{
      items: MatchHistoryEntry[];
      nextCursor: string | null;
      hasMore: boolean;
    }>
  >(`/v1/matches/history${qs}`, { method: 'GET', token });
  return res.data;
}
