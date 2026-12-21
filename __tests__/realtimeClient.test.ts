/**
 * @format
 */

import { RealtimeClient } from '../src/services/realtimeClient';

type Listener = (...args: any[]) => void;

interface MockSocket {
  connected: boolean;
  on: jest.Mock<MockSocket, [string, Listener]>;
  emit: jest.Mock;
  disconnect: jest.Mock;
  removeAllListeners: jest.Mock;
  trigger: (event: string, ...args: unknown[]) => void;
  listenerCount: (event: string) => number;
}

function createMockSocket() {
  const listeners = new Map<string, Listener[]>();
  const socket: MockSocket = {
    connected: false,
    on: jest.fn<MockSocket, [string, Listener]>((event: string, fn: Listener) => {
      const list = listeners.get(event) ?? [];
      list.push(fn);
      listeners.set(event, list);
      return socket;
    }),
    emit: jest.fn(),
    disconnect: jest.fn(() => {
      socket.connected = false;
    }),
    removeAllListeners: jest.fn(() => {
      listeners.clear();
    }),
    trigger(event: string, ...args: unknown[]) {
      if (event === 'connect') socket.connected = true;
      if (event === 'disconnect') socket.connected = false;
      (listeners.get(event) ?? []).forEach(fn => fn(...args));
    },
    listenerCount(event: string) {
      return (listeners.get(event) ?? []).length;
    },
  };
  return socket;
}

describe('RealtimeClient', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('connects once per token, sends presence:ping, and cleans up listeners on disconnect', () => {
    const mockSocket = createMockSocket();
    const factory = jest.fn(() => mockSocket as never);
    const client = new RealtimeClient(factory);
    const states: string[] = [];
    client.setCallbacks({ onStateChange: s => states.push(s) });

    client.connect('token-1');
    // Duplicate connect with same token does not create a second socket
    client.connect('token-1');
    expect(factory).toHaveBeenCalledTimes(1);
    expect(client.getState()).toBe('connecting');

    mockSocket.trigger('connect');
    expect(client.getState()).toBe('connected');
    expect(client.sendPing()).toBe(true);
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'presence:ping',
      {},
      undefined,
    );

    client.disconnect();
    expect(mockSocket.removeAllListeners).toHaveBeenCalledTimes(1);
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
    expect(client.getState()).toBe('disconnected');
    expect(states).toEqual(['connecting', 'connected', 'disconnected']);
  });

  test('handles SESSION_EXPIRED connect_error via onAuthError and network errors safely', () => {
    const mockSocket = createMockSocket();
    const client = new RealtimeClient(() => mockSocket as never);
    const onAuthError = jest.fn();
    client.setCallbacks({ onAuthError });

    client.connect('expired-token');
    mockSocket.trigger('connect_error', new Error('SESSION_EXPIRED'));

    expect(onAuthError).toHaveBeenCalledWith('SESSION_EXPIRED');
    expect(client.getState()).toBe('disconnected');

    // Network transport error transitions to error state without calling onAuthError
    const mockSocket2 = createMockSocket();
    const client2 = new RealtimeClient(() => mockSocket2 as never);
    const onAuthError2 = jest.fn();
    client2.setCallbacks({ onAuthError: onAuthError2 });

    client2.connect('valid-token');
    mockSocket2.trigger('connect_error', new Error('xhr poll error'));

    expect(onAuthError2).not.toHaveBeenCalled();
    expect(client2.getState()).toBe('error');

    client2.disconnect();
  });
});
