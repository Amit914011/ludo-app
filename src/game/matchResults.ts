import { GameMode, PColor } from './gameLogic';

export type MatchRank = 1 | 2 | 3 | 4;

export type MatchPerformanceRating = {
  rank: number;
  ordinal: string;
  roleLabel: string;
  statusMessage?: string;
  stars: number;
  maxStars: 5;
  matchPoints: number;
  pointsLabel: string;
  starRatioLabel: string;
  progressRatio: number;
};

/**
 * Future online multiplayer persistence boundary.
 * Offline mode keeps these records transient in memory only.
 */
export type MatchResultPlayerRecord = {
  playerId?: string;
  displayName: string;
  color: PColor;
  finalRank: number;
  stars: number;
  matchPoints: number;
  isWinner: boolean;
  isHuman: boolean;
};

export type MatchResultSummary = {
  matchId?: string;
  mode: GameMode;
  playerCount: number;
  winnerColor: PColor;
  winnerName: string;
  players: MatchResultPlayerRecord[];
  startedAtIso?: string;
  endedAtIso?: string;
  durationSeconds?: number;
};

export interface MatchHistoryRecorder {
  recordMatchResult(summary: MatchResultSummary): Promise<void>;
}

const ORDINALS = ['1st', '2nd', '3rd', '4th'] as const;

export const getMatchPerformanceRating = (
  rank: number,
): MatchPerformanceRating => {
  const safeRank = Math.max(1, Math.floor(rank));
  const ordinal = ORDINALS[safeRank - 1] ?? `${safeRank}th`;

  if (safeRank === 1) {
    return {
      rank: 1,
      ordinal,
      roleLabel: 'WINNER',
      stars: 5,
      maxStars: 5,
      matchPoints: 100,
      pointsLabel: '+100',
      starRatioLabel: '5/5',
      progressRatio: 1,
    };
  }

  if (safeRank === 2) {
    return {
      rank: 2,
      ordinal,
      roleLabel: 'RUNNER-UP',
      stars: 4,
      maxStars: 5,
      matchPoints: 60,
      pointsLabel: '+60',
      starRatioLabel: '4/5',
      progressRatio: 4 / 5,
    };
  }

  if (safeRank === 3) {
    return {
      rank: 3,
      ordinal,
      roleLabel: 'THIRD PLACE',
      stars: 3,
      maxStars: 5,
      matchPoints: 30,
      pointsLabel: '+30',
      starRatioLabel: '3/5',
      progressRatio: 3 / 5,
    };
  }

  return {
    rank: safeRank,
    ordinal,
    roleLabel: 'LOSER',
    statusMessage: 'Better luck next time!',
    stars: 1,
    maxStars: 5,
    matchPoints: 0,
    pointsLabel: '+0',
    starRatioLabel: '1/5',
    progressRatio: 1 / 5,
  };
};

export const buildMatchResultSummary = ({
  mode,
  rankingColors,
  resolvePlayerName,
  isComputerPlayer,
}: {
  mode: GameMode;
  rankingColors: PColor[];
  resolvePlayerName: (color: PColor) => string;
  isComputerPlayer: (color: PColor) => boolean;
}): MatchResultSummary => {
  const players: MatchResultPlayerRecord[] = rankingColors.map((color, idx) => {
    const rank = idx + 1;
    const rating = getMatchPerformanceRating(rank);
    return {
      displayName: resolvePlayerName(color),
      color,
      finalRank: rank,
      stars: rating.stars,
      matchPoints: rating.matchPoints,
      isWinner: rank === 1,
      isHuman: !isComputerPlayer(color),
    };
  });

  const winner = players[0];

  return {
    mode,
    playerCount: players.length,
    winnerColor: winner?.color ?? 'red',
    winnerName: winner?.displayName ?? '',
    players,
  };
};
