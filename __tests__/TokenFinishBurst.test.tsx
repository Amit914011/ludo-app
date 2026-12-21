/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import TokenFinishBurst from '../src/components/TokenFinishBurst';

describe('TokenFinishBurst', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('plays playerwinner Lottie at finishing token position and calls onComplete once', () => {
    const onComplete = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <TokenFinishBurst
          event={{ id: 1, color: 'green', tokenIndex: 2 }}
          unit={20}
          onComplete={onComplete}
        />,
      );
    });

    const lottie = renderer.root.findByType('LottieView' as any);
    expect(lottie.props.autoPlay).toBe(true);
    expect(lottie.props.loop).toBe(false);
    expect(lottie.props.resizeMode).toBe('contain');

    // Duplicate finish callbacks only invoke onComplete once
    ReactTestRenderer.act(() => {
      lottie.props.onAnimationFinish();
      lottie.props.onAnimationFinish();
    });
    expect(onComplete).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('handles Lottie failure cleanly via onAnimationFailure', () => {
    const onComplete = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <TokenFinishBurst
          event={{ id: 2, color: 'yellow', tokenIndex: 0 }}
          unit={22}
          onComplete={onComplete}
        />,
      );
    });

    const lottie = renderer.root.findByType('LottieView' as any);
    ReactTestRenderer.act(() => {
      lottie.props.onAnimationFailure();
    });
    expect(onComplete).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
