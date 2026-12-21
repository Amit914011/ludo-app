/**
 * @format
 */

import { aiPick } from '../src/game/computerAI';
import { initTokens, ORDER, TokensState } from '../src/game/gameLogic';

describe('computerAI — aiPick', () => {
  test('returns undefined when legal-move list is empty', () => {
    const toks = initTokens();
    expect(aiPick('green', [], 6, toks, ORDER)).toBeUndefined();
  });

  test('prefers yard-token entry on 6 over advancing an early outer-track token', () => {
    // token 0 at p=10 -> np=16 (unsafe, score = 10)
    // token 1 at p=0  -> np=1  (safe start square, score = 50 + 15 = 65)
    const toks: TokensState = {
      red: [0, 0, 0, 0],
      green: [10, 0, 0, 0],
      yellow: [0, 0, 0, 0],
      blue: [0, 0, 0, 0],
    };

    expect(aiPick('green', [0, 1], 6, toks, ORDER)).toBe(1);
  });

  test('prefers capturing an opponent on an unsafe square', () => {
    // green token 0 at p=12 -> +3 -> np=15 (trackIndex 14, unsafe)
    // yellow token 0 at p=2 -> trackIndex 14 -> +100 capture bonus => score = 12 + 100 = 112
    // green token 1 at p=50 -> +3 -> np=53 (home lane) => score = 50 + 30 = 80
    const toks: TokensState = {
      red: [0, 0, 0, 0],
      green: [12, 50, 0, 0],
      yellow: [2, 0, 0, 0],
      blue: [0, 0, 0, 0],
    };

    expect(aiPick('green', [0, 1], 3, toks, ORDER)).toBe(0);
  });

  test('does not award capture bonus when opponent is on a safe square', () => {
    // green token 0 at p=12 -> +2 -> np=14 (trackIndex 13, yellow start = SAFE)
    // Even though yellow is at p=1 (trackIndex 13), no +100 capture bonus; score = 12 + 15 = 27
    // green token 1 at p=40 -> +2 -> np=42 (unsafe, no capture), score = 40
    const toks: TokensState = {
      red: [0, 0, 0, 0],
      green: [12, 40, 0, 0],
      yellow: [1, 0, 0, 0],
      blue: [0, 0, 0, 0],
    };

    expect(aiPick('green', [0, 1], 2, toks, ORDER)).toBe(1);
  });

  test('prefers finishing a token (np === 57) over advancing in the home lane', () => {
    // green token 0 at p=52 -> +2 -> np=54 (home lane): score = 52 + 30 = 82
    // green token 1 at p=55 -> +2 -> np=57 (finish): score = 55 + 80 = 135
    const toks: TokensState = {
      red: [0, 0, 0, 0],
      green: [52, 55, 0, 0],
      yellow: [0, 0, 0, 0],
      blue: [0, 0, 0, 0],
    };

    expect(aiPick('green', [0, 1], 2, toks, ORDER)).toBe(1);
  });

  test('prefers entering the home lane over a regular outer-track advance', () => {
    // green token 0 at p=51 -> +2 -> np=53 (home lane): score = 51 + 30 = 81
    // green token 1 at p=48 -> +2 -> np=50 (unsafe outer): score = 48
    const toks: TokensState = {
      red: [0, 0, 0, 0],
      green: [51, 48, 0, 0],
      yellow: [0, 0, 0, 0],
      blue: [0, 0, 0, 0],
    };

    expect(aiPick('green', [1, 0], 2, toks, ORDER)).toBe(0);
  });

  test('ranks competing legal moves according to existing heuristic weights', () => {
    // d = 1:
    // token 0 at p=56 -> np=57 (finish): score = 56 + 80 = 136
    // token 1 at p=39 -> np=40 (trackIndex 39 = SAFE red start, no capture): score = 39 + 15 = 54
    // token 2 at p=45 -> np=46 (trackIndex 45, unsafe, captures blue at p=20): score = 45 + 100 = 145
    const toks: TokensState = {
      red: [0, 0, 0, 0],
      green: [56, 39, 45, 0],
      yellow: [0, 0, 0, 0],
      blue: [20, 0, 0, 0], // blue offset 26 + 20 - 1 = 45
    };

    expect(aiPick('green', [0, 1, 2], 1, toks, ORDER)).toBe(2);
  });

  test('breaks equal-score ties by selecting the first token in the legal-move list', () => {
    const toks = initTokens();
    // All 4 yard tokens score 50 + 15 = 65 on d=6; first in list wins
    expect(aiPick('green', [2, 3, 0, 1], 6, toks, ORDER)).toBe(2);
    expect(aiPick('green', [0, 1, 2, 3], 6, toks, ORDER)).toBe(0);
  });
});
