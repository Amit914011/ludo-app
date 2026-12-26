/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text, Vibration } from 'react-native';
import OnlineErrorBoundary from '../src/components/OnlineErrorBoundary';
import { safeVibrate } from '../src/utils/safeVibrate';
import {
  normalizeDiceEvent,
  normalizeMoveEvent,
} from '../src/utils/realtimeValidation';

describe('Part A: Online crash prevention & recovery', () => {
  test('safeVibrate catches Android SecurityException (missing VIBRATE permission) instead of crashing', () => {
    const spy = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {
      throw new Error('SecurityException: Requires VIBRATE permission');
    });
    expect(safeVibrate(25, true)).toBe(false);
    expect(safeVibrate(25, false)).toBe(false);
    spy.mockRestore();
  });

  test('realtimeValidation rejects malformed dice/move payloads safely without throwing', () => {
    expect(normalizeDiceEvent(null)).toEqual({ ok: false });
    expect(normalizeDiceEvent({ matchId: 'm1', seq: 'bad' })).toEqual({ ok: false });
    expect(normalizeMoveEvent({ matchId: 'm1', seq: 2, color: 'pink' })).toEqual({ ok: false });

    const validDice = normalizeDiceEvent({
      matchId: 'm1',
      seq: 2,
      userId: 'u1',
      color: 'red',
      value: 6,
      turnId: 't2',
    });
    expect(validDice.ok).toBe(true);
  });

  test('OnlineErrorBoundary catches render errors and provides Reconnect / Back to Home recovery', async () => {
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const onBack = jest.fn();
    let shouldThrow = true;

    function Bomb() {
      if (shouldThrow) {
        throw new Error('Simulated UI fault');
      }
      return <Text testID="recovered-ok">Recovered</Text>;
    }

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineErrorBoundary onBackToHome={onBack}>
          <Bomb />
        </OnlineErrorBoundary>,
      );
    });

    expect(renderer.root.findByProps({ testID: 'online-error-boundary' })).toBeTruthy();

    shouldThrow = false;
    await act(async () => {
      renderer.root.findByProps({ testID: 'boundary-reconnect-btn' }).props.onPress();
    });
    expect(renderer.root.findByProps({ testID: 'recovered-ok' })).toBeTruthy();

    errSpy.mockRestore();
  });
});
