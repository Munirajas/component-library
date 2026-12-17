/**
 * Bounding boxes of map objects, in the object's own frame (local) and in map
 * coordinates (world). Used for selection, marquee hits, alignment, fitting the
 * view and the SVG export's viewBox.
 */
import type { Bounds, MapObject } from '../types';
import { layoutSeats, sectionBox } from './layout';
import { emptyBounds, extend, isEmpty, toWorld, union } from './math';
import { sectionStyle } from './style';

/** Size of a line's arrowhead for a given stroke width (shared by rendering and bounds). */
export const arrowSize = (strokeWidth: number) => Math.max(8, strokeWidth * 4);

/**
 * Bounds in the object's own frame (before rotation, centered on x/y).
 * Seat sections include their row/section labels, style padding (when a box
 * is drawn), border and margin.
 */
export function localBounds(obj: MapObject): Bounds {
  switch (obj.type) {
    case 'block':
    case 'table':
    case 'polygon': {
      const st = sectionStyle(obj);
      let b = layoutSeats(obj).bounds;
      if (obj.type !== 'polygon' && (st.fill || st.stroke)) {
        // the box, plus row labels standing outside it
        const box = sectionBox(obj);
        b = {
          minX: Math.min(box.minX, b.minX),
          minY: Math.min(box.minY, b.minY),
          maxX: Math.max(box.maxX, b.maxX),
          maxY: Math.max(box.maxY, b.maxY),
        };
      }
      const pad = (st.stroke ? st.strokeWidth / 2 : 0) + Math.max(0, st.margin);
      return { minX: b.minX - pad, minY: b.minY - pad, maxX: b.maxX + pad, maxY: b.maxY + pad };
    }
    case 'shape':
      return { minX: -obj.width / 2, minY: -obj.height / 2, maxX: obj.width / 2, maxY: obj.height / 2 };
    case 'text': {
      const w = Math.max(1, obj.text.length) * obj.fontSize * 0.6;
      const h = obj.fontSize * 1.3;
      return { minX: -w / 2, minY: -h / 2, maxX: w / 2, maxY: h / 2 };
    }
    case 'line': {
      const pad = Math.max(obj.strokeWidth / 2, obj.arrowStart || obj.arrowEnd ? arrowSize(obj.strokeWidth) * 0.6 : 0, 3);
      return { minX: -obj.length / 2, minY: -pad, maxX: obj.length / 2, maxY: pad };
    }
    case 'image':
      return { minX: -obj.width / 2, minY: -obj.height / 2, maxX: obj.width / 2, maxY: obj.height / 2 };
    case 'icon': {
      const r = obj.background ? obj.size * 0.75 : obj.size / 2;
      return { minX: -r, minY: -r, maxX: r, maxY: r };
    }
  }
}

/** Axis-aligned bounds of an object in world coordinates. */
export function worldBounds(obj: MapObject): Bounds {
  const lb = localBounds(obj);
  const b = emptyBounds();
  for (const p of [
    { x: lb.minX, y: lb.minY },
    { x: lb.maxX, y: lb.minY },
    { x: lb.maxX, y: lb.maxY },
    { x: lb.minX, y: lb.maxY },
  ]) {
    const w = toWorld(obj, p);
    extend(b, w.x, w.y);
  }
  return b;
}

/** World bounds of a set of objects, or null when there are none. */
export function mapBounds(objects: MapObject[]): Bounds | null {
  let b = emptyBounds();
  for (const o of objects) b = union(b, worldBounds(o));
  return isEmpty(b) ? null : b;
}
