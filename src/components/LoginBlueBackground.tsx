import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

export const LOGIN_BLUE_BG = require('../assets/loginBlueBg.jpg');
export const LOGIN_BG_IMG_W = 756;
export const LOGIN_BG_IMG_H = 1344;

export function getLoginBackgroundMetrics(width: number, height: number) {
  const bgScale = Math.max(
    Math.max(1, width) / LOGIN_BG_IMG_W,
    Math.max(1, height) / LOGIN_BG_IMG_H,
  );
  const bgWidth = LOGIN_BG_IMG_W * bgScale;
  const bgHeight = LOGIN_BG_IMG_H * bgScale;
  return { bgWidth, bgHeight };
}

export default function LoginBlueBackground({
  width,
  height,
  testID = 'login-blue-bg',
}: {
  width: number;
  height: number;
  testID?: string;
}) {
  const { bgWidth, bgHeight } = getLoginBackgroundMetrics(width, height);

  return (
    <View pointerEvents="none" style={styles.bgLayer}>
      <Image
        testID={testID}
        source={LOGIN_BLUE_BG}
        resizeMode="contain"
        style={{ width: bgWidth, height: bgHeight }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bgLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
});
