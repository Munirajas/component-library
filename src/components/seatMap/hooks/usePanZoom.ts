/**
 * Pan and zoom for an <svg> element: wheel / trackpad / pinch handling, the
 * current viewport (translate + scale) and helpers to convert screen points
 * to map coordinates or fit a box into view.
 */
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { clamp } from '../model/math';
import type { Bounds } from '../types';

/** Screen offset (x, y) of the map origin and zoom factor: screen = world * scale + offset. */
export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export interface PanZoomOptions {
  minScale?: number;
  maxScale?: number;
  /** 'pan': wheel pans, ctrl/cmd+wheel or pinch zooms (design-tool style). 'zoom': wheel zooms. */
  wheel?: 'pan' | 'zoom';
}

/**
 * Manages the viewport of an <svg>. Returns the viewport, the element size and
 * helpers: screenToWorld, zoomBy (around the center) and fitBounds.
 */
export function usePanZoom(ref: RefObject<SVGSVGElement | null>, opts: PanZoomOptions = {}) {
  const { minScale = 0.1, maxScale = 8, wheel = 'pan' } = opts;
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const vpRef = useRef(viewport);
  vpRef.current = viewport;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  const zoomAt = useCallback(
    (sx: number, sy: number, factor: number) => {
      setViewport((v) => {
        const scale = clamp(v.scale * factor, minScale, maxScale);
        const k = scale / v.scale;
        return { scale, x: sx - (sx - v.x) * k, y: sy - (sy - v.y) * k };
      });
    },
    [minScale, maxScale],
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 16 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      if (e.ctrlKey || e.metaKey || wheel === 'zoom') {
        // pinch gestures arrive as ctrl+wheel with small deltas
        zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)));
      } else {
        setViewport((v) => ({ ...v, x: v.x - (e.shiftKey ? dy : dx), y: v.y - (e.shiftKey ? 0 : dy) }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ref, zoomAt, wheel]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const r = ref.current!.getBoundingClientRect();
      const v = vpRef.current;
      return { x: (clientX - r.left - v.x) / v.scale, y: (clientY - r.top - v.y) / v.scale };
    },
    [ref],
  );

  const fitBounds = useCallback(
    (b: Bounds | null, padding = 60) => {
      const el = ref.current;
      if (!el) return;
      const { width, height } = el.getBoundingClientRect();
      if (!b) {
        setViewport({ x: width / 2, y: height / 2, scale: 1 });
        return;
      }
      const bw = Math.max(1, b.maxX - b.minX);
      const bh = Math.max(1, b.maxY - b.minY);
      const scale = clamp(Math.min((width - padding * 2) / bw, (height - padding * 2) / bh), minScale, 2);
      setViewport({
        scale,
        x: width / 2 - ((b.minX + b.maxX) / 2) * scale,
        y: height / 2 - ((b.minY + b.maxY) / 2) * scale,
      });
    },
    [ref, minScale],
  );

  const zoomBy = useCallback(
    (factor: number) => zoomAt(size.width / 2, size.height / 2, factor),
    [zoomAt, size],
  );

  return { viewport, setViewport, size, screenToWorld, zoomAt, zoomBy, fitBounds };
}
