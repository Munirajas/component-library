/** Static SVG rendering of one floor of a map, plus a helper that returns it as a string. */
import { renderToStaticMarkup } from 'react-dom/server';
import { mapBounds } from '../model/bounds';
import { getFloors, objectsOnFloor } from '../model/floors';
import { getSeatTypes, seatTypeIndex } from '../model/seatTypes';
import type { SeatMap } from '../types';
import { categoryIndex, ObjectView } from './ObjectView';
import { DEFAULT_FONT_FAMILY } from './primitives';

export interface SeatMapSvgProps {
  map: SeatMap;
  padding?: number;
  background?: string;
  width?: number | string;
  height?: number | string;
  /** Floor to render. Default: the first floor. */
  floorId?: string;
  /** Hide seat numbers and row labels. */
  hideLabels?: boolean;
  /** Font of labels and seat numbers. */
  fontFamily?: string;
}

/**
 * Static, self-contained SVG rendering of a seat map. Every seat is a
 * `<g data-seat-id="…" data-category="…">` so it can be wired up in any app.
 */
export function SeatMapSvg({
  map,
  padding = 40,
  background = '#ffffff',
  width,
  height,
  floorId,
  hideLabels,
  fontFamily = DEFAULT_FONT_FAMILY,
}: SeatMapSvgProps) {
  const floor = getFloors(map).find((f) => f.id === floorId) ?? getFloors(map)[0];
  const objects = objectsOnFloor(map, floor.id);
  const b = mapBounds(objects) ?? { minX: 0, minY: 0, maxX: 100, maxY: 100 };
  const vb = [b.minX - padding, b.minY - padding, b.maxX - b.minX + padding * 2, b.maxY - b.minY + padding * 2];
  const tiers = categoryIndex(map.categories);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={vb.join(' ')}
      width={width ?? vb[2]}
      height={height ?? vb[3]}
      fontFamily={fontFamily}
    >
      <title>{getFloors(map).length > 1 ? `${map.name} – ${floor.name}` : map.name}</title>
      {background !== 'none' && <rect x={vb[0]} y={vb[1]} width={vb[2]} height={vb[3]} fill={background} />}
      <g data-floor-id={floor.id}>
        {objects.map((o) => (
          <ObjectView key={o.id} obj={o} categories={tiers} seatTypes={seatTypeIndex(getSeatTypes(map))} mode="viewer" hideLabels={hideLabels} />
        ))}
      </g>
    </svg>
  );
}

/** The SVG as a standalone document string (for downloads or server-side rendering). */
export function exportSvgString(map: SeatMap, opts: Omit<SeatMapSvgProps, 'map'> = {}): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + renderToStaticMarkup(<SeatMapSvg map={map} {...opts} />);
}
