/** Fields of non-seat objects: shapes (stage, GA areas), text, lines, images and icons. */
import { IconShapes } from '../../render/primitives';
import type { IconObject, ImageObject, LineObject, ShapeObject, TextObject } from '../../types';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { Section } from './common';
import { CategoryField, CheckField, ColorField, NumberField, SelectField, TextField } from './fields';

/** Rectangle / ellipse: size, colors, and the capacity that turns it into a GA area. */
export function ShapeFields({ obj, map, onUpdate }: PropertiesPanelProps & { obj: ShapeObject }) {
  const set = (p: Partial<ShapeObject>) => onUpdate(obj.id, p);
  return (
    <>
      <Section title="Shape">
        <TextField label="Label" value={obj.label} onChange={(label) => set({ label })} wide placeholder="e.g. Stage" />
        <SelectField
          label="Type"
          value={obj.shape}
          onChange={(shape) => set({ shape })}
          options={[
            { value: 'rect', label: 'Rectangle' },
            { value: 'ellipse', label: 'Ellipse' },
          ]}
        />
        {obj.shape === 'rect' ? (
          <NumberField label="Corner radius" value={obj.cornerRadius} min={0} onChange={(cornerRadius) => set({ cornerRadius })} />
        ) : (
          <span />
        )}
        <NumberField label="Width" value={obj.width} min={4} onChange={(width) => set({ width })} />
        <NumberField label="Height" value={obj.height} min={4} onChange={(height) => set({ height })} />
        <ColorField label="Fill" value={obj.fill} onChange={(fill) => set({ fill })} />
        <ColorField label="Stroke" value={obj.stroke} onChange={(stroke) => set({ stroke })} />
      </Section>
      <Section title="General admission">
        <NumberField
          label="Capacity"
          value={obj.capacity}
          min={0}
          onChange={(capacity) => set({ capacity: Math.round(capacity) })}
          wide
        />
        {obj.capacity > 0 && (
          <CategoryField value={obj.categoryId} categories={map.categories} currency={map.currency} onChange={(categoryId) => set({ categoryId })} />
        )}
        <p className="smb-hint smb-field--wide">A capacity above 0 makes this a bookable standing / GA area.</p>
      </Section>
    </>
  );
}

/** Text label: content, size, color, weight. */
export function TextFields({ obj, onUpdate, focusText }: PropertiesPanelProps & { obj: TextObject }) {
  const set = (p: Partial<TextObject>) => onUpdate(obj.id, p);
  return (
    <Section title="Text">
      <TextField label="Text" value={obj.text} onChange={(text) => set({ text })} wide autoFocus={focusText} />
      <NumberField label="Font size" value={obj.fontSize} min={4} max={200} onChange={(fontSize) => set({ fontSize })} />
      <ColorField label="Color" value={obj.color} onChange={(color) => set({ color })} />
      <div className="smb-field smb-field--wide">
        <CheckField label="Bold" checked={obj.bold} onChange={(bold) => set({ bold })} />
      </div>
    </Section>
  );
}

/** Line: length, thickness, color, dash style and arrowheads. */
export function LineFields({ obj, onUpdate }: PropertiesPanelProps & { obj: LineObject }) {
  const set = (p: Partial<LineObject>) => onUpdate(obj.id, p);
  return (
    <Section title="Line">
      <NumberField label="Length" value={obj.length} min={1} onChange={(length) => set({ length })} />
      <NumberField label="Thickness" value={obj.strokeWidth} min={0.5} max={40} step={0.5} onChange={(strokeWidth) => set({ strokeWidth })} />
      <ColorField label="Color" value={obj.stroke} onChange={(stroke) => set({ stroke })} />
      <SelectField
        label="Style"
        value={obj.dash}
        onChange={(dash) => set({ dash })}
        options={[
          { value: 'solid', label: 'Solid' },
          { value: 'dashed', label: 'Dashed' },
          { value: 'dotted', label: 'Dotted' },
        ]}
      />
      <div className="smb-field smb-field--wide smb-inline-checks">
        <CheckField label="Arrow at start" checked={obj.arrowStart} onChange={(arrowStart) => set({ arrowStart })} />
        <CheckField label="Arrow at end" checked={obj.arrowEnd} onChange={(arrowEnd) => set({ arrowEnd })} />
      </div>
      <p className="smb-hint smb-field--wide">Drag the round end handles on the canvas to reshape the line.</p>
    </Section>
  );
}

/** Image: replace or link by URL, size, opacity and lock. */
export function ImageFields({ obj, onUpdate, onReplaceImage }: PropertiesPanelProps & { obj: ImageObject }) {
  const set = (p: Partial<ImageObject>) => onUpdate(obj.id, p);
  const isData = obj.href.startsWith('data:');
  const kb = isData ? Math.round((obj.href.length * 3) / 4 / 1024) : 0;
  return (
    <Section title="Image">
      <div className="smb-field smb-field--wide">
        <button className="smb-btn smb-btn--block" onClick={() => onReplaceImage(obj.id)}>
          Replace image…
        </button>
      </div>
      <TextField
        label={isData ? `Embedded image (${kb} KB). Or paste a URL:` : 'Image URL'}
        value={isData ? '' : obj.href}
        placeholder="https://…"
        onChange={(href) => href && set({ href })}
        wide
      />
      <NumberField label="Width" value={obj.width} min={4} onChange={(width) => set({ width })} />
      <NumberField label="Height" value={obj.height} min={4} onChange={(height) => set({ height })} />
      <NumberField
        label="Opacity %"
        value={Math.round(obj.opacity * 100)}
        min={0}
        max={100}
        onChange={(v) => set({ opacity: v / 100 })}
      />
      <div className="smb-field smb-field--center">
        <CheckField label="Lock" checked={obj.locked} onChange={(locked) => set({ locked })} />
      </div>
      <p className="smb-hint smb-field--wide">
        Locked images ignore clicks, so you can trace a floor plan. Select one again with a marquee drag or ⌘A.
        Corner handles keep the aspect ratio.
      </p>
    </Section>
  );
}

/** Icon: which icon, size, stroke, color and optional background circle. */
export function IconFields({ obj, onUpdate, onPickIcon }: PropertiesPanelProps & { obj: IconObject }) {
  const set = (p: Partial<IconObject>) => onUpdate(obj.id, p);
  return (
    <Section title="Icon">
      <div className="smb-field smb-field--wide">
        <button className="smb-btn smb-btn--block smb-icon-current" onClick={() => onPickIcon(obj.id)}>
          <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <IconShapes node={obj.node} />
          </svg>
          <span>{obj.name}</span>
          <span className="smb-muted">Change…</span>
        </button>
      </div>
      <NumberField label="Size" value={obj.size} min={8} max={400} onChange={(size) => set({ size })} />
      <NumberField label="Stroke" value={obj.strokeWidth} min={0.5} max={4} step={0.25} onChange={(strokeWidth) => set({ strokeWidth })} />
      <ColorField label="Color" value={obj.color} onChange={(color) => set({ color })} />
      <div className="smb-field">
        <span>Background</span>
        <div className="smb-color">
          <input
            type="checkbox"
            checked={!!obj.background}
            onChange={(e) => set({ background: e.target.checked ? '#0d6efd' : null })}
            aria-label="Show background circle"
          />
          {obj.background && (
            <input type="color" value={obj.background} onChange={(e) => set({ background: e.target.value })} />
          )}
        </div>
      </div>
    </Section>
  );
}
