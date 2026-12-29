/**
 * @format
 */

import React from 'react';
import { Image } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import GameScreen from '../src/screens/GameScreen';
import PlayerSelectionScreen from '../src/screens/PlayerSelectionScreen';
import {
  createMatchState,
  getActiveColors,
  getNextTurnIndex,
  isGameOver,
} from '../src/game/gameLogic';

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
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

describe('Offline 3-Player Support & Select Player UI', () => {
  let activeRenderer: ReactTestRenderer.ReactTestRenderer | null = null;

  afterEach(() => {
    if (activeRenderer) {
      const toUnmount = activeRenderer;
      activeRenderer = null;
      ReactTestRenderer.act(() => {
        toUnmount.unmount();
      });
    }
  });

  test('PlayerSelectionScreen shows SELECT PLAYER with 2, 3, and 4 on one row without "Player" text', () => {
    const onStart = jest.fn();

    ReactTestRenderer.act(() => {
      activeRenderer = ReactTestRenderer.create(
        <PlayerSelectionScreen
          mode="computer"
          onBack={jest.fn()}
          onStart={onStart}
        />,
      );
    });

    const texts = activeRenderer!.root
      .findAll(n => typeof n.props?.children === 'string' || typeof n.props?.children === 'number')
      .map(n => String(n.props.children));

    expect(texts).toContain('SELECT PLAYER');
    expect(texts).toContain('2');
    expect(texts).toContain('3');
    expect(texts).toContain('4');
    expect(texts.some(t => /\b\d+\s*PLAYERS?\b/i.test(t))).toBe(false);

    const opt2 = activeRenderer!.root.findByProps({ accessibilityLabel: '2 players' });
    const opt3 = activeRenderer!.root.findByProps({ accessibilityLabel: '3 players' });
    const opt4 = activeRenderer!.root.findByProps({ accessibilityLabel: '4 players' });

    expect(opt4.props.accessibilityState.selected).toBe(true);
    expect(opt3.props.accessibilityState.selected).toBe(false);
    expect(opt2.props.accessibilityState.selected).toBe(false);

    // Each option renders its Player Icon image without a boxed border
    for (const opt of [opt2, opt3, opt4]) {
      const iconImg = opt.findByType(Image);
      expect(iconImg.props.resizeMode).toBe('contain');
      expect(opt.props.style?.borderWidth).toBeUndefined();
    }

    ReactTestRenderer.act(() => {
      opt3.props.onPress();
    });

    expect(
      activeRenderer!.root.findByProps({ accessibilityLabel: '3 players' }).props
        .accessibilityState.selected,
    ).toBe(true);
    expect(
      activeRenderer!.root.findByProps({ accessibilityLabel: '4 players' }).props
        .accessibilityState.selected,
    ).toBe(false);

    ReactTestRenderer.act(() => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'red color' })
        .props.onPress();
    });

    ReactTestRenderer.act(() => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'Play' })
        .props.onPress();
    });

    expect(onStart).toHaveBeenCalledWith('computer', 3, 'red');
  });

  test('PlayerSelectionScreen supports 3 players in local (Play with Friends) mode', () => {
    const onStart = jest.fn();

    ReactTestRenderer.act(() => {
      activeRenderer = ReactTestRenderer.create(
        <PlayerSelectionScreen
          mode="local"
          onBack={jest.fn()}
          onStart={onStart}
        />,
      );
    });

    ReactTestRenderer.act(() => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: '3 players' })
        .props.onPress();
    });

    ReactTestRenderer.act(() => {
      activeRenderer!.root
        .findByProps({ accessibilityLabel: 'Play' })
        .props.onPress();
    });

    expect(onStart).toHaveBeenCalledWith('local', 3, 'green');
  });

  test('GameScreen renders exactly 3 players in both computer (1 human + 2 AI) and local (3 human) modes', () => {
    const getStrings = (root: ReactTestRenderer.ReactTestInstance) =>
      root
        .findAll(n => typeof n.props?.children === 'string')
        .map(n => n.props.children as string);

    ReactTestRenderer.act(() => {
      activeRenderer = ReactTestRenderer.create(
        <GameScreen
          mode="computer"
          players={3}
          humanColor="green"
          onBack={jest.fn()}
          onHome={jest.fn()}
        />,
      );
    });

    const computerTexts = getStrings(activeRenderer!.root);
    expect(computerTexts).toContain('You');
    expect(computerTexts).toContain('Computer 2');
    expect(computerTexts).toContain('Computer 3');
    expect(computerTexts).not.toContain('Computer 4');

    ReactTestRenderer.act(() => {
      activeRenderer!.unmount();
    });
    activeRenderer = null;

    ReactTestRenderer.act(() => {
      activeRenderer = ReactTestRenderer.create(
        <GameScreen
          mode="local"
          players={3}
          humanColor="red"
          onBack={jest.fn()}
          onHome={jest.fn()}
        />,
      );
    });

    const localTexts = getStrings(activeRenderer!.root);
    expect(localTexts).toContain('Player 1');
    expect(localTexts).toContain('Player 2');
    expect(localTexts).toContain('Player 3');
    expect(localTexts).not.toContain('Player 4');
  });

  test('3-player match state rotates across 3 colors and ends when 2 players finish', () => {
    const activeColors = getActiveColors(3, 'green');
    expect(activeColors).toHaveLength(3);
    expect(new Set(activeColors).size).toBe(3);

    const state = createMatchState(3, 'green');
    expect(state.activeColors).toEqual(activeColors);

    const t1 = getNextTurnIndex(0, activeColors, []);
    const t2 = getNextTurnIndex(t1, activeColors, []);
    const t3 = getNextTurnIndex(t2, activeColors, []);
    expect(t1).toBe(1);
    expect(t2).toBe(2);
    expect(t3).toBe(0);

    expect(isGameOver([activeColors[0]], 3)).toBe(false);
    expect(isGameOver([activeColors[0], activeColors[1]], 3)).toBe(true);
  });
});
