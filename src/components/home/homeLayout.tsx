import React from 'react';
import { Text, TextStyle, View, ViewStyle } from 'react-native';
import { FONTS } from '../../theme/typography';

export const GOLD = '#FFC21A';
export const GOLD_DARK = '#D98E00';
export const BASE_BLUE = '#1D5CB5';

export const DESIGN_W = 720;
export const DESIGN_H = 1280;
export const TOP_PADDING = 40;

export type HomeGameMode = 'computer' | 'local';
export type HomePlayerColor = 'blue' | 'red' | 'green' | 'yellow';
export type HomeScreenName = 'home' | 'playerSelection' | 'game';

/**
 * Matches the public user profile returned by the backend.
 * All fields are optional to keep this component compatible
 * with profiles that have not yet received every field.
 */
export type HomeScreenUser = {
  id?: string;
  _id?: string;
  playerId?: string | null;
  username?: string;
  displayName?: string;
  email?: string;
  role?: 'player' | 'admin';
  accountStatus?: 'active' | 'suspended' | 'deleted';
  emailVerified?: boolean;
  avatar?: string;
  profileImageUrl?: string | null;
  countryCode?: string | null;
  preferredLanguage?: 'en' | 'hi';
  level?: number;
  experience?: number;
  wallet?: {
    coins?: number;
    gems?: number;
  };
  stats?: {
    gamesPlayed?: number;
    gamesWon?: number;
    gamesLost?: number;
    gamesDrawn?: number;
    totalKills?: number;
    totalMoves?: number;
    totalPlayTimeSeconds?: number;
    currentWinStreak?: number;
    bestWinStreak?: number;
  };
  competitive?: {
    rating?: number;
    rankedGamesPlayed?: number;
    tier?: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'master';
  };
  social?: {
    friendsCount?: number;
  };
  lastLoginAt?: string | null;
  passwordChangedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type HomeScale = {
  s: number;
  sy: number;
};

export const formatNumber = (value: number | undefined | null): string => {
  const safeValue = Number(value ?? 0);
  return (Number.isFinite(safeValue) ? safeValue : 0).toLocaleString('en-IN');
};

export const formatDuration = (seconds: number | undefined): string => {
  const totalSeconds = Math.max(0, Math.floor(Number(seconds ?? 0)));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  return `${hours}h ${minutes}m`;
};

export const makeBox =
  (s: number, sy: number) =>
  (
    x: number,
    y: number,
    w: number,
    h: number,
    extra?: ViewStyle,
  ): ViewStyle => ({
    position: 'absolute',
    left: x * s,
    top: y * sy,
    width: w * s,
    height: h * s,
    ...extra,
  });

export const makeTxt =
  (s: number) =>
  (size: number, color = '#FFFFFF', extra?: TextStyle): TextStyle => ({
    color,
    fontSize: size * s,
    fontFamily: FONTS.display,
    textShadowColor: '#03193F',
    textShadowOffset: { width: 1.5 * s, height: 2.5 * s },
    textShadowRadius: 3 * s,
    ...extra,
  });

export const makePill =
  (s: number, sy: number) =>
  (x: number, y: number, w: number, h: number): ViewStyle =>
    makeBox(s, sy)(x, y, w, h, {
      backgroundColor: '#0B4AA6',
      borderWidth: 4 * s,
      borderColor: GOLD,
      borderRadius: (h / 2) * s,
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 8 * s,
    });

export const makeGoldFrame =
  (s: number, sy: number) =>
  (x: number, y: number, w: number, h: number, r = 26): ViewStyle =>
    makeBox(s, sy)(x, y, w, h, {
      backgroundColor: '#0B3F8F',
      borderWidth: 5 * s,
      borderColor: GOLD,
      borderRadius: r * s,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 8,
    });

export const AlertBadge = ({
  x,
  y,
  s,
  sy,
}: {
  x: number;
  y: number;
  s: number;
  sy: number;
}) => {
  const badgeSize = 38 * s;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x * s,
        top: y * sy,
        width: badgeSize,
        height: badgeSize,
        aspectRatio: 1,
        borderRadius: badgeSize / 2,
        backgroundColor: '#D62A2A',
        borderWidth: 3 * s,
        borderColor: GOLD,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 40,
        elevation: 8,
      }}
    >
      <Text
        style={{
          color: '#FFFFFF',
          fontSize: 26 * s,
          fontFamily: FONTS.display,
          textAlign: 'center',
          includeFontPadding: false,
          textShadowRadius: 0,
        }}
      >
        !
      </Text>
    </View>
  );
};
