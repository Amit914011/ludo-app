import React, { useEffect, useRef, useState } from 'react';
import Svg, { Ellipse, Path, Polygon } from 'react-native-svg';
import { PColor } from '../game/gameLogic';

export const DICE_SPIN_MS = 650;
export const DICE_LAND_MS = 450;
export const DICE_TOTAL_MS = DICE_SPIN_MS + DICE_LAND_MS;
export const DICE_TILE = 62;
export const DICE_BORDER = 3;
export const DICE_SVG = 92;

export const DEFAULT_DICE_FACE: Record<PColor, number> = {
  red: 4,
  green: 2,
  yellow: 5,
  blue: 3,
};

type V3 = [number, number, number];
type M3 = number[]; // 3x3 row-major

const TWO_PI = Math.PI * 2;
const CAM = 6; // camera distance (perspective strength)
const mod2pi = (a: number) => ((a % TWO_PI) + TWO_PI) % TWO_PI;

// opposite faces add up to 7
const FACES: { n: V3; e1: V3; e2: V3; value: number }[] = [
  { value: 1, n: [0, 0, 1], e1: [1, 0, 0], e2: [0, 1, 0] },
  { value: 6, n: [0, 0, -1], e1: [-1, 0, 0], e2: [0, 1, 0] },
  { value: 3, n: [1, 0, 0], e1: [0, 0, -1], e2: [0, 1, 0] },
  { value: 4, n: [-1, 0, 0], e1: [0, 0, 1], e2: [0, 1, 0] },
  { value: 2, n: [0, 1, 0], e1: [1, 0, 0], e2: [0, 0, -1] },
  { value: 5, n: [0, -1, 0], e1: [1, 0, 0], e2: [0, 0, 1] },
];

// rotation that brings a face to the front
const FACE_ANGLE: Record<number, { rx: number; ry: number }> = {
  1: { rx: 0, ry: 0 },
  6: { rx: 0, ry: Math.PI },
  3: { rx: 0, ry: -Math.PI / 2 },
  4: { rx: 0, ry: Math.PI / 2 },
  2: { rx: Math.PI / 2, ry: 0 },
  5: { rx: -Math.PI / 2, ry: 0 },
};

const PIP_POS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.5, 0.5],
    [0.5, -0.5],
  ],
  3: [
    [-0.5, 0.5],
    [0, 0],
    [0.5, -0.5],
  ],
  4: [
    [-0.5, 0.5],
    [0.5, 0.5],
    [-0.5, -0.5],
    [0.5, -0.5],
  ],
  5: [
    [-0.5, 0.5],
    [0.5, 0.5],
    [0, 0],
    [-0.5, -0.5],
    [0.5, -0.5],
  ],
  6: [
    [-0.5, 0.5],
    [0.5, 0.5],
    [-0.5, 0],
    [0.5, 0],
    [-0.5, -0.5],
    [0.5, -0.5],
  ],
};

// M = Rz * Ry * Rx
const buildMatrix = (rx: number, ry: number, rz: number): M3 => {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const a00 = cy;
  const a01 = sy * sx;
  const a02 = sy * cx;
  const a10 = 0;
  const a11 = cx;
  const a12 = -sx;
  const a20 = -sy;
  const a21 = cy * sx;
  const a22 = cy * cx;
  return [
    cz * a00 - sz * a10,
    cz * a01 - sz * a11,
    cz * a02 - sz * a12,
    sz * a00 + cz * a10,
    sz * a01 + cz * a11,
    sz * a02 + cz * a12,
    a20,
    a21,
    a22,
  ];
};

const applyM = (m: M3, v: V3): V3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

const facePoint = (f: (typeof FACES)[number], a: number, b: number): V3 => [
  f.n[0] + a * f.e1[0] + b * f.e2[0],
  f.n[1] + a * f.e1[1] + b * f.e2[1],
  f.n[2] + a * f.e1[2] + b * f.e2[2],
];

const PIP_CIRCLE = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * TWO_PI;
  return [Math.cos(a), Math.sin(a)] as [number, number];
});

const pickDelta = (cur: number, target: number, v: number) => {
  const dir = v >= 0 ? 1 : -1;
  const base = dir > 0 ? mod2pi(target - cur) : mod2pi(cur - target);
  const want = (Math.abs(v) * (DICE_LAND_MS / 1000)) / 2;
  let best = base;
  let bestDiff = Math.abs(base - want);
  for (let k = 1; k <= 2; k++) {
    const c = base + TWO_PI * k;
    const df = Math.abs(c - want);
    if (df < bestDiff) {
      best = c;
      bestDiff = df;
    }
  }
  if (best < 1) best += TWO_PI;
  return dir * best;
};

export type Dice3DProps = {
  value: number;
  rolling: boolean;
  size: number;
  onRollComplete?: (value: number) => void;
};

export const Dice3D = React.memo(function Dice3D({
  value,
  rolling,
  size,
  onRollComplete,
}: Dice3DProps) {
  const [, setTick] = useState(0);
  const st = useRef({
    rx: FACE_ANGLE[value].rx,
    ry: FACE_ANGLE[value].ry,
    rz: 0,
    hop: 0,
    dx: 0,
  }).current;

  const mode = useRef<'idle' | 'spin' | 'land'>('idle');
  const raf = useRef<number | null>(null);
  const last = useRef(0);
  const spinV = useRef({ x: 8.5, y: 6.5, z: 1 });
  const land = useRef({
    t0: 0,
    from: { rx: 0, ry: 0, rz: 0, dx: 0 },
    to: { rx: 0, ry: 0 },
  });
  const valueRef = useRef(value);
  valueRef.current = value;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const onRollCompleteRef = useRef(onRollComplete);
  onRollCompleteRef.current = onRollComplete;

  const loopRef = useRef<(ts: number) => void>(() => {});
  loopRef.current = (ts: number) => {
    const dt = last.current
      ? Math.min(0.05, (ts - last.current) / 1000)
      : 0.016;
    last.current = ts;
    const sz = sizeRef.current;

    if (mode.current === 'spin') {
      st.rx += spinV.current.x * dt;
      st.ry += spinV.current.y * dt;
      st.rz = 0.26 * spinV.current.z * Math.sin(ts / 100);
      st.hop = Math.abs(Math.sin(ts / 115)) * sz * 0.13;
      st.dx = Math.sin(ts / 170) * sz * 0.045;
    } else if (mode.current === 'land') {
      const L = land.current;
      if (L.t0 === 0) L.t0 = ts;
      const t = Math.min(1, (ts - L.t0) / DICE_LAND_MS);
      const e = 1 - (1 - t) * (1 - t); // ease-out
      st.rx = L.from.rx + (L.to.rx - L.from.rx) * e;
      st.ry = L.from.ry + (L.to.ry - L.from.ry) * e;
      st.rz = L.from.rz * (1 - e);
      st.dx = L.from.dx * (1 - e);
      st.hop = Math.abs(Math.sin(t * Math.PI * 2.5)) * sz * 0.11 * (1 - t);
      if (t >= 1) {
        st.rx = L.to.rx;
        st.ry = L.to.ry;
        st.rz = 0;
        st.hop = 0;
        st.dx = 0;
        mode.current = 'idle';
        onRollCompleteRef.current?.(valueRef.current);
      }
    }

    setTick(n => n + 1);

    if (mode.current === 'idle') {
      raf.current = null;
      last.current = 0;
      return;
    }
    raf.current = requestAnimationFrame(t => loopRef.current(t));
  };

  const startLoop = () => {
    if (raf.current == null) {
      raf.current = requestAnimationFrame(t => loopRef.current(t));
    }
  };

  useEffect(() => {
    return () => {
      if (raf.current != null) {
        cancelAnimationFrame(raf.current);
        raf.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (rolling) {
      spinV.current = {
        x: (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 6),
        y: (Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 6),
        z: Math.random() < 0.5 ? -1 : 1,
      };
      mode.current = 'spin';
      startLoop();
    } else if (mode.current === 'spin') {
      const tgt = FACE_ANGLE[valueRef.current];
      land.current = {
        t0: 0,
        from: { rx: st.rx, ry: st.ry, rz: st.rz, dx: st.dx },
        to: {
          rx: st.rx + pickDelta(st.rx, tgt.rx, spinV.current.x),
          ry: st.ry + pickDelta(st.ry, tgt.ry, spinV.current.y),
        },
      };
      mode.current = 'land';
      startLoop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling]);

  useEffect(() => {
    if (!rolling && mode.current === 'idle') {
      const a = FACE_ANGLE[value];
      st.rx = a.rx;
      st.ry = a.ry;
      st.rz = 0;
      st.hop = 0;
      st.dx = 0;
      setTick(n => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(
    () => () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    },
    [],
  );

  const s = size * 0.2;
  const cx = size / 2 + st.dx;
  const cy = size / 2 - st.hop;
  const M = buildMatrix(st.rx, st.ry, st.rz);

  const proj = (p: V3): [number, number] => {
    const k = CAM / (CAM - p[2]);
    return [cx + p[0] * s * k, cy - p[1] * s * k];
  };
  const fmt = (p: [number, number]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

  const visible = FACES.map(f => ({ f, n: applyM(M, f.n) }))
    .filter(o => o.n[2] > 1 / CAM)
    .sort((a, b) => a.n[2] - b.n[2]);

  let darkPips = '';
  let redPips = '';

  const faceEls = visible.map(({ f }) => {
    const quad = (
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as [number, number][]
    )
      .map(([a, b]) => fmt(proj(applyM(M, facePoint(f, a * 0.84, b * 0.84)))))
      .join(' ');

    const pips = PIP_POS[f.value]
      .map(pp => {
        const pts = PIP_CIRCLE.map(([ca, sa]) =>
          fmt(
            proj(applyM(M, facePoint(f, pp[0] + ca * 0.17, pp[1] + sa * 0.17))),
          ),
        );
        return `M${pts.join('L')}Z`;
      })
      .join('');
    if (f.value === 1) redPips += pips;
    else darkPips += pips;

    return (
      <Polygon
        key={f.value}
        points={quad}
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth={0.36 * s}
        strokeLinejoin="round"
      />
    );
  });

  const lift = Math.min(1, st.hop / (size * 0.3));
  const shRx = s * 1.35 * (1 - lift * 0.45);

  return (
    <Svg width={size} height={size}>
      <Ellipse
        cx={size / 2}
        cy={size / 2 + s * 1.75}
        rx={shRx}
        ry={shRx * 0.28}
        fill="#000000"
        opacity={0.3 * (1 - lift * 0.6)}
      />
      {faceEls}
      {darkPips ? <Path d={darkPips} fill="#1D1D1D" /> : null}
      {redPips ? <Path d={redPips} fill="#C8202A" /> : null}
    </Svg>
  );
});

export default Dice3D;
