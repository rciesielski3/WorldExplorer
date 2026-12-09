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
