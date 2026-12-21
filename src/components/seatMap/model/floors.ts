/**
 * Floors (levels) of a venue. Maps saved before floors existed have none, so
 * every helper here treats a missing list as one default floor and a missing
 * or unknown `floorId` as "the first floor".
 */
import type { Floor, MapObject, SeatMap } from '../types';

/** Most floors a map can have; the builder won't add more. */
export const MAX_FLOORS = 10;

/** The floor used by maps that define none. */
export const DEFAULT_FLOOR: Floor = { id: 'floor-1', name: 'Ground floor', elevation: 0 };

/** The map's floors, bottom to top. Always at least one. */
export function getFloors(map: SeatMap): Floor[] {
  return map.floors?.length ? map.floors : [DEFAULT_FLOOR];
}

/** Returns a function giving the floor id of an object (unknown/missing = first floor). */
export function floorResolver(map: SeatMap): (o: { floorId?: string }) => string {
  const floors = getFloors(map);
  const ids = new Set(floors.map((f) => f.id));
  const first = floors[0].id;
  return (o) => (o.floorId && ids.has(o.floorId) ? o.floorId : first);
}

/** The objects on one floor, in drawing order. */
export function objectsOnFloor(map: SeatMap, floorId: string): MapObject[] {
  const floorOf = floorResolver(map);
  return map.objects.filter((o) => floorOf(o) === floorId);
}
