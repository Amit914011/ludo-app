import React, { createContext, useContext } from 'react';
import { TouchableOpacity, useWindowDimensions } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { GOLD } from '../game/ludoTheme';

const FallbackInsetsContext = createContext<{ bottom?: number } | null>(null);

export const ArcadeBackIcon = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Path
      d="M30 40 L12 58 L30 76 M12 58 L66 58 C84 58 90 44 82 32 C76 24 66 22 56 22 L40 22"
      stroke={GOLD}
      strokeWidth="11"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

type ArcadeBackButtonProps = {
  onPress: () => void;
  testID?: string;
};

export default function ArcadeBackButton({
  onPress,
  testID,
}: ArcadeBackButtonProps) {
  const { width, height } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext ?? FallbackInsetsContext);
  const s = Math.min(width, height) / 1080;
  const leftInset = insets && 'left' in insets ? Number((insets as { left?: number }).left ?? 0) : 0;
  const bottomInset = insets?.bottom ?? 0;

  const btnSize = 112 * s;
  const borderW = Math.max(2, 4.5 * s);

  return (
    <TouchableOpacity
      testID={testID}
      activeOpacity={0.85}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      style={{
        position: 'absolute',
        left: leftInset + 22 * s,
        bottom: bottomInset + 22 * s,
        width: btnSize,
        height: btnSize,
        borderRadius: btnSize / 2,
        borderWidth: borderW,
        borderColor: GOLD,
        backgroundColor: '#0A47A0',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 8,
        zIndex: 20,
      }}
    >
      <ArcadeBackIcon size={58 * s} />
    </TouchableOpacity>
  );
}
