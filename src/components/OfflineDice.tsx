import React, { useEffect, useRef, useState } from 'react';
import { type ImageSourcePropType, StyleSheet, View } from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  Polygon,
  Rect,
} from 'react-native-svg';

export const OFFLINE_DICE_SPIN_MS = 450;
export const OFFLINE_DICE_LAND_MS = 300;
export const OFFLINE_DICE_TOTAL_MS =
  OFFLINE_DICE_SPIN_MS + OFFLINE_DICE_LAND_MS;

export const OFFLINE_DICE_FACES: Record<number, ImageSourcePropType> = {
  1: require('../assets/dice/1.png'),
  2: require('../assets/dice/2.png'),
  3: require('../assets/dice/3.png'),
  4: require('../assets/dice/4.png'),
  5: require('../assets/dice/5.png'),
  6: require('../assets/dice/6.png'),
};

const ALL_FACE_KEYS = [1, 2, 3, 4, 5, 6] as const;
const TWO_PI = Math.PI * 2;
const mod2pi = (a: number) => ((a % TWO_PI) + TWO_PI) % TWO_PI;

type M3 = [
  number, number, number,
  number, number, number,
  number, number, number,
];

// Row-major 3x3 rotation M = Rz * Ry * Rx
const buildRotationMatrix = (rx: number, ry: number, rz: number): M3 => {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  return [
    cz * cy,
    cz * sy * sx - sz * cx,
    cz * sy * cx + sz * sx,
    sz * cy,
    sz * sy * sx + cz * cx,
    sz * sy * cx - cz * sx,
    -sy,
    cy * sx,
    cy * cx,
  ];
};

const mulM3 = (a: M3, b: M3): M3 => [
  a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
  a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
  a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
  a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
  a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
  a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
  a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
  a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
  a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
];

// Har face ki cube par local position (aamne-saamne ke faces ka jod 7)
const FACE_LOCAL_ROT: Record<number, M3> = {
  1: buildRotationMatrix(0, 0, 0),
  6: buildRotationMatrix(0, Math.PI, 0),
  3: buildRotationMatrix(0, Math.PI / 2, 0),
  4: buildRotationMatrix(0, -Math.PI / 2, 0),
  2: buildRotationMatrix(-Math.PI / 2, 0, 0),
  5: buildRotationMatrix(Math.PI / 2, 0, 0),
};

// Roll ke waqt andar ki thos body ka rang. Dice face ke rang se match rakhein.
const DICE_BODY_COLOR = '#FFFFFF';

// Roll ke waqt cube ka size (1 = ruke hue jitna). Chhota = jagah ke andar rahega.
const ROLL_SCALE = 0.7;
// Roll ke waqt image ka itna zoom, taaki uska border/khali kinara kat jaye
const ROLL_BLEED = 0.16;
const CORNER_RATIO = 0.2;

type Point = { x: number; y: number };

const CUBE_CORNERS = [-1, 1].reduce<number[][]>(
  (all, x) =>
    all.concat([
      [x, -1, -1],
      [x, -1, 1],
      [x, 1, -1],
      [x, 1, 1],
    ]),
  [],
);

/** Points ka bahari ghera (convex hull) */
const convexHull = (points: Point[]) => {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const chain = (list: Point[]) => {
    const out: Point[] = [];
    list.forEach(pt => {
      while (
        out.length >= 2 &&
        cross(out[out.length - 2], out[out.length - 1], pt) <= 0
      ) {
        out.pop();
      }
      out.push(pt);
    });
    out.pop();
    return out;
  };
  return chain(sorted).concat(chain([...sorted].reverse()));
};

// Kis angle par kaunsa number saamne aata hai
const FACE_TARGET_ANGLE: Record<number, { rx: number; ry: number }> = {
  1: { rx: 0, ry: 0 },
  6: { rx: 0, ry: Math.PI },
  3: { rx: 0, ry: -Math.PI / 2 },
  4: { rx: 0, ry: Math.PI / 2 },
  2: { rx: Math.PI / 2, ry: 0 },
  5: { rx: -Math.PI / 2, ry: 0 },
};

/** Spin ki hi direction mein target tak ka rasta, taaki dice ulta na ghoome. */
const landingDelta = (cur: number, target: number, velocity: number) => {
  const dir = velocity >= 0 ? 1 : -1;
  let dist = mod2pi(dir * (target - cur));
  const minDist = (Math.abs(velocity) * (OFFLINE_DICE_LAND_MS / 1000)) / 2.5;
  while (dist < minDist) {
    dist += TWO_PI;
  }
  return dir * dist;
};

/** Shuru ki speed = spin ki speed, aakhri speed = 0. Isse jhatka nahi lagta. */
const hermite = (from: number, delta: number, startSlope: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return from + startSlope * (t3 - 2 * t2 + t) + delta * (3 * t2 - 2 * t3);
};

const randomSpeed = (min: number, extra: number) =>
  (Math.random() < 0.5 ? -1 : 1) * (min + Math.random() * extra);

type Angles = { rx: number; ry: number; rz: number };

export type OfflineDiceProps = {
  value: number;
  rolling: boolean;
  size: number;
  onRollComplete?: (value: number) => void;
};

const OfflineDiceInner: React.FC<OfflineDiceProps> = ({
  value,
  rolling,
  size,
  onRollComplete,
}) => {
  const safeValue = value >= 1 && value <= 6 ? value : 1;
  const [, setTick] = useState(0);

  const st = useRef<Angles>({
    rx: FACE_TARGET_ANGLE[safeValue].rx,
    ry: FACE_TARGET_ANGLE[safeValue].ry,
    rz: 0,
  }).current;

  const mode = useRef<'idle' | 'spin' | 'land'>('idle');
  const raf = useRef<number | null>(null);
  const lastTs = useRef(0);
  // 0 = ruka hua, 1 = poora roll mode
  const amount = useRef(0);
  const spinV = useRef<Angles>({ rx: 18, ry: 15, rz: 4 });
  const land = useRef({
    t0: 0,
    from: { rx: 0, ry: 0, rz: 0 } as Angles,
    amount: 0,
    delta: { rx: 0, ry: 0, rz: 0 } as Angles,
  });
  const valueRef = useRef(safeValue);
  valueRef.current = safeValue;
  const onRollCompleteRef = useRef(onRollComplete);
  onRollCompleteRef.current = onRollComplete;

  const step = (ts: number) => {
    const dt = lastTs.current
      ? Math.min(0.05, (ts - lastTs.current) / 1000)
      : 0.016;
    const previousTs = lastTs.current || ts;
    lastTs.current = ts;
    let finished = false;

    if (mode.current === 'spin') {
      st.rx += spinV.current.rx * dt;
      st.ry += spinV.current.ry * dt;
      st.rz += spinV.current.rz * dt;
      amount.current = Math.min(1, amount.current + dt / 0.12);
    } else if (mode.current === 'land') {
      const L = land.current;
      if (L.t0 === 0) {
        // Pichhle frame se ginti, taaki beech mein ek frame na ruke
        L.t0 = previousTs;
      }
      const T = OFFLINE_DICE_LAND_MS / 1000;
      const t = Math.min(1, (ts - L.t0) / OFFLINE_DICE_LAND_MS);
      (['rx', 'ry', 'rz'] as const).forEach(axis => {
        st[axis] = hermite(
          L.from[axis],
          L.delta[axis],
          spinV.current[axis] * T,
          t,
        );
      });
      amount.current = L.amount * (1 - t * t * (3 - 2 * t));
      finished = t >= 1;
    }

    if (finished) {
      mode.current = 'idle';
    }
    setTick(n => n + 1);

    if (mode.current === 'idle') {
      raf.current = null;
      lastTs.current = 0;
      if (finished) {
        onRollCompleteRef.current?.(valueRef.current);
      }
      return;
    }
    raf.current = requestAnimationFrame(step);
  };

  const startLoop = () => {
    if (raf.current == null) {
      raf.current = requestAnimationFrame(step);
    }
  };

  useEffect(
    () => () => {
      if (raf.current != null) {
        cancelAnimationFrame(raf.current);
        raf.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    if (rolling) {
      spinV.current = {
        rx: randomSpeed(17, 3),
        ry: randomSpeed(14, 3),
        rz: randomSpeed(3, 2),
      };
      mode.current = 'spin';
      startLoop();
    } else if (mode.current === 'spin') {
      const target = FACE_TARGET_ANGLE[valueRef.current];
      const v = spinV.current;
      land.current = {
        t0: 0,
        from: { rx: st.rx, ry: st.ry, rz: st.rz },
        amount: amount.current,
        delta: {
          rx: landingDelta(st.rx, target.rx, v.rx),
          ry: landingDelta(st.ry, target.ry, v.ry),
          rz: landingDelta(st.rz, 0, v.rz),
        },
      };
      mode.current = 'land';
      startLoop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling]);

  useEffect(() => {
    if (!rolling && mode.current === 'idle') {
      const a = FACE_TARGET_ANGLE[safeValue];
      st.rx = a.rx;
      st.ry = a.ry;
      st.rz = 0;
      setTick(n => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeValue]);

  // Canvas bada hai taaki ghoomte waqt cube ke kone na katein
  const canvas = Math.ceil(size * 1.5);
  const center = canvas / 2;
  const a = amount.current;
  const half = ((size * 0.82) / 2) * (1 - (1 - ROLL_SCALE) * a);
  const corner = half * CORNER_RATIO;
  const imageHalf = half * (1 + ROLL_BLEED * a) + 0.5;
  const cubeRot = buildRotationMatrix(st.rx, st.ry, st.rz);

  const faces = ALL_FACE_KEYS.map(face => {
    const m = mulM3(cubeRot, FACE_LOCAL_ROT[face]);
    const visible = m[8] > 0.002;
    const ex = center + m[2] * half;
    const ey = center + m[5] * half;
    return {
      face,
      visible,
      transform: visible
        ? `matrix(${m[0]} ${m[3]} ${m[1]} ${m[4]} ${ex} ${ey})`
        : `matrix(1 0 0 1 ${center} ${center})`,
    };
  });

  // Thos gol-kone wali body, sirf roll ke waqt
  const inner = half - corner;
  const bodyPoints =
    a > 0
      ? convexHull(
          CUBE_CORNERS.map(([x, y, z]) => ({
            x: center + inner * (cubeRot[0] * x + cubeRot[1] * y + cubeRot[2] * z),
            y: center + inner * (cubeRot[3] * x + cubeRot[4] * y + cubeRot[5] * z),
          })),
        )
          .map(pt => `${pt.x},${pt.y}`)
          .join(' ')
      : '';

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg
        width={canvas}
        height={canvas}
        pointerEvents="none"
        style={[
          styles.canvas,
          { left: (size - canvas) / 2, top: (size - canvas) / 2 },
        ]}
      >
        <Defs>
          <ClipPath id="diceFaceClip">
            <Rect
              x={-half - 0.5}
              y={-half - 0.5}
              width={half * 2 + 1}
              height={half * 2 + 1}
              rx={corner * a}
            />
          </ClipPath>
        </Defs>
        {bodyPoints ? (
          <Polygon
            points={bodyPoints}
            fill={DICE_BODY_COLOR}
            stroke={DICE_BODY_COLOR}
            strokeWidth={corner * 2}
            strokeLinejoin="round"
          />
        ) : null}
        {/* Chehre hamesha mounted rehte hain, isliye image blink nahi karti */}
        {faces.map(f => (
          <G
            key={f.face}
            testID={`offline-dice-face-${f.face}`}
            transform={f.transform}
            opacity={f.visible ? 1 : 0}
          >
            <SvgImage
              href={OFFLINE_DICE_FACES[f.face]}
              x={-imageHalf}
              y={-imageHalf}
              width={imageHalf * 2}
              height={imageHalf * 2}
              preserveAspectRatio="none"
              clipPath="url(#diceFaceClip)"
            />
          </G>
        ))}
      </Svg>
    </View>
  );
};

export const OfflineDice = React.memo(OfflineDiceInner);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  canvas: {
    position: 'absolute',
  },
});

export default OfflineDice;