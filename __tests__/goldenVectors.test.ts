/**
 * @format
 */

import {
  applyMatchMove,
  applyMatchRoll,
  createMatchState,
  getRanking,
  type MatchState,
  type PColor,
  type Phase,
  type TokensState,
} from '../src/game/gameLogic';
import fixtures from './fixtures/classicGoldenVectors.json';

type VectorStep = {
  action: 'roll' | 'move' | 'invalidMove';
  dice?: number;
  tokenIndex?: number;
  expectedPhase?: Phase;
  expectedTurnColor?: PColor;
  expectedSixes?: number;
  expectedValidMoves?: number[];
  expectedTokens?: Partial<TokensState>;
  expectedWinners?: PColor[];
  expectedRanking?: PColor[];
};

type GoldenVector = {
  id: string;
  description: string;
  players: number;
  humanColor: PColor;
  initialTokens: TokensState;
  initialTurnIdx: number;
  steps: VectorStep[];
};

describe(`offline-regression: ${fixtures.rulesetId} golden test vectors`, () => {
  const vectors = fixtures.vectors as GoldenVector[];

  test.each(vectors)('$id — $description', vector => {
    let state: MatchState = {
      ...createMatchState(vector.players, vector.humanColor),
      tokens: {
        red: [...vector.initialTokens.red],
        green: [...vector.initialTokens.green],
        yellow: [...vector.initialTokens.yellow],
        blue: [...vector.initialTokens.blue],
      },
      turnIdx: vector.initialTurnIdx,
    };

    for (const step of vector.steps) {
      if (step.action === 'roll') {
        state = applyMatchRoll(state, step.dice as number);
      } else if (step.action === 'move' || step.action === 'invalidMove') {
        state = applyMatchMove(state, step.tokenIndex as number);
      }

      if (step.expectedPhase !== undefined) {
        expect(state.phase).toBe(step.expectedPhase);
      }
      if (step.expectedTurnColor !== undefined) {
        expect(state.activeColors[state.turnIdx]).toBe(step.expectedTurnColor);
      }
      if (step.expectedSixes !== undefined) {
        expect(state.sixes).toBe(step.expectedSixes);
      }
      if (step.expectedValidMoves !== undefined) {
        expect(state.validMoves).toEqual(step.expectedValidMoves);
      }
      if (step.expectedTokens !== undefined) {
        (Object.keys(step.expectedTokens) as PColor[]).forEach(color => {
          expect(state.tokens[color]).toEqual(step.expectedTokens![color]);
        });
      }
      if (step.expectedWinners !== undefined) {
        expect(state.winners).toEqual(step.expectedWinners);
      }
      if (step.expectedRanking !== undefined) {
        expect(getRanking(state.winners, state.activeColors)).toEqual(
          step.expectedRanking,
        );
      }
    }
  });

  test('rejects invalid dice values and out-of-phase moves deterministically', () => {
    const initial = createMatchState(2, 'red');
    expect(applyMatchRoll(initial, 0)).toBe(initial);
    expect(applyMatchRoll(initial, 7)).toBe(initial);
    expect(applyMatchRoll(initial, 2.5)).toBe(initial);
    expect(applyMatchMove(initial, 0)).toBe(initial);
  });
});
