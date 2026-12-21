/**
 * Fields of seat sections: seat blocks (rows), tables and custom polygon
 * sections, plus the row / seat labeling options blocks and polygons share.
 */
import type { PolygonSection, SeatBlock, SeatTable } from '../../types';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { Section } from './common';
import { CategoryField, CheckField, NumberField, SelectField, TextField } from './fields';

/** Seat block (a row or a section of rows): label, category, layout and labeling. */
export function BlockFields({ obj, map, onUpdate, onEnterSeatMode }: PropertiesPanelProps & { obj: SeatBlock }) {
  const set = (p: Partial<SeatBlock>) => onUpdate(obj.id, p);
  return (
    <>
      <Section title="Section">
        <TextField label="Section label" value={obj.label} onChange={(label) => set({ label })} placeholder="e.g. 101" />
        <div className="smb-field smb-field--center">
          <CheckField label="Show label" checked={obj.showLabel} onChange={(showLabel) => set({ showLabel })} />
        </div>
        <CategoryField value={obj.categoryId} categories={map.categories} currency={map.currency} onChange={(categoryId) => set({ categoryId })} />
      </Section>
      <Section title="Layout">
        <NumberField label="Rows" value={obj.rows} min={1} max={200} onChange={(rows) => set({ rows: Math.round(rows) })} />
        <NumberField
          label="Seats / row"
          value={obj.seatsPerRow}
          min={1}
          max={500}
          onChange={(seatsPerRow) => set({ seatsPerRow: Math.round(seatsPerRow) })}
        />
        <NumberField label="Seat spacing" value={obj.seatSpacing} min={4} onChange={(seatSpacing) => set({ seatSpacing })} />
        <NumberField label="Row spacing" value={obj.rowSpacing} min={4} onChange={(rowSpacing) => set({ rowSpacing })} />
        <NumberField label="Seat radius" value={obj.seatRadius} min={2} max={40} onChange={(seatRadius) => set({ seatRadius })} />
        <NumberField
          label="Row label offset"
          value={obj.rowLabelOffset ?? 0}
          min={0}
          onChange={(v) => set({ rowLabelOffset: v > 0 ? v : undefined })}
        />
        <NumberField label="Curve°" value={obj.curve} min={-180} max={180} onChange={(curve) => set({ curve })} />
        <div className="smb-field smb-field--wide">
          <input
            type="range"
            min={-180}
            max={180}
            value={obj.curve}
            onChange={(e) => set({ curve: Number(e.target.value) })}
          />
        </div>
        {obj.curve !== 0 && obj.rows > 1 && (
          <div className="smb-field smb-field--wide">
            <CheckField
              label="Keep seat spacing on curves"
              checked={!!obj.evenSpacing}
              onChange={(evenSpacing) => set({ evenSpacing })}
            />
          </div>
        )}
      </Section>
      <LabelingFields obj={obj} set={set} />
      <div className="smb-section">
        <button className="smb-btn smb-btn--block" onClick={() => onEnterSeatMode(obj.id)}>
          Edit individual seats…
        </button>
        <p className="smb-hint">Or double-click the block. Set category, seat type or remove seats.</p>
      </div>
    </>
  );
}

/** Row / seat labeling settings shared by seat blocks and custom sections. */
export type LabelingProps = Pick<
  SeatBlock,
  'rowLabelStart' | 'rowLabelSkip' | 'rowLabelReverse' | 'rowLabelPosition' | 'seatNumberStart' | 'seatNumberStep' | 'seatNumberDirection'
>;

/** Row labels (first label, letters to skip, position, order) and seat numbering (start, step, direction). */
export function LabelingFields({ obj, set }: { obj: LabelingProps; set: (p: Partial<LabelingProps>) => void }) {
  return (
    <Section title="Labeling">
      <TextField label="First row" value={obj.rowLabelStart} onChange={(rowLabelStart) => set({ rowLabelStart })} />
      <SelectField
        label="Row label at"
        value={obj.rowLabelPosition}
        onChange={(rowLabelPosition) => set({ rowLabelPosition })}
        options={[
          { value: 'left', label: 'Left' },
          { value: 'right', label: 'Right' },
          { value: 'both', label: 'Both sides' },
          { value: 'none', label: 'Hidden' },
        ]}
      />
      <NumberField
        label="First seat #"
        value={obj.seatNumberStart}
        onChange={(seatNumberStart) => set({ seatNumberStart: Math.round(seatNumberStart) })}
      />
      <NumberField
        label="Number step"
        value={obj.seatNumberStep ?? 1}
        min={1}
        max={10}
        onChange={(n) => set({ seatNumberStep: Math.round(n) })}
      />
      <TextField
        label="Skip letters"
        value={obj.rowLabelSkip ?? ''}
        placeholder="e.g. IO"
        onChange={(rowLabelSkip) => set({ rowLabelSkip: rowLabelSkip.toUpperCase() || undefined })}
      />
      <SelectField
        label="Numbering"
        value={obj.seatNumberDirection}
        onChange={(seatNumberDirection) => set({ seatNumberDirection })}
        options={[
          { value: 'ltr', label: 'Left → right' },
          { value: 'rtl', label: 'Right → left' },
        ]}
      />
      <div className="smb-field smb-field--wide">
        <CheckField
          label="Reverse row order (last row first)"
          checked={obj.rowLabelReverse}
          onChange={(rowLabelReverse) => set({ rowLabelReverse })}
        />
      </div>
    </Section>
  );
}

/** Custom section: label, category, whether and how densely it is filled with seats. */
export function PolygonFields({ obj, map, onUpdate, onEnterSeatMode }: PropertiesPanelProps & { obj: PolygonSection }) {
  const set = (p: Partial<PolygonSection>) => onUpdate(obj.id, p);
  return (
    <>
      <Section title="Section">
        <TextField label="Section label" value={obj.label} onChange={(label) => set({ label })} placeholder="e.g. 104" />
        <div className="smb-field smb-field--center">
          <CheckField label="Show label" checked={obj.showLabel} onChange={(showLabel) => set({ showLabel })} />
        </div>
        <CategoryField value={obj.categoryId} categories={map.categories} currency={map.currency} onChange={(categoryId) => set({ categoryId })} />
      </Section>
      <Section title="Seats">
        <div className="smb-field smb-field--wide">
          <CheckField label="Fill the shape with seats" checked={obj.seated} onChange={(seated) => set({ seated })} />
        </div>
        {obj.seated && (
          <>
            <NumberField label="Seat spacing" value={obj.seatSpacing} min={4} onChange={(seatSpacing) => set({ seatSpacing })} />
            <NumberField label="Row spacing" value={obj.rowSpacing} min={4} onChange={(rowSpacing) => set({ rowSpacing })} />
            <NumberField label="Seat radius" value={obj.seatRadius} min={2} max={40} onChange={(seatRadius) => set({ seatRadius })} />
            <span />
            <p className="smb-hint smb-field--wide">
              Seats fill every spot inside the outline that is at least the padding away from the edge. Drag the
              corner handles to reshape; drag a small midpoint handle to add a corner; ⌥-click a corner to remove it.
            </p>
          </>
        )}
      </Section>
      {obj.seated && <LabelingFields obj={obj} set={set} />}
      {obj.seated && (
        <div className="smb-section">
          <button className="smb-btn smb-btn--block" onClick={() => onEnterSeatMode(obj.id)}>
            Edit individual seats…
          </button>
          <p className="smb-hint">Or double-click the section. Set category, seat type or remove seats.</p>
        </div>
      )}
    </>
  );
}

/** Table: shape, seat count, size and numbering. */
export function TableFields({ obj, map, onUpdate, onEnterSeatMode }: PropertiesPanelProps & { obj: SeatTable }) {
  const set = (p: Partial<SeatTable>) => onUpdate(obj.id, p);
  return (
    <>
      <Section title="Table">
        <TextField label="Label" value={obj.label} onChange={(label) => set({ label })} />
        <SelectField
          label="Shape"
          value={obj.shape}
          onChange={(shape) => set({ shape })}
          options={[
            { value: 'round', label: 'Round' },
            { value: 'rect', label: 'Rectangular' },
          ]}
        />
        <NumberField label="Seats" value={obj.seats} min={1} max={60} onChange={(seats) => set({ seats: Math.round(seats) })} />
        <NumberField
          label="First seat #"
          value={obj.seatNumberStart}
          onChange={(seatNumberStart) => set({ seatNumberStart: Math.round(seatNumberStart) })}
        />
        <NumberField
          label="Number step"
          value={obj.seatNumberStep ?? 1}
          min={1}
          max={10}
          onChange={(n) => set({ seatNumberStep: Math.round(n) })}
        />
        <NumberField
          label={obj.shape === 'round' ? 'Diameter' : 'Width'}
          value={obj.width}
          min={10}
          onChange={(width) => set({ width })}
        />
        {obj.shape === 'rect' ? (
          <NumberField label="Height" value={obj.height} min={10} onChange={(height) => set({ height })} />
        ) : (
          <span />
        )}
        <NumberField label="Seat radius" value={obj.seatRadius} min={2} max={40} onChange={(seatRadius) => set({ seatRadius })} />
        <NumberField label="Seat gap" value={obj.seatGap} min={0} onChange={(seatGap) => set({ seatGap })} />
        <CategoryField value={obj.categoryId} categories={map.categories} currency={map.currency} onChange={(categoryId) => set({ categoryId })} />
      </Section>
      <div className="smb-section">
        <button className="smb-btn smb-btn--block" onClick={() => onEnterSeatMode(obj.id)}>
          Edit individual seats…
        </button>
      </div>
    </>
  );
}
