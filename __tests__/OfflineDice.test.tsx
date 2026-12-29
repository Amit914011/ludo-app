/**
 * @format
 */

import React from 'react';
import { Image } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import OfflineDice, {
  OFFLINE_DICE_FACES,
  OFFLINE_DICE_LAND_MS,
  OFFLINE_DICE_SPIN_MS,
  OFFLINE_DICE_TOTAL_MS,
} from '../src/components/OfflineDice';

describe('OfflineDice (Smooth 1000 ms Fixed-Position 3D Cube)', () => {
  let activeRenderer: ReactTestRenderer.ReactTestRenderer | null = null;

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    if (activeRenderer) {
      const toUnmount = activeRenderer;
      activeRenderer = null;
      ReactTestRenderer.act(() => {
        toUnmount.unmount();
      });
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('uses 1000 ms total roll duration and keeps all 6 faces centered at 1.0x rest size', () => {
    expect(OFFLINE_DICE_SPIN_MS).toBe(450);
    expect(OFFLINE_DICE_LAND_MS).toBe(300);
    expect(OFFLINE_DICE_TOTAL_MS).toBe(1000);

    for (let face = 1; face <= 6; face += 1) {
      expect(OFFLINE_DICE_FACES[face]).toBeDefined();

      ReactTestRenderer.act(() => {
        if (!activeRenderer) {
          activeRenderer = ReactTestRenderer.create(
            <OfflineDice value={face} rolling={false} size={52} />,
          );
        } else {
          activeRenderer.update(
            <OfflineDice value={face} rolling={false} size={52} />,
          );
        }
      });

      const container = activeRenderer!.root.findByProps({
        testID: 'offline-dice-container',
      });
      expect(container.props.style[1]).toEqual({ width: 52, height: 52 });

      const frontFace = activeRenderer!.root.findByProps({
        testID: `offline-dice-face-${face}`,
      });
      const style = frontFace.props.style[1];
      expect(style.opacity).toBe(1);
      expect(style.transform).toHaveLength(1);
      expect(style.transform[0].matrix[12]).toBeCloseTo(0, 5);
      expect(style.transform[0].matrix[13]).toBeCloseTo(0, 5);
      expect(style.transform[0].matrix[14]).toBeCloseTo(0, 5);
      expect(style.transform[0].matrix[15]).toBe(1);

      const img = frontFace.findByType(Image);
      expect(img.props.source).toBe(OFFLINE_DICE_FACES[face]);
      expect(img.props.resizeMode).toBe('contain');
      expect(img.props.fadeDuration).toBe(0);
    }
  });

  test('rotates continuously without pauses, keeps container dimensions fixed, and lands on authoritative face at 1000 ms', () => {
    const onRollComplete = jest.fn();
    let now = 0;
    const rafCallbacks: Array<(time: number) => void> = [];
    jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(cb => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    jest.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {});

    const stepFrames = (durationMs: number, stepMs = 100) => {
      const steps = Math.ceil(durationMs / stepMs);
      for (let i = 0; i < steps; i += 1) {
        now += stepMs;
        const cb = rafCallbacks.shift();
        if (cb) {
          ReactTestRenderer.act(() => {
            cb(now);
          });
        }
      }
    };

    ReactTestRenderer.act(() => {
      activeRenderer = ReactTestRenderer.create(
        <OfflineDice
          value={2}
          rolling={false}
          size={52}
          onRollComplete={onRollComplete}
        />,
      );
    });

    // Start rolling
    ReactTestRenderer.act(() => {
      activeRenderer!.update(
        <OfflineDice
          value={2}
          rolling={true}
          size={52}
          onRollComplete={onRollComplete}
        />,
      );
    });

    // Verify continuous rotation across spin frames and fixed container dimensions
    const visibleCounts: number[] = [];
    for (let i = 0; i < 7; i += 1) {
      stepFrames(100, 100);
      const container = activeRenderer!.root.findByProps({
        testID: 'offline-dice-container',
      });
      expect(container.props.style[1]).toEqual({ width: 52, height: 52 });
      const visibleDuringSpin = [1, 2, 3, 4, 5, 6].filter(
        f =>
          activeRenderer!.root.findByProps({
            testID: `offline-dice-face-${f}`,
          }).props.style[1].opacity === 1,
      );
      visibleCounts.push(visibleDuringSpin.length);
    }
    expect(visibleCounts.every(c => c >= 1 && c <= 3)).toBe(true);

    // Authoritative result 5 arrives and landing phase begins (300 ms)
    ReactTestRenderer.act(() => {
      activeRenderer!.update(
        <OfflineDice
          value={5}
          rolling={false}
          size={52}
          onRollComplete={onRollComplete}
        />,
      );
    });

    stepFrames(OFFLINE_DICE_LAND_MS + 100, 100);

    const landedFace = activeRenderer!.root.findByProps({
      testID: 'offline-dice-face-5',
    });
    expect(landedFace.props.style[1].opacity).toBe(1);
    expect(landedFace.props.style[1].transform[0].matrix[12]).toBeCloseTo(0, 5);
    expect(landedFace.props.style[1].transform[0].matrix[13]).toBeCloseTo(0, 5);
    expect(landedFace.props.style[1].transform[0].matrix[14]).toBeCloseTo(0, 5);
    expect(landedFace.findByType(Image).props.source).toBe(
      OFFLINE_DICE_FACES[5],
    );
    expect(onRollComplete).toHaveBeenCalledWith(5);
  });
});
