'use client';

/**
 * Read-only seat picker for the booking side: pan and zoom, floor tabs, a
 * category legend, hover tooltips, and selected / unavailable seat states.
 * Seat clicks are reported through `onSeatClick`; selection is controlled by
 * the parent.
 */
import { type CSSProperties, Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type PanZoomOptions, usePanZoom } from '../hooks/usePanZoom';
import { mapBounds } from '../model/bounds';
import { floorResolver, getFloors } from '../model/floors';
import { getAllSeats, rankSeats } from '../model/seats';
import { categoryIndex, ObjectView } from '../render/ObjectView';
import { formatPrice, getCurrency } from '../model/pricing';
import { isSeatObject } from '../model/layout';
import { getSeatTypes, seatTypeIndex, STANDARD_SEAT_TYPE } from '../model/seatTypes';
import { DEFAULT_FONT_FAMILY, SeatShape } from '../render/primitives';
import { type SeatMapTheme, themeStyle } from '../styles/theme';
import type { SeatMap, WorldSeat } from '../types';
import '../styles/seat-map.css';

export interface SeatMapViewerProps {
  map: SeatMap;
  /** Seat ids currently picked (controlled). */
  selectedSeatIds?: string[];
  /** Seat ids that are booked / blocked. */
  unavailableSeatIds?: string[];
  onSeatClick?: (seat: WorldSeat) => void;
  height?: number | string;
  className?: string;
  /** Show category legend. Default true. */
  legend?: boolean;
  /** Show each seat's best order (1 = best) on the seat instead of its number. */
  showBestOrder?: boolean;
  /** Show seat numbers and row labels. Default true. */
  showLabels?: boolean;
  /** Floor to show (controlled). Default: internal state, starting at the first floor. */
  floorId?: string;
  onFloorChange?: (floorId: string) => void;
  /** Show the zoom buttons. Default true. */
  zoomControls?: boolean;
  /** Show the floor tabs when the map has several floors. Default true. */
  floorTabs?: boolean;
  /** Show a tooltip for the hovered seat. Default true. */
  tooltip?: boolean;
  /** Replaces the tooltip's content. */
  renderTooltip?: (seat: WorldSeat) => ReactNode;
  /** Whether the legend starts open. Default true. */
  defaultLegendOpen?: boolean;
  /** Pan / zoom limits and wheel behaviour. Default: the wheel zooms. */
  zoom?: PanZoomOptions;
  /** Space kept around the map when it is fitted into view. Default 24. */
  fitPadding?: number;
  /** Font of labels and seat numbers on the map. */
  fontFamily?: string;
  /** Colors, radii and fonts of the controls (see SeatMapTheme). */
  theme?: SeatMapTheme;
  /** Inline style of the root element, applied after `theme`. */
  style?: CSSProperties;
  /** UI strings, for translation. */
  text?: Partial<SeatMapViewerText>;
  /** Called when the pointer moves onto a seat, and with null when it leaves. */
  onSeatHover?: (seat: WorldSeat | null) => void;
}

/** Strings shown by the viewer. */
export interface SeatMapViewerText {
  floor: string;
  section: string;
  row: string;
  seat: string;
  /** `{rank}` and `{total}` are filled in. */
  bestSeat: string;
  accessible: string;
  unavailable: string;
  viewFromSection: string;
  showLegend: string;
  hideLegend: string;
  legendUnavailable: string;
  /** Follows the number of picked seats on a floor tab. */
  picked: string;
  floors: string;
  zoomIn: string;
  zoomOut: string;
  fit: string;
}

export const DEFAULT_VIEWER_TEXT: SeatMapViewerText = {
  floor: 'Floor',
  section: 'Section',
  row: 'Row',
  seat: 'Seat',
  bestSeat: 'Best seat #{rank} of {total}',
  accessible: '♿ Wheelchair accessible',
  unavailable: 'Not available',
  viewFromSection: 'View from this section',
  showLegend: 'Prices & legend',
  hideLegend: 'Hide legend',
  legendUnavailable: 'Unavailable',
  picked: 'picked',
  floors: 'Floors',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Fit',
};

const DEFAULT_ZOOM: PanZoomOptions = { wheel: 'zoom' };

/** Read-only, pan/zoomable rendering of a seat map for picking seats. */
export function SeatMapViewer({
  map,
  selectedSeatIds,
  unavailableSeatIds,
  onSeatClick,
  height = 500,
  className,
  legend = true,
  showBestOrder = false,
  showLabels = true,
  floorId: floorProp,
  onFloorChange,
  zoomControls = true,
  floorTabs = true,
  tooltip = true,
  renderTooltip,
  defaultLegendOpen = true,
  zoom = DEFAULT_ZOOM,
  fitPadding = 24,
  fontFamily = DEFAULT_FONT_FAMILY,
  theme,
  style,
  text,
  onSeatHover,
}: SeatMapViewerProps) {
  const t = { ...DEFAULT_VIEWER_TEXT, ...text };
  const floors = useMemo(() => getFloors(map), [map]);
  const [floorState, setFloorState] = useState<string | null>(null);
  const wanted = floorProp ?? floorState;
  const floorId = floors.some((f) => f.id === wanted) ? wanted! : floors[0].id;
  const setFloor = (id: string) => {
    setFloorState(id);
    onFloorChange?.(id);
  };
  const objects = useMemo(() => {
    const floorOf = floorResolver(map);
    return map.objects.filter((o) => floorOf(o) === floorId);
  }, [map, floorId]);
  const svgRef = useRef<SVGSVGElement>(null);
  const { viewport, setViewport, size, fitBounds, zoomBy } = usePanZoom(svgRef, zoom);
  const categories = useMemo(() => categoryIndex(map.categories), [map.categories]);
  const currency = getCurrency(map);
  const seatTypes = useMemo(() => seatTypeIndex(getSeatTypes(map)), [map]);
  /** "View from seats" pictures by section id. */
  const viewImages = useMemo(() => {
    const out = new Map<string, string>();
    for (const o of map.objects) if (isSeatObject(o) && o.viewImage) out.set(o.id, o.viewImage);
    return out;
  }, [map.objects]);
  const seatsByKey = useMemo(() => new Map(getAllSeats(map).map((s) => [`${s.objectId}/${s.key}`, s])), [map]);
  const selected = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);
  /** Seat types (other than standard) that occur in the map, for the legend. */
  const specialTypes = useMemo(() => {
    const used = new Set<string>();
    for (const s of seatsByKey.values()) if (s.seatType !== STANDARD_SEAT_TYPE) used.add(s.seatType);
    return getSeatTypes(map).filter((t) => used.has(t.id));
  }, [seatsByKey, map]);
  /** Categories that some seat or GA area uses, in map order, for the legend. */
  const legendCategories = useMemo(() => {
    const used = new Set<string>();
    for (const s of seatsByKey.values()) if (s.categoryId) used.add(s.categoryId);
    for (const o of map.objects) if (o.type === 'shape' && o.capacity > 0 && o.categoryId) used.add(o.categoryId);
    return map.categories.filter((c) => used.has(c.id));
  }, [seatsByKey, map]);
  const [legendOpen, setLegendOpen] = useState(defaultLegendOpen);
  const unavailable = useMemo(() => new Set(unavailableSeatIds), [unavailableSeatIds]);
  const selectedPerFloor = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of seatsByKey.values()) if (selected.has(s.id)) counts[s.floorId] = (counts[s.floorId] ?? 0) + 1;
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seatsByKey, selected]);
  const bestOrder = useMemo(
    () => new Map(rankSeats(map).map((s) => [`${s.objectId}/${s.key}`, s.rank])),
    [map],
  );
  const seatText = useMemo(
    () => (showBestOrder ? new Map([...bestOrder].map(([k, r]) => [k, String(r)])) : undefined),
    [showBestOrder, bestOrder],
  );
  const [hover, setHover] = useState<{ seat: WorldSeat; x: number; y: number } | null>(null);
  const pan = useRef<{ sx: number; sy: number; vx: number; vy: number; moved: boolean } | null>(null);
  const onSeatHoverRef = useRef(onSeatHover);
  onSeatHoverRef.current = onSeatHover;
  const hoverSeat = hover?.seat ?? null;
  const lastHover = useRef<WorldSeat | null>(null);
  useEffect(() => {
    if (lastHover.current === hoverSeat) return;
    lastHover.current = hoverSeat;
    onSeatHoverRef.current?.(hoverSeat);
  }, [hoverSeat]);

  useEffect(() => {
    if (size.width > 0) fitBounds(mapBounds(objects), fitPadding);
    // refit when the map or the container changes
  }, [map, size.width, size.height, fitBounds, fitPadding]);

  const seatAt = (target: EventTarget) => {
    const el = (target as Element).closest('[data-seat-key]');
    const objectId = el?.closest('[data-object-id]')?.getAttribute('data-object-id');
    return el && objectId ? seatsByKey.get(`${objectId}/${el.getAttribute('data-seat-key')}`) : undefined;
  };

  return (
    <div className={`smb-viewer${className ? ` ${className}` : ''}`} style={{ height, ...themeStyle(theme), ...style }}>
      <svg
        ref={svgRef}
        className="smb-canvas"
        fontFamily={fontFamily}
        style={{ cursor: pan.current?.moved ? 'grabbing' : 'grab' }}
        onPointerDown={(e) => {
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          pan.current = { sx: e.clientX, sy: e.clientY, vx: viewport.x, vy: viewport.y, moved: false };
        }}
        onPointerMove={(e) => {
          const p = pan.current;
          if (p) {
            const dx = e.clientX - p.sx;
            const dy = e.clientY - p.sy;
            if (p.moved || Math.hypot(dx, dy) > 4) {
              p.moved = true;
              setHover(null);
              setViewport((v) => ({ ...v, x: p.vx + dx, y: p.vy + dy }));
            }
            return;
          }
          const seat = seatAt(document.elementFromPoint(e.clientX, e.clientY) ?? e.target);
          if (!seat) return setHover(null);
          const r = svgRef.current!.getBoundingClientRect();
          setHover({ seat, x: e.clientX - r.left, y: e.clientY - r.top });
        }}
        onPointerUp={(e) => {
          const p = pan.current;
          pan.current = null;
          if (p?.moved) return;
          const el = document.elementFromPoint(e.clientX, e.clientY);
          const seat = el && seatAt(el);
          if (seat && !unavailable.has(seat.id)) onSeatClick?.(seat);
        }}
        onPointerLeave={() => setHover(null)}
      >
        <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
          {objects.map((o) => (
            <ObjectView
              key={o.id}
              obj={o}
              categories={categories}
              seatTypes={seatTypes}
              mode="viewer"
              selectedSeatIds={selected}
              unavailableSeatIds={unavailable}
              seatText={seatText}
              hideLabels={!showLabels && !showBestOrder}
            />
          ))}
        </g>
      </svg>

      {hover && tooltip && (
        <div
          // a tooltip with a view picture is tall: show it below the pointer near the top edge
          className={`smb-tooltip${viewImages.has(hover.seat.objectId) && hover.y < 300 ? ' smb-tooltip--below' : ''}`}
          style={{ left: hover.x, top: hover.y }}
        >
          {renderTooltip ? (
            renderTooltip(hover.seat)
          ) : (
            <>
              <div className="smb-tooltip-grid">
                {floors.length > 1 && (
                  <>
                    <span>{t.floor}</span>
                    <b>{floors.find((f) => f.id === hover.seat.floorId)?.name}</b>
                  </>
                )}
                {hover.seat.section && (
                  <>
                    <span>{t.section}</span>
                    <b>{hover.seat.section}</b>
                  </>
                )}
                {hover.seat.row && (
                  <>
                    <span>{t.row}</span>
                    <b>{hover.seat.row}</b>
                  </>
                )}
                <span>{t.seat}</span>
                <b>{hover.seat.label}</b>
              </div>
              {hover.seat.categoryId && categories[hover.seat.categoryId] && (() => {
                const cat = categories[hover.seat.categoryId];
                const priced = cat.prices.filter((p) => p.amount != null);
                return (
                  <>
                    <div className="smb-tooltip-category">
                      <span className="smb-swatch" style={{ background: cat.color }} />
                      {cat.label}
                      {priced.length === 1 && <b className="smb-tooltip-price">{formatPrice(priced[0].amount, currency)}</b>}
                    </div>
                    {priced.length > 1 && (
                      <div className="smb-tooltip-prices">
                        {priced.map((p) => (
                          <Fragment key={p.id}>
                            <span>{p.label}</span>
                            <b>{formatPrice(p.amount, currency)}</b>
                          </Fragment>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
              {bestOrder.has(`${hover.seat.objectId}/${hover.seat.key}`) && (
                <div className="smb-tooltip-note">
                  {t.bestSeat
                    .replace('{rank}', String(bestOrder.get(`${hover.seat.objectId}/${hover.seat.key}`)))
                    .replace('{total}', String(bestOrder.size))}
                </div>
              )}
              {hover.seat.seatType !== STANDARD_SEAT_TYPE && seatTypes[hover.seat.seatType] && (
                <div className="smb-tooltip-note">{seatTypes[hover.seat.seatType].name}</div>
              )}
              {hover.seat.accessible && <div className="smb-tooltip-note">{t.accessible}</div>}
              {unavailable.has(hover.seat.id) && <div className="smb-tooltip-note">{t.unavailable}</div>}
              {viewImages.has(hover.seat.objectId) && (
                <>
                  <div className="smb-tooltip-view-label">{t.viewFromSection}</div>
                  <img className="smb-tooltip-view" src={viewImages.get(hover.seat.objectId)} alt="" />
                </>
              )}
            </>
          )}
        </div>
      )}

      {floorTabs && floors.length > 1 && (
        <div className="smb-floors smb-floors--viewer" role="tablist" aria-label={t.floors}>
          {floors.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={f.id === floorId}
              className={`smb-floor-tab${f.id === floorId ? ' is-active' : ''}`}
              onClick={() => setFloor(f.id)}
            >
              <span>{f.name}</span>
              {selectedPerFloor[f.id] ? <span className="smb-floor-count">{selectedPerFloor[f.id]} {t.picked}</span> : null}
            </button>
          ))}
        </div>
      )}

      {zoomControls && (
        <div className="smb-zoom">
          <button className="smb-tool" aria-label={t.zoomOut} onClick={() => zoomBy(0.8)}>
            −
          </button>
          <button className="smb-tool" aria-label={t.zoomIn} onClick={() => zoomBy(1.25)}>
            +
          </button>
          <button className="smb-tool" aria-label={t.fit} onClick={() => fitBounds(mapBounds(objects), fitPadding)}>
            ⤢
          </button>
        </div>
      )}

      {legend && (legendCategories.length > 0 || specialTypes.length > 0) && (
        <div className={`smb-legend${legendOpen ? ' is-open' : ''}`}>
          <button
            type="button"
            className="smb-legend-toggle"
            aria-expanded={legendOpen}
            onClick={() => setLegendOpen((o) => !o)}
          >
            <span className="smb-legend-dots" aria-hidden>
              {legendCategories.slice(0, 6).map((c) => (
                <span key={c.id} className="smb-swatch" style={{ background: c.color }} />
              ))}
            </span>
            <span>{legendOpen ? t.hideLegend : t.showLegend}</span>
            <span className="smb-legend-chevron" aria-hidden>{legendOpen ? '▾' : '▴'}</span>
          </button>
          {legendOpen && (
            <div className="smb-legend-body">
              {legendCategories.length > 0 && (
                <ul className="smb-legend-categories">
                  {legendCategories.map((c) => {
                    const priced = c.prices.filter((p) => p.amount != null);
                    return (
                      <li key={c.id}>
                        <div className="smb-legend-cat">
                          <span className="smb-swatch" style={{ background: c.color }} />
                          <span className="smb-legend-name">{c.label}</span>
                          {priced.length === 1 && (
                            <span className="smb-legend-price">{formatPrice(priced[0].amount, currency)}</span>
                          )}
                        </div>
                        {priced.length > 1 && (
                          <dl className="smb-legend-prices">
                            {priced.map((p) => (
                              <Fragment key={p.id}>
                                <dt>{p.label}</dt>
                                <dd>{formatPrice(p.amount, currency)}</dd>
                              </Fragment>
                            ))}
                          </dl>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="smb-legend-types">
                {specialTypes.map((t) => (
                  <span key={t.id}>
                    <svg width={16} height={16} viewBox="-8 -8 16 16" aria-hidden>
                      <SeatShape x={0} y={0} r={7} shape={t.shape} fill="#64748b" icon={t.icon?.node} />
                    </svg>
                    {t.name}
                  </span>
                ))}
                <span>
                  <svg width={16} height={16} viewBox="-8 -8 16 16" aria-hidden>
                    <SeatShape x={0} y={0} r={6} fill="#e2e8f0" />
                  </svg>
                  {t.legendUnavailable}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
