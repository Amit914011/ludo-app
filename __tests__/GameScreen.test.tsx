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

  test('plays dice-roll sound on offline roll, respects debounce, and handles native playback errors safely', () => {
    const { NativeModules, Platform } = require('react-native');
    const {
      DICE_LAND_MS,
      DICE_SPIN_MS,
      DICE_TOTAL_MS,
    } = require('../src/components/Dice');
    const {
      playDiceRollSound,
      resetDiceRollSoundDebounceForTests,
    } = require('../src/utils/soundEffects');

    expect(DICE_SPIN_MS).toBe(650);
    expect(DICE_LAND_MS).toBe(450);
    expect(DICE_TOTAL_MS).toBe(1100);
    expect(DICE_SPIN_MS + DICE_LAND_MS).toBe(1100);

    Platform.OS = 'android';
    const playMock = jest.fn().mockResolvedValue(true);
    NativeModules.SoundEffectsModule = { playDiceRoll: playMock };
    resetDiceRollSoundDebounceForTests();

    // Respects soundEnabled = false
    expect(playDiceRollSound(false)).toBe(false);
    expect(playMock).not.toHaveBeenCalled();

    // Plays on valid roll, debounces duplicate immediate call
    expect(playDiceRollSound(true)).toBe(true);
    expect(playDiceRollSound(true)).toBe(false);
    expect(playMock).toHaveBeenCalledTimes(1);

    // Consecutive roll after debounce window plays again
    jest.spyOn(Date, 'now').mockReturnValueOnce(Date.now() + 500);
    expect(playDiceRollSound(true)).toBe(true);
    expect(playMock).toHaveBeenCalledTimes(2);

    // Playback rejection/throw does not crash
    NativeModules.SoundEffectsModule = {
      playDiceRoll: jest.fn(() => Promise.reject(new Error('Audio fail'))),
    };
    resetDiceRollSoundDebounceForTests();
    expect(() => playDiceRollSound(true)).not.toThrow();

    // Offline GameScreen roll triggers SoundEffectsModule.playDiceRoll and stops on unmount
    const offlinePlayMock = jest.fn().mockResolvedValue(true);
    const offlineStopMock = jest.fn();
    NativeModules.SoundEffectsModule = {
      playDiceRoll: offlinePlayMock,
      stopDiceRoll: offlineStopMock,
    };
    resetDiceRollSoundDebounceForTests();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <GameScreen
          mode="local"
          players={2}
          humanColor="green"
          onBack={jest.fn()}
        />,
      );
    });

    const rollPanel = renderer.root.findAll(
      node => typeof node.props?.onRoll === 'function' && node.props?.canRoll === true,
    )[0];
    ReactTestRenderer.act(() => {
      rollPanel.props.onRoll();
      rollPanel.props.onRoll();
    });
    // Sound starts immediately at 0% once per valid roll (rapid second call is locked)
    expect(offlinePlayMock).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
    expect(offlineStopMock).toHaveBeenCalled();
  });

  test('plays 6 gameplay SFX with event deduplication, mute safety, and UI click handling in GameScreen', () => {
    const { NativeModules, Platform } = require('react-native');
    const {
      playGameplaySfx,
      resetDiceRollSoundDebounceForTests,
    } = require('../src/utils/soundEffects');

    Platform.OS = 'android';
    const playSfxMock = jest.fn().mockResolvedValue(true);
    const stopGameplaySfxMock = jest.fn();
    NativeModules.SoundEffectsModule = {
      playSfx: playSfxMock,
      stopAllGameplaySfx: stopGameplaySfxMock,
    };
    resetDiceRollSoundDebounceForTests();

    // Respects disabled sound
    expect(playGameplaySfx('pile_move', false, 'k1')).toBe(false);
    expect(playSfxMock).not.toHaveBeenCalled();

    // Distinct rapid events all play; duplicate eventKey is ignored
    expect(playGameplaySfx('pile_move', true, 'm1:1:yard')).toBe(true);
    expect(playGameplaySfx('pile_move', true, 'm1:1:yard')).toBe(false);
    expect(playGameplaySfx('safe_spot', true, 'm1:2:safe')).toBe(true);
    expect(playGameplaySfx('collide', true, 'm1:3:collide')).toBe(true);
    expect(playGameplaySfx('home_win', true, 'm1:4:home')).toBe(true);
    expect(playGameplaySfx('cheer', true, 'm1:cheer')).toBe(true);
    expect(playSfxMock.mock.calls.map((c: unknown[]) => c[0])).toEqual([
      'pile_move',
      'safe_spot',
      'collide',
      'home_win',
      'cheer',
    ]);

    // Native rejection does not throw
    NativeModules.SoundEffectsModule = {
      playSfx: jest.fn(() => Promise.reject(new Error('Audio fail'))),
    };
    resetDiceRollSoundDebounceForTests();
    expect(() => playGameplaySfx('ui', true)).not.toThrow();

    // Offline GameScreen UI button plays 'ui' and stops gameplay SFX on leave
    playSfxMock.mockClear();
    NativeModules.SoundEffectsModule = {
      playSfx: playSfxMock,
      stopAllGameplaySfx: stopGameplaySfxMock,
    };
    resetDiceRollSoundDebounceForTests();

    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <GameScreen
          mode="computer"
          players={2}
          humanColor="green"
          onBack={onBack}
        />,
      );
    });

    const backBtn = renderer.root.findByProps({ accessibilityLabel: 'Go back' });
    ReactTestRenderer.act(() => {
      backBtn.props.onPress();
    });
    expect(playSfxMock).toHaveBeenCalledWith('ui');

    const leaveBtn = renderer.root.findByProps({ accessibilityLabel: 'Leave' });
    ReactTestRenderer.act(() => {
      leaveBtn.props.onPress();
    });
    expect(stopGameplaySfxMock).toHaveBeenCalled();

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
