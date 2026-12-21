/**
 * Editor-only SVG overlays drawn on top of the map: the selection box with its
 * handles, the outline of a custom section being drawn, and the best seat marker.
 * Handles carry a `data-handle` attribute that the builder's pointer code reads.
 */
import { localBounds } from '../model/bounds';
import { isSeatObject, sectionBox } from '../model/layout';
import { polygonBounds } from '../model/polygon';
import { sectionStyle } from '../model/style';
import type { MapObject, Point } from '../types';

/**
 * Selection box of one object, drawn in the object's own (rotated) frame.
 * With `handles`, it adds the handles that fit the object type: rotate, resize
 * (shapes, images, icons, and the box of a seat section), line end points, or
 * polygon corners and midpoints.
 * Sizes are divided by the zoom scale so handles keep their size on screen.
 */
export function SelectionOverlay({
  obj,
  scale,
  handles,
  seatMode,
}: {
  obj: MapObject;
  scale: number;
  handles: boolean;
  seatMode?: boolean;
}) {
  const b = localBounds(obj);
  const k = 1 / scale;
  const pad = 4 * k;
  const x0 = b.minX - pad;
  const y0 = b.minY - pad;
  const x1 = b.maxX + pad;
  const y1 = b.maxY + pad;
  const hs = 8 * k;
  const isLine = obj.type === 'line';
  // resize handles of a seat section: on its box (blocks and tables, when a box is
  // drawn) or just outside a custom section's outline
  let box: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  if (obj.type === 'polygon') {
    const pb = polygonBounds(obj.points);
    const off = 10 * k;
    box = { minX: pb.minX - off, minY: pb.minY - off, maxX: pb.maxX + off, maxY: pb.maxY + off };
  } else if (isSeatObject(obj)) {
    const st = sectionStyle(obj);
    if (st.fill || st.stroke) box = sectionBox(obj);
  }
  const edges = (b: { minX: number; minY: number; maxX: number; maxY: number }): [string, number, number][] => [
    ['nw', b.minX, b.minY],
    ['n', (b.minX + b.maxX) / 2, b.minY],
    ['ne', b.maxX, b.minY],
    ['e', b.maxX, (b.minY + b.maxY) / 2],
    ['se', b.maxX, b.maxY],
    ['s', (b.minX + b.maxX) / 2, b.maxY],
    ['sw', b.minX, b.maxY],
    ['w', b.minX, (b.minY + b.maxY) / 2],
  ];
  const pts: [string, number, number][] = box
    ? edges(box)
    : obj.type === 'icon'
      ? [
          ['nw', x0, y0],
          ['ne', x1, y0],
          ['se', x1, y1],
          ['sw', x0, y1],
        ]
      : obj.type === 'shape' || obj.type === 'image'
    ? [
        ['nw', x0, y0],
        ['n', (x0 + x1) / 2, y0],
        ['ne', x1, y0],
        ['e', x1, (y0 + y1) / 2],
        ['se', x1, y1],
        ['s', (x0 + x1) / 2, y1],
        ['sw', x0, y1],
        ['w', x0, (y0 + y1) / 2],
      ]
    : [];
  const cursors: Record<string, string> = {
    n: 'ns-resize',
    s: 'ns-resize',
    e: 'ew-resize',
    w: 'ew-resize',
    ne: 'nesw-resize',
    sw: 'nesw-resize',
    nw: 'nwse-resize',
    se: 'nwse-resize',
  };
  return (
    <g transform={`translate(${obj.x} ${obj.y})${obj.rotation ? ` rotate(${obj.rotation})` : ''}`}>
      {isLine && handles && (
        <>
          {(['p1', 'p2'] as const).map((h) => (
            <circle
              key={h}
              data-handle={h}
              cx={((h === 'p2' ? 1 : -1) * obj.length) / 2}
              cy={0}
              r={5.5 * k}
              fill="#fff"
              stroke="#0d6efd"
              strokeWidth={1.5 * k}
              style={{ cursor: 'crosshair' }}
            />
          ))}
        </>
      )}
      <rect
        x={x0}
        y={y0}
        width={x1 - x0}
        height={y1 - y0}
        fill="none"
        opacity={isLine ? 0.35 : 1}
        stroke={seatMode ? '#f59e0b' : '#0d6efd'}
        strokeWidth={1.5 * k}
        strokeDasharray={seatMode ? `${5 * k} ${3 * k}` : undefined}
        pointerEvents="none"
      />
      {handles && obj.type === 'polygon' && (
        <>
          {obj.points.map((p, i) => {
            const q = obj.points[(i + 1) % obj.points.length];
            return (
              <circle
                key={`m${i}`}
                data-handle={`m${i}`}
                cx={(p.x + q.x) / 2}
                cy={(p.y + q.y) / 2}
                r={3.5 * k}
                fill="#0d6efd"
                opacity={0.45}
                style={{ cursor: 'copy' }}
              >
                <title>Drag to add a corner</title>
              </circle>
            );
          })}
          {obj.points.map((p, i) => (
            <rect
              key={`v${i}`}
              data-handle={`v${i}`}
              x={p.x - hs / 2}
              y={p.y - hs / 2}
              width={hs}
              height={hs}
              fill="#fff"
              stroke="#0d6efd"
              strokeWidth={1.5 * k}
              style={{ cursor: 'move' }}
            >
              <title>Drag to move · ⌥-click to remove</title>
            </rect>
          ))}
        </>
      )}
      {handles && !isLine && (
        <>
          <line x1={(x0 + x1) / 2} y1={y0} x2={(x0 + x1) / 2} y2={y0 - 22 * k} stroke="#0d6efd" strokeWidth={k} />
          <circle
            data-handle="rotate"
            cx={(x0 + x1) / 2}
            cy={y0 - 22 * k}
            r={5 * k}
            fill="#fff"
            stroke="#0d6efd"
            strokeWidth={1.5 * k}
            style={{ cursor: 'grab' }}
          />
          {pts.map(([h, x, y]) => (
            <rect
              key={h}
              data-handle={h}
              x={x - hs / 2}
              y={y - hs / 2}
              width={hs}
              height={hs}
              fill="#fff"
              stroke="#0d6efd"
              strokeWidth={1.5 * k}
              style={{ cursor: cursors[h] }}
            />
          ))}
        </>
      )}
    </g>
  );
}

/** The outline being drawn with the custom section tool, plus a rubber band to the cursor. */
export function PolygonDraft({ pts, cursor, scale }: { pts: Point[]; cursor: Point | null; scale: number }) {
  const k = 1 / scale;
  const all = cursor ? [...pts, cursor] : pts;
  const d = all.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
  const closing = cursor && pts.length >= 3 && Math.hypot(cursor.x - pts[0].x, cursor.y - pts[0].y) * scale < 10;
  return (
    <g pointerEvents="none">
      {all.length >= 3 && <path d={`${d} Z`} fill="rgba(79,70,229,0.08)" stroke="none" />}
      <path d={d} fill="none" stroke="#0d6efd" strokeWidth={1.5 * k} strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={(i === 0 && closing ? 7 : 4) * k}
          fill={i === 0 ? '#0d6efd' : '#fff'}
          stroke="#0d6efd"
          strokeWidth={1.5 * k}
        />
      ))}
    </g>
  );
}

/** Crosshair marking the best seat point used for best-seat ranking. Draggable in select mode. */
export function BestSeatMarker({ p, scale, interactive, auto }: { p: Point; scale: number; interactive: boolean; auto: boolean }) {
  const k = 1 / scale;
  return (
    <g
      opacity={auto ? 0.6 : 1}
      transform={`translate(${p.x} ${p.y}) scale(${k})`}
      data-handle={interactive ? 'bestSeat' : undefined}
      style={{ cursor: interactive ? 'move' : undefined }}
      pointerEvents={interactive ? undefined : 'none'}
    >
      <circle r={16} fill="rgba(234,179,8,0.15)" stroke="#ca8a04" strokeWidth={1.5} />
      <circle r={9} fill="none" stroke="#ca8a04" strokeWidth={1.5} />
      <circle r={3} fill="#ca8a04" />
      <path d="M0 -24V-12M0 12V24M-24 0H-12M12 0H24" stroke="#ca8a04" strokeWidth={1.5} />
      <text y={-30} textAnchor="middle" fontSize={11} fontWeight={600} fill="#a16207">
        {auto ? 'Best seat (auto)' : 'Best seat'}
      </text>
    </g>
  );
}
