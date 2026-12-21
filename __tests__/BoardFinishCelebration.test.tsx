/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import BoardFinishCelebration from '../src/components/BoardFinishCelebration';

jest.mock('react-native-svg', () => {
  const MockSvg = 'Svg';
  return {
    __esModule: true,
    default: MockSvg,
    Circle: 'Circle',
    Defs: 'Defs',
    Ellipse: 'Ellipse',
    G: 'G',
    Line: 'Line',
    LinearGradient: 'LinearGradient',
    Path: 'Path',
    Polygon: 'Polygon',
    RadialGradient: 'RadialGradient',
    Rect: 'Rect',
    Stop: 'Stop',
    Text: 'Text',
  };
});

describe('BoardFinishCelebration — Lottie + 1s Synchronized Winner Card', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('starts Lottie at 0s, reveals winner card at 1s alongside Lottie, and calls onComplete after finish', () => {
    const onComplete = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <BoardFinishCelebration
          event={{ color: 'blue', rank: 1, name: 'You' }}
          boardSize={340}
          onComplete={onComplete}
        />,
      );
    });

    // Phase A (0.0s): Lottie is mounted and playing; winner card is not yet visible
    const lottie = renderer.root.findByType('LottieView' as any);
    expect(lottie.props.autoPlay).toBe(true);
    expect(lottie.props.loop).toBe(false);
    expect(lottie.props.resizeMode).toBe('contain');
    expect(
      renderer.root.findAllByProps({
        accessibilityLabel: 'Board Finish Winner Card',
      }),
    ).toHaveLength(0);

    // Before 1.0s (e.g. 900ms), card is still hidden
    ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(900);
    });
    expect(
      renderer.root.findAllByProps({
        accessibilityLabel: 'Board Finish Winner Card',
      }),
    ).toHaveLength(0);

    // Phase B (1.0s): Card appears alongside Lottie
    ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(100);
    });
    const cards = renderer.root.findAllByProps({
      accessibilityLabel: 'Board Finish Winner Card',
    });
    expect(cards.length).toBeGreaterThan(0);

    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children);
    expect(texts).toContain('1ST PLACE');

    // Lottie finishes at ~1.4s -> blast stays visible until ~3.3s -> fades out -> onComplete fires
    ReactTestRenderer.act(() => {
      lottie.props.onAnimationFinish();
      jest.advanceTimersByTime(1500);
    });
    expect(onComplete).not.toHaveBeenCalled();

    ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(1500);
    });

    expect(onComplete).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('displays dynamic rank labels (2ND PLACE, 3RD PLACE) and handles Lottie failure gracefully', () => {
    const onComplete = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <BoardFinishCelebration
          event={{ color: 'green', rank: 2, name: 'Computer 2' }}
          boardSize={300}
          onComplete={onComplete}
        />,
      );
    });

    const lottie = renderer.root.findByType('LottieView' as any);

    // Simulate Lottie error; should not crash and still reveal card at 1s and complete
    ReactTestRenderer.act(() => {
      lottie.props.onAnimationFailure();
      jest.advanceTimersByTime(1000);
    });

    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children);
    expect(texts).toContain('2ND PLACE');

    ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
