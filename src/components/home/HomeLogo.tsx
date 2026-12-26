import React from 'react';
import { Image, Text, View } from 'react-native';
import { FloatingItem } from '../HomeAnimations';
import { FONTS } from '../../theme/typography';
import { makeBox, makeTxt } from './homeLayout';

const LUDO_UI = require('../../assets/ludoUI.png');
const CROWN_IMAGE = require('../../assets/crown.png');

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
        fontSize: 46 * s,
        fontFamily: FONTS.display,
        lineHeight: 54 * s,
        textAlign: 'center',
        textAlignVertical: 'center',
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

      <View
        style={box(148, 56, 150, 116, {
          zIndex: 6,
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <FloatingItem amplitude={4 * sy} duration={1800}>
          <Image
            source={CROWN_IMAGE}
            resizeMode="contain"
            style={{ width: 95 * s, height: 116 * s }}
            accessibilityLabel="Ludo Dice crown"
          />
        </FloatingItem>
      </View>

      <Text
        style={[
          box(436, 108, 150, 38),
          txt(28, '#F7C51E', {
            fontFamily: FONTS.arena,
            letterSpacing: 3 * s,
            lineHeight: 34 * s,
            includeFontPadding: false,
          }),
        ]}
      >
        DICE
      </Text>

      {/* Ludo board image */}
      <View
        style={box(100, 236, 520, 260, {
          zIndex: 5,
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <Image
          source={LUDO_UI}
          resizeMode="contain"
          style={{
            width: 450 * s,
            height: 450 * s,
          }}
        />
      </View>
    </>
  );
}
