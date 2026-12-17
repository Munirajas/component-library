/**
 * The JSON export document: the map plus a derived, flat list of seats sorted
 * by best-seat order. `fromExportJson` reverses it for import.
 */
import type { ExportedSeat, SeatMap, SeatMapExport } from '../types';
import { getCurrency, migrateMap } from './pricing';
import { floorResolver, getFloors } from './floors';
import { getSeatTypes } from './seatTypes';
import { effectiveBestSeat, getAllSeats, rankSeats } from './seats';

const round2 = (v: number) => Math.round(v * 100) / 100;

/** The map plus a flat list of every seat, ready for JSON.stringify. */
export function toExportJson(map: SeatMap): SeatMapExport {
  const ranks = new Map(rankSeats(map).map((s) => [`${s.objectId}/${s.key}`, s]));
  const cats = new Map(map.categories.map((c) => [c.id, c]));
  const currency = getCurrency(map);
  const seatTypes = getSeatTypes(map);
  const typeNames = new Map(seatTypes.map((t) => [t.id, t.name]));
  const floorNames = new Map(getFloors(map).map((f) => [f.id, f.name]));
  const seats = getAllSeats(map).map((s): ExportedSeat => {
    const r = ranks.get(`${s.objectId}/${s.key}`)!;
    return {
      id: s.id,
      objectId: s.objectId,
      key: s.key,
      floorId: s.floorId,
      floor: floorNames.get(s.floorId) ?? '',
      section: s.section,
      row: s.row,
      seat: s.label,
      categoryId: s.categoryId ?? null,
      category: (s.categoryId && cats.get(s.categoryId)?.label) || null,
      prices: ((s.categoryId && cats.get(s.categoryId)?.prices) || []).map((p) => ({ id: p.id, label: p.label, amount: p.amount ?? null })),
      accessible: s.accessible,
      seatType: s.seatType,
      seatTypeName: typeNames.get(s.seatType) ?? s.seatType,
      x: round2(s.wx),
      y: round2(s.wy),
      bestOrder: r.rank,
      distance: round2(r.distance),
    };
  });
  seats.sort((a, b) => a.bestOrder - b.bestOrder);
  const fp = effectiveBestSeat(map);
  return {
    ...map,
    currency,
    floors: getFloors(map),
    seatTypes,
    bestOrderBestSeat: fp && { x: round2(fp.x), y: round2(fp.y), floorId: floorResolver(map)(fp) },
    seats,
  };
}

/** Accepts either a plain SeatMap or an exported document (drops the derived `seats`); migrates older maps. */
export function fromExportJson(doc: SeatMap | SeatMapExport): SeatMap {
  const { seats: _derived, bestOrderBestSeat: _fp, ...map } = doc as SeatMapExport;
  return migrateMap(map);
}
