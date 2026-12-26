import type {
  MatchDiceRolledEvent,
  MatchStateSnapshot,
  MatchTokenMovedEvent,
  RoomColor,
} from '../services/realtimeClient';

const VALID_COLORS = new Set<RoomColor>(['red', 'green', 'yellow', 'blue']);
const VALID_PHASES = new Set(['roll', 'move', 'over']);

export function isValidMatchSnapshot(raw: unknown): raw is MatchStateSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Partial<MatchStateSnapshot>;
  if (!Array.isArray(s.activeColors) || s.activeColors.length < 2) return false;
  if (!s.activeColors.every(c => VALID_COLORS.has(c))) return false;
  if (!s.tokens || typeof s.tokens !== 'object') return false;
  if (!Number.isInteger(s.turnIdx) || (s.turnIdx as number) < 0) return false;
  if (!s.phase || !VALID_PHASES.has(s.phase)) return false;
  if (!Array.isArray(s.validMoves)) return false;
  return true;
}

export function normalizeDiceEvent(
  raw: unknown,
): { ok: true; evt: MatchDiceRolledEvent } | { ok: false } {
  if (!raw || typeof raw !== 'object') return { ok: false };
  const e = raw as Partial<MatchDiceRolledEvent>;
  if (
    typeof e.matchId !== 'string' ||
    !Number.isInteger(e.seq) ||
    !e.color ||
    !VALID_COLORS.has(e.color) ||
    !Number.isInteger(e.value)
  ) {
    return { ok: false };
  }
  if (e.state !== undefined && !isValidMatchSnapshot(e.state)) {
    return { ok: false };
  }
  return {
    ok: true,
    evt: {
      ...(e as MatchDiceRolledEvent),
      legalMoves: Array.isArray(e.legalMoves) ? e.legalMoves : [],
    },
  };
}

export function normalizeMoveEvent(
  raw: unknown,
): { ok: true; evt: MatchTokenMovedEvent } | { ok: false } {
  if (!raw || typeof raw !== 'object') return { ok: false };
  const e = raw as Partial<MatchTokenMovedEvent>;
  if (
    typeof e.matchId !== 'string' ||
    !Number.isInteger(e.seq) ||
    !e.color ||
    !VALID_COLORS.has(e.color) ||
    !Number.isInteger(e.tokenIndex)
  ) {
    return { ok: false };
  }
  if (e.state !== undefined && !isValidMatchSnapshot(e.state)) {
    return { ok: false };
  }
  return {
    ok: true,
    evt: {
      ...(e as MatchTokenMovedEvent),
      steps: Array.isArray(e.steps) ? e.steps : [],
      captured: Array.isArray(e.captured) ? e.captured : [],
    },
  };
}
