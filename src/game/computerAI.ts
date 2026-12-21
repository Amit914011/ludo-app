import { isSafeAt, PColor, TokensState, trackIndex } from './gameLogic';

export const aiPick = (
  color: PColor,
  list: number[],
  d: number,
  tokens: TokensState,
  activeColors: PColor[],
): number => {
  let best = list[0];
  let bestScore = -1;
  for (const i of list) {
    const p = tokens[color][i];
    const np = p === 0 ? 1 : p + d;
    let score = p === 0 ? 50 : p;
    if (np <= 51 && !isSafeAt(color, np)) {
      const idx = trackIndex(color, np);
      for (const o of activeColors) {
        if (o === color) continue;
        tokens[o].forEach(q => {
          if (q >= 1 && q <= 51 && trackIndex(o, q) === idx) score += 100;
        });
      }
    }
    if (np === 57) score += 80;
    if (np >= 52 && np < 57) score += 30;
    if (isSafeAt(color, np)) score += 15;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
};
