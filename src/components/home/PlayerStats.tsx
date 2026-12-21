import React from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { Avatar, PhoneThumb } from '../LudoArt';
import {
  formatDuration,
  formatNumber,
  type HomeScreenUser,
  makeBox,
  makeTxt,
} from './homeLayout';

export const showPlayerStatsAlert = (user: HomeScreenUser | null) => {
  if (!user) {
    Alert.alert('Player Profile', 'User profile is not available yet.');
    return;
  }

  const playerName =
    user.displayName?.trim() || user.username?.trim() || 'Player';
  const coins = user.wallet?.coins ?? 0;
  const gems = user.wallet?.gems ?? 0;
  const level = user.level ?? 1;
  const experience = user.experience ?? 0;

  const gamesPlayed = user.stats?.gamesPlayed ?? 0;
  const gamesWon = user.stats?.gamesWon ?? 0;
  const gamesLost = user.stats?.gamesLost ?? 0;
  const gamesDrawn = user.stats?.gamesDrawn ?? 0;
  const totalKills = user.stats?.totalKills ?? 0;
  const totalMoves = user.stats?.totalMoves ?? 0;
  const totalPlayTimeSeconds = user.stats?.totalPlayTimeSeconds ?? 0;
  const currentWinStreak = user.stats?.currentWinStreak ?? 0;
  const bestWinStreak = user.stats?.bestWinStreak ?? 0;

  const rating = user.competitive?.rating ?? 1000;
  const rankedGamesPlayed = user.competitive?.rankedGamesPlayed ?? 0;
  const tier = user.competitive?.tier ?? 'bronze';
  const friendsCount = user.social?.friendsCount ?? 0;

  Alert.alert(
    'Player Statistics',
    [
      `Name: ${playerName}`,
      `Player ID: ${user.playerId || 'Not assigned'}`,
      `Username: ${user.username || 'Not available'}`,
      `Email: ${user.email || 'Not available'}`,
      `Account status: ${user.accountStatus || 'Not available'}`,
      `Email verified: ${user.emailVerified ? 'Yes' : 'No'}`,
      '',
      `Level: ${formatNumber(level)}`,
      `Experience: ${formatNumber(experience)} XP`,
      `Coins: ${formatNumber(coins)}`,
      `Gems: ${formatNumber(gems)}`,
      '',
      `Games played: ${formatNumber(gamesPlayed)}`,
      `Games won: ${formatNumber(gamesWon)}`,
      `Games lost: ${formatNumber(gamesLost)}`,
      `Games drawn: ${formatNumber(gamesDrawn)}`,
      `Total kills: ${formatNumber(totalKills)}`,
      `Total moves: ${formatNumber(totalMoves)}`,
      `Play time: ${formatDuration(totalPlayTimeSeconds)}`,
      `Current win streak: ${formatNumber(currentWinStreak)}`,
      `Best win streak: ${formatNumber(bestWinStreak)}`,
      '',
      `Rating: ${formatNumber(rating)}`,
      `Rank tier: ${tier.toUpperCase()}`,
      `Ranked games: ${formatNumber(rankedGamesPlayed)}`,
      `Friends: ${formatNumber(friendsCount)}`,
      `Role: ${user.role || 'player'}`,
      `Language: ${user.preferredLanguage || 'en'}`,
      `Country: ${user.countryCode || 'Not set'}`,
    ].join('\n'),
    [{ text: 'Close', style: 'cancel' }],
  );
};

export type PlayerStatsProps = {
  s: number;
  sy: number;
  level: number;
  experience: number;
  onPressStats: () => void;
};

export default function PlayerStats({
  s,
  sy,
  level,
  experience,
  onPressStats,
}: PlayerStatsProps) {
  const box = makeBox(s, sy);
  const txt = makeTxt(s);

  return (
    <>
      {/* Real player level */}
      <View
        style={box(10, 375, 64, 70, {
          alignItems: 'center',
          zIndex: 4,
        })}
      >
        <Text style={{ fontSize: 46 * s }}>👑</Text>
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPressStats}
        style={box(22, 420, 40, 34, {
          borderRadius: 17 * s,
          backgroundColor: '#D62A2A',
          borderWidth: 3 * s,
          borderColor: '#FFF',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 5,
        })}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={txt(24, '#FFF', { textShadowRadius: 0 })}
        >
          {formatNumber(level)}
        </Text>
      </TouchableOpacity>

      <View
        style={box(34, 452, 14, 288, {
          backgroundColor: '#1F57E0',
          borderWidth: 2 * s,
          borderColor: '#A9CBFF',
        })}
      />

      {/* Experience shown instead of the previous hardcoded 0/3 */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPressStats}
        style={box(-8, 725, 100, 36)}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[txt(23, '#FFF'), { transform: [{ rotate: '-90deg' }] }]}
        >
          {formatNumber(experience)} XP
        </Text>
      </TouchableOpacity>

      {/* Second avatar */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPressStats}
        style={{
          position: 'absolute',
          left: 12 * s,
          top: 772 * sy,
          width: 62 * s,
          height: 62 * s,
          borderRadius: 31 * s,
          overflow: 'hidden',
          borderWidth: 4 * s,
          borderColor: '#B7C7DE',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Avatar size={54 * s} />
      </TouchableOpacity>

      <View style={box(18, 842, 50, 100)}>
        <PhoneThumb width={50 * s} height={100 * sy} />
      </View>
    </>
  );
}
