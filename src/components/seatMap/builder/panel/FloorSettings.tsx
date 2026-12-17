/** Settings of the active floor: name, elevation, order, guide, delete. */
import { floorResolver, getFloors } from '../../model/floors';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { CheckField, NumberField, TextField } from './fields';

/** Settings of the active floor. Reordering floors pins objects to their current floor first. */
export function FloorSettings({ map, stats, activeFloorId, ghostBelow, onGhostBelow, onSetMap, onDeleteFloor }: PropertiesPanelProps) {
  const floors = getFloors(map);
  const index = floors.findIndex((f) => f.id === activeFloorId);
  const floor = floors[index];
  if (!floor) return null;
  const set = (p: Partial<typeof floor>) =>
    onSetMap((m) => ({ ...m, floors: getFloors(m).map((f) => (f.id === floor.id ? { ...f, ...p } : f)) }));
  const move = (dir: -1 | 1) =>
    onSetMap((m) => {
      const fl = [...getFloors(m)];
      const i = fl.findIndex((f) => f.id === floor.id);
      const j = i + dir;
      if (j < 0 || j >= fl.length) return m;
      // keep objects without an explicit floor on the floor they were drawn on
      const floorOf = floorResolver(m);
      const objects = m.objects.map((o) => (o.floorId ? o : { ...o, floorId: floorOf(o) }));
      [fl[i], fl[j]] = [fl[j], fl[i]];
      return { ...m, floors: fl, objects };
    });
  return (
    <section className="smb-section">
      <h4>
        Floor {index + 1} of {floors.length}
      </h4>
      <div className="smb-grid">
        <TextField label="Name" value={floor.name} onChange={(name) => set({ name })} />
        <NumberField label="Elevation" value={floor.elevation} onChange={(elevation) => set({ elevation })} />
        <p className="smb-hint smb-field--wide" style={{ marginTop: 0 }}>
          Height above the ground floor, in map units. Best-seat distance is measured in 3-D, so higher floors
          rank further from the stage. {stats.byFloor[floor.id] ?? 0} seats on this floor.
        </p>
        {index > 0 && (
          <div className="smb-field smb-field--wide">
            <CheckField label="Show floor below as a guide" checked={ghostBelow} onChange={onGhostBelow} />
          </div>
        )}
        <div className="smb-field smb-field--wide smb-floor-actions">
          <button className="smb-btn smb-btn--ghost smb-btn--sm" disabled={index === 0} onClick={() => move(-1)}>
            Move down
          </button>
          <button
            className="smb-btn smb-btn--ghost smb-btn--sm"
            disabled={index === floors.length - 1}
            onClick={() => move(1)}
          >
            Move up
          </button>
          <span className="smb-spacer" />
          <button
            className="smb-btn smb-btn--danger smb-btn--sm"
            disabled={floors.length < 2}
            onClick={() => onDeleteFloor(floor.id)}
          >
            Delete floor
          </button>
        </div>
      </div>
    </section>
  );
}
