/** Layout pieces shared by the panels: titled sections, the panel header and the floor picker. */
import { getFloors } from '../../model/floors';
import type { MapObject } from '../../types';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { SelectField } from './fields';

/** A titled group of fields laid out in a two-column grid. */
export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="smb-section">
      <h4>{title}</h4>
      <div className="smb-grid">{children}</div>
    </section>
  );
}

/** Display name of every object type. */
export const TYPE_NAMES: Record<MapObject['type'], string> = {
  block: 'Seat block',
  table: 'Table',
  polygon: 'Custom section',
  shape: 'Shape',
  text: 'Text',
  line: 'Line',
  image: 'Image',
  icon: 'Icon',
};

/** Panel title with optional subtitle and action buttons. */
export function Header({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <header className="smb-panel-header">
      <div>
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="smb-panel-actions">{children}</div>
    </header>
  );
}

/** Moves objects to another floor. Hidden when the map has a single floor. */
export function FloorField({ map, ids, activeFloorId, onUpdateMany }: PropertiesPanelProps & { ids: string[] }) {
  const floors = getFloors(map);
  if (floors.length < 2) return null;
  return (
    <SelectField
      label="Floor"
      value={activeFloorId}
      onChange={(floorId) => onUpdateMany(ids, { floorId })}
      options={floors.map((f) => ({ value: f.id, label: f.name }))}
      wide
    />
  );
}
