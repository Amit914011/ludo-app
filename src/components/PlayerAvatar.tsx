import React, { useEffect, useState } from 'react';
import { Image } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { resolveMediaUrl } from '../services/api';

export const AVATARS = [
  { id: 'default', label: 'Classic', color: '#38BDF8', bg: '#0E4A8A', skin: '#FFD2A6', shirt: '#2563EB' },
  { id: 'royal', label: 'Royal', color: '#C084FC', bg: '#4C1D95', skin: '#F1B98C', shirt: '#7C3AED' },
  { id: 'gold', label: 'Golden', color: '#FFC21A', bg: '#7A4E05', skin: '#D99A6C', shirt: '#D99A06' },
  { id: 'champion', label: 'Champ', color: '#FB7185', bg: '#881337', skin: '#B9784F', shirt: '#E11D48' },
];

export default function PlayerAvatar({
  id = 'default',
  imageUrl = null,
  size = 64,
  borderRadius,
  testID,
}: {
  id?: string;
  imageUrl?: string | null;
  size?: number;
  borderRadius?: number;
  testID?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const resolvedUri = resolveMediaUrl(imageUrl);
  if (resolvedUri && !imgFailed) {
    return (
      <Image
        testID={testID ?? 'player-avatar-image'}
        source={{ uri: resolvedUri }}
        resizeMode="cover"
        onError={() => setImgFailed(true)}
        style={{
          width: size,
          height: size,
          borderRadius: borderRadius ?? size / 2,
        }}
      />
    );
  }

  const a = AVATARS.find(x => x.id === id) ?? AVATARS[0];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={50} fill={a.bg} />
      <Circle cx={50} cy={42} r={36} fill={a.color} opacity={0.25} />
      {/* shoulders */}
      <Path d="M18 90 C22 70 36 66 50 66 C64 66 78 70 82 90 C64 103 36 103 18 90 Z" fill={a.shirt} />
      {/* face */}
      <Circle cx={50} cy={46} r={22} fill={a.skin} />
      <Path d="M42 56 Q50 63 58 56" stroke="#5B2A14" strokeWidth={2.5} strokeLinecap="round" fill="none" />

      {a.id !== 'gold' && (
        <G fill="#2A160C">
          <Ellipse cx={42} cy={46} rx={2.8} ry={3.6} />
          <Ellipse cx={58} cy={46} rx={2.8} ry={3.6} />
        </G>
      )}

      {a.id === 'default' && (
        <G>
          <Path d="M27 39 C28 17 72 17 73 39 Z" fill="#1D4ED8" />
          <Rect x={46} y={35} width={34} height={6} rx={3} fill="#1E3A8A" />
          <Circle cx={50} cy={29} r={5} fill="#FFFFFF" />
        </G>
      )}

      {a.id === 'royal' && (
        <G>
          <Path d="M28 33 L27 10 L40 21 L50 6 L60 21 L73 10 L72 33 Z" fill="#FFC21A" />
          <Circle cx={50} cy={25} r={4} fill="#E11D48" />
          <Path d="M29 50 C30 80 70 80 71 50 C64 66 36 66 29 50 Z" fill="#3B1F12" />
        </G>
      )}

      {a.id === 'gold' && (
        <G>
          <Path d="M27 46 C20 16 80 16 73 46 C68 30 32 30 27 46 Z" fill="#3B1F12" />
          <Rect x={32} y={41} width={16} height={11} rx={4} fill="#111827" />
          <Rect x={52} y={41} width={16} height={11} rx={4} fill="#111827" />
          <Rect x={47} y={44} width={6} height={3} fill="#111827" />
          <Path d="M50 72 L53 79 L61 80 L55 85 L57 92 L50 88 L43 92 L45 85 L39 80 L47 79 Z" fill="#FFF3B0" />
        </G>
      )}

      {a.id === 'champion' && (
        <G>
          <Path d="M27 42 C22 12 78 12 73 42 C66 27 34 27 27 42 Z" fill="#111827" />
          <Path d="M28 34 Q50 25 72 34 L71 40 Q50 32 29 40 Z" fill="#FFFFFF" />
          <Circle cx={50} cy={32} r={3.5} fill="#E11D48" />
          <Path d="M73 36 L86 31 L81 41 L88 47 L72 41 Z" fill="#FFFFFF" />
        </G>
      )}
    </Svg>
  );
}