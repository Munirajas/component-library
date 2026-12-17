/** Panel shown while editing individual seats of a section (category, seat type, removal, label). */
import { layoutSeats } from '../../model/layout';
import { getSeatTypes, seatTypeOf, STANDARD_SEAT_TYPE } from '../../model/seatTypes';
import type { SeatObject, SeatOverride } from '../../types';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { Header, Section, TYPE_NAMES } from './common';
import { CategoryField, CheckField, Field, TextField } from './fields';

/** Edits the selected seats of one section through per-seat overrides. */
export function SeatsPanel({
  obj,
  map,
  seatSelection,
  onUpdateOverrides,
  onExitSeatMode,
}: PropertiesPanelProps & { obj: SeatObject }) {
  const keys = seatSelection!.keys;
  const seats = layoutSeats(obj).seats.filter((s) => keys.includes(s.key));
  const ovs = keys.map((k) => obj.overrides[k] ?? {});
  const all = (f: (o: SeatOverride) => boolean) => ovs.length > 0 && ovs.every(f);
  const some = (f: (o: SeatOverride) => boolean) => ovs.some(f);
  const categoryIds = new Set(ovs.map((o) => o.categoryId ?? ''));
  const types = new Set(ovs.map(seatTypeOf));
  const patch = (p: Partial<SeatOverride> | null) => onUpdateOverrides(obj.id, keys, p);
  const objectCategory = map.categories.find((c) => c.id === obj.categoryId);

  return (
    <div className="smb-panel-body">
      <Header title="Edit seats" subtitle={obj.label || TYPE_NAMES[obj.type]}>
        <button className="smb-btn smb-btn--primary" onClick={onExitSeatMode}>
          Done
        </button>
      </Header>
      {keys.length === 0 ? (
        <div className="smb-section">
          <p className="smb-hint">
            Click seats to select them. Shift-click to add, drag to marquee-select. Press <kbd>Esc</kbd> when done.
          </p>
        </div>
      ) : (
        <>
          <Section title={`${keys.length} seat${keys.length > 1 ? 's' : ''} selected`}>
            {seats.length === 1 && (
              <TextField
                label={`Label (id: ${seats[0].id || '—'})`}
                value={ovs[0].label ?? ''}
                placeholder={seats[0].label}
                onChange={(label) => patch({ label: label || undefined })}
                wide
              />
            )}
            <CategoryField
              value={categoryIds.size === 1 ? [...categoryIds][0] || undefined : undefined}
              mixed={categoryIds.size > 1}
              categories={map.categories} currency={map.currency}
              emptyLabel={`Inherit (${objectCategory?.label ?? 'none'})`}
              onChange={(categoryId) => patch({ categoryId })}
            />
            <Field label="Seat type" wide>
              <select
                value={types.size === 1 ? [...types][0] : '__mixed'}
                onChange={(e) => {
                  const t = e.target.value;
                  // `accessible` is the old way of marking wheelchair seats: drop it when setting a type
                  patch({ seatType: t === STANDARD_SEAT_TYPE ? undefined : t, accessible: undefined });
                }}
              >
                {types.size > 1 && (
                  <option value="__mixed" disabled>
                    Mixed
                  </option>
                )}
                {getSeatTypes(map).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <p className="smb-hint smb-field--wide" style={{ marginTop: 0 }}>
              Add seat types or change their icons under “Seat types” in the map panel (click an empty spot of
              the canvas).
            </p>
            <div className="smb-field smb-field--wide">
              <CheckField
                label="Removed (keeps a gap)"
                checked={all((o) => !!o.disabled)}
                indeterminate={!all((o) => !!o.disabled) && some((o) => !!o.disabled)}
                onChange={(v) => patch({ disabled: v || undefined })}
              />
            </div>
          </Section>
          <div className="smb-section">
            <button className="smb-btn smb-btn--block smb-btn--ghost" onClick={() => patch(null)}>
              Reset selected seats
            </button>
          </div>
        </>
      )}
    </div>
  );
}
