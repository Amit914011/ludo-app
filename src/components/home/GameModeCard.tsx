import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  AlertBadge,
  GOLD,
  GOLD_DARK,
  makeBox,
  makeTxt,
} from './homeLayout';

export type GameModeCardProps = {
  x: number;
  y: number;
  s: number;
  sy: number;
  title: string;
  players: string;
  icon: React.ReactNode;
  alertX?: number;
  onPress: () => void;
};

export default function GameModeCard({
  x,
  y,
  s,
  sy,
  title,
  players,
  icon,
  alertX,
  onPress,
}: GameModeCardProps) {
  const box = makeBox(s, sy);
  const txt = makeTxt(s);

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.82}
        onPress={onPress}
        style={box(x, y, 225, 163, {
          backgroundColor: GOLD,
          borderWidth: 4 * s,
          borderColor: GOLD_DARK,
          borderRadius: 26 * s,
          overflow: 'hidden',
          elevation: 8,
        })}
      >
        <View
          style={{
            margin: 5 * s,
            height: 92 * sy,
            backgroundColor: '#0B3F8F',
            borderTopLeftRadius: 20 * s,
            borderTopRightRadius: 20 * s,
            borderWidth: 2 * s,
            borderColor: '#1F6FD6',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </View>

        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={txt(30, '#FFF', {
              textAlign: 'center',
              lineHeight: 33 * s,
            })}
          >
            {title}
          </Text>
        </View>
      </TouchableOpacity>

      {alertX !== undefined && <AlertBadge x={alertX} y={y - 6} s={s} sy={sy} />}

      <View
        pointerEvents="none"
        style={box(x, y + 172, 225, 30, {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <View
          style={{
            width: 14 * s,
            height: 14 * s,
            borderRadius: 7 * s,
            backgroundColor: '#3CE05A',
            marginRight: 8 * s,
          }}
        />

        <Text style={txt(22)}>Players: {players}</Text>
      </View>
    </>
  );
}
