import React from 'react';
import { Alert, Text, TouchableOpacity } from 'react-native';
import { GOLD } from './homeLayout';

export const askLogoutConfirm = (
  isLoggingOut: boolean,
  onConfirmLogout: () => Promise<void> | void,
) => {
  if (isLoggingOut) {
    return;
  }

  Alert.alert(
    'Logout',
    'Are you sure you want to log out of your Ludo Arena account?',
    [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: onConfirmLogout,
      },
    ],
  );
};

export type AccountActionsProps = {
  s: number;
  sy: number;
  entryMode?: 'offline' | 'online';
  isLoggingOut: boolean;
  onPressLogout: () => void;
};

export default function AccountActions({
  s,
  sy,
  entryMode = 'online',
  isLoggingOut,
  onPressLogout,
}: AccountActionsProps) {
  const isOffline = entryMode === 'offline';

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={!isOffline && isLoggingOut}
      onPress={onPressLogout}
      accessibilityRole="button"
      accessibilityLabel={isOffline ? 'Switch Mode' : 'Logout'}
      style={{
        position: 'absolute',
        top: 68 * sy,
        left: 12 * s,
        minHeight: 42 * sy,
        paddingHorizontal: 12 * s,
        borderRadius: 12 * s,
        borderWidth: 2 * s,
        borderColor: GOLD,
        backgroundColor: '#8E1825',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        elevation: 10,
        opacity: !isOffline && isLoggingOut ? 0.6 : 1,
      }}
    >
      <Text
        style={{
          color: '#FFFFFF',
          fontSize: 20 * s,
          fontWeight: '900',
        }}
      >
        {isOffline
          ? '⇄ Mode'
          : isLoggingOut
          ? 'Logging out...'
          : '↪ Logout'}
      </Text>
    </TouchableOpacity>
  );
}
