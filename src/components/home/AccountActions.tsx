import React from 'react';
import { Alert, Text, TouchableOpacity } from 'react-native';
import { GOLD } from './homeLayout';
import { FONTS } from '../../theme/typography';

export const askLogoutConfirm = (
  isLoggingOut: boolean,
  onConfirmLogout: () => Promise<void> | void,
) => {
  if (isLoggingOut) {
    return;
  }

  Alert.alert(
    'Logout',
    'Are you sure you want to log out of your Ludo Dice account?',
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
  isAuthenticated?: boolean;
  isLoggingOut: boolean;
  onPressAuthAction: () => void;
};

export default function AccountActions({
  s,
  sy,
  isAuthenticated = true,
  isLoggingOut,
  onPressAuthAction,
}: AccountActionsProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={isAuthenticated && isLoggingOut}
      onPress={onPressAuthAction}
      accessibilityRole="button"
      accessibilityLabel={isAuthenticated ? 'Logout' : 'Login'}
      style={{
        position: 'absolute',
        top: 68 * sy,
        left: 12 * s,
        minHeight: 42 * s,
        paddingHorizontal: 12 * s,
        borderRadius: 12 * s,
        borderWidth: 2 * s,
        borderColor: GOLD,
        backgroundColor: isAuthenticated ? '#8E1825' : '#0B3F8F',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        elevation: 10,
        opacity: isAuthenticated && isLoggingOut ? 0.6 : 1,
      }}
    >
      <Text
        style={{
          color: '#FFFFFF',
          fontSize: 20 * s,
          fontFamily: FONTS.button,
        }}
      >
        {!isAuthenticated
          ? '↪ Login'
          : isLoggingOut
          ? 'Logging out...'
          : '↪ Logout'}
      </Text>
    </TouchableOpacity>
  );
}
