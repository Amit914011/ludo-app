import React from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  HOME_ORIGIN,
  HOME_SLOTS,
  LANE,
  LOOP,
  OFFSET,
  ORDER,
  PColor,
  SAFE_IDX,
} from '../game/gameLogic';
import { GOLD, THEME } from '../game/ludoTheme';

const laneColorAt: Record<string, PColor> = {};
(Object.keys(LANE) as PColor[]).forEach(c =>
  LANE[c].forEach(([r, col]) => {
    laneColorAt[`${r},${col}`] = c;
  }),
);

const startColorAt: Record<string, PColor> = {};
(Object.keys(OFFSET) as PColor[]).forEach(c => {
  const [r, col] = LOOP[OFFSET[c]];
  startColorAt[`${r},${col}`] = c;
});

const starPoints = (cx: number, cy: number, R = 0.36, r = 0.15) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    return `${(cx + rad * Math.cos(a)).toFixed(3)},${(
      cy +
      rad * Math.sin(a)
    ).toFixed(3)}`;
  }).join(' ');

const STAR_POLYS: { key: string; points: string }[] = [];
SAFE_IDX.forEach(i => {
  const [r, c] = LOOP[i];
  if (!startColorAt[`${r},${c}`]) {
    STAR_POLYS.push({ key: `${r},${c}`, points: starPoints(c + 0.5, r + 0.5) });
  }
});

const ARROWS: { cx: number; cy: number; angle: number; color: string }[] = [
  { cx: 0.5, cy: 7.5, angle: 0, color: THEME.green.dark }, // →
  { cx: 7.5, cy: 0.5, angle: 90, color: THEME.yellow.dark }, // ↓
  { cx: 14.5, cy: 7.5, angle: 180, color: THEME.blue.dark }, // ←
  { cx: 7.5, cy: 14.5, angle: 270, color: THEME.red.dark }, // ↑
];

const ARROW_PATH =
  'M-0.35,-0.13 L0.03,-0.13 L0.03,-0.33 L0.35,0 L0.03,0.33 L0.03,0.13 L-0.35,0.13 Z';

const TRACK_CELLS: [number, number][] = [];
for (let r = 0; r < 15; r++) {
  for (let c = 0; c < 15; c++) {
    const inHome = (r < 6 || r > 8) && (c < 6 || c > 8);
    const inCentre = r >= 6 && r <= 8 && c >= 6 && c <= 8;
    if (!inHome && !inCentre) TRACK_CELLS.push([r, c]);
  }
}

export type LudoBoardProps = {
  size: number;
  centerEmblemAnim?: Animated.Value;
  usePlayboardImage?: boolean;
  centerEmblemRotateDeg?: number;
};

const CROWN_IMG = require('../assets/crown.png');

const CLASSIC_COLORS: Record<
  PColor,
  { main: string; dark: string; light: string; well: string }
> = {
  green: { main: '#28A745', dark: '#1B7A31', light: '#5CD075', well: '#E9F8ED' },
  yellow: { main: '#F6B818', dark: '#C48B00', light: '#FFE066', well: '#FFF9E2' },
  blue: { main: '#1E88E5', dark: '#125BA3', light: '#64B5F6', well: '#E8F3FE' },
  red: { main: '#E53935', dark: '#A91F1C', light: '#FF706B', well: '#FDECEC' },
};

const ClassicModernBoard = React.memo(function ClassicModernBoard({
  size,
  centerEmblemAnim,
  centerEmblemRotateDeg = 0,
}: {
  size: number;
  centerEmblemAnim?: Animated.Value;
  centerEmblemRotateDeg?: number;
}) {
  const crownSize = (size / 15) * 1.16;
  return (
    <View
      testID="classic-modern-board"
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        overflow: 'hidden',
        backgroundColor: '#FAFBFD',
        elevation: 10,
        shadowColor: '#020B24',
        shadowOpacity: 0.4,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 5 },
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 15 15">
        <Defs>
          <LinearGradient id="boardPaper" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="1" stopColor="#F2F5FA" />
          </LinearGradient>
        </Defs>

        {/* Base 15x15 playable surface */}
        <Rect x={0} y={0} width={15} height={15} fill="url(#boardPaper)" />

        {/* 4 Corner Homes (6x6 each) */}
        {ORDER.map(color => {
          const [ox, oy] = HOME_ORIGIN[color];
          const pal = CLASSIC_COLORS[color];
          return (
            <React.Fragment key={`classic_home_${color}`}>
              <Rect x={ox} y={oy} width={6} height={6} fill={pal.main} />
              {/* Subtle top bevel inside home */}
              <Rect
                x={ox}
                y={oy}
                width={6}
                height={0.22}
                fill={pal.light}
                opacity={0.45}
              />
              {/* Crisp yard card */}
              <Rect
                x={ox + 0.85}
                y={oy + 0.85}
                width={4.3}
                height={4.3}
                rx={0.55}
                fill="#FFFFFF"
                stroke={pal.dark}
                strokeWidth={0.09}
              />
              {/* 4 Circular token wells centered at exact HOME_SLOTS */}
              {HOME_SLOTS[color].map(([sx, sy], idx) => (
                <React.Fragment key={`well_${color}_${idx}`}>
                  <Circle
                    cx={sx}
                    cy={sy}
                    r={0.62}
                    fill={pal.main}
                    stroke={pal.dark}
                    strokeWidth={0.06}
                  />
                  <Circle cx={sx} cy={sy} r={0.45} fill={pal.well} />
                </React.Fragment>
              ))}
              {/* Outer 6x6 home border */}
              <Rect
                x={ox}
                y={oy}
                width={6}
                height={6}
                fill="none"
                stroke="#334155"
                strokeWidth={0.06}
              />
            </React.Fragment>
          );
        })}

        {/* Outer track, start cells, and colored home lanes (exact 15x15 grid) */}
        {TRACK_CELLS.map(([r, c]) => {
          const key = `${r},${c}`;
          const laneCol = laneColorAt[key];
          const startCol = startColorAt[key];
          const fillCol = laneCol
            ? CLASSIC_COLORS[laneCol].main
            : startCol
              ? CLASSIC_COLORS[startCol].main
              : '#FAFBFD';
          return (
            <React.Fragment key={`classic_cell_${key}`}>
              <Rect
                x={c}
                y={r}
                width={1}
                height={1}
                fill={fillCol}
                stroke="#94A3B8"
                strokeWidth={0.045}
              />
              {startCol && (
                <Polygon
                  points={starPoints(c + 0.5, r + 0.5, 0.34, 0.14)}
                  fill="#FFFFFF"
                  opacity={0.95}
                />
              )}
            </React.Fragment>
          );
        })}

        {/* Safe square stars (non-start) */}
        {STAR_POLYS.map(st => (
          <Polygon
            key={`classic_star_${st.key}`}
            points={st.points}
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth={0.04}
          />
        ))}

        {/* Entry arrows */}
        {ARROWS.map((ar, idx) => (
          <G
            key={`classic_arrow_${idx}`}
            transform={`translate(${ar.cx}, ${ar.cy}) rotate(${ar.angle})`}
          >
            <Path d={ARROW_PATH} fill={ar.color} />
          </G>
        ))}

        {/* Central 3x3 Finishing Area (rows 6..8, cols 6..8) */}
        <Polygon
          points="6,6 7.5,7.5 6,9"
          fill={CLASSIC_COLORS.green.main}
          stroke="#1E293B"
          strokeWidth={0.05}
        />
        <Polygon
          points="6,6 9,6 7.5,7.5"
          fill={CLASSIC_COLORS.yellow.main}
          stroke="#1E293B"
          strokeWidth={0.05}
        />
        <Polygon
          points="9,6 9,9 7.5,7.5"
          fill={CLASSIC_COLORS.blue.main}
          stroke="#1E293B"
          strokeWidth={0.05}
        />
        <Polygon
          points="6,9 9,9 7.5,7.5"
          fill={CLASSIC_COLORS.red.main}
          stroke="#1E293B"
          strokeWidth={0.05}
        />
        <Rect
          x={6}
          y={6}
          width={3}
          height={3}
          fill="none"
          stroke="#1E293B"
          strokeWidth={0.06}
        />
        {/* Subtle crisp outer grid frame */}
        <Rect
          x={0.025}
          y={0.025}
          width={14.95}
          height={14.95}
          fill="none"
          stroke="#1E293B"
          strokeWidth={0.07}
        />
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.emblemWrap,
          {
            left: size / 2 - crownSize / 2,
            top: size / 2 - crownSize / 2,
            width: crownSize,
            height: crownSize,
            opacity: centerEmblemAnim ?? 1,
            transform: centerEmblemAnim
              ? [
                  {
                    scale: centerEmblemAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.72, 1],
                    }),
                  },
                ]
              : undefined,
          },
        ]}
      >
        <Image
          testID="board-center-crown"
          source={CROWN_IMG}
          resizeMode="contain"
          style={{
            width: crownSize,
            height: crownSize,
            transform: centerEmblemRotateDeg
              ? [{ rotate: `${centerEmblemRotateDeg}deg` }]
              : undefined,
          }}
          accessibilityLabel="Ludo board center crown"
        />
      </Animated.View>
    </View>
  );
});

const BoardSvg = React.memo(function BoardSvg({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 15 15">
      <Rect x={0} y={0} width={15} height={15} fill="#FFFFFF" />

      {/* homes */}
      {ORDER.map(color => {
        const [ox, oy] = HOME_ORIGIN[color];
        const th = THEME[color];
        return (
          <React.Fragment key={color}>
            <Rect x={ox} y={oy} width={6} height={6} fill={th.main} />
            <Rect
              x={ox + 1}
              y={oy + 1}
              width={4}
              height={4}
              rx={0.3}
              fill="#FFFFFF"
            />
            {HOME_SLOTS[color].map(([sx, sy], i) => (
              <Circle key={i} cx={sx} cy={sy} r={0.8} fill={th.main} />
            ))}
          </React.Fragment>
        );
      })}

      {/* track cells */}
      {TRACK_CELLS.map(([r, c]) => {
        const key = `${r},${c}`;
        const lane = laneColorAt[key];
        const start = startColorAt[key];
        const fill = lane
          ? THEME[lane].main
          : start
          ? THEME[start].main
          : '#FFFFFF';
        return (
          <Rect
            key={key}
            x={c}
            y={r}
            width={1}
            height={1}
            fill={fill}
            stroke="#8F97A8"
            strokeWidth={0.04}
          />
        );
      })}

      {/* start cell globe icons */}
      {(Object.keys(OFFSET) as PColor[]).map(color => {
        const [r, c] = LOOP[OFFSET[color]];
        const stroke = color === 'yellow' ? '#102D61' : '#FFFFFF';
        return (
          <G
            key={`start_${color}`}
            transform={`translate(${c + 0.5} ${r + 0.5})`}
          >
            <Circle
              cx={0}
              cy={0}
              r={0.33}
              fill="none"
              stroke={stroke}
              strokeWidth={0.055}
            />
            <Ellipse
              cx={0}
              cy={0}
              rx={0.15}
              ry={0.33}
              fill="none"
              stroke={stroke}
              strokeWidth={0.042}
            />
            <Line
              x1={-0.33}
              y1={0}
              x2={0.33}
              y2={0}
              stroke={stroke}
              strokeWidth={0.042}
            />
            <Line
              x1={-0.28}
              y1={-0.15}
              x2={0.28}
              y2={-0.15}
              stroke={stroke}
              strokeWidth={0.036}
            />
            <Line
              x1={-0.28}
              y1={0.15}
              x2={0.28}
              y2={0.15}
              stroke={stroke}
              strokeWidth={0.036}
            />
            <Line
              x1={0}
              y1={-0.33}
              x2={0}
              y2={0.33}
              stroke={stroke}
              strokeWidth={0.036}
            />
          </G>
        );
      })}

      {/* safe stars (exactly centred) */}
      {STAR_POLYS.map(s => (
        <Polygon key={s.key} points={s.points} fill="#A3A9B8" />
      ))}

      {/* entry arrows (exactly centred) */}
      {ARROWS.map((a, i) => (
        <G key={i} transform={`translate(${a.cx} ${a.cy}) rotate(${a.angle})`}>
          <Path d={ARROW_PATH} fill={a.color} />
        </G>
      ))}

      {/* centre */}
      <Polygon points="6,6 6,9 7.5,7.5" fill={THEME.green.main} />
      <Polygon points="6,6 9,6 7.5,7.5" fill={THEME.yellow.main} />
      <Polygon points="9,6 9,9 7.5,7.5" fill={THEME.blue.main} />
      <Polygon points="6,9 9,9 7.5,7.5" fill={THEME.red.main} />
      <Rect
        x={0}
        y={0}
        width={15}
        height={15}
        fill="none"
        stroke="#6E7690"
        strokeWidth={0.08}
      />
    </Svg>
  );
});

const LudoBoard = React.memo(function LudoBoard({
  size,
  centerEmblemAnim,
  usePlayboardImage = false,
  centerEmblemRotateDeg = 0,
}: LudoBoardProps) {
  const unit = size / 15;
  const emblemSize = unit * 1.24;

  if (usePlayboardImage) {
    return (
      <ClassicModernBoard
        size={size}
        centerEmblemAnim={centerEmblemAnim}
        centerEmblemRotateDeg={centerEmblemRotateDeg}
      />
    );
  }

  return (
    <>
      <BoardSvg size={size} />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.emblemWrap,
          {
            left: size / 2 - unit * 0.62,
            top: size / 2 - unit * 0.62,
            width: emblemSize,
            height: emblemSize,
            opacity: centerEmblemAnim ?? 1,
            transform: centerEmblemAnim
              ? [
                  {
                    scale: centerEmblemAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.72, 1],
                    }),
                  },
                ]
              : undefined,
          },
        ]}
      >
        <Image
          testID="board-center-crown"
          source={CROWN_IMG}
          resizeMode="contain"
          style={{
            width: emblemSize,
            height: emblemSize,
            transform: centerEmblemRotateDeg
              ? [{ rotate: `${centerEmblemRotateDeg}deg` }]
              : undefined,
          }}
          accessibilityLabel="Ludo board center crown"
        />
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  emblemWrap: {
    position: 'absolute',
    zIndex: 2,
  },
});

export default LudoBoard;
