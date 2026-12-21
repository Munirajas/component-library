/**
 * Multi-object transforms used by the toolbar: align, distribute and flip.
 * Every function returns the changed objects; the caller writes them back.
 */
import type { Bounds, MapObject, PolygonSection, SeatBlock, SeatOverride } from '../types';
import { worldBounds } from './bounds';
import { emptyBounds, union } from './math';
import { polygonGrid } from './polygon';

export type Align = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';
export type Distribute = 'horizontal' | 'vertical';
export type FlipAxis = 'horizontal' | 'vertical';

/** Combined world bounds of several objects. */
function boundsOf(objs: MapObject[]): Bounds {
  let all = emptyBounds();
  for (const o of objs) all = union(all, worldBounds(o));
  return all;
}

/** Aligns objects to the edge or center of their combined bounds. Returns changed objects. */
export function alignObjects(objs: MapObject[], a: Align): MapObject[] {
  if (objs.length < 2) return [];
  const all = boundsOf(objs);
  return objs.map((o) => {
    const b = worldBounds(o);
    let dx = 0;
    let dy = 0;
    if (a === 'left') dx = all.minX - b.minX;
    if (a === 'right') dx = all.maxX - b.maxX;
    if (a === 'hcenter') dx = (all.minX + all.maxX) / 2 - (b.minX + b.maxX) / 2;
    if (a === 'top') dy = all.minY - b.minY;
    if (a === 'bottom') dy = all.maxY - b.maxY;
    if (a === 'vcenter') dy = (all.minY + all.maxY) / 2 - (b.minY + b.maxY) / 2;
    return { ...o, x: o.x + dx, y: o.y + dy };
  });
}

/** Spaces objects so the gaps between them are equal. The outermost two stay put. */
export function distributeObjects(objs: MapObject[], dir: Distribute): MapObject[] {
  if (objs.length < 3) return [];
  const h = dir === 'horizontal';
  const items = objs
    .map((o) => ({ o, b: worldBounds(o) }))
    .sort((p, q) => (h ? p.b.minX - q.b.minX : p.b.minY - q.b.minY));
  const size = (b: Bounds) => (h ? b.maxX - b.minX : b.maxY - b.minY);
  const start = h ? items[0].b.minX : items[0].b.minY;
  const end = Math.max(...items.map(({ b }) => (h ? b.maxX : b.maxY)));
  const gap = (end - start - items.reduce((sum, { b }) => sum + size(b), 0)) / (items.length - 1);
  let cursor = start;
  return items.map(({ o, b }) => {
    const delta = cursor - (h ? b.minX : b.minY);
    cursor += size(b) + gap;
    return h ? { ...o, x: o.x + delta } : { ...o, y: o.y + delta };
  });
}

/** Normalizes an angle to (-180, 180]. */
const normDeg = (d: number) => {
  const r = ((((d + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : r;
};

/** Mirrors a seat block along its own x axis: seat order, numbering and overrides follow. */
function mirrorBlock(b: SeatBlock): Partial<SeatBlock> {
  const n = Math.max(1, Math.round(b.seatsPerRow));
  const overrides: Record<string, SeatOverride> = {};
  for (const [key, ov] of Object.entries(b.overrides)) {
    const [r, i] = key.split(':').map(Number);
    overrides[`${r}:${n - 1 - i}`] = ov;
  }
  const swap = { left: 'right', right: 'left', both: 'both', none: 'none' } as const;
  return {
    overrides,
    seatNumberDirection: b.seatNumberDirection === 'ltr' ? 'rtl' : 'ltr',
    rowLabelPosition: swap[b.rowLabelPosition],
  };
}

/**
 * Mirrors a custom section in its own frame: the outline, the seat grid (which is
 * symmetric around the shape's bounds), per-seat overrides and numbering.
 */
function mirrorPolygon(o: PolygonSection, horizontal: boolean): Partial<PolygonSection> {
  const { rows, cols } = polygonGrid(o);
  const overrides: Record<string, SeatOverride> = {};
  for (const [key, ov] of Object.entries(o.overrides)) {
    const [r, c] = key.split(':').map(Number);
    overrides[horizontal ? `${r}:${cols - 1 - c}` : `${rows - 1 - r}:${c}`] = ov;
  }
  const swap = { left: 'right', right: 'left', both: 'both', none: 'none' } as const;
  return {
    points: o.points.map((p) => (horizontal ? { x: -p.x, y: p.y } : { x: p.x, y: -p.y })),
    overrides,
    ...(horizontal
      ? { seatNumberDirection: o.seatNumberDirection === 'ltr' ? 'rtl' : 'ltr', rowLabelPosition: swap[o.rowLabelPosition] }
      : { rowLabelReverse: !o.rowLabelReverse }),
  };
}

/**
 * Mirrors objects across the vertical (horizontal flip) or horizontal (vertical flip)
 * center line of their combined bounds. Text, icons and images stay readable.
 */
export function flipObjects(objs: MapObject[], axis: FlipAxis): MapObject[] {
  if (!objs.length) return [];
  const all = boundsOf(objs);
  const cx = (all.minX + all.maxX) / 2;
  const cy = (all.minY + all.maxY) / 2;
  const h = axis === 'horizontal';
  return objs.map((o): MapObject => {
    const x = h ? 2 * cx - o.x : o.x;
    const y = h ? o.y : 2 * cy - o.y;
    switch (o.type) {
      case 'block':
        // a vertical flip is a horizontal flip plus a half turn
        return { ...o, ...mirrorBlock(o), x, y, rotation: normDeg(h ? -o.rotation : 180 - o.rotation) };
      case 'polygon':
        // mirror the outline itself: M·R(θ)·p = R(−θ)·M·p
        return { ...o, ...mirrorPolygon(o, h), x, y, rotation: normDeg(-o.rotation) };
      case 'line':
        // lines have a direction (arrows), so mirror it exactly
        return { ...o, x, y, rotation: normDeg(h ? 180 - o.rotation : -o.rotation) };
      default:
        return { ...o, x, y, rotation: normDeg(-o.rotation) };
    }
  });
}
