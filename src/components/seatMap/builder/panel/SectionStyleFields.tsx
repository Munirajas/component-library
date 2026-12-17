/** Style fields of seat sections: background, border, corner radius, size, padding and margin. */
import { isSeatObject, sectionBox } from '../../model/layout';
import { polygonBounds } from '../../model/polygon';
import { sectionStyle } from '../../model/style';
import type { MapObject, PolygonSection, SeatObject, SectionStyle } from '../../types';
import type { PropertiesPanelProps } from './PropertiesPanel';
import { Section } from './common';
import { NumberField, OptionalColorField } from './fields';

/** Current width and height of a section: its box (blocks, tables) or its outline (custom sections). */
function sizeOf(o: SeatObject): { width: number; height: number } {
  const b = o.type === 'polygon' ? polygonBounds(o.points) : sectionBox(o);
  return { width: b.maxX - b.minX, height: b.maxY - b.minY };
}

/** Stretches a custom section's outline to a new width or height, around the center of its bounds. */
function resizePolygon(o: PolygonSection, size: { width?: number; height?: number }): PolygonSection {
  const b = polygonBounds(o.points);
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const kx = size.width && b.maxX > b.minX ? size.width / (b.maxX - b.minX) : 1;
  const ky = size.height && b.maxY > b.minY ? size.height / (b.maxY - b.minY) : 1;
  return { ...o, points: o.points.map((p) => ({ x: cx + (p.x - cx) * kx, y: cy + (p.y - cy) * ky })) };
}

/** Background, border, size, padding and margin of one or more seat sections. */
export function SectionStyleFields({ objs, onSetMap }: PropertiesPanelProps & { objs: SeatObject[] }) {
  const styles = objs.map((o) => sectionStyle(o));
  const same = <K extends keyof SectionStyle>(k: K) => styles.every((st) => st[k] === styles[0][k]);
  const first = styles[0];
  const ids = new Set(objs.map((o) => o.id));
  const set = (patch: SectionStyle) =>
    onSetMap((m) => ({
      ...m,
      objects: m.objects.map((o) => (ids.has(o.id) && isSeatObject(o) ? { ...o, style: { ...o.style, ...patch } } : o)),
    }));
  /**
   * Width / height: blocks and tables get a fixed box size in their style;
   * custom sections are resized by stretching their outline.
   */
  const setSize = (size: { width?: number; height?: number }) =>
    onSetMap((m) => ({
      ...m,
      objects: m.objects.map((o): MapObject => {
        if (!ids.has(o.id) || !isSeatObject(o)) return o;
        if (o.type === 'polygon') return resizePolygon(o, size);
        return { ...o, style: { ...o.style, ...size } };
      }),
    }));
  const size = sizeOf(objs[0]);
  const fixedBox = objs.some((o) => o.type !== 'polygon' && (sectionStyle(o).width > 0 || sectionStyle(o).height > 0));
  const onlyPolygons = objs.every((o) => o.type === 'polygon');
  const hasBox = styles.some((st) => st.fill || st.stroke);
  return (
    <Section title="Section style">
      <OptionalColorField
        label="Background"
        value={same('fill') ? first.fill : null}
        mixed={!same('fill')}
        fallback="#f1f5f9"
        onChange={(fill) => set({ fill })}
      />
      <OptionalColorField
        label="Border"
        value={same('stroke') ? first.stroke : null}
        mixed={!same('stroke')}
        fallback="#94a3b8"
        onChange={(stroke) => set({ stroke })}
      />
      <NumberField
        label="Border width"
        value={first.strokeWidth}
        min={0.5}
        max={40}
        step={0.5}
        onChange={(strokeWidth) => set({ strokeWidth })}
      />
      {onlyPolygons ? (
        <span />
      ) : (
        <NumberField
          label="Corner radius"
          value={first.cornerRadius}
          min={0}
          onChange={(cornerRadius) => set({ cornerRadius })}
        />
      )}
      <NumberField label="Width" value={size.width} min={4} onChange={(width) => setSize({ width })} />
      <NumberField label="Height" value={size.height} min={4} onChange={(height) => setSize({ height })} />
      {fixedBox && (
        <div className="smb-field smb-field--wide">
          <button className="smb-btn smb-btn--ghost smb-btn--sm" onClick={() => setSize({ width: 0, height: 0 })}>
            Fit box to seats
          </button>
        </div>
      )}
      <NumberField label="Padding" value={first.padding} min={0} onChange={(padding) => set({ padding })} />
      <NumberField label="Margin" value={first.margin} min={0} onChange={(margin) => set({ margin })} />
      <p className="smb-hint smb-field--wide">
        {onlyPolygons
          ? 'Width and height stretch the outline; seats refill it. Padding keeps seats away from the outline. '
          : hasBox
            ? 'Width and height fix the box size (centered on the seats). Padding is the space between the seats and the box when it fits them. '
            : 'Turn on a background or border to draw a box around the seats. '}
        Margin is extra space around the section for selection, alignment and distribution.
      </p>
    </Section>
  );
}
