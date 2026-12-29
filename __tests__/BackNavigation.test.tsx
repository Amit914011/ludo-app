import React from 'react';
import { BackHandler } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import OnlineLobbyScreen from '../src/screens/OnlineLobbyScreen';
import ProfileHistoryScreen from '../src/screens/ProfileHistoryScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import TournamentsScreen from '../src/screens/TournamentsScreen';
import * as profileApi from '../src/services/profileLeaderboardApi';
import * as settingsStorage from '../src/services/settingsStorage';
import * as tournamentsApi from '../src/services/tournamentsApi';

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

jest.mock('../src/services/walletApi', () => ({
  fetchTiersConfig: jest.fn().mockResolvedValue({
    liveCoinTiersEnabled: false,
    tiers: [],
  }),
  fetchModesConfig: jest.fn().mockResolvedValue({ modes: [] }),
}));

jest.mock('../src/services/realtimeClient', () => ({
  realtimeClient: {
    onQueueStatus: jest.fn(() => () => {}),
    onRoomUpdate: jest.fn(() => () => {}),
    onRoomKicked: jest.fn(() => () => {}),
    onMatchStart: jest.fn(() => () => {}),
    onMatchActive: jest.fn(() => () => {}),
    cancelQueue: jest.fn().mockResolvedValue({ ok: true }),
    leaveRoom: jest.fn().mockResolvedValue({ ok: true }),
  },
}));

describe('Consistent Back Navigation', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('TournamentsScreen shows bottom-left back button on list & detail and handles BackHandler', async () => {
    const handlers: Array<() => boolean> = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => {
      handlers.push(fn as () => boolean);
      return { remove: jest.fn() } as any;
    });

    const sampleTournament = {
      tournamentId: 't1',
      title: 'Weekend Cup',
      format: 'single_elim',
      rulesetId: 'classic@1',
      entryType: 'free' as const,
      entryFee: 0,
      capacity: 8,
      minPlayers: 2,
      registeredCount: 2,
      state: 'REGISTRATION_OPEN' as const,
      prizeSplit: [70, 30],
      rounds: [],
    };

    jest.spyOn(tournamentsApi, 'fetchTournaments').mockResolvedValue({
      liveCoinTournamentsEnabled: false,
      tournaments: [sampleTournament as any],
    });
    jest.spyOn(tournamentsApi, 'fetchTournamentDetail').mockResolvedValue({
      liveCoinTournamentsEnabled: false,
      tournament: sampleTournament as any,
      entries: [],
      myEntry: null,
    });

    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <TournamentsScreen
          accessToken="tok"
          currentUserId="u1"
          onBack={onBack}
        />,
      );
    });

    // List view has bottom-left ArcadeBackButton
    const listBackBtn = renderer.root.findByProps({
      testID: 'tournaments-back-btn',
    });
    expect(listBackBtn).toBeTruthy();

    // Open detail view
    const itemBtn = renderer.root.findByProps({
      accessibilityLabel: 'Open tournament Weekend Cup',
    });
    await act(async () => {
      await itemBtn.props.onPress();
    });

    const detailBackBtn = renderer.root.findByProps({
      testID: 'tournament-detail-back-btn',
    });
    expect(detailBackBtn).toBeTruthy();

    // System Back on detail view returns to list, not onBack()
    await act(async () => {
      handlers[handlers.length - 1]();
    });
    expect(onBack).not.toHaveBeenCalled();
    expect(
      renderer.root.findByProps({ testID: 'tournaments-back-btn' }),
    ).toBeTruthy();

    // System Back on list view calls onBack()
    await act(async () => {
      handlers[handlers.length - 1]();
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('SettingsScreen hides visible back button and returns on system Back', async () => {
    const handlers: Array<() => boolean> = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => {
      handlers.push(fn as () => boolean);
      return { remove: jest.fn() } as any;
    });
    jest.spyOn(settingsStorage, 'useSettings').mockReturnValue({
      settings: {
        soundEnabled: true,
        musicEnabled: true,
        vibrationEnabled: true,
        showOnlineStatus: true,
        language: 'en',
        notifications: {
          friend_invite: true,
          match_ready: true,
          tournament_start: true,
          promo_reward: true,
        },
      },
      updateSettings: jest.fn(),
    } as any);
    jest
      .spyOn(settingsStorage, 'fetchFeatureFlags')
      .mockResolvedValue({} as any);

    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <SettingsScreen
          accessToken="tok"
          onBack={onBack}
          onLogout={jest.fn()}
        />,
      );
    });

    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => String(n.props.children).toUpperCase());
    expect(texts).not.toContain('BACK');

    await act(async () => {
      handlers[handlers.length - 1]();
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('ProfileHistoryScreen hides visible back button and returns on system Back', async () => {
    const handlers: Array<() => boolean> = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, fn) => {
      handlers.push(fn as () => boolean);
      return { remove: jest.fn() } as any;
    });
    jest.spyOn(profileApi, 'fetchMyProfileApi').mockResolvedValue({
      displayName: 'Player One',
      playerId: 'LA-1',
      level: 3,
      xp: 120,
      vipTier: 0,
      stats: { matchesPlayed: 5, wins: 3, winRate: 60, bestStreak: 2 },
    } as any);
    jest.spyOn(profileApi, 'fetchMatchHistoryApi').mockResolvedValue({
      items: [],
      nextCursor: null,
      hasMore: false,
    });

    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ProfileHistoryScreen accessToken="tok" onBack={onBack} />,
      );
    });

    const texts = renderer.root
      .findAll(n => typeof n.props?.children === 'string')
      .map(n => String(n.props.children).toUpperCase());
    expect(texts).not.toContain('BACK');

    await act(async () => {
      handlers[handlers.length - 1]();
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('OnlineLobbyScreen prevents duplicate onBack calls from rapid back actions', async () => {
    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineLobbyScreen
          initialMode="quickMatch"
          currentUserId="u1"
          onBack={onBack}
        />,
      );
    });

    const backBtn = renderer.root.findByProps({ testID: 'lobby-back-btn' });
    await act(async () => {
      backBtn.props.onPress();
      backBtn.props.onPress();
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.unmount();
    });
  });
});
