/** Panel for a single selected object: its type-specific fields plus position and rotation. */
import { isSeatObject, layoutSeats } from '../../model/layout';
import type { MapObject } from '../../types';
import { IconFields, ImageFields, LineFields, ShapeFields, TextFields } from './DecorationFields';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { BlockFields, PolygonFields, TableFields } from './SeatSectionFields';
import { SectionStyleFields } from './SectionStyleFields';
import { ViewImageField } from './ViewImageField';
import { FloorField, Header, Section, TYPE_NAMES } from './common';
import { NumberField } from './fields';

/** Panel for one selected object: type-specific fields, section style (seat sections) and transform. */
export function ObjectPanel(props: PropertiesPanelProps & { obj: MapObject }) {
  const { obj, onDelete, onDuplicate } = props;
  const subtitle = isSeatObject(obj)
    ? `${layoutSeats(obj).seats.filter((s) => !s.disabled).length} seats`
    : undefined;
  const title = obj.type === 'block' && obj.rows === 1 ? 'Row' : TYPE_NAMES[obj.type];
  return (
    <div className="smb-panel-body">
      <Header title={title} subtitle={subtitle}>
        <button className="smb-btn smb-btn--ghost" onClick={onDuplicate} title="Duplicate (⌘D)">
          Duplicate
        </button>
        <button className="smb-btn smb-btn--danger" onClick={onDelete} title="Delete (⌫)">
          Delete
        </button>
      </Header>
      {obj.type === 'block' && <BlockFields {...props} obj={obj} />}
      {obj.type === 'table' && <TableFields {...props} obj={obj} />}
      {obj.type === 'polygon' && <PolygonFields {...props} obj={obj} />}
      {isSeatObject(obj) && <SectionStyleFields {...props} objs={[obj]} />}
      {isSeatObject(obj) && <ViewImageField {...props} obj={obj} />}
      {obj.type === 'shape' && <ShapeFields {...props} obj={obj} />}
      {obj.type === 'text' && <TextFields {...props} obj={obj} />}
      {obj.type === 'line' && <LineFields {...props} obj={obj} />}
      {obj.type === 'image' && <ImageFields {...props} obj={obj} />}
      {obj.type === 'icon' && <IconFields {...props} obj={obj} />}
      <Section title="Transform">
        <FloorField {...props} ids={[obj.id]} />
        <NumberField label="X" value={obj.x} onChange={(x) => props.onUpdate(obj.id, { x })} />
        <NumberField label="Y" value={obj.y} onChange={(y) => props.onUpdate(obj.id, { y })} />
        <NumberField
          label="Rotation°"
          value={obj.rotation}
          onChange={(rotation) => props.onUpdate(obj.id, { rotation })}
          wide
        />
      </Section>
    </div>
  );
}
