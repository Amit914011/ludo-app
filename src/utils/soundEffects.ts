import { NativeModules, Platform } from 'react-native';

const DICE_ROLL_DEBOUNCE_MS = 200;
let lastDiceRollSoundAt = 0;
let warnedMissingNative = false;

export type GameplaySfxName =
  | 'pile_move'
  | 'collide'
  | 'safe_spot'
  | 'home_win'
  | 'cheer'
  | 'ui';

type SoundEffectsNativeModule = {
  playDiceRoll?: () => Promise<boolean>;
  stopDiceRoll?: () => void;
  startHomeMusic?: () => Promise<boolean>;
  stopHomeMusic?: () => void;
  playGameStart?: () => Promise<boolean>;
  stopGameStart?: () => void;
  playSfx?: (name: GameplaySfxName) => Promise<boolean>;
  stopAllGameplaySfx?: () => void;
};

let homeMusicActive = false;
let lastGameStartSoundAt = 0;
const GAME_START_DEBOUNCE_MS = 1000;
const playedGameplayEventKeys = new Set<string>();
const MAX_TRACKED_SFX_KEYS = 200;

export function playDiceRollSound(enabled: boolean): boolean {
  if (!enabled) return false;
  const now = Date.now();
  if (now - lastDiceRollSoundAt < DICE_ROLL_DEBOUNCE_MS) {
    return false;
  }
  lastDiceRollSoundAt = now;

  if (Platform.OS !== 'android') {
    return false;
  }

  try {
    const mod = NativeModules?.SoundEffectsModule as
      | SoundEffectsNativeModule
      | undefined;
    if (!mod?.playDiceRoll) {
      if (typeof __DEV__ !== 'undefined' && __DEV__ && !warnedMissingNative) {
        warnedMissingNative = true;
        console.warn(
          '[SoundEffects] SoundEffectsModule unavailable — rebuild Android APK.',
        );
      }
      return false;
    }
    const maybePromise = mod.playDiceRoll();
    if (maybePromise && typeof maybePromise.then === 'function') {
      maybePromise
        .then(played => {
          if (!played && typeof __DEV__ !== 'undefined' && __DEV__) {
            console.warn('[SoundEffects] Native playDiceRoll returned false.');
          }
        })
        .catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function stopDiceRollSound(): void {
  if (Platform.OS !== 'android') return;
  try {
    const mod = NativeModules?.SoundEffectsModule as
      | SoundEffectsNativeModule
      | undefined;
    mod?.stopDiceRoll?.();
  } catch {
    // ignore stop errors
  }
}

export function startHomeMusic(enabled: boolean): boolean {
  if (!enabled) {
    stopHomeMusic();
    return false;
  }
  if (Platform.OS !== 'android') {
    return false;
  }
  if (homeMusicActive) {
    return true;
  }
  try {
    const mod = NativeModules?.SoundEffectsModule as
      | SoundEffectsNativeModule
      | undefined;
    if (!mod?.startHomeMusic) {
      return false;
    }
    homeMusicActive = true;
    const maybePromise = mod.startHomeMusic();
    if (maybePromise && typeof maybePromise.then === 'function') {
      maybePromise
        .then(started => {
          if (!started) {
            homeMusicActive = false;
          }
        })
        .catch(() => {
          homeMusicActive = false;
        });
    }
    return true;
  } catch {
    homeMusicActive = false;
    return false;
  }
}

export function stopHomeMusic(): void {
  homeMusicActive = false;
  if (Platform.OS !== 'android') return;
  try {
    const mod = NativeModules?.SoundEffectsModule as
      | SoundEffectsNativeModule
      | undefined;
    mod?.stopHomeMusic?.();
  } catch {
    // ignore stop errors
  }
}

export function playGameStartSound(enabled: boolean): boolean {
  if (!enabled) return false;
  const now = Date.now();
  if (now - lastGameStartSoundAt < GAME_START_DEBOUNCE_MS) {
    return false;
  }
  lastGameStartSoundAt = now;

  if (Platform.OS !== 'android') {
    return false;
  }
  try {
    const mod = NativeModules?.SoundEffectsModule as
      | SoundEffectsNativeModule
      | undefined;
    if (!mod?.playGameStart) {
      return false;
    }
    const maybePromise = mod.playGameStart();
    if (maybePromise && typeof maybePromise.then === 'function') {
      maybePromise.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function stopGameStartSound(): void {
  if (Platform.OS !== 'android') return;
  try {
    const mod = NativeModules?.SoundEffectsModule as
      | SoundEffectsNativeModule
      | undefined;
    mod?.stopGameStart?.();
  } catch {
    // ignore stop errors
  }
}

export function playGameplaySfx(
  name: GameplaySfxName,
  enabled: boolean,
  eventKey?: string,
): boolean {
  if (!enabled) return false;
  if (eventKey) {
    if (playedGameplayEventKeys.has(eventKey)) {
      return false;
    }
    playedGameplayEventKeys.add(eventKey);
    if (playedGameplayEventKeys.size > MAX_TRACKED_SFX_KEYS) {
      const oldest = playedGameplayEventKeys.values().next().value;
      if (oldest !== undefined) {
        playedGameplayEventKeys.delete(oldest);
      }
    }
  }

  if (Platform.OS !== 'android') {
    return false;
  }
  try {
    const mod = NativeModules?.SoundEffectsModule as
      | SoundEffectsNativeModule
      | undefined;
    if (!mod?.playSfx) {
      return false;
    }
    const maybePromise = mod.playSfx(name);
    if (maybePromise && typeof maybePromise.then === 'function') {
      maybePromise.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export function stopGameplaySfx(): void {
  if (Platform.OS !== 'android') return;
  try {
    const mod = NativeModules?.SoundEffectsModule as
      | SoundEffectsNativeModule
      | undefined;
    mod?.stopAllGameplaySfx?.();
  } catch {
    // ignore stop errors
  }
}

export function resetDiceRollSoundDebounceForTests() {
  lastDiceRollSoundAt = 0;
  lastGameStartSoundAt = 0;
  homeMusicActive = false;
  playedGameplayEventKeys.clear();
}
