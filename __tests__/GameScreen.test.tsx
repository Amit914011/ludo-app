/**
 * @format
 */

import React from 'react';
import { BackHandler } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import GameScreen from '../src/screens/GameScreen';
import WinnerScreen from '../src/screens/WinnerScreen';
import ExitConfirmationModal from '../src/components/ExitConfirmationModal';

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

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return {
    SafeAreaView: View,
    SafeAreaProvider: View,
  };
});

describe('GameScreen active match exit confirmation', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('shows confirmation on Back button press, preserves match on Stay, and exits on Leave', () => {
    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <GameScreen
          mode="local"
          players={2}
          humanColor="green"
          onBack={onBack}
        />,
      );
    });

    const modal = () => renderer.root.findByType(ExitConfirmationModal);
    const backBtn = renderer.root.findByProps({
      accessibilityLabel: 'Go back',
    });

    // WinnerScreen must not appear while match is active
    expect(renderer.root.findAllByType(WinnerScreen)).toHaveLength(0);

    expect(modal().props.visible).toBe(false);

    ReactTestRenderer.act(() => {
      backBtn.props.onPress();
    });

    expect(onBack).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(true);
    expect(modal().props.title).toBe('Leave Match?');

    const stayBtn = renderer.root.findByProps({ accessibilityLabel: 'Stay' });
    ReactTestRenderer.act(() => {
      stayBtn.props.onPress();
    });

    expect(onBack).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(false);

    ReactTestRenderer.act(() => {
      backBtn.props.onPress();
    });
    expect(modal().props.visible).toBe(true);

    const leaveBtn = renderer.root.findByProps({ accessibilityLabel: 'Leave' });
    ReactTestRenderer.act(() => {
      leaveBtn.props.onPress();
    });

    expect(onBack).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('shows confirmation on Android hardware Back press during active match', () => {
    const listeners: Array<() => boolean> = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_ev, cb) => {
      listeners.push(cb as () => boolean);
      return { remove: jest.fn() };
    });

    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <GameScreen
          mode="local"
          players={2}
          humanColor="green"
          onBack={onBack}
        />,
      );
    });

    const modal = () => renderer.root.findByType(ExitConfirmationModal);
    expect(listeners.length).toBeGreaterThan(0);
    const handler = listeners[listeners.length - 1];

    ReactTestRenderer.act(() => {
      const handled = handler();
      expect(handled).toBe(true);
    });

    expect(onBack).not.toHaveBeenCalled();
    expect(modal().props.visible).toBe(true);

    const leaveBtn = renderer.root.findByProps({ accessibilityLabel: 'Leave' });
    ReactTestRenderer.act(() => {
      leaveBtn.props.onPress();
    });

    expect(onBack).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
