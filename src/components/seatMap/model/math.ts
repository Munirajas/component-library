/**
 * Small math helpers shared by the whole library: ids, angles, points and
 * axis-aligned bounding boxes. Nothing in here knows about seats.
 */
import type { Bounds, MapObject, Point } from '../types';

/** Degrees → radians factor. */
export const DEG = Math.PI / 180;

/** Short random id for new objects. */
export const uid = () => Math.random().toString(36).slice(2, 10);

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Rotates a point around the origin, clockwise in screen coordinates (y down). */
export function rotatePoint(p: Point, deg: number): Point {
  if (!deg) return p;
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

/** Object-local point → world point (rotate, then translate). */
export function toWorld(obj: MapObject, p: Point): Point {
  const r = rotatePoint(p, obj.rotation);
  return { x: r.x + obj.x, y: r.y + obj.y };
}

/** World point → object-local point (inverse of toWorld). */
export function toLocal(obj: MapObject, p: Point): Point {
  return rotatePoint({ x: p.x - obj.x, y: p.y - obj.y }, -obj.rotation);
}

/** An "empty" box that any extend() call will grow. */
export const emptyBounds = (): Bounds => ({
  minX: Infinity,
  minY: Infinity,
  maxX: -Infinity,
  maxY: -Infinity,
});

/** Grows a box (in place) to include a point, optionally padded. */
export function extend(b: Bounds, x: number, y: number, pad = 0): Bounds {
  b.minX = Math.min(b.minX, x - pad);
  b.minY = Math.min(b.minY, y - pad);
  b.maxX = Math.max(b.maxX, x + pad);
  b.maxY = Math.max(b.maxY, y + pad);
  return b;
}

export const isEmpty = (b: Bounds) => !Number.isFinite(b.minX);

/** Smallest box containing both boxes. */
export function union(a: Bounds, b: Bounds): Bounds {
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

/** Whether two boxes overlap (touching counts). */
export const intersects = (a: Bounds, b: Bounds) =>
  a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
