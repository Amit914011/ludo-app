/**
 * @format
 */

import * as Keychain from 'react-native-keychain';
import {
  buildMatchResultSummary,
  getMatchPerformanceRating,
} from '../src/game/matchResults';
import { PColor } from '../src/game/gameLogic';

describe('matchResults — scoring and online boundary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('maps all supported finishing ranks to exact stars, points, and labels', () => {
    expect(getMatchPerformanceRating(1)).toEqual({
      rank: 1,
      ordinal: '1st',
      roleLabel: 'WINNER',
      stars: 5,
      maxStars: 5,
      matchPoints: 100,
      pointsLabel: '+100',
      starRatioLabel: '5/5',
      progressRatio: 1,
    });

    expect(getMatchPerformanceRating(2)).toEqual({
      rank: 2,
      ordinal: '2nd',
      roleLabel: 'RUNNER-UP',
      stars: 4,
      maxStars: 5,
      matchPoints: 60,
      pointsLabel: '+60',
      starRatioLabel: '4/5',
      progressRatio: 0.8,
    });

    expect(getMatchPerformanceRating(3)).toEqual({
      rank: 3,
      ordinal: '3rd',
      roleLabel: 'THIRD PLACE',
      stars: 3,
      maxStars: 5,
      matchPoints: 30,
      pointsLabel: '+30',
      starRatioLabel: '3/5',
      progressRatio: 0.6,
    });

    expect(getMatchPerformanceRating(4)).toEqual({
      rank: 4,
      ordinal: '4th',
      roleLabel: 'LOSER',
      statusMessage: 'Better luck next time!',
      stars: 1,
      maxStars: 5,
      matchPoints: 0,
      pointsLabel: '+0',
      starRatioLabel: '1/5',
      progressRatio: 0.2,
    });
  });

  test.each<PColor>(['red', 'green', 'yellow', 'blue'])(
    'allows %s to win and preserves finishing order without persistent writes',
    winnerColor => {
      const others = (['red', 'green', 'yellow', 'blue'] as PColor[]).filter(
        c => c !== winnerColor,
      );
      const rankingColors = [winnerColor, ...others];

      const summary = buildMatchResultSummary({
        mode: 'local',
        rankingColors,
        resolvePlayerName: c => `Player ${c}`,
        isComputerPlayer: () => false,
      });

      expect(summary.winnerColor).toBe(winnerColor);
      expect(summary.winnerName).toBe(`Player ${winnerColor}`);
      expect(summary.playerCount).toBe(4);
      expect(summary.players.map(p => p.color)).toEqual(rankingColors);
      expect(summary.players.map(p => p.stars)).toEqual([5, 4, 3, 1]);
      expect(summary.players.map(p => p.matchPoints)).toEqual([100, 60, 30, 0]);

      // Must never write ratings to Keychain
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(Keychain.resetGenericPassword).not.toHaveBeenCalled();
    },
  );

  test('supports 2-player and 3-player counts accurately', () => {
    const twoPlayer = buildMatchResultSummary({
      mode: 'computer',
      rankingColors: ['blue', 'green'],
      resolvePlayerName: c => (c === 'blue' ? 'You' : 'Computer 2'),
      isComputerPlayer: c => c !== 'blue',
    });

    expect(twoPlayer.playerCount).toBe(2);
    expect(twoPlayer.players.map(p => p.finalRank)).toEqual([1, 2]);
    expect(twoPlayer.players[0].isHuman).toBe(true);
    expect(twoPlayer.players[1].isHuman).toBe(false);

    const threePlayer = buildMatchResultSummary({
      mode: 'local',
      rankingColors: ['red', 'blue', 'green'],
      resolvePlayerName: c => `${c} Player`,
      isComputerPlayer: () => false,
    });

    expect(threePlayer.playerCount).toBe(3);
  });
});
