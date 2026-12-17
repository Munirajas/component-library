/** Best-seat ranking: best seat point controls and the ranked seat list. */
import { NO_CATEGORY_COLOR } from '../../model/defaults';
import { effectiveBestSeat } from '../../model/seats';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { CategoryField, CheckField, NumberField } from './fields';

/** Best seat point controls, highlight options and the full ranked seat list (click a seat to select it). */
export function BestSeats(props: PropertiesPanelProps) {
  const { map, ranked, bestCount, bestCategory, highlightBest } = props;
  const fp = effectiveBestSeat(map);
  const auto = !map.bestSeat;
  const tiers = Object.fromEntries(map.categories.map((c) => [c.id, c]));

  if (!fp)
    return (
      <section className="smb-section">
        <h4>Best seats</h4>
        <p className="smb-hint" style={{ marginTop: 0, marginBottom: 10 }}>
          Set the best seat point where the action is, such as the stage center or the screen. Seats are then ranked
          best-first by their distance to it.
        </p>
        <button className="smb-btn smb-btn--block" onClick={props.onPickBestSeat}>
          Set best seat point
        </button>
      </section>
    );

  const copy = () =>
    navigator.clipboard?.writeText(
      JSON.stringify(
        ranked.map((s) => ({ bestOrder: s.rank, id: s.id, section: s.section, row: s.row, seat: s.label, categoryId: s.categoryId ?? null })),
        null,
        2,
      ),
    );

  return (
    <section className="smb-section">
      <h4>Best seats</h4>
      <div className="smb-best-seat-row">
        <span className="smb-mono-sm">
          {auto ? 'Automatic best seat point' : 'Best seat point'} at {Math.round(fp.x)}, {Math.round(fp.y)}
        </span>
        <button className="smb-btn smb-btn--ghost smb-btn--sm" onClick={props.onPickBestSeat}>
          {auto ? 'Set' : 'Move'}
        </button>
        {!auto && (
          <button className="smb-btn smb-btn--danger smb-btn--sm" onClick={props.onClearBestSeat}>
            Clear
          </button>
        )}
      </div>
      {auto && (
        <p className="smb-hint" style={{ marginTop: 0, marginBottom: 10 }}>
          No best seat point set, so the stage (or the top-center of the map) is used. Click Set or press F to choose one.
        </p>
      )}
      <div className="smb-grid">
        <div className="smb-field smb-field--center">
          <CheckField label="Highlight top" checked={highlightBest} onChange={props.onHighlightBest} />
        </div>
        <NumberField
          label="Seats on canvas"
          value={bestCount}
          min={1}
          max={100000}
          onChange={(n) => props.onBestCount(Math.round(n))}
        />
        <CategoryField
          label="Only category"
          value={bestCategory}
          categories={map.categories} currency={map.currency}
          emptyLabel="All categories"
          onChange={props.onBestCategory}
        />
      </div>
      {ranked.length === 0 ? (
        <p className="smb-hint">No seats to rank{bestCategory ? ' in this category' : ''}.</p>
      ) : (
        <>
          <ol className="smb-best">
            {ranked.map((s) => (
              <li key={`${s.objectId}/${s.key}`}>
                <button onClick={() => props.onFocusSeat(s.objectId, s.key)} title="Select this seat">
                  <span className="smb-best-rank">{s.rank}</span>
                  <span
                    className="smb-swatch"
                    style={{ background: (s.categoryId && tiers[s.categoryId]?.color) || NO_CATEGORY_COLOR }}
                  />
                  <span className="smb-best-id">
                    {s.id || '—'}
                    {s.accessible && ' ♿'}
                  </span>
                  <span className="smb-best-dist">{Math.round(s.distance)}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="smb-best-foot">
            <span>
              All {ranked.length} seats · distance in px
            </span>
            <button className="smb-btn smb-btn--ghost smb-btn--sm" onClick={copy}>
              Copy JSON
            </button>
          </div>
        </>
      )}
    </section>
  );
}
