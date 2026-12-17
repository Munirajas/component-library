/**
 * Queries over all seats of a map: the flat seat list, totals per category and
 * floor, and best-seat ranking by distance to the best seat point.
 */
import { getSeatTypes, seatTypeIndex } from './seatTypes';
import type { BestSeatPoint, RankedSeat, SeatMap, WorldSeat } from '../types';
import { mapBounds } from './bounds';
import { floorResolver, getFloors, objectsOnFloor } from './floors';
import { isSeatObject, layoutSeats } from './layout';
import { toWorld } from './math';
import { polygonGrid } from './polygon';

/** Most bookable seats a map can have; the builder refuses edits that would add more. */
export const MAX_SEATS = 500;

/** Seats past this point are not laid out to be counted: the object is far too big anyway. */
const COUNT_CUTOFF = MAX_SEATS * 10;

/**
 * Bookable (not removed) seats in the map. Cheap enough to run on every edit:
 * layouts are cached, and an object whose seat grid alone is huge (say rows set
 * to 5000) is counted by its grid size instead of being laid out.
 */
export function countSeats(map: SeatMap): number {
  let total = 0;
  for (const o of map.objects) {
    if (!isSeatObject(o)) continue;
    const grid =
      o.type === 'block'
        ? Math.max(1, Math.round(o.rows)) * Math.max(1, Math.round(o.seatsPerRow))
        : o.type === 'table'
          ? Math.max(0, Math.round(o.seats))
          : o.seated && o.points.length >= 3
            ? (({ rows, cols }) => rows * cols)(polygonGrid(o))
            : 0;
    if (grid > COUNT_CUTOFF) total += grid;
    else for (const s of layoutSeats(o).seats) if (!s.disabled) total++;
  }
  return total;
}

/** Every bookable seat of the map with world coordinates. Disabled seats are excluded. */
export function getAllSeats(map: SeatMap, includeDisabled = false): WorldSeat[] {
  const types = seatTypeIndex(getSeatTypes(map));
  const out: WorldSeat[] = [];
  const floorOf = floorResolver(map);
  for (const o of map.objects) {
    if (!isSeatObject(o)) continue;
    const floorId = floorOf(o);
    for (const s of layoutSeats(o).seats) {
      if (s.disabled && !includeDisabled) continue;
      const w = toWorld(o, s);
      out.push({ ...s, wx: w.x, wy: w.y, floorId, accessible: !!types[s.seatType]?.accessible });
    }
  }
  return out;
}

/** Counts shown in the panel and status bar. */
export interface MapStats {
  seats: number;
  gaCapacity: number;
  byCategory: Record<string, number>;
  /** Seats (plus GA capacity) per floor id. */
  byFloor: Record<string, number>;
  /** Seats per seat type id. */
  byType: Record<string, number>;
  /** Seats whose type counts as wheelchair accessible. */
  accessible: number;
  duplicateIds: string[];
}

/** Seat and GA counts per category and floor, plus seat ids used more than once. */
export function getMapStats(map: SeatMap): MapStats {
  const seats = getAllSeats(map);
  const byCategory: Record<string, number> = {};
  const byFloor: Record<string, number> = {};
  const floorOf = floorResolver(map);
  const seen = new Set<string>();
  const dupes = new Set<string>();
  const byType: Record<string, number> = {};
  let accessible = 0;
  for (const s of seats) {
    byType[s.seatType] = (byType[s.seatType] ?? 0) + 1;
    if (s.accessible) accessible++;
    const c = s.categoryId ?? '';
    byCategory[c] = (byCategory[c] ?? 0) + 1;
    byFloor[s.floorId] = (byFloor[s.floorId] ?? 0) + 1;
    if (seen.has(s.id)) dupes.add(s.id);
    seen.add(s.id);
  }
  let gaCapacity = 0;
  for (const o of map.objects) {
    if (o.type === 'shape' && o.capacity > 0) {
      gaCapacity += o.capacity;
      const c = o.categoryId ?? '';
      byCategory[c] = (byCategory[c] ?? 0) + o.capacity;
      byFloor[floorOf(o)] = (byFloor[floorOf(o)] ?? 0) + o.capacity;
    }
  }
  return { seats: seats.length, gaCapacity, byCategory, byFloor, byType, accessible, duplicateIds: [...dupes] };
}

// ---------------------------------------------------------------------------
// Best seats

export interface RankOptions {
  /** Only rank seats of this category. */
  categoryId?: string;
  /** Seat ids to leave out (e.g. already booked). */
  exclude?: ReadonlySet<string>;
}

/**
 * Fallback best seat point when none was set: the center of a shape labelled
 * "stage" or "screen", otherwise the top-center of the map.
 */
export function autoBestSeat(map: SeatMap): BestSeatPoint | null {
  const stage = map.objects.find((o) => (o.type === 'shape' || o.type === 'polygon') && /stage|screen/i.test(o.label));
  if (stage) return { x: stage.x, y: stage.y, floorId: floorResolver(map)(stage) };
  const first = getFloors(map)[0].id;
  const b = mapBounds(objectsOnFloor(map, first));
  return b ? { x: (b.minX + b.maxX) / 2, y: b.minY, floorId: first } : null;
}

/** The best seat point ranking uses: the one set on the map, or the automatic one. */
export function effectiveBestSeat(map: SeatMap): BestSeatPoint | null {
  return map.bestSeat ?? autoBestSeat(map);
}

/**
 * Seats ordered best-first by straight-line distance to the best seat point
 * (see effectiveBestSeat). Empty only when the map has no objects.
 */
export function rankSeats(map: SeatMap, opts: RankOptions = {}): RankedSeat[] {
  const fp = effectiveBestSeat(map);
  if (!fp) return [];
  // 3-D distance: floors are stacked by their elevation
  const elevation = new Map(getFloors(map).map((f) => [f.id, f.elevation || 0]));
  const fz = elevation.get(floorResolver(map)(fp)) ?? 0;
  return getAllSeats(map)
    .filter((s) => (!opts.categoryId || s.categoryId === opts.categoryId) && !opts.exclude?.has(s.id))
    .map((s) => ({
      ...s,
      distance: Math.hypot(s.wx - fp.x, s.wy - fp.y, (elevation.get(s.floorId) ?? 0) - fz),
      rank: 0,
    }))
    .sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id, undefined, { numeric: true }))
    .map((s, i) => ({ ...s, rank: i + 1 }));
}

/** The best `count` seats, optionally only those still available. */
export function getBestSeats(map: SeatMap, count: number, opts: RankOptions = {}): RankedSeat[] {
  return rankSeats(map, opts).slice(0, count);
}
