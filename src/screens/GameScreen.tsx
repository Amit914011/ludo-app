import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as RN from 'react-native';
import {
  Alert,
  Animated,
  BackHandler,
  Easing,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaInsetsContext, SafeAreaView } from 'react-native-safe-area-context';
const FallbackInsetsContext = createContext<{ top?: number; bottom?: number; left?: number; right?: number } | null>(null);
import { FONTS } from '../theme/typography';
import { useSettings } from '../services/settingsStorage';
import {
  playDiceRollSound,
  playGameplaySfx,
  stopDiceRollSound,
  stopGameplaySfx,
} from '../utils/soundEffects';
import BoardFinishCelebration, {
  type BoardFinishEvent,
} from '../components/BoardFinishCelebration';
import TokenFinishBurst, {
  type TokenFinishEvent,
} from '../components/TokenFinishBurst';
import ExitConfirmationModal from '../components/ExitConfirmationModal';
import { DEFAULT_DICE_FACE } from '../components/Dice';
import {
  OFFLINE_DICE_LAND_MS,
  OFFLINE_DICE_SPIN_MS,
} from '../components/OfflineDice';
import LudoBoard from '../components/LudoBoard';
import PlayerPanel from '../components/PlayerPanel';
import BoardToken, {
  type TokenAnim,
  TokenSelectionRing,
} from '../components/Token';
import { aiPick } from '../game/computerAI';
import {
  didTokenJustFinish,
  GameMode,
  getActiveColors,
  getMoveSteps,
  getNextTurnIndex,
  getPlayerName,
  getRanking,
  getRotatedColors,
  getValid,
  hasExtraTurn,
  HOME_ORIGIN,
  initTokens,
  isGameOver,
  isSafeAt,
  PColor,
  Phase,
  recordFinishedPlayer,
  resolveCapture,
  tokenXY,
  TokensState,
} from '../game/gameLogic';
import { GOLD } from '../game/ludoTheme';
import { useReducedMotion } from '../components/HomeAnimations';
import WinnerScreen from './WinnerScreen';
import Svg, { Path } from 'react-native-svg';

const BACKGROUND = require('../assets/background.png');

// batch several setState calls into one render (less lag)
const batch: (fn: () => void) => void =
  (RN as any).unstable_batchedUpdates ?? ((fn: () => void) => fn());

/* =====================================================================
   TYPES
===================================================================== */
type Props = {
  mode: GameMode;
  players: number;
  humanColor?: PColor; // colour chosen on the selection screen
  onBack: () => void;
  onHome?: () => void;
  // Optional: get the dice value from your server (anti-cheat).
  // If not given, a local random number is used (offline mode).
  fetchDice?: () => Promise<number>;
};

/* =====================================================================
   BOARD DATA
===================================================================== */
// timings (ms)
const SETTLE_WAIT = 800; // Wait after landing before the next action
const STEP_MS = 200; // smooth per-cell hop duration (180-230ms)
const EXIT_MS = 360; // smooth yard-exit arc duration

const wait = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

/* =====================================================================
   SCREEN
===================================================================== */

const BackIcon = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Path
      d="M30 40 L12 58 L30 76 M12 58 L66 58 C84 58 90 44 82 32 C76 24 66 22 56 22 L40 22"
      stroke="#FFC21A"
      strokeWidth="11"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

export default function GameScreen({
  mode,
  players,
  humanColor = 'red',
  onBack,
  onHome,
  fetchDice,
}: Props) {
  const { width, height } = useWindowDimensions();
  const rawInsets = useContext(SafeAreaInsetsContext ?? FallbackInsetsContext);
  const { settings } = useSettings();
  const insets = {
    top: rawInsets?.top ?? 0,
    bottom: rawInsets?.bottom ?? 0,
    left: rawInsets?.left ?? 0,
    right: rawInsets?.right ?? 0,
  };
  const availW = Math.max(240, width - insets.left - insets.right);
  const availH = Math.max(300, height - insets.top - insets.bottom);
  const isLandscape = availW > availH;
  const boardSize = isLandscape
    ? Math.max(200, Math.min(availH - 16, availW * 0.54))
    : Math.max(200, Math.min(availW - 16, availH - 220));
  const u = boardSize / 15;

  /* ---------- players in this match ---------- */
  const activeColors = useMemo<PColor[]>(
    () => getActiveColors(players, humanColor),
    [players, humanColor],
  );

  const n = activeColors.length;
  const startIdx = Math.max(0, activeColors.indexOf(humanColor));

  const rotated = useMemo<PColor[]>(
    () => getRotatedColors(humanColor, activeColors),
    [humanColor, activeColors],
  );

  /* ---------- state ---------- */
  const [tokens, setTokens] = useState<TokensState>(initTokens);
  const [turnIdx, setTurnIdx] = useState(startIdx);
  const [phase, setPhase] = useState<Phase>('roll');
  const [dice, setDice] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false); // dice is tumbling
  const [busy, setBusy] = useState(false); // roll in progress (tumble + settle)
  const [valid, setValid] = useState<number[]>([]);
  const [lastDice, setLastDice] = useState<Partial<Record<PColor, number>>>({});
  const [winners, setWinners] = useState<PColor[]>([]);
  const [sixes, setSixes] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [finishToast, setFinishToast] = useState<BoardFinishEvent | null>(
    null,
  );
  const [tokenBurstQueue, setTokenBurstQueue] = useState<TokenFinishEvent[]>(
    [],
  );

  const mounted = useRef(true);
  const rollLock = useRef(false);
  const moveLock = useRef(false);
  const moveEpochRef = useRef(0);
  const activeStepAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const movingKey = useRef<string | null>(null);
  const anims = useRef<Record<string, TokenAnim>>({});
  const tokenBurstIdRef = useRef(0);
  const stepSoundTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearStepSoundTimers = useCallback(() => {
    stepSoundTimersRef.current.forEach(t => clearTimeout(t));
    stepSoundTimersRef.current = [];
  }, []);
  const diceSoundStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const stopAllTokenAnimations = useCallback(() => {
    moveEpochRef.current += 1;
    clearStepSoundTimers();
    activeStepAnimRef.current?.stop();
    activeStepAnimRef.current = null;
    Object.values(anims.current).forEach(a => {
      a.x.stopAnimation();
      a.y.stopAnimation();
      a.hop.stopAnimation();
      a.hop.setValue(0);
    });
  }, [clearStepSoundTimers]);

  const clearTokenBursts = useCallback(() => {
    setTokenBurstQueue([]);
  }, []);

  const shiftTokenBurst = useCallback(() => {
    setTokenBurstQueue(q => q.slice(1));
  }, []);

  const enqueueTokenBurst = useCallback(
    (color: PColor, tokenIndex: number) => {
      const id = ++tokenBurstIdRef.current;
      setTokenBurstQueue(q => [...q, { id, color, tokenIndex }]);
    },
    [],
  );

  const clearFinishToast = useCallback(() => {
    setFinishToast(null);
  }, []);

  const showFinishAnnouncement = useCallback(
    (color: PColor, rank: number, name: string) => {
      setFinishToast({ color, rank, name });
    },
    [],
  );

  const requestLeaveMatch = useCallback(() => {
    playGameplaySfx('ui', settings.soundEnabled);
    if (phase === 'over') {
      stopGameplaySfx();
      onBack();
      return;
    }
    setShowExitConfirm(true);
  }, [phase, onBack, settings.soundEnabled]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (showExitConfirm) {
          setShowExitConfirm(false);
          return true;
        }
        if (phase === 'over') {
          onBack();
          return true;
        }
        setShowExitConfirm(true);
        return true;
      },
    );

    return () => subscription.remove();
  }, [phase, showExitConfirm, onBack]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (diceSoundStopTimerRef.current) {
        clearTimeout(diceSoundStopTimerRef.current);
        diceSoundStopTimerRef.current = null;
      }
      stopDiceRollSound();
      stopGameplaySfx();
      stopAllTokenAnimations();
    };
  }, [stopAllTokenAnimations]);

  const reducedMotion = useReducedMotion();
  const centerEmblemAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      centerEmblemAnim.setValue(1);
      return;
    }

    centerEmblemAnim.setValue(0);
    const anim = Animated.timing(centerEmblemAnim, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.back(1.2)),
      useNativeDriver: true,
    });
    anim.start();

    return () => anim.stop();
  }, [reducedMotion, centerEmblemAnim]);

  /* ---------- looping animations (all native driver) ---------- */
  const pulse = useRef(new Animated.Value(1)).current;
  const zoom = useRef(new Animated.Value(1)).current; // dice zoom in / out hint
  const ringSpin = useRef(new Animated.Value(0)).current;

  /* ---------- looping animations ---------- */
  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.2,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    );

    pulseLoop.start();

    return () => {
      pulseLoop.stop();
    };
  }, [pulse]);

  // Red ring animation: restart whenever a player gets 6
  useEffect(() => {
    if (phase !== 'move' || dice !== 6 || valid.length === 0) {
      ringSpin.stopAnimation();
      ringSpin.setValue(0);
      return;
    }

    ringSpin.stopAnimation();
    ringSpin.setValue(0);

    const ringLoop = Animated.loop(
      Animated.timing(ringSpin, {
        toValue: 1,
        duration: 1500,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    ringLoop.start();

    return () => {
      ringLoop.stop();
    };
  }, [phase, dice, valid, turnIdx, ringSpin]);

  // Dice "zoom in / zoom out" hint:
  // plays when a turn starts, and plays again if nobody rolls for 3 seconds.
  useEffect(() => {
    zoom.setValue(1);
    if (phase !== 'roll' || busy || rolling) return;

    const pulseOnce = () =>
      Animated.sequence([
        Animated.timing(zoom, {
          toValue: 1.07,
          duration: 280,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(zoom, {
          toValue: 1,
          duration: 280,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]);

    const first = Animated.loop(pulseOnce(), { iterations: 2 });
    let again: Animated.CompositeAnimation | null = null;
    first.start();

    const timer = setTimeout(() => {
      again = Animated.loop(pulseOnce());
      again.start();
    }, 3000);

    return () => {
      clearTimeout(timer);
      first.stop();
      if (again) again.stop();
      zoom.setValue(1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, busy, rolling, turnIdx]);

  const tokenPulse = pulse.interpolate({
    inputRange: [1, 1.2],
    outputRange: [1, 1.08],
  });
  const ringRotate = ringSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const currentColor = activeColors[turnIdx];
  const isPlayerFinished = (c: PColor) => winners.includes(c);
  const finishRankOf = (c: PColor) => winners.indexOf(c) + 1;
  const isComputer = (c: PColor) => mode === 'computer' && c !== humanColor;

  const nameOf = (c: PColor) => getPlayerName(c, mode, humanColor, rotated);

  /* ---------- game flow ---------- */
  const advance = (done: PColor[]) => {
    const idx = getNextTurnIndex(turnIdx, activeColors, done);
    rollLock.current = false;
    batch(() => {
      setTurnIdx(idx);
      setPhase('roll');
      setValid([]);
      setDice(null);
      setSixes(0);
      setBusy(false);
    });
  };

  const doRoll = async () => {
    if (
      rollLock.current ||
      phase !== 'roll' ||
      rolling ||
      busy ||
      isPlayerFinished(currentColor)
    )
      return;
    rollLock.current = true;
    playDiceRollSound(settings.soundEnabled);
    const epoch = moveEpochRef.current;
    const color = currentColor;
    batch(() => {
      setBusy(true);
      setRolling(true);
    });

    let value = 0;
    try {
      const [v] = await Promise.all([
        fetchDice
          ? fetchDice()
          : Promise.resolve(Math.floor(Math.random() * 6) + 1),
        wait(OFFLINE_DICE_SPIN_MS),
      ]);
      if (!Number.isInteger(v) || v < 1 || v > 6) {
        throw new Error('Invalid dice value');
      }
      value = v;
    } catch {
      stopDiceRollSound();
      rollLock.current = false;
      if (mounted.current && epoch === moveEpochRef.current) {
        batch(() => {
          setRolling(false);
          setBusy(false);
        });
        Alert.alert(
          'Network error',
          'Could not get the dice value from the server. Please try again.',
        );
      }
      return;
    }
    if (!mounted.current || epoch !== moveEpochRef.current) {
      stopDiceRollSound();
      rollLock.current = false;
      return;
    }

    // value first, then stop tumbling -> dice lands on the right face
    batch(() => {
      setDice(value);
      setLastDice(prev => ({ ...prev, [color]: value }));
      setRolling(false);
    });
    if (diceSoundStopTimerRef.current) {
      clearTimeout(diceSoundStopTimerRef.current);
    }
    diceSoundStopTimerRef.current = setTimeout(() => {
      diceSoundStopTimerRef.current = null;
      stopDiceRollSound();
    }, OFFLINE_DICE_LAND_MS);

    await wait(SETTLE_WAIT);
    if (!mounted.current || epoch !== moveEpochRef.current) {
      rollLock.current = false;
      return;
    }

    const streak = value === 6 ? sixes + 1 : 0;
    if (streak >= 3) {
      setTimeout(() => {
        if (mounted.current && epoch === moveEpochRef.current) {
          advance(winners);
        }
      }, 600);
      return;
    }
    setSixes(streak);

    const moves = getValid(color, value, tokens);
    if (moves.length === 0) {
      setTimeout(() => {
        if (mounted.current && epoch === moveEpochRef.current) {
          advance(winners);
        }
      }, 600);
      return;
    }
    rollLock.current = false;
    batch(() => {
      setValid(moves);
      setPhase('move');
      setBusy(false);
    });
  };

  const animateTokenPath = (
    key: string,
    color: PColor,
    tokenIdx: number,
    stepPositions: number[],
    isExit: boolean,
  ): Promise<boolean> => {
    const epoch = moveEpochRef.current;
    const a = anims.current[key];
    const finalPos = stepPositions[stepPositions.length - 1];
    const [finalX, finalY] = tokenXY(color, tokenIdx, finalPos);

    if (!a) {
      if (stepPositions.length > 0) {
        playGameplaySfx(
          'pile_move',
          settings.soundEnabled,
          `offline:${epoch}:step:0`,
        );
      }
      return Promise.resolve(true);
    }

    clearStepSoundTimers();
    a.x.stopAnimation();
    a.y.stopAnimation();
    a.hop.stopAnimation();
    a.hop.setValue(0);

    if (reducedMotion) {
      if (stepPositions.length > 0) {
        playGameplaySfx(
          'pile_move',
          settings.soundEnabled,
          `offline:${epoch}:step:0`,
        );
      }
      a.tx = finalX;
      a.ty = finalY;
      a.x.setValue(finalX);
      a.y.setValue(finalY);
      return Promise.resolve(true);
    }

    const stepDur = isExit ? EXIT_MS : STEP_MS;
    const upDur = Math.round(stepDur * 0.46);
    const downDur = stepDur - upDur;
    const stepAnims = stepPositions.map(pos => {
      const [sx, sy] = tokenXY(color, tokenIdx, pos);
      return Animated.parallel([
        Animated.timing(a.x, {
          toValue: sx,
          duration: stepDur,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(a.y, {
          toValue: sy,
          duration: stepDur,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(a.hop, {
            toValue: -u * 0.42,
            duration: upDur,
            easing: Easing.out(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(a.hop, {
            toValue: 0,
            duration: downDur,
            easing: Easing.in(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ]);
    });

    return new Promise<boolean>(resolve => {
      if (stepPositions.length > 0) {
        playGameplaySfx(
          'pile_move',
          settings.soundEnabled,
          `offline:${epoch}:step:0`,
        );
        for (let idx = 1; idx < stepPositions.length; idx++) {
          const timer = setTimeout(() => {
            if (!mounted.current || epoch !== moveEpochRef.current) return;
            playGameplaySfx(
              'pile_move',
              settings.soundEnabled,
              `offline:${epoch}:step:${idx}`,
            );
          }, idx * stepDur);
          stepSoundTimersRef.current.push(timer);
        }
      }
      const seq = Animated.sequence(stepAnims);
      activeStepAnimRef.current = seq;
      seq.start(({ finished }) => {
        clearStepSoundTimers();
        if (activeStepAnimRef.current === seq) {
          activeStepAnimRef.current = null;
        }
        if (!mounted.current || epoch !== moveEpochRef.current) {
          resolve(false);
          return;
        }
        if (finished) {
          a.tx = finalX;
          a.ty = finalY;
          a.x.setValue(finalX);
          a.y.setValue(finalY);
          a.hop.setValue(0);
        }
        resolve(finished);
      });
    });
  };

  // moves a token ONE CELL AT A TIME (smooth native-driver sequence), then applies capture / extra turn rules
  const moveToken = async (color: PColor, i: number) => {
    if (
      moveLock.current ||
      phase !== 'move' ||
      color !== currentColor ||
      dice == null ||
      isPlayerFinished(color)
    )
      return;
    const d = dice;
    const cur = tokens[color][i];
    const stepPositions = getMoveSteps(cur, d);
    if (stepPositions.length === 0) return;

    moveLock.current = true;
    const epoch = moveEpochRef.current;
    const key = `${color}${i}`;

    batch(() => {
      setPhase('moving');
      setValid([]);
    });
    movingKey.current = key;

    const animOk = await animateTokenPath(
      key,
      color,
      i,
      stepPositions,
      cur === 0,
    );
    movingKey.current = null;

    if (!animOk || !mounted.current || epoch !== moveEpochRef.current) {
      moveLock.current = false;
      return;
    }

    const np = stepPositions[stepPositions.length - 1];
    let nt: TokensState = {
      red: [...tokens.red],
      green: [...tokens.green],
      yellow: [...tokens.yellow],
      blue: [...tokens.blue],
      [color]: tokens[color].map((p, k) => (k === i ? np : p)),
    };
    setTokens(nt);

    // capture
    const captureResult = resolveCapture(nt, color, np, activeColors);
    const captured = captureResult.captured;
    if (captured) {
      playGameplaySfx('collide', settings.soundEnabled);
      nt = captureResult.tokens;
      setTokens(nt);
      await wait(450);
      if (!mounted.current || epoch !== moveEpochRef.current) {
        moveLock.current = false;
        return;
      }
    } else if (np !== cur && isSafeAt(color, np)) {
      playGameplaySfx('safe_spot', settings.soundEnabled);
    }

    const reachedHome = np === 57;
    const tokenJustFinished = didTokenJustFinish(cur, np);
    const finished = nt[color].every(p => p === 57);
    const newlyFinished = finished && !winners.includes(color);
    const newWinners = finished
      ? recordFinishedPlayer(winners, color)
      : winners;
    setWinners(newWinners);
    moveLock.current = false;

    if (isGameOver(newWinners, n)) {
      playGameplaySfx('cheer', settings.soundEnabled);
      clearFinishToast();
      clearTokenBursts();
      setPhase('over');
      return;
    }

    if (newlyFinished) {
      clearTokenBursts();
      showFinishAnnouncement(color, newWinners.length, nameOf(color));
    } else if (tokenJustFinished && !finished) {
      enqueueTokenBurst(color, i);
    }
    if (tokenJustFinished) {
      playGameplaySfx('home_win', settings.soundEnabled);
    }

    const extra = hasExtraTurn(finished, d, captured, reachedHome);
    if (extra) {
      batch(() => {
        setPhase('roll');
        setDice(null);
        setBusy(false);
      });
    } else {
      advance(newWinners);
    }
  };

  const resetGame = () => {
    rollLock.current = false;
    moveLock.current = false;
    movingKey.current = null;
    stopAllTokenAnimations();
    clearFinishToast();
    clearTokenBursts();
    batch(() => {
      setTokens(initTokens());
      setTurnIdx(startIdx);
      setPhase('roll');
      setDice(null);
      setValid([]);
      setLastDice({});
      setWinners([]);
      setSixes(0);
      setBusy(false);
      setRolling(false);
    });
  };

  // computer rolls automatically
  useEffect(() => {
    if (
      phase !== 'roll' ||
      rolling ||
      busy ||
      !isComputer(currentColor) ||
      isPlayerFinished(currentColor)
    )
      return;
    const t = setTimeout(() => {
      doRoll();
    }, 650);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, rolling, busy, turnIdx]);

  // computer moves automatically / single valid move for humans is auto played
  useEffect(() => {
    if (phase !== 'move' || isPlayerFinished(currentColor)) return;
    const color = currentColor;
    const comp = isComputer(color);
    if (!comp && valid.length !== 1) return;
    const t = setTimeout(
      () => {
        const pick = comp
          ? aiPick(color, valid, dice as number, tokens, activeColors)
          : valid[0];
        moveToken(color, pick);
      },
      comp ? 600 : 300,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, valid]);

  /* ---------- UI helpers ---------- */
  const renderPanel = (color: PColor, side: 'left' | 'right') => {
    const active = activeColors.includes(color);
    const finishRank = finishRankOf(color);
    const playerDone = finishRank > 0;
    const isTurn = !playerDone && currentColor === color && phase !== 'over';
    const canRoll =
      !playerDone &&
      isTurn &&
      phase === 'roll' &&
      !isComputer(color) &&
      !rolling &&
      !busy;
    const zooming = isTurn && phase === 'roll' && !busy; // dice zooms in / out while waiting for roll
    const diceRolling = isTurn && rolling;
    const value =
      isTurn && dice != null
        ? dice
        : lastDice[color] ?? DEFAULT_DICE_FACE[color];

    return (
      <PlayerPanel
        color={color}
        side={side}
        active={active}
        playerName={nameOf(color)}
        finishRank={finishRank}
        isTurn={isTurn}
        canRoll={canRoll}
        zooming={zooming}
        zoomScale={zoom}
        diceValue={value}
        diceRolling={diceRolling}
        onRoll={doRoll}
      />
    );
  };

  // tokens to draw (grouped so stacked tokens spread a little)
  const drawn: {
    key: string;
    color: PColor;
    i: number;
    x: number;
    y: number;
    z: number;
  }[] = [];
  const groups: Record<string, number> = {};
  activeColors.forEach(color =>
    tokens[color].forEach((p, i) => {
      const [x, y] = tokenXY(color, i, p);
      const gk = p === 0 || p === 57 ? `${color}${i}` : `${x},${y}`;
      groups[gk] = (groups[gk] || 0) + 1;
      drawn.push({ key: `${color}${i}`, color, i, x, y, z: y });
    }),
  );
  const seen: Record<string, number> = {};
  const placed = drawn
    .map(t => {
      const p = tokens[t.color][t.i];
      const gk = p === 0 || p === 57 ? `${t.color}${t.i}` : `${t.x},${t.y}`;
      const total = groups[gk];
      const idx = seen[gk] || 0;
      seen[gk] = idx + 1;
      const dx = total > 1 ? (idx - (total - 1) / 2) * 0.32 : 0;
      return { ...t, x: t.x + dx };
    })
    .sort((a, b) => a.z - b.z);

  const pinW = u * 0.95;
  const pinH = pinW * 1.25;
  const ringR = pinW * 0.64;
  const tipOffset = pinH * 0.14; // pin tip is this far below the cell centre

  const isMovable = (color: PColor, i: number) =>
    phase === 'move' &&
    color === currentColor &&
    !isPlayerFinished(color) &&
    valid.includes(i);

  // animated position (x, y in board units) for every token
  const getAnim = (key: string, x: number, y: number): TokenAnim => {
    let a = anims.current[key];
    if (!a) {
      a = {
        x: new Animated.Value(x),
        y: new Animated.Value(y),
        hop: new Animated.Value(0),
        tx: x,
        ty: y,
        u: 0,
      };
      anims.current[key] = a;
    }
    if (a.u !== u) {
      a.u = u;
      a.tX = a.x.interpolate({
        inputRange: [0, 1],
        outputRange: [-pinW / 2, u - pinW / 2],
      });
      a.tY = Animated.add(
        a.y.interpolate({
          inputRange: [0, 1],
          outputRange: [-pinH * 0.82, u - pinH * 0.82],
        }),
        a.hop,
      );
    }
    return a;
  };

  // when a non-stepping token's target changes (e.g. capture or stacking spread) -> slide it smoothly
  const sig = placed
    .map(t => `${t.key}:${t.x.toFixed(2)}:${t.y.toFixed(2)}`)
    .join('|');
  useEffect(() => {
    placed.forEach(t => {
      if (movingKey.current === t.key) return;
      const a = anims.current[t.key];
      if (!a) return;
      if (Math.abs(a.tx - t.x) < 0.001 && Math.abs(a.ty - t.y) < 0.001) return;

      a.tx = t.x;
      a.ty = t.y;
      a.x.stopAnimation();
      a.y.stopAnimation();
      a.hop.stopAnimation();
      a.hop.setValue(0);

      Animated.parallel([
        Animated.timing(a.x, {
          toValue: t.x,
          duration: 320,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(a.y, {
          toValue: t.y,
          duration: 320,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const labelStyle = (color: PColor) => {
    const [ox, oy] = HOME_ORIGIN[color];
    const top =
      color === 'green' || color === 'yellow'
        ? (oy + 0.14) * u
        : (oy + 5.22) * u;
    return {
      position: 'absolute' as const,
      left: ox * u,
      top,
      width: 6 * u,
      height: 0.64 * u,
      paddingHorizontal: u * 0.25,
      textAlign: 'center' as const,
      textAlignVertical: 'center' as const,
      color: '#FFFFFF',
      fontFamily: FONTS.bold,
      fontSize: Math.min(16, Math.max(9, u * 0.48)),
      lineHeight: u * 0.58,
      includeFontPadding: false,
      textShadowColor: 'rgba(0,0,0,0.55)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 2,
    };
  };

  const ranking = getRanking(winners, activeColors);

  /* ---------- render ---------- */
  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <Image
          source={BACKGROUND}
          resizeMode="cover"
          style={{
            width: Math.max(width, height * (756 / 1344)),
            height: Math.max(height, width * (1344 / 756)),
          }}
        />
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: 'rgba(8,40,110,0.25)' },
        ]}
      />

      <SafeAreaView style={styles.safe}>
        <View style={isLandscape ? styles.landscapeRow : styles.column}>
          {isLandscape ? (
            <View style={[styles.landscapeSideCol, { height: boardSize }]}>
              {renderPanel('green', 'left')}
              {renderPanel('red', 'left')}
            </View>
          ) : (
            <View style={styles.panelRow}>
              {renderPanel('green', 'left')}
              {renderPanel('yellow', 'right')}
            </View>
          )}

          {/* BOARD */}
          <View
            style={{ width: boardSize, height: boardSize, alignSelf: 'center' }}
          >
            <LudoBoard
              size={boardSize}
              centerEmblemAnim={centerEmblemAnim}
              usePlayboardImage={mode === 'computer' || mode === 'local'}
            />

            {/* names inside the homes */}
            {activeColors.map(color => (
              <Text
                key={color}
                pointerEvents="none"
                style={labelStyle(color)}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {nameOf(color)}
              </Text>
            ))}

            {/* red rotating ring at the pointed tip of every token that can move */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {placed
                .filter(t => isMovable(t.color, t.i))
                .map(t => (
                  <TokenSelectionRing
                    key={`ring_${t.key}`}
                    x={t.x}
                    y={t.y}
                    unit={u}
                    tipOffset={tipOffset}
                    ringRadius={ringR}
                    ringRotate={ringRotate}
                  />
                ))}
            </View>

            {/* tokens */}
            <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
              {placed.map(t => {
                const a = getAnim(t.key, t.x, t.y);
                const glow = isMovable(t.color, t.i);
                const canTap = glow && !isComputer(t.color) && valid.length > 1;
                return (
                  <BoardToken
                    key={t.key}
                    color={t.color}
                    tokenIndex={t.i}
                    anim={a}
                    width={pinW}
                    height={pinH}
                    zIndex={Math.round(t.z * 10) + (glow ? 500 : 0)}
                    movable={glow}
                    canTap={canTap}
                    tokenPulse={tokenPulse}
                    onPress={moveToken}
                  />
                );
              })}
            </View>

            {tokenBurstQueue.length > 0 && !finishToast && phase !== 'over' && (
              <TokenFinishBurst
                key={tokenBurstQueue[0].id}
                event={tokenBurstQueue[0]}
                unit={u}
                onComplete={shiftTokenBurst}
              />
            )}

            {finishToast && phase !== 'over' && (
              <BoardFinishCelebration
                key={`${finishToast.color}_${finishToast.rank}`}
                event={finishToast}
                boardSize={boardSize}
                onComplete={clearFinishToast}
              />
            )}
          </View>

          {isLandscape ? (
            <View style={[styles.landscapeSideCol, { height: boardSize }]}>
              {renderPanel('yellow', 'right')}
              {renderPanel('blue', 'right')}
            </View>
          ) : (
            <>
              <View style={{ height: 12 }} />

              {/* BOTTOM PANELS */}
              <View style={styles.panelRow}>
                {renderPanel('red', 'left')}
                {renderPanel('blue', 'right')}
              </View>
            </>
          )}
        </View>

        {/* BACK */}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={requestLeaveMatch}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={{
            position: 'absolute',
            left: Math.max(10, insets.left + 8),
            bottom: Math.max(10, insets.bottom + 6),
            width: 42,
            height: 42,
            borderRadius: 21,
            borderWidth: 2.5,
            borderColor: GOLD,
            backgroundColor: '#0A47A0',
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 8,
          }}
        >
          <BackIcon size={23} />
        </TouchableOpacity>

        <ExitConfirmationModal
          visible={showExitConfirm}
          onCancel={() => {
            playGameplaySfx('ui', settings.soundEnabled);
            setShowExitConfirm(false);
          }}
          onConfirm={() => {
            playGameplaySfx('ui', settings.soundEnabled);
            stopGameplaySfx();
            setShowExitConfirm(false);
            onBack();
          }}
          title="Leave Match?"
          message="Are you sure you want to leave the current match?"
          subtitle="Your current game progress will be lost."
          cancelText="Stay"
          confirmText="Leave"
        />
      </SafeAreaView>

      {phase === 'over' && (
        <WinnerScreen
          mode={mode}
          rankings={ranking.map((c, idx) => ({
            color: c,
            name: nameOf(c),
            isWinner: idx === 0,
            isHuman: !isComputer(c),
          }))}
          onPlayAgain={resetGame}
          onHome={onHome ?? onBack}
        />
      )}
    </View>
  );
}

/* =====================================================================
   STYLES
===================================================================== */
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#14509F', overflow: 'hidden' },
  safe: { flex: 1, backgroundColor: 'transparent' },
  column: { flex: 1, justifyContent: 'center' },
  landscapeRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    gap: 8,
  },
  landscapeSideCol: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  panelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    height: 78,
    alignItems: 'center',
  },

  backBtn: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: GOLD,
    backgroundColor: '#0A47A0',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  backText: { color: GOLD, fontSize: 24, fontWeight: '900', marginTop: -2 },
});
