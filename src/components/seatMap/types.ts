/**
 * The seat map data model. A SeatMap is plain JSON: it is what the builder
 * edits, what onChange / onSave hand to your app, and what the viewer renders.
 * Seats are not stored one by one; seat objects store layout parameters and
 * the seats are computed from them (see model/layout.ts).
 */
export type Id = string;

/** A point in map units. +x is right, +y is down (SVG coordinates). */
export interface Point {
  x: number;
  y: number;
}

/** An axis-aligned box. */
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** One ticket price of a category, e.g. { label: "Adult", amount: 85 }. */
export interface PriceType {
  id: Id;
  label: string;
  /** Amount in the map's currency (SeatMap.currency). Missing = no amount set. */
  amount?: number;
}

/**
 * A seat category (e.g. "Front Orchestra"). Seats inherit its color, and it can
 * offer several prices (Adult, Youth, …); the buyer picks one at checkout.
 */
export interface Category {
  id: Id;
  label: string;
  color: string;
  prices: PriceType[];
}

/**
 * A kind of seat (wheelchair space, swing arm, flex seating, or anything the
 * venue needs). Seat types are defined per map, like categories; a seat picks
 * one through its override. See model/seatTypes.ts for the built-in ones.
 */
export interface SeatTypeDef {
  id: Id;
  name: string;
  /** Lucide icon drawn on the seat in place of its number, or null to show the number. */
  icon: { name: string; node: IconNode } | null;
  shape: 'circle' | 'square';
  /** Seats of this type count as wheelchair accessible (exported as `accessible`). */
  accessible?: boolean;
}

/** Per-seat overrides, keyed by `${rowIndex}:${seatIndex}` on the owning object. */
export interface SeatOverride {
  categoryId?: Id;
  /** Seat is removed but keeps its slot (renders as a gap). */
  disabled?: boolean;
  /** Seat type id (see SeatMap.seatTypes). Missing = 'standard'. */
  seatType?: Id;
  /** @deprecated Older maps: read as the 'wheelchair' seat type. */
  accessible?: boolean;
  /** Custom seat label instead of the generated number. */
  label?: string;
}

/** A level of the venue (ground floor, balcony, …). */
export interface Floor {
  id: Id;
  name: string;
  /** Height above the ground floor, in map units. Used for 3-D best-seat distance. */
  elevation: number;
}

/** Fields every map object has. */
interface BaseObject {
  id: Id;
  /** Floor this object is on. Missing or unknown = the first floor. */
  floorId?: Id;
  /** Center of the object in world coordinates. */
  x: number;
  y: number;
  /** Degrees, clockwise. */
  rotation: number;
}

/**
 * Visual style of a seat section: a box (or, for custom sections, the outline)
 * drawn behind the seats. Every field is optional; see DEFAULT_SECTION_STYLE.
 */
export interface SectionStyle {
  /** Background color, or null for none. */
  fill?: string | null;
  /** Border color, or null for none. */
  stroke?: string | null;
  strokeWidth?: number;
  /** Corner radius of the box (blocks and tables). */
  cornerRadius?: number;
  /**
   * Space between the seats and the edge of the box. For custom sections it is
   * the minimum distance kept between any seat and the outline.
   */
  padding?: number;
  /** Space kept around the section, used for selection, alignment and fitting. */
  margin?: number;
  /**
   * Fixed size of the box (blocks and tables), centered on the seats.
   * 0 or missing = fit the seats plus padding. Custom sections are resized by
   * scaling their outline instead, so they don't use these.
   */
  width?: number;
  height?: number;
}

/** A block of one or more rows of seats (a single row is a block with rows = 1). */
export interface SeatBlock extends BaseObject {
  type: 'block';
  /** Section label, used as the prefix of seat ids. May be empty. */
  label: string;
  showLabel: boolean;
  rows: number;
  seatsPerRow: number;
  seatSpacing: number;
  rowSpacing: number;
  seatRadius: number;
  /** Arc of the first row in degrees (-180..180). 0 = straight. */
  curve: number;
  /**
   * Curved rows only: keep `seatSpacing` between seats in every row, as in a real
   * theater (outer rows then span a smaller angle). Off: every row spans the same
   * angle, so seats spread apart in the outer rows.
   */
  evenSpacing?: boolean;
  categoryId?: Id;
  /** First row label: a letter ("A"), a doubled letter ("AA" → "BB" …) or a number ("1"). */
  rowLabelStart: string;
  /** Letters never used as row labels, e.g. "IO". */
  rowLabelSkip?: string;
  rowLabelReverse: boolean;
  rowLabelPosition: 'none' | 'left' | 'right' | 'both';
  /**
   * Distance from the row's end seat position to its label. When set, labels are
   * measured from the full row (removed seats included), so they line up in a
   * column outside the section, and the section box leaves them outside.
   * Missing or 0 = just past the outermost seat that exists, inside the box.
   */
  rowLabelOffset?: number;
  seatNumberStart: number;
  /** Numbering increment: 1 (default), or 2 for odd / even numbered sides. */
  seatNumberStep?: number;
  seatNumberDirection: 'ltr' | 'rtl';
  overrides: Record<string, SeatOverride>;
  style?: SectionStyle;
  /** Picture of the view from this section's seats (URL or data URL), shown to buyers on hover. */
  viewImage?: string;
}

/** A table with seats around it. Seat keys are `0:${index}`. */
export interface SeatTable extends BaseObject {
  type: 'table';
  label: string;
  shape: 'round' | 'rect';
  seats: number;
  /** Diameter for round tables. */
  width: number;
  height: number;
  seatRadius: number;
  seatGap: number;
  categoryId?: Id;
  seatNumberStart: number;
  seatNumberStep?: number;
  overrides: Record<string, SeatOverride>;
  style?: SectionStyle;
  /** Picture of the view from this section's seats (URL or data URL), shown to buyers on hover. */
  viewImage?: string;
}

/**
 * A custom-shaped section: a polygon drawn point by point, optionally filled
 * with rows of seats that fit inside it (kept `style.padding` away from the edge).
 * Seat keys are `${gridRow}:${gridColumn}` on a grid centered on the polygon.
 */
export interface PolygonSection extends BaseObject {
  type: 'polygon';
  /** Corner points, local to (x, y). */
  points: Point[];
  label: string;
  showLabel: boolean;
  /** Fill the shape with seats. Off = a plain custom shape. */
  seated: boolean;
  seatSpacing: number;
  rowSpacing: number;
  seatRadius: number;
  categoryId?: Id;
  rowLabelStart: string;
  rowLabelSkip?: string;
  rowLabelReverse: boolean;
  rowLabelPosition: 'none' | 'left' | 'right' | 'both';
  seatNumberStart: number;
  seatNumberStep?: number;
  seatNumberDirection: 'ltr' | 'rtl';
  overrides: Record<string, SeatOverride>;
  style?: SectionStyle;
  /** Picture of the view from this section's seats (URL or data URL), shown to buyers on hover. */
  viewImage?: string;
}

/** Stage, decoration, or general-admission area (capacity > 0). */
export interface ShapeObject extends BaseObject {
  type: 'shape';
  shape: 'rect' | 'ellipse';
  width: number;
  height: number;
  cornerRadius: number;
  fill: string;
  stroke: string;
  label: string;
  /** > 0 turns this shape into a general-admission area. */
  capacity: number;
  categoryId?: Id;
}

/** A free text label. */
export interface TextObject extends BaseObject {
  type: 'text';
  text: string;
  fontSize: number;
  color: string;
  bold: boolean;
}

/** A straight line, drawn from (-length/2, 0) to (length/2, 0) before rotation. */
export interface LineObject extends BaseObject {
  type: 'line';
  length: number;
  stroke: string;
  strokeWidth: number;
  dash: 'solid' | 'dashed' | 'dotted';
  arrowStart: boolean;
  arrowEnd: boolean;
}

/** A raster or vector image (data URL or remote URL), e.g. a floor plan to trace. */
export interface ImageObject extends BaseObject {
  type: 'image';
  href: string;
  width: number;
  height: number;
  opacity: number;
  /** Lock the image so clicks pass through (useful for a background plan). */
  locked: boolean;
}

/** Lucide icon data: a list of [svg element, attributes] on a 24×24 grid. */
export type IconNode = [string, Record<string, string | number>][];

/** An icon. The drawing is stored with the map, so rendering never needs the icon library. */
export interface IconObject extends BaseObject {
  type: 'icon';
  /** Lucide icon name, e.g. "Accessibility". */
  name: string;
  node: IconNode;
  size: number;
  color: string;
  strokeWidth: number;
  /** Circle drawn behind the icon, or null for none. */
  background: string | null;
}

/** Anything that can be placed on the map. */
export type MapObject =
  | SeatBlock
  | SeatTable
  | PolygonSection
  | ShapeObject
  | TextObject
  | LineObject
  | ImageObject
  | IconObject;
/** Objects that hold seats. */
export type SeatObject = SeatBlock | SeatTable | PolygonSection;

/** A complete venue map. */
export interface SeatMap {
  version: 1;
  name: string;
  categories: Category[];
  /** ISO 4217 currency code for category prices. Default: DEFAULT_CURRENCY (USD). */
  currency?: string;
  objects: MapObject[];
  /** Where the action is (stage center, screen…). Seats closest to it rank best. */
  bestSeat?: BestSeatPoint | null;
  /** Floors, bottom to top. Missing or empty = a single floor. */
  floors?: Floor[];
  /** Seat types seats can use. Missing or empty = the built-in ones (DEFAULT_SEAT_TYPES). */
  seatTypes?: SeatTypeDef[];
}

/** The point seats are ranked by (closest = best). */
export interface BestSeatPoint extends Point {
  /** Floor the best seat point is on (its elevation is used). Default: the first floor. */
  floorId?: Id;
}

/** A concrete seat, computed from a block or table. Coordinates are local to the object. */
export interface ComputedSeat {
  /** Stable key within the object: `${row}:${index}`. */
  key: string;
  objectId: Id;
  /** Unique, human readable id: `Section-Row-Seat`. */
  id: string;
  section: string;
  row: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  categoryId?: Id;
  /** Seat type id ('standard' unless overridden). */
  seatType: Id;
  disabled: boolean;
}

/** A seat with world coordinates. */
export interface WorldSeat extends ComputedSeat {
  /** Whether the seat's type counts as wheelchair accessible. */
  accessible: boolean;
  wx: number;
  wy: number;
  floorId: Id;
}

/** A seat ranked by distance to the map's best seat point (rank 1 = best). */
export interface RankedSeat extends WorldSeat {
  rank: number;
  distance: number;
}

/** One entry of the `seats` list in the exported JSON. */
export interface ExportedSeat {
  id: string;
  objectId: Id;
  key: string;
  floorId: Id;
  floor: string;
  section: string;
  row: string;
  seat: string;
  categoryId: Id | null;
  /** Label of the seat's category. */
  category: string | null;
  /** Prices of the seat's category, in the map's currency. */
  prices: { id: Id; label: string; amount: number | null }[];
  accessible: boolean;
  seatType: Id;
  seatTypeName: string;
  x: number;
  y: number;
  /** Best-seat order: 1 = best seat in the map. */
  bestOrder: number;
  /** Distance to the best seat point used for bestOrder. */
  distance: number;
}

/** The JSON document produced by "Export JSON": the map plus a derived, flat seat list. */
export interface SeatMapExport extends SeatMap {
  /** The best seat point bestOrder was computed from (set by hand, or automatic). */
  bestOrderBestSeat: BestSeatPoint | null;
  /** The seat types in use (the map's own, or the built-in ones). */
  seatTypes: SeatTypeDef[];
  /** Every seat, sorted by bestOrder. */
  seats: ExportedSeat[];
}
