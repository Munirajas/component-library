/**
 * Small SVG building blocks shared by the renderers: seat shapes, lines with
 * arrowheads, Lucide icon drawings, polygon paths and a color-contrast helper.
 */
import { createElement } from 'react';
import { arrowSize } from '../model/bounds';
import type { IconNode, LineObject, Point } from '../types';

/**
 * One seat: a circle or a rounded square, optionally with an icon on top (the
 * seat type's icon). `iconTransform` is prepended to the icon's own transform,
 * e.g. to keep it upright in a rotated section.
 */
export function SeatShape({
  x,
  y,
  r,
  shape = 'circle',
  fill,
  stroke = 'none',
  strokeWidth = 0,
  dash,
  icon,
  iconColor = '#ffffff',
  iconTransform,
}: {
  x: number;
  y: number;
  r: number;
  shape?: 'circle' | 'square';
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  dash?: string;
  icon?: IconNode | null;
  iconColor?: string;
  iconTransform?: string;
}) {
  const paint = { fill, stroke, strokeWidth, strokeDasharray: dash };
  // the 24×24 icon grid scaled to sit inside the seat
  const k = (r * 1.3) / 24;
  return (
    <>
      {shape === 'square' ? (
        <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx={r * 0.35} {...paint} />
      ) : (
        <circle cx={x} cy={y} r={r} {...paint} />
      )}
      {icon && (
        <g
          transform={`${iconTransform ?? ''} translate(${x} ${y}) scale(${k}) translate(-12 -12)`}
          color={iconColor}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        >
          <IconShapes node={icon} />
        </g>
      )}
    </>
  );
}

/** Color of row and table labels. */
export const LABEL_COLOR = '#64748b';

/** Font of labels and seat numbers, unless a component is given another. */
export const DEFAULT_FONT_FAMILY = 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif';

/** stroke-dasharray for each line style, scaled by the stroke width. */
const DASHES = { solid: undefined, dashed: (w: number) => `${w * 4} ${w * 3}`, dotted: (w: number) => `0 ${w * 2.5}` };

/** A line with optional arrowheads. In the editor a wide transparent stroke makes it easy to click. */
export function LineView({ obj, hitArea }: { obj: LineObject; hitArea: boolean }) {
  const half = obj.length / 2;
  const a = arrowSize(obj.strokeWidth);
  // pull the line back under the arrowheads so it doesn't poke through the tip
  const x1 = -half + (obj.arrowStart ? a * 0.8 : 0);
  const x2 = half - (obj.arrowEnd ? a * 0.8 : 0);
  const dash = DASHES[obj.dash];
  const head = (tip: number, dir: 1 | -1) =>
    `${tip},0 ${tip - dir * a},${-a * 0.55} ${tip - dir * a},${a * 0.55}`;
  return (
    <>
      {hitArea && <line x1={-half} x2={half} stroke="transparent" strokeWidth={Math.max(12, obj.strokeWidth + 8)} />}
      <line
        x1={x1}
        x2={x2}
        stroke={obj.stroke}
        strokeWidth={obj.strokeWidth}
        strokeLinecap="round"
        strokeDasharray={dash ? dash(obj.strokeWidth) : undefined}
      />
      {obj.arrowEnd && <polygon points={head(half, 1)} fill={obj.stroke} strokeLinejoin="round" />}
      {obj.arrowStart && <polygon points={head(-half, -1)} fill={obj.stroke} strokeLinejoin="round" />}
    </>
  );
}

/** Lucide attribute names are kebab-case; React wants camelCase. */
const camel = (k: string) => k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** Renders Lucide icon data ([tag, attrs][]) as SVG elements. */
export function IconShapes({ node }: { node: IconNode }) {
  return (
    <>
      {node.map(([tag, attrs], i) =>
        createElement(
          tag,
          Object.fromEntries(
            Object.entries(attrs)
              .filter(([k]) => k !== 'key')
              .map(([k, v]) => [camel(k), v])
              .concat([['key', i]]),
          ),
        ),
      )}
    </>
  );
}

/** SVG path of a closed polygon. */
export function polygonPath(pts: Point[]): string {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ') + ' Z';
}

/** Whether a #rrggbb color is dark, to pick a readable label color on top of it. */
export function isDark(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum < 140;
}
