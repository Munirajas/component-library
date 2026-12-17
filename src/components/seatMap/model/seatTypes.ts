/**
 * Seat types: the kinds of seats a map uses (standard, wheelchair, swing arm,
 * flex seating, or custom ones). Like floors, maps without their own list use
 * the built-in defaults, and 'standard' always exists.
 */
import type { SeatMap, SeatOverride, SeatTypeDef } from '../types';

/** Id of the plain seat type; seats without an override use it. */
export const STANDARD_SEAT_TYPE = 'standard';

/** Id of the built-in wheelchair type (older maps marked these seats with `accessible`). */
export const WHEELCHAIR_SEAT_TYPE = 'wheelchair';

/** The seat types a new map starts with. Icon drawings are Lucide's, stored with the map. */
export const DEFAULT_SEAT_TYPES: SeatTypeDef[] = [
  { id: STANDARD_SEAT_TYPE, name: 'Standard', icon: null, shape: 'circle' },
  {
    id: WHEELCHAIR_SEAT_TYPE,
    name: 'Wheelchair',
    shape: 'circle',
    accessible: true,
    icon: {
      name: 'Accessibility',
      node: [
        ['path', { d: 'M13.76 17.5a5 5 0 0 0-6.88-6' }],
        ['path', { d: 'M18 19v-5.78a1 1 0 0 0-1.196-.98L13 13' }],
        ['path', { d: 'M4.24 14.5a5 5 0 0 0 6.88 6' }],
        ['path', { d: 'm5 8 2.527-2.527a1 1 0 0 1 1.091-.215l4.802 2a.5.5 0 0 1 .215.753L11.14 11.5' }],
        ['circle', { cx: '16', cy: '4', r: '1', fill: 'currentColor' }],
      ],
    },
  },
  {
    // the armrest swings away for an easy transfer from a wheelchair
    id: 'swingArm',
    name: 'Swing arm',
    shape: 'circle',
    icon: {
      name: 'MoveHorizontal',
      node: [
        ['path', { d: 'm18 8 4 4-4 4' }],
        ['path', { d: 'M2 12h20' }],
        ['path', { d: 'm6 8-4 4 4 4' }],
      ],
    },
  },
  {
    // a removable seat: the spot can become a wheelchair space
    id: 'flex',
    name: 'Flex seating',
    shape: 'square',
    icon: {
      name: 'Armchair',
      node: [
        ['path', { d: 'M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3' }],
        ['path', { d: 'M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z' }],
        ['path', { d: 'M5 18v2' }],
        ['path', { d: 'M19 18v2' }],
      ],
    },
  },
];

/** The map's seat types, standard first. Always contains 'standard'. */
export function getSeatTypes(map: SeatMap): SeatTypeDef[] {
  const list = map.seatTypes?.length ? map.seatTypes : DEFAULT_SEAT_TYPES;
  return list.some((t) => t.id === STANDARD_SEAT_TYPE) ? list : [DEFAULT_SEAT_TYPES[0], ...list];
}

/** Seat types by id, for quick lookup while rendering. */
export function seatTypeIndex(types: SeatTypeDef[]): Record<string, SeatTypeDef> {
  return Object.fromEntries(types.map((t) => [t.id, t]));
}

/** The seat type id an override gives a seat (older maps used `accessible` for wheelchair seats). */
export function seatTypeOf(ov: SeatOverride | undefined): string {
  return ov?.seatType ?? (ov?.accessible ? WHEELCHAIR_SEAT_TYPE : STANDARD_SEAT_TYPE);
}
