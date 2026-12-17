/**
 * The demo venue: a theater with an orchestra floor and a balcony.
 *
 * Its seats follow a real 474-seat theater layout: row letters, seats per row,
 * seat numbers (101… in the orchestra, odd / even on the rear sides), price
 * zones and wheelchair spaces. The stage is at the top of the map. Price zones
 * are categories with several prices each (adult, youth, …); the balcony
 * boxes have their own category with four.
 *
 * It also shows what the builder can do:
 * - curved seat blocks that keep their seat spacing, with per-row seat counts
 *   (removed seats) and per-seat overrides (categories, labels, seat types:
 *   wheelchair, swing arm, sign language interpreter view and restricted view,
 *   drawn with their icons)
 * - custom seat types added to the built-in ones
 * - a "view from seats" picture on every section (see sampleViews.ts)
 * - custom-shaped sections filled with seats (rear left / right)
 * - custom shapes without seats: the thrust stage and the zone bands behind the seats
 * - section styling (background, border, padding) on the parterre and boxes
 * - odd / even numbering, row letters that skip I and O, doubled letters (AA, BB …)
 * - two floors stacked on top of each other, with a best seat point for best seats
 */
import type { Point, SeatBlock, SeatMap, SeatOverride } from '../types';
import { stageView } from './sampleViews';
import { DEFAULT_SEAT_TYPES } from './seatTypes';
import { createBlock, createEmptyMap, createIcon, createLine, createText, polygonFromWorld } from './defaults';
import { layoutSeats } from './layout';

const ORCHESTRA = 'orchestra';
const BALCONY = 'balcony';

/** Seat spacing used throughout (the real venue scaled to the builder's units). */
const SEAT = 24;

/** Room between a row's end seat and the side of its zone band, in seat spacings. */
const BAND_SIDE = 0.85;

/** Row label offset that puts the labels just outside the zone band, like the custom sections' labels. */
const outsideBand = (spacing: number) => Math.round(spacing * BAND_SIDE + 14);

/**
 * Overrides that shorten rows by removing seats at their ends. `trim[row]` is
 * [seats removed at the left, seats removed at the right], by position.
 */
function trimRows(seatsPerRow: number, trim: Record<number, [number, number]>): Record<string, SeatOverride> {
  const out: Record<string, SeatOverride> = {};
  for (const [row, [left, right]] of Object.entries(trim)) {
    for (let i = 0; i < left; i++) out[`${row}:${i}`] = { disabled: true };
    for (let i = 0; i < right; i++) out[`${row}:${seatsPerRow - 1 - i}`] = { disabled: true };
  }
  return out;
}

/** Positions a curved block so that the middle of its first row lands on `at`. */
function anchorFirstRow(b: SeatBlock, at: Point): SeatBlock {
  const n = b.seatsPerRow;
  const row0 = layoutSeats(b).seats.filter((s) => s.key.startsWith('0:'));
  const a = row0[Math.floor((n - 1) / 2)];
  const c = row0[Math.ceil((n - 1) / 2)];
  return { ...b, x: at.x - (a.x + c.x) / 2, y: at.y - (a.y + c.y) / 2 };
}

/**
 * Outline of a curved band around `center` (angles measured from straight
 * down): the inner arc spans ±half1 at radius r1, the outer arc ±half2 at r2.
 */
function band(center: Point, r1: number, r2: number, half1: number, half2: number, steps = 16): Point[] {
  const at = (r: number, a: number) => ({ x: center.x + r * Math.sin(a), y: center.y + r * Math.cos(a) });
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) pts.push(at(r1, -half1 + (2 * half1 * i) / steps));
  for (let i = steps; i >= 0; i--) pts.push(at(r2, -half2 + (2 * half2 * i) / steps));
  return pts;
}

/** A decorative band behind a run of curved rows (rows `from`..`to` of a block with these arc parameters). */
function zoneBand(
  label: string,
  arc: { center: Point; r0: number; rowSpacing: number; positions: number; spacing: number },
  from: number,
  to: number,
  fill: string,
  stroke: string,
  floorId: string,
  /** Which edges are free (not shared with a neighbouring band); free edges get more room. */
  free: { before?: boolean; after?: boolean } = {},
) {
  // bands meet halfway between rows; free edges leave over a seat of room, the row ends a little
  // less, so the row labels (see outsideBand) stand outside the band
  const shared = arc.rowSpacing / 2;
  const roomFree = Math.max(shared, arc.spacing * 1.35);
  const r1 = arc.r0 + from * arc.rowSpacing - (free.before ? roomFree : shared);
  const r2 = arc.r0 + to * arc.rowSpacing + (free.after ? roomFree : shared);
  const room = shared;
  // half the angle the row's seats cover at that radius, plus room for the seat itself
  const half = (r: number) => (((arc.positions - 1) / 2) * arc.spacing + arc.spacing * BAND_SIDE) / r;
  return polygonFromWorld(band(arc.center, r1, r2, half(r1 + room), half(r2 - room)), {
    floorId,
    label,
    showLabel: false,
    seated: false,
    style: { fill, stroke, strokeWidth: 1, padding: 0, margin: 0 },
  });
}

export function createSampleMap(): SeatMap {
  const map = createEmptyMap('World Stage Theater');
  map.categories = [
    { id: 'gold', label: 'Gold Circle', color: '#c48a1c', prices: [{ id: 'gold-adult', label: 'Adult', amount: 99 }] },
    {
      id: 'front',
      label: 'Front Orchestra',
      color: '#0f9488',
      prices: [
        { id: 'front-adult', label: 'Adult', amount: 89 },
        { id: 'front-youth', label: 'Youth', amount: 75 },
      ],
    },
    {
      id: 'rear',
      label: 'Rear Orchestra',
      color: '#2f6fe4',
      prices: [
        { id: 'rear-adult', label: 'Adult', amount: 75 },
        { id: 'rear-youth', label: 'Youth', amount: 65 },
        { id: 'rear-senior', label: 'Senior', amount: 69 },
      ],
    },
    {
      id: 'balcony',
      label: 'Balcony',
      color: '#7c4ddb',
      prices: [
        { id: 'balcony-adult', label: 'Adult', amount: 59 },
        { id: 'balcony-youth', label: 'Youth', amount: 49 },
      ],
    },
    {
      id: 'boxes',
      label: 'Box Seats',
      color: '#db2777',
      prices: [
        { id: 'boxes-adult', label: 'Adult', amount: 119 },
        { id: 'boxes-senior', label: 'Senior', amount: 109 },
        { id: 'boxes-student', label: 'Student', amount: 95 },
        { id: 'boxes-youth', label: 'Youth', amount: 85 },
      ],
    },
  ];
  map.currency = 'USD';
  map.floors = [
    { id: ORCHESTRA, name: 'Orchestra', elevation: 0 },
    { id: BALCONY, name: 'Balcony', elevation: 260 },
  ];
  // the built-in seat types plus two of the venue's own (icons are Lucide's HandHelping and EyeOff)
  map.seatTypes = [
    ...DEFAULT_SEAT_TYPES,
    {
      id: 'interpreter',
      name: 'Sign language interpreter view',
      shape: 'circle',
      icon: {
        name: 'HandHelping',
        node: [
          ['path', { d: 'M11 12h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 14' }],
          ['path', { d: 'm7 18 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9' }],
          ['path', { d: 'm2 13 6 6' }],
        ],
      },
    },
    {
      id: 'restricted',
      name: 'Restricted view',
      shape: 'square',
      icon: {
        name: 'EyeOff',
        node: [
          ['path', { d: 'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49' }],
          ['path', { d: 'M14.084 14.158a3 3 0 0 1-4.242-4.242' }],
          ['path', { d: 'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143' }],
          ['path', { d: 'm2 2 20 20' }],
        ],
      },
    },
  ];

  // --- Orchestra: front section A–H -----------------------------------------
  // 24 seat positions per row on concentric arcs; shorter rows remove seats at
  // the ends. Numbered 101… from the right (house left).
  const front = { center: { x: 0, y: -362 }, r0: 486, rowSpacing: 48, positions: 24, spacing: SEAT };
  const frontOverrides: Record<string, SeatOverride> = {
    ...trimRows(24, { 0: [3, 3], 1: [1, 0], 3: [1, 0], 4: [1, 0], 5: [1, 0], 6: [1, 0] }),
  };
  // rows C–F are the Gold Circle
  for (let r = 2; r <= 5; r++)
    for (let i = 0; i < 24; i++) frontOverrides[`${r}:${i}`] = { ...frontOverrides[`${r}:${i}`], categoryId: 'gold' };
  // rows A–B, house right: the best view of the sign language interpreter
  for (const [r, from, to] of [
    [0, 17, 20],
    [1, 19, 23],
  ])
    for (let i = from; i <= to; i++) frontOverrides[`${r}:${i}`] = { ...frontOverrides[`${r}:${i}`], seatType: 'interpreter' };
  // row H: seats 101–122 with two wheelchair spaces (no seat 105 or 118). The
  // seats beside them are wheelchair seats; the aisle seats have swing arms.
  frontOverrides['7:0'] = { disabled: true };
  frontOverrides['7:23'] = { disabled: true };
  for (let pos = 1; pos <= 22; pos++) {
    const num = 101 + (22 - pos);
    let ov: SeatOverride = { label: String(num) };
    if (num === 105 || num === 118) ov = { disabled: true };
    else if ([104, 106, 117, 119].includes(num)) ov = { ...ov, seatType: 'wheelchair' };
    else if (num === 101 || num === 122) ov = { ...ov, seatType: 'swingArm' };
    frontOverrides[`7:${pos}`] = ov;
  }
  const frontBlock = anchorFirstRow(
    createBlock({
      floorId: ORCHESTRA,
      label: 'ORCH',
      rows: 8,
      seatsPerRow: 24,
      seatSpacing: SEAT,
      rowSpacing: front.rowSpacing,
      // angle of the first row: arc length / radius
      curve: Math.round((((24 - 1) * SEAT) / front.r0) * (180 / Math.PI) * 10) / 10,
      evenSpacing: true,
      categoryId: 'front',
      rowLabelStart: 'A',
      rowLabelPosition: 'both',
      rowLabelOffset: outsideBand(SEAT),
      seatNumberStart: 101,
      seatNumberDirection: 'rtl',
      overrides: frontOverrides,
      viewImage: stageView({ depth: 0.1 }),
    }),
    { x: 0, y: front.center.y + front.r0 },
  );

  // --- Orchestra: rear section J–P (no row O) -------------------------------
  const rear = { center: { x: 0, y: -298 }, r0: 854, rowSpacing: 47, positions: 13, spacing: 26 };
  const rearBlock = anchorFirstRow(
    createBlock({
      floorId: ORCHESTRA,
      label: 'REAR',
      rows: 6,
      seatsPerRow: 13,
      seatSpacing: rear.spacing,
      rowSpacing: rear.rowSpacing,
      curve: Math.round((((13 - 1) * rear.spacing) / rear.r0) * (180 / Math.PI) * 10) / 10,
      evenSpacing: true,
      categoryId: 'rear',
      rowLabelStart: 'J',
      rowLabelSkip: 'IO',
      rowLabelPosition: 'both',
      rowLabelOffset: outsideBand(rear.spacing),
      seatNumberStart: 101,
      seatNumberDirection: 'rtl',
      overrides: trimRows(13, { 0: [1, 1], 1: [1, 1], 2: [1, 1], 3: [1, 0], 5: [1, 0] }),
      viewImage: stageView({ depth: 0.75 }),
    }),
    { x: 0, y: rear.center.y + rear.r0 },
  );

  // --- Orchestra: rear side sections, drawn as custom shapes ----------------
  // 4 seats per row, odd numbers on the left, even on the right; the outer
  // corner is cut off so row P has 3 seats.
  // The seat grid is centered in the outline, so the outline is sized to keep
  // exactly 4 × 6 seats with about 15px of room to every edge.
  const rearSide = (side: -1 | 1) =>
    polygonFromWorld(
      [
        { x: -65, y: -137.5 },
        { x: 65, y: -137.5 },
        { x: 65, y: 80 },
        { x: 35, y: 137.5 },
        { x: -65, y: 137.5 },
      ].map((p) => ({ x: side * p.x + side * 310, y: p.y + 640 })),
      {
        floorId: ORCHESTRA,
        rotation: side * -15,
        label: side < 0 ? 'REAR L' : 'REAR R',
        showLabel: true,
        categoryId: 'rear',
        seatSpacing: 26,
        rowSpacing: 46,
        rowLabelStart: 'J',
        rowLabelSkip: 'IO',
        rowLabelPosition: side < 0 ? 'left' : 'right',
        seatNumberStart: side < 0 ? 1 : 2,
        seatNumberStep: 2,
        seatNumberDirection: side < 0 ? 'rtl' : 'ltr',
        style: { fill: '#eef4ff', stroke: '#a9c4f5', strokeWidth: 1.5, padding: 10, margin: 8 },
        viewImage: stageView({ depth: 0.8, side: side * 0.7 }),
      },
    );

  // --- Orchestra: parterre seats along the side walls -----------------------
  const parterre = (side: -1 | 1) =>
    createBlock({
      floorId: ORCHESTRA,
      x: side * 353,
      y: 247,
      rotation: 90,
      label: side < 0 ? 'LP' : 'RP',
      rowLabelStart: '',
      rowLabelPosition: 'none',
      seatsPerRow: 10,
      seatSpacing: 31,
      categoryId: 'front',
      // the seats nearest the stage look at it from the side
      overrides: { '0:0': { seatType: 'restricted' }, '0:1': { seatType: 'restricted' } },
      viewImage: stageView({ depth: 0.25, side: side * 1.1 }),
      style: { fill: '#ecfdf9', stroke: '#8fd9cc', strokeWidth: 1.5, cornerRadius: 16, padding: 16, margin: 8 },
    });

  // --- Balcony: rows AA–EE --------------------------------------------------
  const balc = { center: { x: 0, y: -442 }, r0: 1045, rowSpacing: 45, positions: 30, spacing: SEAT };
  const balconyBlock = anchorFirstRow(
    createBlock({
      floorId: BALCONY,
      label: 'BALC',
      rows: 5,
      seatsPerRow: 30,
      seatSpacing: SEAT,
      rowSpacing: balc.rowSpacing,
      curve: Math.round((((30 - 1) * SEAT) / balc.r0) * (180 / Math.PI) * 10) / 10,
      evenSpacing: true,
      categoryId: 'balcony',
      rowLabelStart: 'AA',
      rowLabelPosition: 'both',
      rowLabelOffset: outsideBand(SEAT),
      seatNumberStart: 1,
      seatNumberDirection: 'rtl',
      overrides: trimRows(30, { 0: [1, 0], 1: [1, 0], 4: [2, 1] }),
      viewImage: stageView({ depth: 0.6, elevated: true }),
    }),
    { x: 0, y: balc.center.y + balc.r0 },
  );

  // --- Balcony: side boxes ----------------------------------------------------
  // their own category, with four prices (adult, senior, student, youth)
  const box = (side: -1 | 1) =>
    createBlock({
      floorId: BALCONY,
      x: side * 372,
      y: 330,
      rotation: 90,
      label: side < 0 ? 'BXL' : 'BXR',
      rowLabelStart: '',
      rowLabelPosition: 'none',
      seatsPerRow: 8,
      seatSpacing: 33,
      categoryId: 'boxes',
      // a column stands in front of the two seats nearest the stage
      overrides: { '0:0': { seatType: 'restricted' }, '0:1': { seatType: 'restricted' } },
      viewImage: stageView({ depth: 0.35, side: side * 1.2, elevated: true, column: side < 0 ? 'right' : 'left' }),
      style: { fill: '#fdf2f8', stroke: '#f0a6c9', strokeWidth: 1.5, cornerRadius: 16, padding: 16, margin: 8 },
    });

  const wallLabel = (text: string, x: number, y: number, floorId: string) =>
    createText({ floorId, x, y, text, rotation: x < 0 ? -90 : 90, fontSize: 11, bold: true, color: '#64748b' });

  map.objects = [
    // a thrust stage: a custom shape without seats
    polygonFromWorld(
      [
        { x: -340, y: -130 },
        { x: 340, y: -130 },
        { x: 340, y: -50 },
        { x: 230, y: -50 },
        { x: 180, y: 10 },
        { x: -180, y: 10 },
        { x: -230, y: -50 },
        { x: -340, y: -50 },
      ],
      {
        floorId: ORCHESTRA,
        label: 'STAGE',
        seated: false,
        style: { fill: '#1f2937', stroke: '#111827', strokeWidth: 2, padding: 0, margin: 0 },
      },
    ),
    // zone bands behind the seats
    zoneBand('Front Orchestra A–B', front, 0, 1, '#effaf8', '#bfe8e1', ORCHESTRA, { before: true }),
    zoneBand('Gold Circle C–F', front, 2, 5, '#fdf5e2', '#ecc977', ORCHESTRA),
    zoneBand('Front Orchestra G–H', front, 6, 7, '#effaf8', '#bfe8e1', ORCHESTRA, { after: true }),
    zoneBand('Rear Orchestra J–P', rear, 0, 5, '#eef4ff', '#c6d8f8', ORCHESTRA, { before: true, after: true }),
    frontBlock,
    rearBlock,
    rearSide(-1),
    rearSide(1),
    parterre(-1),
    parterre(1),
    wallLabel('LEFT PARTERRE', -392, 247, ORCHESTRA),
    wallLabel('RIGHT PARTERRE', 392, 247, ORCHESTRA),
    // ways in
    createText({ floorId: ORCHESTRA, x: -370, y: 820, text: 'Entrance', fontSize: 13, color: '#64748b' }),
    createLine({ floorId: ORCHESTRA, x: -360, y: 790, length: 36, rotation: -90, arrowEnd: true, stroke: '#64748b' }),
    createText({ floorId: ORCHESTRA, x: 360, y: 820, text: 'Entrance', fontSize: 13, color: '#64748b' }),
    createLine({ floorId: ORCHESTRA, x: 360, y: 790, length: 36, rotation: -90, arrowEnd: true, stroke: '#64748b' }),
    // wheelchair access at the left entrance
    createIcon({ floorId: ORCHESTRA, x: -318, y: 820, size: 14 }),

    // balcony: the rail is a custom shape too
    polygonFromWorld(band(balc.center, balc.r0 - 58, balc.r0 - 48, 0.33, 0.33), {
      floorId: BALCONY,
      label: 'Balcony rail',
      showLabel: false,
      seated: false,
      style: { fill: '#cbd5e1', stroke: '#94a3b8', strokeWidth: 1, padding: 0, margin: 0 },
    }),
    zoneBand('Balcony AA–EE', balc, 0, 4, '#f6f2ff', '#d6c8f7', BALCONY, { before: true, after: true }),
    balconyBlock,
    box(-1),
    box(1),
    wallLabel('BOX LEFT', -410, 360, BALCONY),
    wallLabel('BOX RIGHT', 410, 360, BALCONY),
  ];
  map.bestSeat = { x: 0, y: -40, floorId: ORCHESTRA };
  return map;
}
