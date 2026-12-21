/**
 * Factories for new maps and objects with sensible defaults. Spacing
 * constants are in map units (px at 100%). The demo venue is in sampleMap.ts.
 */
import type {
  Category,
  IconNode,
  IconObject,
  ImageObject,
  LineObject,
  Point,
  PolygonSection,
  SeatBlock,
  SeatMap,
  SeatTable,
  ShapeObject,
  TextObject,
} from '../types';
import { DEFAULT_FLOOR } from './floors';
import { indexToLetters } from './labels';
import { uid } from './math';

/** Color of seats without a category. */
export const NO_CATEGORY_COLOR = '#94a3b8';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'standard', label: 'Standard', color: '#3b82f6', prices: [] },
  { id: 'premium', label: 'Premium', color: '#f59e0b', prices: [] },
  { id: 'vip', label: 'VIP', color: '#a855f7', prices: [] },
];

/** Default distance between seat centers in a row. */
export const SEAT_SPACING = 24;
/** Default distance between rows. */
export const ROW_SPACING = 26;
/** Default seat radius. */
export const SEAT_RADIUS = 9;

/** A new, empty map with the default categories and one floor. */
export function createEmptyMap(name = 'Untitled map'): SeatMap {
  return {
    version: 1,
    name,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, prices: c.prices.map((p) => ({ ...p })) })),
    floors: [{ ...DEFAULT_FLOOR }],
    objects: [],
  };
}

/** A seat block: one row by default; set `rows` for a section. */
export function createBlock(p: Partial<SeatBlock> = {}): SeatBlock {
  return {
    type: 'block',
    id: uid(),
    x: 0,
    y: 0,
    rotation: 0,
    label: '',
    showLabel: false,
    rows: 1,
    seatsPerRow: 10,
    seatSpacing: SEAT_SPACING,
    rowSpacing: ROW_SPACING,
    seatRadius: SEAT_RADIUS,
    curve: 0,
    rowLabelStart: 'A',
    rowLabelReverse: false,
    rowLabelPosition: 'left',
    seatNumberStart: 1,
    seatNumberDirection: 'ltr',
    overrides: {},
    ...p,
  };
}

/** A round or rectangular table with seats around it. */
export function createTable(p: Partial<SeatTable> = {}): SeatTable {
  return {
    type: 'table',
    id: uid(),
    x: 0,
    y: 0,
    rotation: 0,
    label: 'T1',
    shape: 'round',
    seats: 8,
    width: 60,
    height: 40,
    seatRadius: SEAT_RADIUS,
    seatGap: 4,
    seatNumberStart: 1,
    overrides: {},
    ...p,
  };
}

/** A rectangle or ellipse: stage, bar, decoration, or GA area when `capacity` > 0. */
export function createShape(p: Partial<ShapeObject> = {}): ShapeObject {
  return {
    type: 'shape',
    id: uid(),
    x: 0,
    y: 0,
    rotation: 0,
    shape: 'rect',
    width: 160,
    height: 80,
    cornerRadius: 6,
    fill: '#e2e8f0',
    stroke: '#94a3b8',
    label: '',
    capacity: 0,
    ...p,
  };
}

/** A custom-shaped section. `points` are local to (x, y). */
export function createPolygon(p: Partial<PolygonSection> & { points: Point[] }): PolygonSection {
  return {
    type: 'polygon',
    id: uid(),
    x: 0,
    y: 0,
    rotation: 0,
    label: '',
    showLabel: true,
    seated: true,
    seatSpacing: SEAT_SPACING,
    rowSpacing: ROW_SPACING,
    seatRadius: SEAT_RADIUS,
    rowLabelStart: 'A',
    rowLabelReverse: false,
    rowLabelPosition: 'left',
    seatNumberStart: 1,
    seatNumberDirection: 'ltr',
    overrides: {},
    style: { fill: '#e7f1ff', stroke: '#6ea8fe', strokeWidth: 1.5, padding: 6, margin: 0 },
    ...p,
  };
}

/** Builds a custom section from world points: the object sits at the center of their bounds. */
export function polygonFromWorld(world: Point[], p: Partial<PolygonSection> = {}): PolygonSection {
  const xs = world.map((q) => q.x);
  const ys = world.map((q) => q.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return createPolygon({ ...p, x: cx, y: cy, points: world.map((q) => ({ x: q.x - cx, y: q.y - cy })) });
}

/** A text label. */
export function createText(p: Partial<TextObject> = {}): TextObject {
  return {
    type: 'text',
    id: uid(),
    x: 0,
    y: 0,
    rotation: 0,
    text: 'Label',
    fontSize: 18,
    color: '#334155',
    bold: false,
    ...p,
  };
}

/** A straight line, optionally with arrowheads. */
export function createLine(p: Partial<LineObject> = {}): LineObject {
  return {
    type: 'line',
    id: uid(),
    x: 0,
    y: 0,
    rotation: 0,
    length: 120,
    stroke: '#475569',
    strokeWidth: 2,
    dash: 'solid',
    arrowStart: false,
    arrowEnd: false,
    ...p,
  };
}

/** An image; `href` is a data URL or a remote URL. */
export function createImage(p: Partial<ImageObject> & { href: string }): ImageObject {
  return {
    type: 'image',
    id: uid(),
    x: 0,
    y: 0,
    rotation: 0,
    width: 200,
    height: 150,
    opacity: 1,
    locked: false,
    ...p,
  };
}

/** Lucide "Accessibility", so icons work before the picker has loaded. */
export const DEFAULT_ICON_NODE: IconNode = [
  ['path', { d: 'M13.76 17.5a5 5 0 0 0-6.88-6' }],
  ['path', { d: 'M18 19v-5.78a1 1 0 0 0-1.196-.98L13 13' }],
  ['path', { d: 'M4.24 14.5a5 5 0 0 0 6.88 6' }],
  ['path', { d: 'm5 8 2.527-2.527a1 1 0 0 1 1.091-.215l4.802 2a.5.5 0 0 1 .215.753L11.14 11.5' }],
  ['circle', { cx: '16', cy: '4', r: '1', fill: 'currentColor' }],
];

/** An icon; pass `name` and `node` from the picker, or get the accessibility icon. */
export function createIcon(p: Partial<IconObject> = {}): IconObject {
  return {
    type: 'icon',
    id: uid(),
    x: 0,
    y: 0,
    rotation: 0,
    name: 'Accessibility',
    node: DEFAULT_ICON_NODE,
    size: 32,
    color: '#ffffff',
    strokeWidth: 2,
    background: '#0d6efd',
    ...p,
  };
}

/** Row label for the n-th new row: A, B, … Z, AA … */
export function nextRowLabel(count: number) {
  return indexToLetters(count);
}
