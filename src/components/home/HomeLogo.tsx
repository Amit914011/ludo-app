import React from 'react';
import { Image, Text, View } from 'react-native';
import { FloatingItem } from '../HomeAnimations';
import { Crown } from '../LudoArt';
import { GOLD, makeBox, makeTxt } from './homeLayout';

const LUDO_UI = require('../../assets/ludoUI.png');

export type HomeLogoProps = {
  s: number;
  sy: number;
};

const LetterCircle = ({
  x,
  letter,
  color,
  s,
  sy,
}: {
  x: number;
  letter: string;
  color: string;
  s: number;
  sy: number;
}) => (
  <View
    style={{
      position: 'absolute',
      left: x * s,
      top: 150 * sy,
      width: 80 * s,
      height: 80 * s,
      borderRadius: 40 * s,
      backgroundColor: '#FFFFFF',
      borderWidth: 9 * s,
      borderColor: color,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 8,
    }}
  >
    <Text
      style={{
        color,
        fontSize: 44 * s,
        fontWeight: '900',
        textAlign: 'center',
        includeFontPadding: false,
      }}
    >
      {letter}
    </Text>
  </View>
);

export default function HomeLogo({ s, sy }: HomeLogoProps) {
  const box = makeBox(s, sy);
  const txt = makeTxt(s);

  return (
    <>
      {/* Ludo logo */}
      <LetterCircle x={182} letter="L" color="#2D8CF0" s={s} sy={sy} />
      <LetterCircle x={270} letter="U" color="#E53935" s={s} sy={sy} />
      <LetterCircle x={358} letter="D" color="#43B649" s={s} sy={sy} />
      <LetterCircle x={446} letter="O" color="#F7C51E" s={s} sy={sy} />

      <View style={box(148, 70, 150, 110, { zIndex: 6 })}>
        <FloatingItem amplitude={4 * sy} duration={1800}>
          <Crown width={130 * s} height={90 * sy} />
        </FloatingItem>
      </View>

      <Text
        style={[
          box(448, 110, 130, 36),
          txt(28, GOLD, { fontStyle: 'italic' }),
        ]}
      >
        ARENA
      </Text>

      {/* Ludo board image */}
      <View
        style={box(100, 270, 520, 200, {
          zIndex: 5,
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <Image
          source={LUDO_UI}
          resizeMode="contain"
          style={{
            width: 620 * s,
            height: 400 * sy,
          }}
        />
      </View>
    </>
  );
}
