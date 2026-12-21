import { SOCKET_BASE_URL } from './api';

export type BracketMatchItem = {
  matchId: string;
  slotIndex: number;
  p1UserId: string | null;
  p2UserId: string | null;
  winnerUserId: string | null;
  loserUserId: string | null;
  bye: boolean;
  isThirdPlace: boolean;
  status: 'pending' | 'ready' | 'running' | 'completed' | 'bye';
  deadlineAt?: string | null;
};

export type TournamentRoundItem = {
  roundNumber: number;
  label: string;
  matches: BracketMatchItem[];
};

export type TournamentItem = {
  tournamentId: string;
  title: string;
  description: string;
  format: 'SIT_AND_GO' | 'SCHEDULED_KNOCKOUT' | 'TABLE_KNOCKOUT' | 'LEAGUE';
  rulesetId: string;
  entryType: 'free' | 'coins';
  entryFee: number;
  feePercent: number;
  promoPoolCoins: number;
  capacity: number;
  minPlayers: number;
  registeredCount: number;
  thirdPlaceMatch: boolean;
  prizeSplit: number[];
  xpParticipation: number;
  state:
    | 'DRAFT'
    | 'SCHEDULED'
    | 'REGISTRATION_OPEN'
    | 'LOCKED'
    | 'RUNNING'
    | 'SETTLING'
    | 'COMPLETED'
    | 'CANCELLED';
  rounds: TournamentRoundItem[];
  winners?: {
    first: string | null;
    second: string | null;
    third: string | null;
  };
  schedule?: {
    registrationOpensAt?: string | null;
    startsAt?: string | null;
    checkInWindowSec?: number;
    noShowGraceSec?: number;
  };
};

export type TournamentEntryItem = {
  tournamentId: string;
  userId: string;
  displayName: string;
  playerId: string | null;
  status: string;
  seed: number;
  placement: number | null;
};

async function authFetch<T>(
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

export function fetchTournaments(accessToken: string) {
  return authFetch<{
    liveCoinTournamentsEnabled: boolean;
    tournaments: TournamentItem[];
  }>('/api/v1/tournaments', accessToken);
}

export function fetchTournamentDetail(
  accessToken: string,
  tournamentId: string,
) {
  return authFetch<{
    liveCoinTournamentsEnabled: boolean;
    tournament: TournamentItem;
    entries: TournamentEntryItem[];
    myEntry: TournamentEntryItem | null;
  }>(`/api/v1/tournaments/${tournamentId}`, accessToken);
}

export function registerTournament(accessToken: string, tournamentId: string) {
  return authFetch<{ tournament: TournamentItem }>(
    `/api/v1/tournaments/${tournamentId}/register`,
    accessToken,
    { method: 'POST' },
  );
}

export function unregisterTournament(
  accessToken: string,
  tournamentId: string,
) {
  return authFetch<{ ok: boolean }>(
    `/api/v1/tournaments/${tournamentId}/register`,
    accessToken,
    { method: 'DELETE' },
  );
}
