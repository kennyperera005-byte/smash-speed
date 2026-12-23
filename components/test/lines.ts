import { COURT } from '@/engine/court.js';
const { length: X, width: Y, net: N, service: S } = COURT;
/** Every painted line, in metres: x1, y1, x2, y2. */
export const LINES: [number, number, number, number][] = [[0, 0, X, 0], [0, Y, X, Y], [0, 0.46, X, 0.46], [0, 5.64, X, 5.64], [0, 0, 0, Y], [X, 0, X, Y], [0.76, 0, 0.76, Y], [X - 0.76, 0, X - 0.76, Y], [N - S, 0, N - S, Y], [N + S, 0, N + S, Y], [0, Y / 2, N - S, Y / 2], [N + S, Y / 2, X, Y / 2]];
