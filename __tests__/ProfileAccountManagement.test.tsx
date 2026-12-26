/**
 * @format
 */

import React from 'react';
import { NativeModules } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ToastProvider } from '../src/components/ArenaToast';
import HomeScreen from '../src/screens/HomeScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import {
  changePasswordRequest,
  getUserProfileRequest,
  removeProfilePhotoRequest,
  updateUserProfileRequest,
  uploadProfilePhotoRequest,
} from '../src/services/serviceApi';

jest.setTimeout(45000);

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('../src/services/serviceApi', () => ({
  getUserProfileRequest: jest.fn(),
  updateUserProfileRequest: jest.fn(),
  uploadProfilePhotoRequest: jest.fn(),
  removeProfilePhotoRequest: jest.fn(),
  changePasswordRequest: jest.fn(),
}));

jest.mock('../src/services/settingsStorage', () => ({
  fetchFeatureFlags: jest.fn().mockResolvedValue({}),
  requestDeleteAccountApi: jest.fn(),
  useSettings: () => ({
    settings: {
      soundEnabled: true,
      musicEnabled: true,
      vibrationEnabled: true,
      showOnlineStatus: true,
      language: 'en',
      notifications: {
        friend_invite: true,
        tournament_starting: true,
        daily_reward_ready: true,
        match_found: true,
      },
    },
    updateSettings: jest.fn(),
  }),
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
}), { virtual: true });

describe('Profile & Account Management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('HomeScreen displays authenticated user profile photo and falls back on error or user switch', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <HomeScreen
            user={{
              id: 'u1',
              username: 'alice',
              displayName: 'Alice',
              avatar: 'royal',
              profileImageUrl: '/uploads/avatars/u1_abc.png',
              level: 3,
            }}
            entryMode="online"
            accessToken="tok_a"
            onLogout={jest.fn()}
          />
        </ToastProvider>,
      );
    });

    const img = renderer.root
      .findAllByProps({ testID: 'home-profile-avatar' })
      .find(n => Boolean(n.props?.source?.uri));
    expect(img).toBeTruthy();
    expect(img!.props.source.uri).toContain('/uploads/avatars/u1_abc.png');

    // Broken image URL triggers fallback to SVG PlayerAvatar
    await act(async () => {
      img!.props.onError();
    });
    expect(
      renderer.root
        .findAllByProps({ testID: 'home-profile-avatar' })
        .filter(n => Boolean(n.props?.source?.uri)),
    ).toHaveLength(0);

    // Switching to User B with no custom photo displays User B without stale User A image
    await act(async () => {
      renderer.update(
        <ToastProvider>
          <HomeScreen
            user={{
              id: 'u2',
              username: 'bob',
              displayName: 'Bob',
              avatar: 'gold',
              profileImageUrl: null,
              level: 2,
            }}
            entryMode="online"
            accessToken="tok_b"
            onLogout={jest.fn()}
          />
        </ToastProvider>,
      );
    });
    expect(
      renderer.root
        .findAllByProps({ testID: 'home-profile-avatar' })
        .filter(n => Boolean(n.props?.source?.uri)),
    ).toHaveLength(0);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('SettingsScreen edits profile, uploads/removes photo, saves avatar, and changes password', async () => {
    (getUserProfileRequest as jest.Mock).mockResolvedValue({
      success: true,
      data: {
        user: {
          _id: 'u1',
          username: 'alice',
          displayName: 'Alice',
          email: 'alice@example.com',
          playerId: 'LA-1111',
          avatar: 'default',
          profileImageUrl: null,
        },
      },
    });
    (updateUserProfileRequest as jest.Mock).mockResolvedValue({ success: true });
    (uploadProfilePhotoRequest as jest.Mock).mockResolvedValue({
      success: true,
      data: {
        user: {
          _id: 'u1',
          username: 'alice_pro',
          displayName: 'Alice Pro',
          email: 'alice@example.com',
          avatar: 'royal',
          profileImageUrl: '/uploads/avatars/u1_new.png',
        },
      },
    });
    (removeProfilePhotoRequest as jest.Mock).mockResolvedValue({ success: true });
    (changePasswordRequest as jest.Mock).mockResolvedValue({ success: true });

    NativeModules.ImagePickerManager = {};
    const { launchImageLibrary } = require('react-native-image-picker');
    (launchImageLibrary as jest.Mock).mockResolvedValue({
      assets: [
        {
          uri: 'file:///tmp/photo.png',
          type: 'image/png',
          fileSize: 1024,
          base64: 'iVBORw0KGgo=',
        },
      ],
    });

    const onProfileUpdated = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <SettingsScreen
            accessToken="tok_a"
            onProfileUpdated={onProfileUpdated}
            onBack={jest.fn()}
            onLogout={jest.fn()}
          />
        </ToastProvider>,
      );
    });

    // Edit display name & username
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'settings-displayname-input' })
        .props.onChangeText('Alice Pro');
      renderer.root
        .findByProps({ testID: 'settings-username-input' })
        .props.onChangeText('alice_pro');
    });
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'settings-save-profile-btn' })
        .props.onPress();
    });
    expect(updateUserProfileRequest).toHaveBeenCalledWith('tok_a', {
      displayName: 'Alice Pro',
      username: 'alice_pro',
    });

    // Pick photo -> preview -> confirm upload -> remove photo
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'settings-pick-photo-btn' })
        .props.onPress();
    });
    expect(
      renderer.root.findByProps({ testID: 'settings-photo-preview' }),
    ).toBeTruthy();

    await act(async () => {
      renderer.root
        .findByProps({ testID: 'settings-confirm-photo-btn' })
        .props.onPress();
    });
    expect(uploadProfilePhotoRequest).toHaveBeenCalledWith('tok_a', {
      mimeType: 'image/png',
      dataBase64: 'iVBORw0KGgo=',
    });

    await act(async () => {
      renderer.root
        .findByProps({ testID: 'settings-remove-photo-btn' })
        .props.onPress();
    });
    expect(removeProfilePhotoRequest).toHaveBeenCalledWith('tok_a');

    // Change password
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'settings-current-password' })
        .props.onChangeText('OldPass123!');
      renderer.root
        .findByProps({ testID: 'settings-new-password' })
        .props.onChangeText('NewPass123!');
      renderer.root
        .findByProps({ testID: 'settings-confirm-password' })
        .props.onChangeText('NewPass123!');
    });
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'settings-change-password-btn' })
        .props.onPress();
    });
    expect(changePasswordRequest).toHaveBeenCalledWith('tok_a', {
      currentPassword: 'OldPass123!',
      newPassword: 'NewPass123!',
    });

    expect(onProfileUpdated).toHaveBeenCalledTimes(3);

    await act(async () => {
      renderer.unmount();
    });
  });
});
