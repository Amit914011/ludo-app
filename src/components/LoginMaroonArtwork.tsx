import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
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
} from 'react-native-svg';

const LUDO_UI = require('../assets/ludoUI.png');

export const MAROON_BG = '#2D040D';
export const LOGIN_GOLD = '#F6C644';
export const LOGIN_GOLD_BRIGHT = '#FFE26A';
export const LOGIN_GOLD_BORDER = '#C8932A';
export const LOGIN_MAROON_DARK = '#3A060E';

export function LoginMaroonBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 360 780"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id="bgGrad" x1="0.5" y1="0" x2="0.5" y2="1">
            <Stop offset="0" stopColor="#5E0B1D" />
            <Stop offset="0.35" stopColor="#3B0511" />
            <Stop offset="1" stopColor="#26020A" />
          </LinearGradient>
          <RadialGradient id="heroGlow" cx="0.5" cy="0.16" r="0.46">
            <Stop offset="0" stopColor="#FFE885" stopOpacity="0.65" />
            <Stop offset="0.38" stopColor="#F5A623" stopOpacity="0.28" />
            <Stop offset="0.72" stopColor="#8E1825" stopOpacity="0.1" />
            <Stop offset="1" stopColor="#2D040D" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bottomGlow" cx="0.5" cy="0.98" r="0.42">
            <Stop offset="0" stopColor="#F5A623" stopOpacity="0.26" />
            <Stop offset="0.65" stopColor="#750B1C" stopOpacity="0.1" />
            <Stop offset="1" stopColor="#26020A" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="goldCurve" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFE26A" />
            <Stop offset="0.5" stopColor="#D98E14" />
            <Stop offset="1" stopColor="#FFE26A" />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width="360" height="780" fill="url(#bgGrad)" />
        <Rect x="0" y="0" width="360" height="440" fill="url(#heroGlow)" />
        <Rect x="0" y="480" width="360" height="300" fill="url(#bottomGlow)" />

        {/* Subtle diagonal light streaks */}
        <Polygon points="0,0 70,0 190,220 155,220" fill="#FFD260" opacity="0.06" />
        <Polygon points="290,0 360,0 210,220 175,220" fill="#FFD260" opacity="0.06" />
        <Polygon points="0,240 120,380 90,380 0,280" fill="#FFD260" opacity="0.04" />
        <Polygon points="360,240 240,380 270,380 360,280" fill="#FFD260" opacity="0.04" />

        {/* Decorative faint crown motifs */}
        <Path
          d="M306 24 L314 38 L326 20 L338 38 L346 24 L342 46 L310 46 Z"
          fill="#6B1024"
          opacity="0.65"
        />
        <Path
          d="M12 292 L18 303 L27 289 L36 303 L42 292 L39 309 L15 309 Z"
          fill="#6B1024"
          opacity="0.55"
        />
        <Path
          d="M326 306 L331 315 L338 304 L345 315 L350 306 L348 320 L328 320 Z"
          fill="#6B1024"
          opacity="0.45"
        />

        {/* Tiny golden particles */}
        <Circle cx="36" cy="54" r="1.6" fill="#FFE885" opacity="0.6" />
        <Circle cx="312" cy="76" r="1.8" fill="#FFE885" opacity="0.55" />
        <Circle cx="58" cy="142" r="1.2" fill="#FFE885" opacity="0.45" />
        <Circle cx="332" cy="158" r="1.5" fill="#FFE885" opacity="0.5" />
        <Circle cx="24" cy="712" r="1.5" fill="#FFE885" opacity="0.55" />
        <Circle cx="338" cy="706" r="1.8" fill="#FFE885" opacity="0.6" />
        <Circle cx="44" cy="738" r="1.1" fill="#FFE885" opacity="0.4" />
        <Circle cx="316" cy="740" r="1.2" fill="#FFE885" opacity="0.45" />

        {/* Subtle dark palace silhouette along the bottom */}
        <Path
          d="M0 780 L0 742 L22 742 L22 732 L28 722 L34 732 L34 744 L64 744 L64 730 L72 716 L80 730 L80 742 L116 742 L116 724 Q130 706 144 724 L144 742 L162 742 L162 716 Q180 694 198 716 L198 742 L216 742 L216 724 Q230 706 244 724 L244 742 L280 742 L280 730 L288 716 L296 730 L296 744 L326 744 L326 732 L332 722 L338 732 L338 742 L360 742 L360 780 Z"
          fill="#1B0207"
          opacity="0.72"
        />

        {/* Golden ornamental bottom curves */}
        <Path
          d="M-10 714 Q180 810 370 714"
          stroke="url(#goldCurve)"
          strokeWidth="3"
          fill="none"
        />
        <Path
          d="M-10 726 Q180 818 370 726"
          stroke="url(#goldCurve)"
          strokeWidth="1.2"
          opacity="0.7"
          fill="none"
        />
      </Svg>
    </View>
  );
}

export function LoginHeroArtwork({ width }: { width: number }) {
  const artWidth = Math.min(265, Math.max(200, width * 0.64));
  const artHeight = Math.round(artWidth * 0.52);
  const bannerW = Math.min(290, Math.max(228, width * 0.72));

  return (
    <View style={heroStyles.wrap}>
      {/* Golden orbital light ring & ludoUI 3D pawns/dice artwork */}
      <View style={[heroStyles.artBox, { width: artWidth, height: artHeight }]}>
        <Svg
          width={artWidth * 1.18}
          height={artHeight * 1.1}
          viewBox="0 0 260 120"
          style={heroStyles.orbitSvg}
        >
          <Ellipse
            cx="130"
            cy="88"
            rx="116"
            ry="22"
            stroke="#FFD65A"
            strokeWidth="2.5"
            opacity="0.7"
            fill="none"
          />
          <Ellipse
            cx="130"
            cy="88"
            rx="124"
            ry="25"
            stroke="#FFE99A"
            strokeWidth="1"
            opacity="0.4"
            fill="none"
          />
        </Svg>
        <Image
          source={LUDO_UI}
          resizeMode="contain"
          style={{ width: artWidth, height: artHeight }}
          accessibilityLabel="Ludo Dice hero artwork"
        />
      </View>

      {/* Maroon & gold LUDO DICE emblem banner */}
      <View style={[heroStyles.banner, { width: bannerW }]}>
        <Text style={heroStyles.ludoText}>LUDO</Text>
        <Text style={heroStyles.arenaText}>DICE</Text>
      </View>

      {/* Golden ribbon */}
      <View style={heroStyles.ribbon}>
        <Text style={heroStyles.ribbonText}>★ Every Move. Every Victory. ★</Text>
      </View>
    </View>
  );
}

export function SmallGoldCrown({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.75} viewBox="0 0 32 24">
      <Path
        d="M3 19 L5 7 L11 13 L16 3 L21 13 L27 7 L29 19 Z"
        fill={LOGIN_GOLD_BRIGHT}
        stroke="#B8730A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <Rect x="4" y="19" width="24" height="3" rx="1.5" fill="#D98E14" />
    </Svg>
  );
}

export function GoldEnvelopeIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect
        x="2"
        y="4"
        width="20"
        height="16"
        rx="2.5"
        fill={LOGIN_GOLD}
      />
      <Path
        d="M3 6 L12 13 L21 6"
        stroke={LOGIN_MAROON_DARK}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export function GoldLockIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M7 10 V7 A5 5 0 0 1 17 7 V10"
        stroke={LOGIN_GOLD}
        strokeWidth="2.4"
        fill="none"
      />
      <Rect x="4" y="10" width="16" height="11" rx="2.5" fill={LOGIN_GOLD} />
      <Circle cx="12" cy="15.5" r="1.6" fill={LOGIN_MAROON_DARK} />
    </Svg>
  );
}

export function GoldEyeIcon({
  visible,
  size = 22,
}: {
  visible: boolean;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M2 12 C5 6.5 8.5 4.5 12 4.5 C15.5 4.5 19 6.5 22 12 C19 17.5 15.5 19.5 12 19.5 C8.5 19.5 5 17.5 2 12 Z"
        stroke={LOGIN_GOLD}
        strokeWidth="2"
        fill="none"
      />
      <Circle cx="12" cy="12" r="3.2" fill={LOGIN_GOLD} />
      {!visible && (
        <Path
          d="M4 4 L20 20"
          stroke={LOGIN_GOLD}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </Svg>
  );
}

export function GoldPersonPlusIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="9.5" cy="7.5" r="4" fill={LOGIN_GOLD} />
      <Path
        d="M2.5 20 C2.5 15.8 5.6 13.5 9.5 13.5 C13.4 13.5 16.5 15.8 16.5 20 Z"
        fill={LOGIN_GOLD}
      />
      <Path
        d="M19 8 V14 M16 11 H22"
        stroke={LOGIN_GOLD}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function WhiteGamepadIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M6 8 H18 C20.5 8 22 10.2 21.5 13.5 L20.8 17.5 C20.5 19 19.2 19.6 18 18.8 L15.5 17 H8.5 L6 18.8 C4.8 19.6 3.5 19 3.2 17.5 L2.5 13.5 C2 10.2 3.5 8 6 8 Z"
        fill="#FFFFFF"
      />
      <Path
        d="M7.5 11.5 V15.5 M5.5 13.5 H9.5"
        stroke="#750919"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Circle cx="16.5" cy="12" r="1" fill="#750919" />
      <Circle cx="18.2" cy="13.8" r="1" fill="#750919" />
    </Svg>
  );
}

export function GoldShieldCheckIcon({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2 L20 5.5 V11.5 C20 16.8 16.5 20.6 12 22 C7.5 20.6 4 16.8 4 11.5 V5.5 Z"
        fill={LOGIN_GOLD}
      />
      <Path
        d="M8.5 12.2 L11 14.7 L16 9.5"
        stroke={LOGIN_MAROON_DARK}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

const heroStyles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    marginBottom: 8,
  },
  artBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitSvg: {
    position: 'absolute',
  },
  banner: {
    marginTop: -12,
    backgroundColor: '#5C0919',
    borderWidth: 2,
    borderColor: LOGIN_GOLD_BRIGHT,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 18,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  ludoText: {
    color: '#FFD748',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 1.5,
    lineHeight: 35,
    textShadowColor: '#40050E',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  arenaText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2.2,
    lineHeight: 24,
    textShadowColor: '#40050E',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  ribbon: {
    marginTop: -4,
    backgroundColor: LOGIN_GOLD,
    borderWidth: 1.5,
    borderColor: '#FFF2A8',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 3,
    elevation: 6,
  },
  ribbonText: {
    color: '#40050E',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});
