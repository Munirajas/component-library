/** Panel for a multi-selection: align, move to a floor, category and section style for all. */
import { getFloors } from '../../model/floors';
import { isSeatObject } from '../../model/layout';
import type { Align } from '../../model/transform';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { SectionStyleFields } from './SectionStyleFields';
import { FloorField, Header, Section } from './common';
import { CategoryField } from './fields';

/** Panel for two or more selected objects. */
export function MultiPanel(props: PropertiesPanelProps) {
  const { selected, map, onUpdateMany, onAlign, onDelete, onDuplicate } = props;
  const seatObjs = selected.filter(isSeatObject);
  const tiers = new Set(seatObjs.map((o) => o.categoryId ?? ''));
  const aligns: [Align, string][] = [
    ['left', 'Left'],
    ['hcenter', 'Center'],
    ['right', 'Right'],
    ['top', 'Top'],
    ['vcenter', 'Middle'],
    ['bottom', 'Bottom'],
  ];
  return (
    <div className="smb-panel-body">
      <Header title={`${selected.length} objects`}>
        <button className="smb-btn smb-btn--ghost" onClick={onDuplicate}>
          Duplicate
        </button>
        <button className="smb-btn smb-btn--danger" onClick={onDelete}>
          Delete
        </button>
      </Header>
      <section className="smb-section">
        <h4>Align</h4>
        <div className="smb-align">
          {aligns.map(([a, label]) => (
            <button key={a} className="smb-btn smb-btn--ghost" onClick={() => onAlign(a)}>
              {label}
            </button>
          ))}
        </div>
      </section>
      {getFloors(map).length > 1 && (
        <Section title="Floor">
          <FloorField {...props} ids={selected.map((o) => o.id)} />
        </Section>
      )}
      {seatObjs.length > 0 && (
        <Section title="Seats">
          <CategoryField
            value={tiers.size === 1 ? [...tiers][0] || undefined : undefined}
            mixed={tiers.size > 1}
            categories={map.categories} currency={map.currency}
            onChange={(categoryId) =>
              onUpdateMany(
                seatObjs.map((o) => o.id),
                { categoryId },
              )
            }
          />
        </Section>
      )}
      {seatObjs.length > 0 && <SectionStyleFields {...props} objs={seatObjs} />}
    </div>
  );
}
