export interface Pt {
  x: number;
  y: number;
}

type CubicPath = [Pt, Pt, Pt, Pt];

/** Point on the cubic Bezier `p` at `t` in [0, 1]. Worklet: runs on the UI thread. */
export function bezierPoint(t: number, p: CubicPath): Pt {
  "worklet";
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p[0].x + b * p[1].x + c * p[2].x + d * p[3].x,
    y: a * p[0].y + b * p[1].y + c * p[2].y + d * p[3].y,
  };
}

/**
 * Direction of travel (radians, atan2 of the tangent) on the cubic Bezier `p`
 * at `t`. When the derivative vanishes (coincident control points at the
 * ends) it falls back to the chord toward the next distinct control point.
 * Worklet: runs on the UI thread.
 */
export function bezierAngle(t: number, p: CubicPath): number {
  "worklet";
  const u = 1 - t;
  const a = 3 * u * u;
  const b = 6 * u * t;
  const c = 3 * t * t;
  const dx = a * (p[1].x - p[0].x) + b * (p[2].x - p[1].x) + c * (p[3].x - p[2].x);
  const dy = a * (p[1].y - p[0].y) + b * (p[2].y - p[1].y) + c * (p[3].y - p[2].y);
  if (Math.abs(dx) > 1e-9 || Math.abs(dy) > 1e-9) {
    return Math.atan2(dy, dx);
  }
  // Coincident control points: use the chord to the nearest distinct one.
  if (t < 0.5) {
    const to =
      p[1].x !== p[0].x || p[1].y !== p[0].y
        ? p[1]
        : p[2].x !== p[0].x || p[2].y !== p[0].y
          ? p[2]
          : p[3];
    return Math.atan2(to.y - p[0].y, to.x - p[0].x);
  }
  const from =
    p[2].x !== p[3].x || p[2].y !== p[3].y
      ? p[2]
      : p[1].x !== p[3].x || p[1].y !== p[3].y
        ? p[1]
        : p[0];
  return Math.atan2(p[3].y - from.y, p[3].x - from.x);
}
