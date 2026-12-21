/**
 * The map's seat types: name, icon (drawn on the seat instead of its number),
 * shape and whether the type counts as wheelchair accessible. Edited like
 * categories; 'standard' can be renamed and restyled but not deleted.
 */
import { isSeatObject } from '../../model/layout';
import { uid } from '../../model/math';
import { getSeatTypes, seatTypeOf, STANDARD_SEAT_TYPE } from '../../model/seatTypes';
import { SeatShape } from '../../render/primitives';
import type { MapObject, SeatMap, SeatOverride, SeatTypeDef } from '../../types';
import type { PropertiesPanelProps } from './PropertiesPanel';

/** Seat types section of the map panel. */
export function SeatTypes({ map, stats, onSetMap, onPickSeatTypeIcon }: PropertiesPanelProps) {
  const types = getSeatTypes(map);
  /** Updates the list; the first edit copies the built-in defaults into the map. */
  const setTypes = (f: (list: SeatTypeDef[]) => SeatTypeDef[]) =>
    onSetMap((m) => ({ ...m, seatTypes: f(getSeatTypes(m)) }));
  const setType = (id: string, p: Partial<SeatTypeDef>) =>
    setTypes((list) => list.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const add = () =>
    setTypes((list) => [...list, { id: uid(), name: `Seat type ${list.length}`, icon: null, shape: 'circle' }]);
  const remove = (id: string) =>
    onSetMap((m) => ({
      ...stripSeatType(m, id),
      seatTypes: getSeatTypes(m).filter((t) => t.id !== id),
    }));

  return (
    <section className="smb-section">
      <h4>Seat types</h4>
      <ul className="smb-seat-types">
        {types.map((t) => (
          <li key={t.id}>
            <button
              className="smb-seat-type-icon"
              title={t.icon ? `Icon: ${t.icon.name} · click to change` : 'Choose an icon'}
              onClick={() => onPickSeatTypeIcon(t.id)}
            >
              <svg width={24} height={24} viewBox="-12 -12 24 24" aria-hidden>
                <SeatShape x={0} y={0} r={10} shape={t.shape} fill="#64748b" icon={t.icon?.node} />
              </svg>
            </button>
            <input type="text" value={t.name} onChange={(e) => setType(t.id, { name: e.target.value })} />
            <span className="smb-count">{stats.byType[t.id] ?? 0}</span>
            {t.id === STANDARD_SEAT_TYPE ? (
              <span />
            ) : (
              <button className="smb-icon-btn" title="Delete seat type (its seats become standard)" onClick={() => remove(t.id)}>
                ×
              </button>
            )}
            <div className="smb-seat-type-options">
              <select
                value={t.shape}
                aria-label="Shape"
                onChange={(e) => setType(t.id, { shape: e.target.value as SeatTypeDef['shape'] })}
              >
                <option value="circle">Circle</option>
                <option value="square">Square</option>
              </select>
              <label className="smb-check">
                <input
                  type="checkbox"
                  checked={!!t.accessible}
                  onChange={(e) => setType(t.id, { accessible: e.target.checked || undefined })}
                />
                <span>Accessible</span>
              </label>
              {t.icon && (
                <button className="smb-btn smb-btn--ghost smb-btn--sm" onClick={() => setType(t.id, { icon: null })}>
                  No icon
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <button className="smb-btn smb-btn--ghost smb-btn--block" onClick={add}>
        + Add seat type
      </button>
      <p className="smb-hint">
        Click the seat to pick its icon; seats with an icon show it instead of their number. Set a seat’s type by
        double-clicking a section and selecting seats.
      </p>
    </section>
  );
}

/** Seats of a deleted type go back to standard. */
function stripSeatType(m: SeatMap, id: string): SeatMap {
  const objects = m.objects.map((o): MapObject => {
    if (!isSeatObject(o)) return o;
    let changed = false;
    const overrides: Record<string, SeatOverride> = {};
    for (const [k, ov] of Object.entries(o.overrides)) {
      if (seatTypeOf(ov) !== id) {
        overrides[k] = ov;
        continue;
      }
      changed = true;
      const { seatType: _t, accessible: _a, ...rest } = ov;
      if (Object.keys(rest).length) overrides[k] = rest;
    }
    return changed ? { ...o, overrides } : o;
  });
  return { ...m, objects };
}
