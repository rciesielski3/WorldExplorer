import { bezierAngle, bezierPoint, type Pt } from "../bezier";

type Path = [Pt, Pt, Pt, Pt];

const arc: Path = [
  { x: 10, y: 20 },
  { x: 40, y: -30 },
  { x: 90, y: -30 },
  { x: 120, y: 60 },
];
const symmetric: Path = [
  { x: 0, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
  { x: 1, y: 0 },
];

describe("bezierPoint", () => {
  it("starts at the first and ends at the last control point", () => {
    expect(bezierPoint(0, arc)).toEqual(arc[0]);
    expect(bezierPoint(1, arc)).toEqual(arc[3]);
  });

  it("returns (.5, .75) at t=.5 for the symmetric control polygon", () => {
    const mid = bezierPoint(0.5, symmetric);
    expect(mid.x).toBeCloseTo(0.5, 10);
    expect(mid.y).toBeCloseTo(0.75, 10);
  });

  it("stays between the endpoints on the x axis for a monotonic polygon", () => {
    const quarter = bezierPoint(0.25, arc);
    expect(quarter.x).toBeGreaterThan(arc[0].x);
    expect(quarter.x).toBeLessThan(arc[3].x);
  });
});

describe("bezierAngle", () => {
  it("points from p0 toward p1 at t=0", () => {
    // p0 -> p1 is (0,0) -> (0,1): +y, so pi/2.
    expect(bezierAngle(0, symmetric)).toBeCloseTo(Math.PI / 2, 10);
    const toward = Math.atan2(arc[1].y - arc[0].y, arc[1].x - arc[0].x);
    expect(bezierAngle(0, arc)).toBeCloseTo(toward, 10);
  });

  it("points from p2 toward p3 at t=1", () => {
    const toward = Math.atan2(arc[3].y - arc[2].y, arc[3].x - arc[2].x);
    expect(bezierAngle(1, arc)).toBeCloseTo(toward, 10);
  });

  it("is horizontal at the apex of the symmetric polygon", () => {
    expect(bezierAngle(0.5, symmetric)).toBeCloseTo(0, 10);
  });

  it("falls back to the next control point when p1 equals p0 (no NaN)", () => {
    const degenerate: Path = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
    ];
    expect(bezierAngle(0, degenerate)).toBeCloseTo(0, 10);
  });
});

describe("bezierPoint edge cases", () => {
  it("returns the same point for four coincident control points at any t", () => {
    const pt = { x: 7, y: -3 };
    const dot: Path = [pt, pt, pt, pt];
    for (const t of [0, 0.3, 1]) {
      const p = bezierPoint(t, dot);
      expect(p.x).toBeCloseTo(pt.x, 10);
      expect(p.y).toBeCloseTo(pt.y, 10);
    }
  });

  it("degenerates to a straight line when the polygon is collinear and evenly spaced", () => {
    const line: Path = [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 20 },
      { x: 30, y: 30 },
    ];
    const mid = bezierPoint(0.5, line);
    expect(mid.x).toBeCloseTo(15, 10);
    expect(mid.y).toBeCloseTo(15, 10);
  });

  it("does not clamp t: it extrapolates outside [0, 1] (callers must clamp)", () => {
    const line: Path = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 20, y: 0 },
      { x: 30, y: 0 },
    ];
    expect(bezierPoint(-0.5, line).x).toBeCloseTo(-15, 10);
    expect(bezierPoint(1.5, line).x).toBeCloseTo(45, 10);
  });

  it("never returns NaN for finite input", () => {
    for (const t of [0, 0.5, 1]) {
      const p = bezierPoint(t, arc);
      expect(Number.isNaN(p.x) || Number.isNaN(p.y)).toBe(false);
    }
  });
});

describe("bezierAngle degenerate control points", () => {
  const same = { x: 5, y: 5 };

  it("uses the chord to p2 at t=0 when p0 equals p1 and p2 differs (down-left)", () => {
    const p: Path = [same, same, { x: 0, y: 10 }, { x: -5, y: 20 }];
    expect(bezierAngle(0, p)).toBeCloseTo(Math.atan2(5, -5), 10);
  });

  it("falls through to p3 at t=0 when p0, p1 and p2 coincide", () => {
    const p: Path = [same, same, same, { x: 5, y: 15 }];
    expect(bezierAngle(0, p)).toBeCloseTo(Math.PI / 2, 10);
  });

  it("uses the chord from the nearest distinct control point at t=1 when p3 equals p2", () => {
    const p: Path = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 0 },
    ];
    // Tangent is zero at t=1 (p3 == p2); the chord from the nearest distinct point (p1 == p0 here) is +x.
    expect(bezierAngle(1, p)).toBeCloseTo(0, 10);
  });

  it("returns a finite angle at both ends for a fully coincident path (no NaN)", () => {
    const dot: Path = [same, same, same, same];
    expect(Number.isFinite(bezierAngle(0, dot))).toBe(true);
    expect(Number.isFinite(bezierAngle(1, dot))).toBe(true);
  });

  it("matches the numeric derivative of bezierPoint at interior t", () => {
    const t = 0.37;
    const h = 1e-6;
    const a = bezierPoint(t - h, arc);
    const b = bezierPoint(t + h, arc);
    expect(bezierAngle(t, arc)).toBeCloseTo(Math.atan2(b.y - a.y, b.x - a.x), 5);
  });

  it("points backwards (pi) when travelling toward negative x", () => {
    const p: Path = [
      { x: 30, y: 0 },
      { x: 20, y: 0 },
      { x: 10, y: 0 },
      { x: 0, y: 0 },
    ];
    expect(Math.abs(bezierAngle(0.5, p))).toBeCloseTo(Math.PI, 10);
  });
});
