export type GameMode = 'computer' | 'local';
export type PColor = 'red' | 'green' | 'yellow' | 'blue';
export type TokensState = Record<PColor, number[]>;
export type Phase = 'roll' | 'move' | 'moving' | 'over';

export const ORDER: PColor[] = ['red', 'green', 'yellow', 'blue'];

export const OPPOSITE: Record<PColor, PColor> = {
  red: 'yellow',
  yellow: 'red',
  green: 'blue',
  blue: 'green',
};

// 52 cell clockwise loop of the outer track [row, col]
export const LOOP: [number, number][] = (() => {
  const loop: [number, number][] = [];
  const p = (r: number, c: number) => loop.push([r, c]);
  for (let c = 1; c <= 5; c++) p(6, c);
  for (let r = 5; r >= 0; r--) p(r, 6);
  p(0, 7);
  p(0, 8);
  for (let r = 1; r <= 5; r++) p(r, 8);
  for (let c = 9; c <= 14; c++) p(6, c);
  p(7, 14);
  p(8, 14);
  for (let c = 13; c >= 9; c--) p(8, c);
  for (let r = 9; r <= 14; r++) p(r, 8);
  p(14, 7);
  p(14, 6);
  for (let r = 13; r >= 9; r--) p(r, 6);
  for (let c = 5; c >= 0; c--) p(8, c);
  p(7, 0);
  p(6, 0);
  return loop;
})();

// index in LOOP where each colour enters the board
export const OFFSET: Record<PColor, number> = {
  green: 0,
  yellow: 13,
  blue: 26,
  red: 39,
};

// 5 cell home lane for each colour
export const LANE: Record<PColor, [number, number][]> = {
  green: [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
  ],
  yellow: [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
  ],
  blue: [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
  ],
  red: [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
  ],
};

export const SAFE_IDX = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// token slots inside each home (x, y in board units)
export const HOME_SLOTS: Record<PColor, [number, number][]> = {
  green: [
    [2, 2],
    [4, 2],
    [2, 4],
    [4, 4],
  ],
  yellow: [
    [11, 2],
    [13, 2],
    [11, 4],
    [13, 4],
  ],
  red: [
    [2, 11],
    [4, 11],
    [2, 13],
    [4, 13],
  ],
  blue: [
    [11, 11],
    [13, 11],
    [11, 13],
    [13, 13],
  ],
};

export const HOME_ORIGIN: Record<PColor, [number, number]> = {
  green: [0, 0],
  yellow: [9, 0],
  red: [0, 9],
  blue: [9, 9],
};

// where finished tokens rest inside the centre
export const FINISH: Record<PColor, [number, number]> = {
  green: [6.75, 7.5],
  yellow: [7.5, 6.75],
  blue: [8.25, 7.5],
  red: [7.5, 8.25],
};

/* =====================================================================
   GAME RULES (pure helpers)
   progress: 0 = in yard, 1..51 = on track, 52..56 = home lane, 57 = home
===================================================================== */
export const initTokens = (): TokensState => ({
  red: [0, 0, 0, 0],
  green: [0, 0, 0, 0],
  yellow: [0, 0, 0, 0],
  blue: [0, 0, 0, 0],
});

export const trackIndex = (color: PColor, p: number) =>
  (OFFSET[color] + p - 1) % 52;

export const isSafeAt = (color: PColor, p: number) =>
  p >= 1 && p <= 51 && SAFE_IDX.has(trackIndex(color, p));

export const cellOf = (color: PColor, p: number): [number, number] | null => {
  if (p <= 0) return null;
  if (p <= 51) return LOOP[trackIndex(color, p)];
  if (p <= 56) return LANE[color][p - 52];
  return [7, 7];
};

export const getValid = (
  color: PColor,
  d: number,
  toks: TokensState,
): number[] => {
  const out: number[] = [];
  toks[color].forEach((p, i) => {
    if (p === 0 ? d === 6 : p + d <= 57) out.push(i);
  });
  return out;
};

export const tokenXY = (
  color: PColor,
  i: number,
  p: number,
): [number, number] => {
  if (p === 0) return HOME_SLOTS[color][i];
  if (p === 57) {
    const [bx, by] = FINISH[color];
    const off = (i - 1.5) * 0.22;
    return color === 'green' || color === 'blue'
      ? [bx, by + off]
      : [bx + off, by];
  }
  const [r, c] = cellOf(color, p) as [number, number];
  return [c + 0.5, r + 0.5];
};

export const getActiveColors = (
  players: number,
  humanColor: PColor,
): PColor[] => {
  const n = Math.max(2, Math.min(players, 4));
  if (n === 2) {
    return ORDER.filter(c => c === humanColor || c === OPPOSITE[humanColor]);
  }
  const h = ORDER.indexOf(humanColor);
  const picked = [0, 1, 2, 3].map(k => ORDER[(h + k) % 4]).slice(0, n);
  return ORDER.filter(c => picked.includes(c));
};

export const getRotatedColors = (
  humanColor: PColor,
  activeColors: PColor[],
): PColor[] => {
  const h = ORDER.indexOf(humanColor);
  return [0, 1, 2, 3]
    .map(k => ORDER[(h + k) % 4])
    .filter(c => activeColors.includes(c));
};

export const getPlayerName = (
  color: PColor,
  mode: GameMode,
  humanColor: PColor,
  rotated: PColor[],
): string =>
  mode === 'computer'
    ? color === humanColor
      ? 'You'
      : `Computer ${rotated.indexOf(color) + 1}`
    : `Player ${rotated.indexOf(color) + 1}`;

export const resolveCapture = (
  toks: TokensState,
  color: PColor,
  np: number,
  activeColors: PColor[],
): { tokens: TokensState; captured: boolean } => {
  let captured = false;
  if (np < 1 || np > 51 || isSafeAt(color, np)) {
    return { tokens: toks, captured };
  }
  const idx = trackIndex(color, np);
  const after: TokensState = { ...toks };
  for (const o of activeColors) {
    if (o === color) continue;
    after[o] = toks[o].map(q => {
      if (q >= 1 && q <= 51 && trackIndex(o, q) === idx) {
        captured = true;
        return 0;
      }
      return q;
    });
  }
  return { tokens: captured ? after : toks, captured };
};

export const hasExtraTurn = (
  finished: boolean,
  dice: number,
  captured: boolean,
  reachedHome: boolean,
): boolean => !finished && (dice === 6 || captured || reachedHome);

export const didTokenJustFinish = (
  prevProgress: number,
  nextProgress: number,
): boolean => prevProgress < 57 && nextProgress === 57;

export const getMoveSteps = (cur: number, dice: number): number[] => {
  if (cur === 0) {
    return dice === 6 ? [1] : [];
  }
  if (dice <= 0 || cur + dice > 57) {
    return [];
  }
  return Array.from({ length: dice }, (_, idx) => cur + idx + 1);
};

export const getRanking = (
  winners: PColor[],
  activeColors: PColor[],
): PColor[] => [...winners, ...activeColors.filter(c => !winners.includes(c))];

export const isGameOver = (winners: PColor[], playerCount: number): boolean =>
  winners.length >= Math.max(1, playerCount - 1);

export const recordFinishedPlayer = (
  winners: PColor[],
  color: PColor,
): PColor[] => (winners.includes(color) ? winners : [...winners, color]);

export const getNextTurnIndex = (
  turnIdx: number,
  activeColors: PColor[],
  done: PColor[],
): number => {
  const n = activeColors.length;
  let idx = turnIdx;
  for (let k = 0; k < n; k++) {
    idx = (idx + 1) % n;
    if (!done.includes(activeColors[idx])) break;
  }
  return idx;
};

export type MatchState = {
  activeColors: PColor[];
  tokens: TokensState;
  turnIdx: number;
  phase: Phase;
  dice: number | null;
  validMoves: number[];
  sixes: number;
  winners: PColor[];
};

export const createMatchState = (
  players: number,
  humanColor: PColor,
): MatchState => {
  const activeColors = getActiveColors(players, humanColor);
  const startIdx = Math.max(0, activeColors.indexOf(humanColor));
  return {
    activeColors,
    tokens: initTokens(),
    turnIdx: startIdx,
    phase: 'roll',
    dice: null,
    validMoves: [],
    sixes: 0,
    winners: [],
  };
};

export const applyMatchRoll = (state: MatchState, dice: number): MatchState => {
  if (
    state.phase !== 'roll' ||
    !Number.isInteger(dice) ||
    dice < 1 ||
    dice > 6
  ) {
    return state;
  }

  const currentColor = state.activeColors[state.turnIdx];
  if (!currentColor || state.winners.includes(currentColor)) {
    return state;
  }

  const streak = dice === 6 ? state.sixes + 1 : 0;
  if (streak >= 3) {
    return {
      ...state,
      turnIdx: getNextTurnIndex(
        state.turnIdx,
        state.activeColors,
        state.winners,
      ),
      phase: 'roll',
      dice: null,
      validMoves: [],
      sixes: 0,
    };
  }

  const validMoves = getValid(currentColor, dice, state.tokens);
  if (validMoves.length === 0) {
    return {
      ...state,
      turnIdx: getNextTurnIndex(
        state.turnIdx,
        state.activeColors,
        state.winners,
      ),
      phase: 'roll',
      dice: null,
      validMoves: [],
      sixes: 0,
    };
  }

  return {
    ...state,
    phase: 'move',
    dice,
    validMoves,
    sixes: streak,
  };
};

export const applyMatchMove = (
  state: MatchState,
  tokenIndex: number,
): MatchState => {
  if (state.phase !== 'move' || state.dice == null) {
    return state;
  }

  const currentColor = state.activeColors[state.turnIdx];
  if (
    !currentColor ||
    state.winners.includes(currentColor) ||
    !state.validMoves.includes(tokenIndex)
  ) {
    return state;
  }

  const cur = state.tokens[currentColor][tokenIndex];
  const steps = getMoveSteps(cur, state.dice);
  if (steps.length === 0) {
    return state;
  }

  const np = steps[steps.length - 1];
  let nextTokens: TokensState = {
    red: [...state.tokens.red],
    green: [...state.tokens.green],
    yellow: [...state.tokens.yellow],
    blue: [...state.tokens.blue],
    [currentColor]: state.tokens[currentColor].map((p, k) =>
      k === tokenIndex ? np : p,
    ),
  };

  const captureResult = resolveCapture(
    nextTokens,
    currentColor,
    np,
    state.activeColors,
  );
  nextTokens = captureResult.tokens;

  const finished = nextTokens[currentColor].every(p => p === 57);
  const nextWinners = finished
    ? recordFinishedPlayer(state.winners, currentColor)
    : state.winners;

  if (isGameOver(nextWinners, state.activeColors.length)) {
    return {
      ...state,
      tokens: nextTokens,
      phase: 'over',
      dice: null,
      validMoves: [],
      winners: nextWinners,
    };
  }

  const extra = hasExtraTurn(
    finished,
    state.dice,
    captureResult.captured,
    np === 57,
  );

  if (extra) {
    return {
      ...state,
      tokens: nextTokens,
      phase: 'roll',
      dice: null,
      validMoves: [],
      winners: nextWinners,
    };
  }

  return {
    ...state,
    tokens: nextTokens,
    turnIdx: getNextTurnIndex(
      state.turnIdx,
      state.activeColors,
      nextWinners,
    ),
    phase: 'roll',
    dice: null,
    validMoves: [],
    sixes: 0,
    winners: nextWinners,
  };
};
