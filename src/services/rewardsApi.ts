import { apiRequest } from './api';

export type DailyCalendarDay = {
  day: number;
  coins: number;
  gems: number;
};

export type RewardsStatus = {
  dayKey: string;
  resetTimezone: string;
  dailyClaimedToday: boolean;
  currentStreakDay: number;
  calendar: DailyCalendarDay[];
  spinsRemaining: number;
  refillClaimedToday: boolean;
};

export type MissionItem = {
  id: string;
  scope: 'daily' | 'weekly';
  periodKey: string;
  title: string;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  reward: { coins: number; gems: number };
};

export type AchievementItem = {
  id: string;
  title: string;
  progress: number;
  target: number;
  unlocked: boolean;
  claimed: boolean;
  reward: { coins: number; gems: number };
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export async function fetchRewardsStatus(token: string): Promise<RewardsStatus> {
  const res = await apiRequest<ApiEnvelope<RewardsStatus>>(
    '/v1/rewards/status',
    { method: 'GET', token },
  );
  return res.data;
}

export async function claimDailyRewardApi(token: string) {
  const res = await apiRequest<
    ApiEnvelope<{
      streakDay: number;
      reward: { coins: number; gems: number };
      wallet: { coins: number; gems: number };
    }>
  >('/v1/rewards/daily/claim', { method: 'POST', token });
  return res.data;
}

export async function spinWheelApi(token: string) {
  const res = await apiRequest<
    ApiEnvelope<{
      segmentIndex: number;
      reward: { id: string; label: string; currency: 'coins' | 'gems'; amount: number };
      spinsRemaining: number;
      wallet: { coins: number; gems: number };
    }>
  >('/v1/rewards/spin', { method: 'POST', token });
  return res.data;
}

export async function claimRefillApi(token: string) {
  const res = await apiRequest<
    ApiEnvelope<{
      coinsAdded: number;
      wallet: { coins: number; gems: number };
    }>
  >('/v1/rewards/refill', { method: 'POST', token });
  return res.data;
}

export async function fetchMissionsApi(token: string): Promise<MissionItem[]> {
  const res = await apiRequest<ApiEnvelope<{ items: MissionItem[] }>>(
    '/v1/missions',
    { method: 'GET', token },
  );
  return res.data.items;
}

export async function claimMissionApi(token: string, missionId: string) {
  const res = await apiRequest<
    ApiEnvelope<{
      missionId: string;
      reward: { coins: number; gems: number };
      wallet: { coins: number; gems: number };
    }>
  >(`/v1/missions/${missionId}/claim`, { method: 'POST', token });
  return res.data;
}

export async function fetchAchievementsApi(
  token: string,
): Promise<AchievementItem[]> {
  const res = await apiRequest<ApiEnvelope<{ items: AchievementItem[] }>>(
    '/v1/achievements',
    { method: 'GET', token },
  );
  return res.data.items;
}

export async function claimAchievementApi(
  token: string,
  achievementId: string,
) {
  const res = await apiRequest<
    ApiEnvelope<{
      achievementId: string;
      reward: { coins: number; gems: number };
      wallet: { coins: number; gems: number };
    }>
  >(`/v1/achievements/${achievementId}/claim`, { method: 'POST', token });
  return res.data;
}
