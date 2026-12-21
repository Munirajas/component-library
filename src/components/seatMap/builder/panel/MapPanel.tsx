/** Panel shown when nothing is selected: map name, categories, seat types, best seats, totals and shortcuts. */
import { NO_CATEGORY_COLOR } from '../../model/defaults';
import { isSeatObject } from '../../model/layout';
import { uid } from '../../model/math';
import { DEFAULT_CURRENCY } from '../../model/pricing';
import type { Category, PriceType, MapObject } from '../../types';
import { BestSeats } from './BestSeats';
import { FloorSettings } from './FloorSettings';
import { SeatTypes } from './SeatTypes';
import type { MapPanelSection, PropertiesPanelProps } from './PropertiesPanel';
import { Header, Section } from './common';
import { TextField } from './fields';

/** Colors handed out to newly added categories, in order. */
export const PALETTE = ['#ef4444', '#10b981', '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#6366f1', '#14b8a6'];

/** Panel shown when nothing is selected. */
export function MapPanel(props: PropertiesPanelProps) {
  const { map, stats, onSetMap, sections } = props;
  const show = (s: MapPanelSection) => !sections || sections.includes(s);
  const setCategory = (id: string, f: (c: Category) => Category) =>
    onSetMap((m) => ({ ...m, categories: m.categories.map((c) => (c.id === id ? f(c) : c)) }));
  const removeCategory = (id: string) =>
    onSetMap((m) => ({
      ...m,
      categories: m.categories.filter((c) => c.id !== id),
      objects: m.objects.map((o) => stripCategory(o, id)),
    }));
  const addCategory = () =>
    onSetMap((m) => ({
      ...m,
      categories: [
        ...m.categories,
        {
          id: uid(),
          label: `Category ${m.categories.length + 1}`,
          color: PALETTE[m.categories.length % PALETTE.length],
          prices: [],
        },
      ],
    }));
  const setPrice = (catId: string, priceId: string, p: Partial<PriceType>) =>
    setCategory(catId, (c) => ({ ...c, prices: c.prices.map((x) => (x.id === priceId ? { ...x, ...p } : x)) }));
  const removePrice = (catId: string, priceId: string) =>
    setCategory(catId, (c) => ({ ...c, prices: c.prices.filter((x) => x.id !== priceId) }));
  const addPrice = (catId: string) =>
    setCategory(catId, (c) => ({
      ...c,
      prices: [...c.prices, { id: uid(), label: c.prices.length ? `Price ${c.prices.length + 1}` : 'Adult' }],
    }));
  const currency = map.currency || DEFAULT_CURRENCY;

  return (
    <div className="smb-panel-body">
      <Header title="Seat map" subtitle="Nothing selected" />
      {show('floor') && <FloorSettings {...props} />}
      {show('details') && (
        <Section title="Details">
          <TextField label="Name" value={map.name} onChange={(name) => onSetMap((m) => ({ ...m, name }))} wide />
        </Section>
      )}
      {show('categories') && (
        <section className="smb-section">
          <h4>Categories</h4>
          <ul className="smb-category-list">
            {map.categories.map((c) => (
              <li key={c.id}>
                <div className="smb-category-head">
                  <input
                    type="color"
                    value={c.color}
                    aria-label="Color"
                    onChange={(e) => setCategory(c.id, (x) => ({ ...x, color: e.target.value }))}
                  />
                  <input
                    type="text"
                    value={c.label}
                    aria-label="Category name"
                    onChange={(e) => setCategory(c.id, (x) => ({ ...x, label: e.target.value }))}
                  />
                  <span className="smb-count" title="Seats">{stats.byCategory[c.id] ?? 0}</span>
                  <button className="smb-icon-btn" title="Delete category" onClick={() => removeCategory(c.id)}>
                    ×
                  </button>
                </div>
                <ul className="smb-price-list">
                  {c.prices.map((p) => (
                    <li key={p.id}>
                      <input
                        type="text"
                        value={p.label}
                        placeholder="Name"
                        aria-label="Price name"
                        onChange={(e) => setPrice(c.id, p.id, { label: e.target.value })}
                      />
                      <input
                        type="number"
                        min={0}
                        step="any"
                        placeholder="Price"
                        aria-label={`Price (${currency})`}
                        value={p.amount ?? ''}
                        onChange={(e) => {
                          const v = e.target.value === '' ? undefined : Number(e.target.value);
                          setPrice(c.id, p.id, { amount: v !== undefined && Number.isFinite(v) ? v : undefined });
                        }}
                      />
                      <button className="smb-icon-btn" title="Delete price" onClick={() => removePrice(c.id, p.id)}>
                        ×
                      </button>
                    </li>
                  ))}
                  <li>
                    <button className="smb-btn smb-btn--ghost smb-btn--sm smb-price-add" onClick={() => addPrice(c.id)}>
                      + Add price
                    </button>
                  </li>
                </ul>
              </li>
            ))}
            {(stats.byCategory[''] ?? 0) > 0 && (
              <li className="smb-category-none">
                <div className="smb-category-head">
                  <span className="smb-swatch" style={{ background: NO_CATEGORY_COLOR }} />
                  <span>No category</span>
                  <span className="smb-count">{stats.byCategory['']}</span>
                  <span />
                </div>
              </li>
            )}
          </ul>
          <button className="smb-btn smb-btn--ghost smb-btn--block" onClick={addCategory}>
            + Add category
          </button>
          <TextField
            label="Currency"
            value={map.currency ?? ''}
            placeholder={DEFAULT_CURRENCY}
            onChange={(v) => onSetMap((m) => ({ ...m, currency: v.trim().toUpperCase() || undefined }))}
          />
        </section>
      )}
      {show('seatTypes') && <SeatTypes {...props} />}
      {show('bestSeats') && <BestSeats {...props} />}
      {show('totals') && (
        <section className="smb-section">
          <h4>Totals</h4>
          <dl className="smb-totals">
            <dt>Seats</dt>
            <dd>{stats.seats}</dd>
            <dt>GA capacity</dt>
            <dd>{stats.gaCapacity}</dd>
            <dt>Total capacity</dt>
            <dd>{stats.seats + stats.gaCapacity}</dd>
            {stats.accessible > 0 && (
              <>
                <dt>Wheelchair accessible</dt>
                <dd>{stats.accessible}</dd>
              </>
            )}
          </dl>
          {stats.duplicateIds.length > 0 && (
            <p className="smb-warning">
              {stats.duplicateIds.length} duplicate seat id{stats.duplicateIds.length > 1 ? 's' : ''} (e.g.{' '}
              <code>{stats.duplicateIds[0]}</code>). Give sections unique labels or row ranges.
            </p>
          )}
        </section>
      )}
      {show('shortcuts') && (
        <section className="smb-section">
          <h4>Shortcuts</h4>
          <ul className="smb-shortcuts">
            <li><kbd>V</kbd> select · <kbd>H</kbd> pan · <kbd>R</kbd> row · <kbd>S</kbd> section</li>
            <li><kbd>T</kbd> table · <kbd>P</kbd> custom section · <kbd>B</kbd> box · <kbd>E</kbd> ellipse</li>
            <li><kbd>L</kbd> line · <kbd>X</kbd> text · <kbd>I</kbd> image · <kbd>O</kbd> icon · <kbd>F</kbd> best seat</li>
            <li><kbd>Space</kbd>+drag pan · <kbd>⌘</kbd>+scroll zoom</li>
            <li><kbd>⌘Z</kbd> undo · <kbd>⌘⇧Z</kbd> redo · <kbd>⌘D</kbd> duplicate</li>
            <li><kbd>⌘C</kbd>/<kbd>⌘X</kbd>/<kbd>⌘V</kbd> copy/cut/paste · arrows nudge</li>
            <li><kbd>⇧H</kbd>/<kbd>⇧V</kbd> flip · <kbd>'</kbd> labels · <kbd>PgUp</kbd>/<kbd>PgDn</kbd> floors</li>
            <li>Double-click a block to edit its seats</li>
          </ul>
        </section>
      )}
    </div>
  );
}

/** Removes a deleted category from an object and from its per-seat overrides. */
export function stripCategory(o: MapObject, id: string): MapObject {
  if (o.type !== 'shape' && !isSeatObject(o)) return o;
  let next = o.categoryId === id ? { ...o, categoryId: undefined } : o;
  if (isSeatObject(next)) {
    const overrides = Object.fromEntries(
      Object.entries(next.overrides).map(([k, v]) => [k, v.categoryId === id ? { ...v, categoryId: undefined } : v]),
    );
    next = { ...next, overrides };
  }
  return next;
}
