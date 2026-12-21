/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import WinnerScreen, {
  WinnerRankingEntry,
} from '../src/screens/WinnerScreen';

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

const getAllTextValues = (root: ReactTestRenderer.ReactTestInstance): string[] =>
  root
    .findAll(node => typeof node.props?.children === 'string')
    .map(node => node.props.children as string);

const getAnimatedHeadingText = (
  root: ReactTestRenderer.ReactTestInstance,
  expectedText: string,
): string => {
  const titleNode = root.find(node => node.props?.text === expectedText);
  return titleNode
    .findAll(
      n => String(n.type) === 'Text' && typeof n.props?.children === 'string',
    )
    .map(node => node.props.children as string)
    .join('');
};

describe('WinnerScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('renders 2-player computer mode winner, ratings, and ordinals accurately', () => {
    const rankings: WinnerRankingEntry[] = [
      { color: 'green', name: 'You', isWinner: true, isHuman: true },
      { color: 'blue', name: 'Computer 2', isWinner: false, isHuman: false },
    ];

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <WinnerScreen
          mode="computer"
          rankings={rankings}
          onPlayAgain={jest.fn()}
          onHome={jest.fn()}
        />,
      );
    });

    const texts = getAllTextValues(renderer.root);
    expect(getAnimatedHeadingText(renderer.root, 'YOU WIN!')).toBe('YOUWIN!');
    expect(texts).toContain('CHAMPION OF THE MATCH');
    expect(texts).toContain('You');
    expect(texts).toContain('Computer 2');
    expect(texts).toContain('5/5');
    expect(texts).toContain('4/5');
    expect(texts).toContain('This Match Rating');
    expect(texts).not.toContain('THIRD PLACE');
    expect(texts).not.toContain('LOSER');

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('renders 4-player local mode rankings, role labels, points, and Better luck next time', () => {
    const rankings: WinnerRankingEntry[] = [
      { color: 'yellow', name: 'Player 2', isWinner: true, isHuman: true },
      { color: 'red', name: 'Player 1', isWinner: false, isHuman: true },
      { color: 'blue', name: 'Player 3', isWinner: false, isHuman: true },
      { color: 'green', name: 'Player 4', isWinner: false, isHuman: true },
    ];

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <WinnerScreen
          mode="local"
          rankings={rankings}
          onPlayAgain={jest.fn()}
          onHome={jest.fn()}
        />,
      );
    });

    const texts = getAllTextValues(renderer.root);
    expect(getAnimatedHeadingText(renderer.root, 'VICTORY!')).toBe('VICTORY!');
    expect(texts).toContain('WINNER');
    expect(texts).toContain('RUNNER-UP');
    expect(texts).toContain('THIRD PLACE');
    expect(texts).toContain('LOSER');
    expect(texts).toContain('Better luck next time!');
    expect(texts).toContain('5/5');
    expect(texts).toContain('4/5');
    expect(texts).toContain('3/5');
    expect(texts).toContain('1/5');
    expect(texts.indexOf('Player 2')).toBeLessThan(texts.indexOf('Player 1'));
    expect(texts.indexOf('Player 1')).toBeLessThan(texts.indexOf('Player 3'));
    expect(texts.indexOf('Player 3')).toBeLessThan(texts.indexOf('Player 4'));

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('PLAY AGAIN and HOME fire once and guard against rapid double-taps', () => {
    const onPlayAgain = jest.fn();
    const onHome = jest.fn();
    const rankings: WinnerRankingEntry[] = [
      { color: 'red', name: 'You', isWinner: true, isHuman: true },
      { color: 'yellow', name: 'Computer 2', isWinner: false, isHuman: false },
    ];

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <WinnerScreen
          mode="computer"
          rankings={rankings}
          onPlayAgain={onPlayAgain}
          onHome={onHome}
        />,
      );
    });

    const playAgainBtn = renderer.root.findByProps({
      accessibilityLabel: 'Play Again',
    });
    const homeBtn = renderer.root.findByProps({
      accessibilityLabel: 'Home',
    });

    ReactTestRenderer.act(() => {
      playAgainBtn.props.onPress();
      playAgainBtn.props.onPress();
      homeBtn.props.onPress();
    });

    expect(onPlayAgain).toHaveBeenCalledTimes(1);
    expect(onHome).not.toHaveBeenCalled();

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
