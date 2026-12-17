/**
 * Geometry of custom-shaped sections (polygons): hit testing, distance to the
 * outline, and the seat grid that fills the shape.
 */
import type { Bounds, Point, PolygonSection } from '../types';
import { clamp, emptyBounds, extend } from './math';

/** Even-odd ray casting: is (x, y) inside the polygon? */
export function pointInPolygon(x: number, y: number, pts: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Shortest distance from a point to the outline of a polygon. */
export function distanceToOutline(x: number, y: number, pts: Point[]): number {
  let d = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[j];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? clamp(((x - a.x) * dx + (y - a.y) * dy) / len2, 0, 1) : 0;
    d = Math.min(d, Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)));
  }
  return d;
}

/** Bounding box of a list of points. */
export function polygonBounds(pts: Point[]): Bounds {
  const b = emptyBounds();
  for (const p of pts) extend(b, p.x, p.y);
  return b;
}

/** Seat grid of a custom section: centered on the polygon's bounding box so it is symmetric. */
export function polygonGrid(o: PolygonSection) {
  const b = polygonBounds(o.points);
  const sx = Math.max(2, o.seatSpacing);
  const sy = Math.max(2, o.rowSpacing);
  // cap the grid so a tiny spacing on a huge shape can't freeze the editor
  const cols = Math.min(400, Math.floor((b.maxX - b.minX) / sx) + 1);
  const rows = Math.min(400, Math.floor((b.maxY - b.minY) / sy) + 1);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  return {
    rows,
    cols,
    x: (c: number) => cx + (c - (cols - 1) / 2) * sx,
    y: (r: number) => cy + (r - (rows - 1) / 2) * sy,
  };
}
