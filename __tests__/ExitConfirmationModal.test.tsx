import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import ExitConfirmationModal from '../src/components/ExitConfirmationModal';

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Defs: 'Defs',
  LinearGradient: 'LinearGradient',
  Rect: 'Rect',
  Stop: 'Stop',
}));

describe('ExitConfirmationModal', () => {
  test('renders Ludo Arena Exit confirmation and handles Stay, Exit, and Android back', () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ExitConfirmationModal
          visible
          onCancel={onCancel}
          onConfirm={onConfirm}
        />,
      );
    });

    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children as string);

    expect(texts).toContain('Exit Ludo Dice?');
    expect(texts).toContain('Are you sure you want to leave the game?');
    expect(texts).toContain('Stay');
    expect(texts).toContain('Exit Game');

    const stayBtn = renderer.root.findByProps({ accessibilityLabel: 'Stay' });
    ReactTestRenderer.act(() => {
      stayBtn.props.onPress();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    const exitBtn = renderer.root.findByProps({
      accessibilityLabel: 'Exit Game',
    });
    ReactTestRenderer.act(() => {
      exitBtn.props.onPress();
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);

    const modal = renderer.root.findByProps({ statusBarTranslucent: true });
    ReactTestRenderer.act(() => {
      modal.props.onRequestClose();
    });
    expect(onCancel).toHaveBeenCalledTimes(2);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });

  test('renders Logout confirmation variant and invokes cancel/logout independently', () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ExitConfirmationModal
          visible
          onCancel={onCancel}
          onConfirm={onConfirm}
          title="Confirm Logout"
          message="Are you sure you want to log out of Ludo Arena?"
          subtitle=""
          cancelText="Stay"
          confirmText="Logout"
        />,
      );
    });

    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => n.props.children as string);

    expect(texts).toContain('Confirm Logout');
    expect(texts).toContain('Are you sure you want to log out of Ludo Arena?');

    const stayBtn = renderer.root.findByProps({ accessibilityLabel: 'Stay' });
    ReactTestRenderer.act(() => {
      stayBtn.props.onPress();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    const logoutBtn = renderer.root.findByProps({
      accessibilityLabel: 'Logout',
    });
    ReactTestRenderer.act(() => {
      logoutBtn.props.onPress();
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => {
      renderer.unmount();
    });
  });
});
