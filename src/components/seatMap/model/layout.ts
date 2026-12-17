/**
 * Seat layout: turns the parameters stored on a seat object (rows, spacing,
 * curve, table shape, polygon outline …) into concrete seat positions and
 * labels. Results are cached per object; objects are immutable, so any edit
 * creates a new object and therefore a fresh layout.
 */
import type {
  Bounds,
  ComputedSeat,
  MapObject,
  Point,
  PolygonSection,
  SeatBlock,
  SeatObject,
  SeatTable,
} from '../types';
import { labelAt, seatId, seatNumberAt } from './labels';
import { DEG, emptyBounds, extend } from './math';
import { distanceToOutline, pointInPolygon, polygonBounds, polygonGrid } from './polygon';
import { seatTypeOf } from './seatTypes';
import { sectionStyle } from './style';

/** Blocks, tables and custom sections hold seats; everything else is decoration. */
export const isSeatObject = (o: MapObject): o is SeatObject =>
  o.type === 'block' || o.type === 'table' || o.type === 'polygon';

/** A row label and where it is drawn, in local coordinates. */
export interface RowLabel {
  label: string;
  x: number;
  y: number;
}

/** The computed seats of a seat object. */
export interface SeatLayout {
  seats: ComputedSeat[];
  rowLabels: RowLabel[];
  /** Local bounds, including labels. */
  bounds: Bounds;
  /**
   * Bounds the section box wraps: the seats and section label, plus the row labels
   * unless they are placed outside the section (SeatBlock.rowLabelOffset).
   */
  boxBounds?: Bounds;
}

/** Layouts per object. A WeakMap, so layouts of old (replaced) objects are garbage collected. */
const layoutCache = new WeakMap<object, SeatLayout>();

/** Seats, row labels and bounds of a seat object, in its local frame. Cached. */
export function layoutSeats(obj: SeatObject): SeatLayout {
  let l = layoutCache.get(obj);
  if (!l) {
    l = obj.type === 'block' ? layoutBlock(obj) : obj.type === 'table' ? layoutTable(obj) : layoutPolygon(obj);
    layoutCache.set(obj, l);
  }
  return l;
}

/**
 * Rows of seats, straight or curved. With a curve, each row is an arc around a
 * common center, so the rows stay parallel; the block is then centered on its origin.
 */
function layoutBlock(b: SeatBlock): SeatLayout {
  const rows = Math.max(1, Math.round(b.rows));
  const n = Math.max(1, Math.round(b.seatsPerRow));
  const span = (n - 1) * b.seatSpacing;
  const theta = Math.abs(b.curve) * DEG;
  const curved = theta > 0.01 && n > 1;
  const flip = b.curve < 0;

  // raw positions: rows[r][i]
  const raw: Point[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: Point[] = [];
    if (!curved) {
      for (let i = 0; i < n; i++) row.push({ x: i * b.seatSpacing - span / 2, y: r * b.rowSpacing });
    } else {
      // Concentric arcs around a center above the first row. For negative
      // curves the geometry is mirrored, keeping row 0 on top.
      const R0 = span / theta;
      const rr = flip ? rows - 1 - r : r;
      const R = R0 + rr * b.rowSpacing;
      for (let i = 0; i < n; i++) {
        const phi = b.evenSpacing
          ? ((i - (n - 1) / 2) * b.seatSpacing) / R // same distance between seats on every row
          : -theta / 2 + (i * theta) / (n - 1); // same angle on every row
        const y = -R0 + R * Math.cos(phi);
        row.push({ x: R * Math.sin(phi), y: flip ? -y : y });
      }
    }
    raw.push(row);
  }

  // center the block on its origin
  const rb = emptyBounds();
  raw.forEach((row) => row.forEach((p) => extend(rb, p.x, p.y)));
  const cx = (rb.minX + rb.maxX) / 2;
  const cy = (rb.minY + rb.maxY) / 2;
  raw.forEach((row) => row.forEach((p) => ((p.x -= cx), (p.y -= cy))));

  const seats: ComputedSeat[] = [];
  const rowLabels: RowLabel[] = [];
  const bounds = emptyBounds();
  const outside = (b.rowLabelOffset ?? 0) > 0;

  raw.forEach((row, r) => {
    const rowLabel = labelAt(b.rowLabelStart, b.rowLabelReverse ? rows - 1 - r : r, b.rowLabelSkip);
    const order = row.map((_, i) => i);
    if (b.seatNumberDirection === 'rtl') order.reverse();
    let counter = 0;
    const labels: string[] = [];
    for (const i of order) {
      const ov = b.overrides[`${r}:${i}`];
      if (ov?.disabled) continue;
      labels[i] = ov?.label || seatNumberAt(b.seatNumberStart, b.seatNumberStep, counter++);
    }
    row.forEach((p, i) => {
      const key = `${r}:${i}`;
      const ov = b.overrides[key];
      const label = labels[i] ?? '';
      seats.push({
        key,
        objectId: b.id,
        id: seatId(b.label, rowLabel, label),
        section: b.label,
        row: rowLabel,
        label,
        x: p.x,
        y: p.y,
        radius: b.seatRadius,
        categoryId: ov?.categoryId ?? b.categoryId,
        seatType: seatTypeOf(ov),
        disabled: !!ov?.disabled,
      });
      extend(bounds, p.x, p.y, b.seatRadius);
    });

    // labels go next to the outermost seats that exist (removed seats at the ends don't count),
    // or, with a row label offset, next to the row's end positions
    let lo = 0;
    let hi = row.length - 1;
    if (!outside) {
      while (lo < hi && b.overrides[`${r}:${lo}`]?.disabled) lo++;
      while (hi > lo && b.overrides[`${r}:${hi}`]?.disabled) hi--;
    }
    if (rowLabel && b.rowLabelPosition !== 'none') {
      const first = row[lo];
      const last = row[hi];
      const dirA = dir(first, row[lo + 1]);
      const dirB = dir(row[hi - 1], last);
      const off = outside ? b.rowLabelOffset! : Math.max(b.seatSpacing, b.seatRadius * 2 + 6) * 0.9;
      if (b.rowLabelPosition === 'left' || b.rowLabelPosition === 'both') {
        const p = { label: rowLabel, x: first.x - dirA.x * off, y: first.y - dirA.y * off };
        rowLabels.push(p);
        extend(bounds, p.x, p.y, b.seatRadius);
      }
      if (b.rowLabelPosition === 'right' || b.rowLabelPosition === 'both') {
        const p = { label: rowLabel, x: last.x + dirB.x * off, y: last.y + dirB.y * off };
        rowLabels.push(p);
        extend(bounds, p.x, p.y, b.seatRadius);
      }
    }
  });

  if (outside) {
    // the section box wraps the seats only; the labels stand outside it
    const box = emptyBounds();
    for (const s of seats) extend(box, s.x, s.y, b.seatRadius);
    if (b.showLabel && b.label) extend(box, 0, box.minY - 22);
    if (b.showLabel && b.label) extend(bounds, 0, Math.min(bounds.minY, box.minY));
    return { seats, rowLabels, bounds, boxBounds: box };
  }
  if (b.showLabel && b.label) extend(bounds, 0, bounds.minY - 22);
  return { seats, rowLabels, bounds };
}

/**
 * Seats of a custom section: every cell of a regular grid (polygonGrid) that lies
 * inside the outline and at least `seatRadius + padding` from it. Rows are labelled
 * in order from the top, counting only rows that got seats.
 */
function layoutPolygon(o: PolygonSection): SeatLayout {
  const bounds = polygonBounds(o.points);
  const seats: ComputedSeat[] = [];
  const rowLabels: RowLabel[] = [];
  const style = sectionStyle(o);
  const r = o.seatRadius;

  if (o.seated && o.points.length >= 3) {
    const grid = polygonGrid(o);
    const keep = r + Math.max(0, style.padding);
    // grid cells that fit inside the outline, row by row
    const rows: { r: number; y: number; cols: number[] }[] = [];
    for (let gr = 0; gr < grid.rows; gr++) {
      const y = grid.y(gr);
      const cols: number[] = [];
      for (let c = 0; c < grid.cols; c++) {
        const x = grid.x(c);
        if (pointInPolygon(x, y, o.points) && distanceToOutline(x, y, o.points) >= keep) cols.push(c);
      }
      if (cols.length) rows.push({ r: gr, y, cols });
    }
    const off = Math.max(o.seatSpacing, r * 2 + 6) * 0.9;
    rows.forEach((row, ri) => {
      const rowLabel = labelAt(o.rowLabelStart, o.rowLabelReverse ? rows.length - 1 - ri : ri, o.rowLabelSkip);
      const order = o.seatNumberDirection === 'rtl' ? [...row.cols].reverse() : row.cols;
      const labels = new Map<number, string>();
      let counter = 0;
      for (const c of order) {
        const ov = o.overrides[`${row.r}:${c}`];
        if (ov?.disabled) continue;
        labels.set(c, ov?.label || seatNumberAt(o.seatNumberStart, o.seatNumberStep, counter++));
      }
      for (const c of row.cols) {
        const key = `${row.r}:${c}`;
        const ov = o.overrides[key];
        const label = labels.get(c) ?? '';
        const x = grid.x(c);
        seats.push({
          key,
          objectId: o.id,
          id: seatId(o.label, rowLabel, label),
          section: o.label,
          row: rowLabel,
          label,
          x,
          y: row.y,
          radius: r,
          categoryId: ov?.categoryId ?? o.categoryId,
          seatType: seatTypeOf(ov),
          disabled: !!ov?.disabled,
        });
      }
      if (rowLabel && o.rowLabelPosition !== 'none') {
        const pos = o.rowLabelPosition;
        // labels sit just outside the outline (or `off` from the end seat, whichever is further)
        const outside = (x: number, dirX: -1 | 1) => {
          let t = x;
          while (pointInPolygon(t, row.y, o.points) && Math.abs(t - x) < 2000) t += dirX * 2;
          return dirX < 0 ? Math.min(t - 10, x - off) : Math.max(t + 10, x + off);
        };
        if (pos === 'left' || pos === 'both') rowLabels.push({ label: rowLabel, x: outside(grid.x(row.cols[0]), -1), y: row.y });
        if (pos === 'right' || pos === 'both')
          rowLabels.push({ label: rowLabel, x: outside(grid.x(row.cols[row.cols.length - 1]), 1), y: row.y });
      }
    });
    for (const l of rowLabels) extend(bounds, l.x, l.y, r);
  }
  if (o.showLabel && o.label && o.seated) extend(bounds, 0, bounds.minY - 22);
  return { seats, rowLabels, bounds };
}

/** Where a custom section's label goes: above the shape when seated, else centered. */
export function polygonLabelPos(o: PolygonSection): Point {
  const b = polygonBounds(o.points);
  return o.seated ? { x: (b.minX + b.maxX) / 2, y: b.minY - 12 } : { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
}

/** Unit vector from a to b (or +x when undefined), used to place row labels in line with a row. */
function dir(a: Point | undefined, b: Point | undefined): Point {
  if (!a || !b) return { x: 1, y: 0 };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  return len ? { x: dx / len, y: dy / len } : { x: 1, y: 0 };
}

/**
 * Seats around a table: evenly on a circle, or split between the long sides of a rectangle
 * (numbered clockwise from the top left).
 */
function layoutTable(t: SeatTable): SeatLayout {
  const n = Math.max(1, Math.round(t.seats));
  const pts: Point[] = [];
  if (t.shape === 'round') {
    const R = t.width / 2 + t.seatGap + t.seatRadius;
    for (let i = 0; i < n; i++) {
      const a = (-90 + (i * 360) / n) * DEG;
      pts.push({ x: R * Math.cos(a), y: R * Math.sin(a) });
    }
  } else {
    const top = Math.ceil(n / 2);
    const bottom = n - top;
    const d = t.height / 2 + t.seatGap + t.seatRadius;
    for (let j = 0; j < top; j++) pts.push({ x: -t.width / 2 + ((j + 0.5) * t.width) / top, y: -d });
    for (let j = bottom - 1; j >= 0; j--)
      pts.push({ x: -t.width / 2 + ((j + 0.5) * t.width) / bottom, y: d });
  }

  const bounds = emptyBounds();
  extend(bounds, -t.width / 2, -(t.shape === 'round' ? t.width : t.height) / 2);
  extend(bounds, t.width / 2, (t.shape === 'round' ? t.width : t.height) / 2);
  let counter = 0;
  const seats = pts.map((p, i): ComputedSeat => {
    const key = `0:${i}`;
    const ov = t.overrides[key];
    const label = ov?.disabled ? '' : ov?.label || seatNumberAt(t.seatNumberStart, t.seatNumberStep, counter++);
    extend(bounds, p.x, p.y, t.seatRadius);
    return {
      key,
      objectId: t.id,
      id: seatId(t.label, '', label),
      section: t.label,
      row: '',
      label,
      x: p.x,
      y: p.y,
      radius: t.seatRadius,
      categoryId: ov?.categoryId ?? t.categoryId,
      seatType: seatTypeOf(ov),
      disabled: !!ov?.disabled,
    };
  });
  return { seats, rowLabels: [], bounds };
}

// ---------------------------------------------------------------------------
// Section box

/**
 * Local box drawn behind a block or table: its seats and labels plus padding,
 * or a fixed width / height (centered on the seats) when the style sets one.
 */
export function sectionBox(obj: SeatBlock | SeatTable): Bounds {
  const l = layoutSeats(obj);
  const b = l.boxBounds ?? l.bounds;
  const st = sectionStyle(obj);
  const p = st.padding;
  const box = { minX: b.minX - p, minY: b.minY - p, maxX: b.maxX + p, maxY: b.maxY + p };
  if (st.width > 0) {
    const cx = (b.minX + b.maxX) / 2;
    box.minX = cx - st.width / 2;
    box.maxX = cx + st.width / 2;
  }
  if (st.height > 0) {
    const cy = (b.minY + b.maxY) / 2;
    box.minY = cy - st.height / 2;
    box.maxY = cy + st.height / 2;
  }
  return box;
}
