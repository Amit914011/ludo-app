import { apiRequest } from './api';

export type LevelRewardEntry = {
  level: number;
  coins: number;
  gems: number;
  claimed: boolean;
  unlocked: boolean;
};

export type PlayerProgressSummary = {
  xp: number;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number | null;
  claimedLevelRewards: number[];
  availableRewards: LevelRewardEntry[];
  stats: {
    matchesPlayed: number;
    wins: number;
    losses: number;
    abandoned: number;
    currentStreak: number;
    bestStreak: number;
    captures: number;
  };
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export async function fetchPlayerProgress(
  token: string,
): Promise<PlayerProgressSummary> {
  const res = await apiRequest<ApiEnvelope<PlayerProgressSummary>>(
    '/v1/progress',
    { method: 'GET', token },
  );
  return res.data;
}

export async function claimLevelRewardApi(
  token: string,
  level: number,
): Promise<{ level: number; reward: { coins: number; gems: number } }> {
  const res = await apiRequest<
    ApiEnvelope<{ level: number; reward: { coins: number; gems: number } }>
  >('/v1/progress/level-rewards/claim', {
    method: 'POST',
    token,
    body: { level },
  });
  return res.data;
}
