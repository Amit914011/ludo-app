import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

const SERIF_FONT = Platform.OS === 'ios' ? 'Georgia' : 'serif';

type RoyalWelcomeEmblemProps = {
  width: number;
  title?: string;
  showDecorations?: boolean;
  testID?: string;
};

export default function RoyalWelcomeEmblem({
  width,
  title = 'WELCOME BACK!',
  showDecorations = true,
  testID = 'welcome-back-gradient',
}: RoyalWelcomeEmblemProps) {
  const emblemW = Math.min(Math.max(260, width - 28), 360);
  const viewH = showDecorations ? 102 : 66;
  const emblemH = Math.round(emblemW * (viewH / 360));
  const textY = showDecorations ? 69 : 41;

  return (
    <View style={styles.wrap}>
      <Svg
        testID={testID}
        width={emblemW}
        height={emblemH}
        viewBox={`0 0 360 ${viewH}`}
        accessibilityLabel={title}
      >
        <Defs>
          <RadialGradient id="sapphireHalo" cx="50%" cy="56%" r="50%">
            <Stop offset="0%" stopColor="#1E9FF0" stopOpacity="0.34" />
            <Stop offset="48%" stopColor="#0B3F8F" stopOpacity="0.24" />
            <Stop offset="100%" stopColor="#061638" stopOpacity="0" />
          </RadialGradient>

          <LinearGradient id="crownGold" x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor="#FFF8CC" />
            <Stop offset="0.35" stopColor="#FFD646" />
            <Stop offset="0.72" stopColor="#D68908" />
            <Stop offset="1" stopColor="#8C4F00" />
          </LinearGradient>

          <LinearGradient id="titleGold" x1="0.5" y1="0" x2="0.5" y2="1">
            <Stop offset="0" stopColor="#FFFCE6" />
            <Stop offset="0.28" stopColor="#FFE169" />
            <Stop offset="0.54" stopColor="#E49B12" />
            <Stop offset="0.76" stopColor="#FFF0A6" />
            <Stop offset="1" stopColor="#A65E00" />
          </LinearGradient>

          <LinearGradient id="filigreeGold" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#8C5200" stopOpacity="0.35" />
            <Stop offset="0.35" stopColor="#FFD84D" stopOpacity="0.95" />
            <Stop offset="0.5" stopColor="#FFF7C8" stopOpacity="1" />
            <Stop offset="0.65" stopColor="#FFD84D" stopOpacity="0.95" />
            <Stop offset="1" stopColor="#8C5200" stopOpacity="0.35" />
          </LinearGradient>
        </Defs>

        {/* Deep sapphire & cyan-blue rim halo behind the emblem */}
        <Ellipse
          cx="180"
          cy={showDecorations ? 58 : 34}
          rx="166"
          ry={showDecorations ? 38 : 28}
          fill="url(#sapphireHalo)"
        />
        <Ellipse
          cx="180"
          cy={showDecorations ? 60 : 34}
          rx="148"
          ry={showDecorations ? 24 : 21}
          fill="#051742"
          opacity={0.55}
          stroke="#38BDF8"
          strokeWidth="0.8"
          strokeOpacity={0.45}
        />

        {showDecorations && (
          <>
            {/* Detailed Royal Crown centered above */}
            <Path
              d="M150 32 L145 15 L161 23 L170 11 L180 21 L190 11 L199 23 L215 15 L210 32 Z"
              fill="url(#crownGold)"
              stroke="#FFF5B8"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <Path
              d="M154 30 L150 18 L162 24 L170 14 L180 23 L190 14 L198 24 L210 18 L206 30 Z"
              fill="none"
              stroke="#8C4F00"
              strokeWidth="0.7"
              opacity={0.65}
            />
            <Circle cx="145" cy="14" r="2.2" fill="#FFF7C8" />
            <Circle cx="170" cy="10" r="2.4" fill="#FFF7C8" />
            <Circle cx="190" cy="10" r="2.4" fill="#FFF7C8" />
            <Circle cx="215" cy="14" r="2.2" fill="#FFF7C8" />
            <Circle
              cx="180"
              cy="7"
              r="2.8"
              fill="#FFFBE0"
              stroke="#D68908"
              strokeWidth="0.7"
            />
            <Rect
              x="149"
              y="31"
              width="62"
              height="6"
              rx="2.5"
              fill="url(#crownGold)"
              stroke="#7A4200"
              strokeWidth="0.8"
            />
            <Polygon
              points="180,22 184,27 180,32 176,27"
              fill="#1E9FF0"
              stroke="#BAE6FD"
              strokeWidth="0.6"
            />
            <Circle cx="163" cy="34" r="1.5" fill="#E0262B" />
            <Circle cx="197" cy="34" r="1.5" fill="#E0262B" />

            {/* Symmetrical Golden Filigree Flourishes (Left & Right) */}
            <Path
              d="M18 61 C28 53, 40 53, 46 60 C41 64, 34 63, 35 58 M24 66 C34 72, 46 70, 52 63"
              stroke="url(#filigreeGold)"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M342 61 C332 53, 320 53, 314 60 C319 64, 326 63, 325 58 M336 66 C326 72, 314 70, 308 63"
              stroke="url(#filigreeGold)"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
            <Polygon points="14,61 18,58 22,61 18,64" fill="#FFE885" />
            <Polygon points="346,61 342,58 338,61 342,64" fill="#FFE885" />
          </>
        )}

        {/* Royal Serif Title with layered 3D depth & metallic gold gradient */}
        <SvgText
          x="180"
          y={textY + 2.5}
          textAnchor="middle"
          fontFamily={SERIF_FONT}
          fontSize="26"
          fontWeight="bold"
          letterSpacing="1.6"
          fill="#020A1E"
          opacity={0.9}
        >
          {title}
        </SvgText>
        <SvgText
          x="180"
          y={textY + 1.2}
          textAnchor="middle"
          fontFamily={SERIF_FONT}
          fontSize="26"
          fontWeight="bold"
          letterSpacing="1.6"
          fill="#6E3B00"
        >
          {title}
        </SvgText>
        <SvgText
          x="180"
          y={textY}
          textAnchor="middle"
          fontFamily={SERIF_FONT}
          fontSize="26"
          fontWeight="bold"
          letterSpacing="1.6"
          fill="url(#titleGold)"
          stroke="#FFF4B8"
          strokeWidth="0.45"
        >
          {title}
        </SvgText>

        {/* Ornamental Divider Beneath */}
        <Path
          d={
            showDecorations
              ? 'M44 90 L166 90 M194 90 L316 90'
              : 'M44 57 L166 57 M194 57 L316 57'
          }
          stroke="url(#filigreeGold)"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        {showDecorations && (
          <>
            <Path
              d="M156 90 C163 85, 169 85, 173 90 C169 95, 163 95, 156 90 Z"
              fill="none"
              stroke="#FFD84D"
              strokeWidth="1"
              opacity={0.8}
            />
            <Path
              d="M204 90 C197 85, 191 85, 187 90 C191 95, 197 95, 204 90 Z"
              fill="none"
              stroke="#FFD84D"
              strokeWidth="1"
              opacity={0.8}
            />
            <Polygon
              points="180,84 186,90 180,96 174,90"
              fill="#38BDF8"
              stroke="#FFE885"
              strokeWidth="1.1"
            />
          </>
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
});
