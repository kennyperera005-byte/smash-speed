// How a shuttlecock slows down.
// Drag grows with the square of speed, so: dv/dt = g - |v| v / L
// L is the "aerodynamic length": the distance over which speed falls to 1/e.

export const G = 9.81;
export const KMH = 3.6;

// Measured on court after real smashes: feather 4.17-4.73 m, plastic 4.03-4.31 m.
// E. Collet, "Shuttlecock velocity decay after smash and slice shots in badminton", arXiv:2601.01412.
// The spreads are ours, set a little wider than the straight-smash values to allow for worn
// shuttles, air density and some slice. The strongest slices in the paper (3.21 m) fall outside.
export const SHUTTLES = {
  feather: { label: 'Feather', L: 4.45, spread: 0.07 },
  plastic: { label: 'Plastic', L: 4.2, spread: 0.08 },
  unknown: { label: 'Not sure', L: 4.35, spread: 0.09 },
};

const acc = (vx, vz, L) => {
  const k = Math.hypot(vx, vz) / L;
  return [-k * vx, -G - k * vz];
};

function rk4([x, z, vx, vz], h, L) {
  const [a1, b1] = acc(vx, vz, L);
  const [a2, b2] = acc(vx + a1 * h / 2, vz + b1 * h / 2, L);
  const [a3, b3] = acc(vx + a2 * h / 2, vz + b2 * h / 2, L);
  const [a4, b4] = acc(vx + a3 * h, vz + b3 * h, L);
  return [
    x + h * vx + h * h * (a1 + a2 + a3) / 6,
    z + h * vz + h * h * (b1 + b2 + b3) / 6,
    vx + h * (a1 + 2 * a2 + 2 * a3 + a4) / 6,
    vz + h * (b1 + 2 * b2 + 2 * b3 + b4) / 6,
  ];
}

// Move a state [x, z, vx, vz] by dt seconds. dt may be negative.
export function advance(state, dt, L, maxStep = 0.004) {
  if (!dt) return state;
  if (!(Math.abs(dt) < 10)) return [NaN, NaN, NaN, NaN]; // no rally shot lasts this long
  const n = Math.max(1, Math.ceil(Math.abs(dt) / maxStep));
  for (let i = 0; i < n; i++) state = rk4(state, dt / n, L);
  return state;
}

export const speed = (s) => Math.hypot(s[2], s[3]);

// Walk back along the flight for `distance` metres and return the speed there.
// Gravity is hundreds of times weaker than drag this early, so exp(d / L) is exact enough.
export const speedBefore = (v, distance, L) => v * Math.exp(distance / L);

// Launch angle (radians, negative is down) that lands a shot `range` metres away.
export function aim(v, height, range, L) {
  const landing = (a) => {
    let s = [0, height, v * Math.cos(a), v * Math.sin(a)];
    for (let i = 0; i < 4000 && s[1] > 0; i++) s = rk4(s, 0.002, L);
    return s[0];
  };
  let lo = -1.2, hi = 0.6;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    landing(mid) < range ? (lo = mid) : (hi = mid);
  }
  return (lo + hi) / 2;
}
