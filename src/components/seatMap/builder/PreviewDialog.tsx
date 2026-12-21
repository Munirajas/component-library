/**
 * Preview dialog: the static SVG rendering of the map (what "Export SVG"
 * produces), one floor at a time, with the categories and their prices.
 */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { floorResolver, getFloors } from '../model/floors';
import { formatPrice, getCurrency } from '../model/pricing';
import { getAllSeats } from '../model/seats';
import { SeatMapSvg } from '../render/SeatMapSvg';
import type { SeatMap } from '../types';

export interface PreviewDialogProps {
  map: SeatMap;
  /** Floor shown first. */
  floorId: string;
  showLabels: boolean;
  onDownload: (floorId: string, showLabels: boolean) => void;
  onClose: () => void;
  /** Font of labels and seat numbers. */
  fontFamily?: string;
}

/** Modal dialog with the SVG rendering of the map. Esc or a click outside closes it. */
export function PreviewDialog({
  map,
  floorId: initialFloor,
  showLabels: initialLabels,
  onDownload,
  onClose,
  fontFamily,
}: PreviewDialogProps) {
  const floors = getFloors(map);
  const [floorId, setFloorId] = useState(initialFloor);
  const [labels, setLabels] = useState(initialLabels);
  const ref = useRef<HTMLDivElement>(null);
  const currency = getCurrency(map);

  useEffect(() => ref.current?.focus(), []);

  /** Seat count per category on the shown floor. */
  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    const floorOf = floorResolver(map);
    for (const s of getAllSeats(map)) if (s.floorId === floorId && s.categoryId) out[s.categoryId] = (out[s.categoryId] ?? 0) + 1;
    for (const o of map.objects)
      if (o.type === 'shape' && o.capacity > 0 && o.categoryId && floorOf(o) === floorId)
        out[o.categoryId] = (out[o.categoryId] ?? 0) + o.capacity;
    return out;
  }, [map, floorId]);
  const shown = map.categories.filter((c) => counts[c.id]);

  return (
    <div className="smb-modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        className="smb-modal smb-preview"
        role="dialog"
        aria-label="Preview"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') onClose();
        }}
      >
        <header>
          <h3>Preview · {map.name}</h3>
          <div className="smb-preview-actions">
            <label className="smb-check">
              <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
              <span>Labels</span>
            </label>
            <button className="smb-btn smb-btn--ghost smb-btn--sm" onClick={() => onDownload(floorId, labels)}>
              Download SVG
            </button>
            <button className="smb-icon-btn" aria-label="Close" onClick={onClose}>
              ×
            </button>
          </div>
        </header>
        {floors.length > 1 && (
          <div className="smb-preview-floors" role="tablist" aria-label="Floors">
            {floors.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={f.id === floorId}
                className={`smb-floor-tab${f.id === floorId ? ' is-active' : ''}`}
                onClick={() => setFloorId(f.id)}
              >
                {f.name}
              </button>
            ))}
          </div>
        )}
        <div className="smb-preview-body">
          <div className="smb-preview-canvas">
            <SeatMapSvg map={map} floorId={floorId} hideLabels={!labels} width="100%" height="100%" fontFamily={fontFamily} />
          </div>
          {shown.length > 0 && (
            <aside className="smb-preview-legend">
              <h4>Categories</h4>
              <ul>
                {shown.map((c) => (
                  <li key={c.id}>
                    <div className="smb-legend-cat">
                      <span className="smb-swatch" style={{ background: c.color }} />
                      <span className="smb-legend-name">{c.label}</span>
                      <span className="smb-count">{counts[c.id]}</span>
                    </div>
                    {c.prices.length > 0 && (
                      <dl className="smb-legend-prices">
                        {c.prices.map((p) => (
                          <Fragment key={p.id}>
                            <dt>{p.label || '—'}</dt>
                            <dd>{p.amount != null ? formatPrice(p.amount, currency) : '—'}</dd>
                          </Fragment>
                        ))}
                      </dl>
                    )}
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
