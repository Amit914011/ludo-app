import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Polygon,
  Rect,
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
};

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
}: LudoBoardProps) {
  const unit = size / 15;
  const emblemSize = unit * 1.24;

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
        <Svg
          width={emblemSize}
          height={emblemSize}
          viewBox="-0.62 -0.62 1.24 1.24"
        >
          <Circle cx={0} cy={0} r={0.56} fill={GOLD} opacity={0.25} />
          <Circle
            cx={0}
            cy={0}
            r={0.45}
            fill="#0A47A0"
            stroke={GOLD}
            strokeWidth={0.065}
          />
          <Circle cx={-0.35} cy={0} r={0.055} fill={THEME.green.main} />
          <Circle cx={0} cy={-0.35} r={0.055} fill={THEME.yellow.main} />
          <Circle cx={0.35} cy={0} r={0.055} fill={THEME.blue.main} />
          <Circle cx={0} cy={0.35} r={0.055} fill={THEME.red.main} />
          <Path
            d="M-0.21,0.11 L-0.25,-0.11 L-0.1,0.01 L0,-0.18 L0.1,0.01 L0.25,-0.11 L0.21,0.11 Z"
            fill={GOLD}
            stroke="#9A6200"
            strokeWidth={0.025}
            strokeLinejoin="round"
          />
          <Rect
            x={-0.21}
            y={0.13}
            width={0.42}
            height={0.06}
            rx={0.025}
            fill={GOLD}
          />
        </Svg>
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
