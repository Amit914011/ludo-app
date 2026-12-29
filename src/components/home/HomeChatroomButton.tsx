import React from 'react';
import { Image, TouchableOpacity, View } from 'react-native';
import { makeBox } from './homeLayout';

const CHATROOM_IMAGE = require('../../assets/home/Chatroom.gif');

export type HomeChatroomButtonProps = {
  s: number;
  sy: number;
  onPress: () => void;
};

export default function HomeChatroomButton({
  s,
  sy,
  onPress,
}: HomeChatroomButtonProps) {
  const box = makeBox(s, sy);

  return (
      <View style={box(0, 938, 720, 196)}>
      <TouchableOpacity
        activeOpacity={0.86}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Chatroom"
        style={{ flex: 1 }}
      >
        <Image
          source={CHATROOM_IMAGE}
          resizeMode="contain"
          style={{ width: '100%', height: '100%' }}
        />
      </TouchableOpacity>
    </View>
  );
}
