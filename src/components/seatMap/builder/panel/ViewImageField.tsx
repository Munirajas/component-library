/**
 * "View from seats" picture of a seat section: upload a photo (embedded in the
 * map, downscaled when large) or paste an image URL. The viewer shows it when
 * a buyer hovers a seat of the section.
 */
import { useRef } from 'react';
import type { SeatObject } from '../../types';
import { loadImageFile } from '../images';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { Section } from './common';
import { Field } from './fields';

export function ViewImageField({ obj, onUpdate }: PropertiesPanelProps & { obj: SeatObject }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (viewImage: string | undefined) => onUpdate(obj.id, { viewImage });
  const isUrl = !!obj.viewImage && !obj.viewImage.startsWith('data:');
  return (
    <Section title="View from seats">
      {obj.viewImage && <img className="smb-view-preview" src={obj.viewImage} alt="View from this section" />}
      <div className="smb-btn-row">
        <button className="smb-btn smb-btn--ghost" onClick={() => fileRef.current?.click()}>
          {obj.viewImage ? 'Replace image…' : 'Upload image…'}
        </button>
        {obj.viewImage && (
          <button className="smb-btn smb-btn--ghost" onClick={() => set(undefined)}>
            Remove
          </button>
        )}
      </div>
      <Field label="Image URL" wide>
        <input
          type="url"
          placeholder="https://…"
          value={isUrl ? obj.viewImage : ''}
          onChange={(e) => set(e.target.value.trim() || undefined)}
        />
      </Field>
      <p className="smb-hint">Shown to buyers when they hover a seat in this section.</p>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) set((await loadImageFile(f)).href);
        }}
      />
    </Section>
  );
}
