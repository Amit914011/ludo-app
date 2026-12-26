import { Vibration } from 'react-native';

export function safeVibrate(
  pattern: number | number[] = 25,
  enabled = true,
): boolean {
  if (!enabled) {
    return false;
  }
  try {
    Vibration.vibrate(pattern);
    return true;
  } catch {
    // Never crash the app if VIBRATE permission or hardware vibrator is unavailable.
    return false;
  }
}
