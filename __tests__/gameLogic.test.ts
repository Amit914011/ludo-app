/**
 * @format
 */

import {
  cellOf,
  didTokenJustFinish,
  FINISH,
  getActiveColors,
  getMoveSteps,
  getNextTurnIndex,
  getPlayerName,
  getRanking,
  getRotatedColors,
  getValid,
  hasExtraTurn,
  HOME_SLOTS,
  initTokens,
  isGameOver,
  isSafeAt,
  LANE,
  LOOP,
  OFFSET,
  ORDER,
  PColor,
  recordFinishedPlayer,
  resolveCapture,
  TokensState,
  tokenXY,
  trackIndex,
} from '../src/game/gameLogic';

describe('gameLogic — token setup and valid moves', () => {
  test('initTokens initializes all 4 colors with 4 tokens at 0', () => {
    const a = initTokens();
    const b = initTokens();

    expect(a).toEqual({
      red: [0, 0, 0, 0],
      green: [0, 0, 0, 0],
      yellow: [0, 0, 0, 0],
      blue: [0, 0, 0, 0],
    });
    expect(a).not.toBe(b);
  });

  test('yard token (0) can move only on a 6', () => {
    const toks = initTokens();

    for (const d of [1, 2, 3, 4, 5]) {
      expect(getValid('green', d, toks)).toEqual([]);
    }
    expect(getValid('green', 6, toks)).toEqual([0, 1, 2, 3]);
  });

  test('exact finish (57) is valid, overshoot is rejected, finished (57) cannot move', () => {
    const toks: TokensState = {
      red: [55, 56, 57, 0],
      green: [0, 0, 0, 0],
      yellow: [0, 0, 0, 0],
      blue: [0, 0, 0, 0],
    };

    expect(getValid('red', 1, toks)).toEqual([0, 1]);
    expect(getValid('red', 2, toks)).toEqual([0]);
    expect(getValid('red', 3, toks)).toEqual([]);
    expect(getValid('red', 6, toks)).toEqual([3]);
  });
});

describe('gameLogic — track, safe cells, and board coordinates', () => {
  test('LOOP has 52 outer cells and trackIndex starts at each color OFFSET', () => {
    expect(LOOP).toHaveLength(52);
    expect(trackIndex('green', 1)).toBe(OFFSET.green);
    expect(trackIndex('yellow', 1)).toBe(OFFSET.yellow);
    expect(trackIndex('blue', 1)).toBe(OFFSET.blue);
    expect(trackIndex('red', 1)).toBe(OFFSET.red);
  });

  test('trackIndex wraps around the 52-cell track', () => {
    // red offset is 39; p=13 -> 51, p=14 -> 0
    expect(trackIndex('red', 13)).toBe(51);
    expect(trackIndex('red', 14)).toBe(0);
    // green offset is 0; p=51 -> 50 (last outer cell before home lane)
    expect(trackIndex('green', 51)).toBe(50);
  });

  test('isSafeAt detects safe and unsafe positions accurately', () => {
    // Yard and home lane / finish are not outer safe squares
    expect(isSafeAt('green', 0)).toBe(false);
    expect(isSafeAt('green', 52)).toBe(false);
    expect(isSafeAt('green', 57)).toBe(false);

    // Start square (p=1) and star square (p=9 -> trackIndex 8) are safe for green
    expect(isSafeAt('green', 1)).toBe(true);
    expect(isSafeAt('green', 9)).toBe(true);
    expect(isSafeAt('green', 2)).toBe(false);
    expect(isSafeAt('red', 1)).toBe(true);
    expect(isSafeAt('red', 2)).toBe(false);
  });

  test('cellOf and tokenXY return expected yard, track, home-lane, and finish coordinates', () => {
    expect(cellOf('green', 0)).toBeNull();
    expect(cellOf('green', 1)).toEqual(LOOP[0]);
    expect(cellOf('green', 52)).toEqual(LANE.green[0]);
    expect(cellOf('green', 56)).toEqual(LANE.green[4]);
    expect(cellOf('green', 57)).toEqual([7, 7]);

    expect(tokenXY('red', 2, 0)).toEqual(HOME_SLOTS.red[2]);
    const [r, c] = LANE.yellow[0];
    expect(tokenXY('yellow', 0, 52)).toEqual([c + 0.5, r + 0.5]);

    const [fx, fy] = FINISH.green;
    expect(tokenXY('green', 0, 57)).toEqual([fx, fy + (0 - 1.5) * 0.22]);
    const [rx, ry] = FINISH.red;
    expect(tokenXY('red', 3, 57)).toEqual([rx + (3 - 1.5) * 0.22, ry]);
  });
});

describe('gameLogic — players, captures, turns, and win conditions', () => {
  test('getActiveColors and getRotatedColors support 2-player and 4-player modes', () => {
    expect(getActiveColors(2, 'green')).toEqual(['green', 'blue']);
    expect(getActiveColors(2, 'red')).toEqual(['red', 'yellow']);
    expect(getActiveColors(4, 'yellow')).toEqual(ORDER);
    expect(getActiveColors(1, 'blue')).toEqual(['green', 'blue']);

    expect(getRotatedColors('yellow', ORDER)).toEqual([
      'yellow',
      'blue',
      'red',
      'green',
    ]);
  });

  test('getPlayerName formats computer and local player labels', () => {
    const rotated = getRotatedColors('green', ORDER);
    expect(getPlayerName('green', 'computer', 'green', rotated)).toBe('You');
    expect(getPlayerName('yellow', 'computer', 'green', rotated)).toBe(
      'Computer 2',
    );
    expect(getPlayerName('green', 'local', 'green', rotated)).toBe('Player 1');
    expect(getPlayerName('blue', 'local', 'green', rotated)).toBe('Player 3');
  });

  test('resolveCapture captures opponent tokens on unsafe cells and skips safe cells', () => {
    // green p=15 -> trackIndex 14; yellow offset 13 -> yellow p=2 -> trackIndex 14 (unsafe)
    const toks: TokensState = {
      red: [0, 0, 0, 0],
      green: [15, 0, 0, 0],
      yellow: [2, 2, 0, 0],
      blue: [0, 0, 0, 0],
    };

    const res = resolveCapture(toks, 'green', 15, ORDER);
    expect(res.captured).toBe(true);
    expect(res.tokens.yellow).toEqual([0, 0, 0, 0]);
    expect(toks.yellow).toEqual([2, 2, 0, 0]); // input not mutated

    // Safe cell (green p=14 -> trackIndex 13, yellow start square)
    const safeToks: TokensState = {
      red: [0, 0, 0, 0],
      green: [14, 0, 0, 0],
      yellow: [1, 0, 0, 0],
      blue: [0, 0, 0, 0],
    };
    const safeRes = resolveCapture(safeToks, 'green', 14, ORDER);
    expect(safeRes.captured).toBe(false);
    expect(safeRes.tokens.yellow).toEqual([1, 0, 0, 0]);
  });

  test('hasExtraTurn, isGameOver, getRanking, and getNextTurnIndex follow game rules', () => {
    expect(hasExtraTurn(false, 6, false, false)).toBe(true);
    expect(hasExtraTurn(false, 3, true, false)).toBe(true);
    expect(hasExtraTurn(false, 2, false, true)).toBe(true);
    expect(hasExtraTurn(false, 4, false, false)).toBe(false);
    expect(hasExtraTurn(true, 6, true, true)).toBe(false);

    expect(isGameOver([], 2)).toBe(false);
    expect(isGameOver(['green'], 2)).toBe(true);
    expect(isGameOver(['green', 'yellow'], 4)).toBe(false);
    expect(isGameOver(['green', 'yellow', 'blue'], 4)).toBe(true);

    expect(getRanking(['yellow', 'red'], ORDER)).toEqual([
      'yellow',
      'red',
      'green',
      'blue',
    ]);

    expect(getNextTurnIndex(0, ORDER, ['green'])).toBe(2);
    expect(getNextTurnIndex(3, ORDER, ['red'])).toBe(1);
  });

  test('recordFinishedPlayer maintains sequential finishing order and prevents duplicates', () => {
    let winners: PColor[] = [];
    expect(isGameOver(winners, 4)).toBe(false);

    // 1st player finishes (Blue)
    winners = recordFinishedPlayer(winners, 'blue');
    expect(winners).toEqual(['blue']);
    expect(isGameOver(winners, 4)).toBe(false);

    // Duplicate finish event for Blue is ignored
    winners = recordFinishedPlayer(winners, 'blue');
    expect(winners).toEqual(['blue']);
    expect(isGameOver(winners, 4)).toBe(false);

    // 2nd player finishes (Green)
    winners = recordFinishedPlayer(winners, 'green');
    expect(winners).toEqual(['blue', 'green']);
    expect(isGameOver(winners, 4)).toBe(false);

    // 3rd player finishes (Red) -> 4P match ends
    winners = recordFinishedPlayer(winners, 'red');
    expect(winners).toEqual(['blue', 'green', 'red']);
    expect(isGameOver(winners, 4)).toBe(true);

    // Final ranking preserves exact finishing order + remaining 4th player
    expect(getRanking(winners, ORDER)).toEqual(['blue', 'green', 'red', 'yellow']);

    // Turn scheduler skips finished players and lands on the only active player (yellow, index 2)
    expect(getNextTurnIndex(0, ORDER, ['blue', 'green', 'red'])).toBe(2);
    expect(getNextTurnIndex(1, ORDER, ['blue', 'green', 'red'])).toBe(2);
  });

  test('supports 3-player sequential finishing and match completion after 2nd finisher', () => {
    const threePlayers = getActiveColors(3, 'green');
    expect(threePlayers).toHaveLength(3);

    let winners: PColor[] = [];
    winners = recordFinishedPlayer(winners, threePlayers[0]);
    expect(isGameOver(winners, threePlayers.length)).toBe(false);

    winners = recordFinishedPlayer(winners, threePlayers[1]);
    expect(isGameOver(winners, threePlayers.length)).toBe(true);
    expect(getRanking(winners, threePlayers)).toEqual([
      threePlayers[0],
      threePlayers[1],
      threePlayers[2],
    ]);
  });

  test('didTokenJustFinish triggers only on genuine arrival at 57', () => {
    expect(didTokenJustFinish(0, 1)).toBe(false); // yard exit
    expect(didTokenJustFinish(10, 14)).toBe(false); // outer track move
    expect(didTokenJustFinish(51, 53)).toBe(false); // home lane entry
    expect(didTokenJustFinish(55, 57)).toBe(true); // exact finish
    expect(didTokenJustFinish(56, 57)).toBe(true); // exact finish by 1
    expect(didTokenJustFinish(57, 57)).toBe(false); // already finished
  });

  test('getMoveSteps builds sequential cell-by-cell paths and rejects invalid moves', () => {
    expect(getMoveSteps(0, 6)).toEqual([1]); // yard exit on 6
    expect(getMoveSteps(0, 4)).toEqual([]); // yard exit requires 6
    expect(getMoveSteps(10, 4)).toEqual([11, 12, 13, 14]); // 4-cell move
    expect(getMoveSteps(48, 6)).toEqual([49, 50, 51, 52, 53, 54]); // crosses into home lane
    expect(getMoveSteps(55, 4)).toEqual([]); // overshoot rejected
    expect(getMoveSteps(10, 0)).toEqual([]); // invalid non-positive dice
  });
});
