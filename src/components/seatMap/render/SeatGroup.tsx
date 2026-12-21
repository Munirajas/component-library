/**
 * Renders the seats of a seat section (block, table or custom polygon): the
 * section background / outline, labels, and every seat with its state
 * (category color, selected, unavailable, removed).
 */
import { NO_CATEGORY_COLOR } from '../model/defaults';
import { layoutSeats, polygonLabelPos, sectionBox } from '../model/layout';
import { sectionStyle } from '../model/style';
import type { SeatObject } from '../types';
import type { ObjectViewProps } from './ObjectView';
import { isDark, LABEL_COLOR, polygonPath, SeatShape } from './primitives';

/**
 * Renders a seat object's background, table top, labels and seats. Labels are
 * counter-rotated so they stay upright when the section is rotated.
 */
export function SeatGroup({
  obj,
  categories,
  mode,
  selectedSeatKeys,
  selectedSeatIds,
  unavailableSeatIds,
  seatText,
  hideLabels,
  seatTypes,
}: ObjectViewProps & { obj: SeatObject }) {
  const { seats, rowLabels, bounds } = layoutSeats(obj);
  const editor = mode === 'editor';
  const counter = obj.rotation ? (x: number, y: number) => `rotate(${-obj.rotation} ${x} ${y})` : () => undefined;

  const style = sectionStyle(obj);
  const box = obj.type !== 'polygon' && (style.fill || style.stroke) ? sectionBox(obj) : null;

  return (
    <>
      {editor && obj.type !== 'polygon' && (
        <rect
          x={bounds.minX}
          y={bounds.minY}
          width={bounds.maxX - bounds.minX}
          height={bounds.maxY - bounds.minY}
          fill="transparent"
        />
      )}

      {box && (
        <rect
          x={box.minX}
          y={box.minY}
          width={box.maxX - box.minX}
          height={box.maxY - box.minY}
          rx={style.cornerRadius}
          fill={style.fill ?? 'none'}
          stroke={style.stroke ?? 'none'}
          strokeWidth={style.stroke ? style.strokeWidth : 0}
          pointerEvents={editor ? undefined : 'none'}
        />
      )}

      {obj.type === 'polygon' && obj.points.length > 1 && (
        <path
          d={polygonPath(obj.points)}
          // in the editor an invisible shape still needs a hit area and a faint outline
          fill={style.fill ?? (editor ? 'transparent' : 'none')}
          stroke={style.stroke ?? (editor ? '#94a3b8' : 'none')}
          strokeWidth={style.stroke ? style.strokeWidth : 1}
          strokeDasharray={!style.stroke && editor ? '4 3' : undefined}
          strokeLinejoin="round"
          pointerEvents={editor ? undefined : 'none'}
        />
      )}
      {obj.type === 'polygon' && obj.showLabel && obj.label && (() => {
        const p = polygonLabelPos(obj);
        return (
          <text
            x={p.x}
            y={p.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={14}
            fontWeight={700}
            fill={!obj.seated && style.fill && isDark(style.fill) ? '#f8fafc' : '#475569'}
            pointerEvents="none"
            transform={obj.seated ? undefined : counter(p.x, p.y)}
          >
            {obj.label}
          </text>
        );
      })()}

      {obj.type === 'table' &&
        (obj.shape === 'round' ? (
          <circle r={obj.width / 2} fill="#f1f5f9" stroke="#94a3b8" />
        ) : (
          <rect
            x={-obj.width / 2}
            y={-obj.height / 2}
            width={obj.width}
            height={obj.height}
            rx={4}
            fill="#f1f5f9"
            stroke="#94a3b8"
          />
        ))}
      {obj.type === 'table' && obj.label && (
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={Math.max(9, Math.min(14, obj.width / 4))}
          fontWeight={600}
          fill={LABEL_COLOR}
          pointerEvents="none"
          transform={counter(0, 0)}
        >
          {obj.label}
        </text>
      )}

      {obj.type === 'block' && obj.showLabel && obj.label && (
        <text
          x={0}
          y={bounds.minY + 8}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={14}
          fontWeight={700}
          fill="#475569"
          pointerEvents="none"
        >
          {obj.label}
        </text>
      )}

      {!hideLabels && rowLabels.map((l, i) => (
        <text
          key={i}
          x={l.x}
          y={l.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={Math.max(8, obj.seatRadius)}
          fontWeight={600}
          fill={LABEL_COLOR}
          pointerEvents="none"
          transform={counter(l.x, l.y)}
        >
          {l.label}
        </text>
      ))}

      {seats.map((s) => {
        if (s.disabled && !editor) return null;
        const tier = s.categoryId ? categories[s.categoryId] : undefined;
        let fill = tier?.color ?? NO_CATEGORY_COLOR;
        let stroke = 'none';
        let strokeWidth = 0;
        let dash: string | undefined;
        let textFill = '#ffffff';
        let cursor: string | undefined;

        if (editor) {
          if (s.disabled) {
            fill = 'transparent';
            stroke = '#94a3b8';
            strokeWidth = 1;
            dash = '3 2';
          }
          if (selectedSeatKeys?.has(s.key)) {
            stroke = '#0f172a';
            strokeWidth = 3;
          }
        } else {
          const unavailable = unavailableSeatIds?.has(s.id);
          const selected = selectedSeatIds?.has(s.id);
          if (unavailable) {
            fill = '#e2e8f0';
            textFill = '#94a3b8';
            cursor = 'not-allowed';
          } else {
            cursor = 'pointer';
          }
          if (selected) {
            fill = '#0f172a';
            stroke = tier?.color ?? NO_CATEGORY_COLOR;
            strokeWidth = 3;
          }
        }

        const type = seatTypes?.[s.seatType];
        // a seat type with an icon shows the icon instead of the number (best-seat numbers still win)
        const icon = !seatText && !s.disabled && s.radius >= 4 ? (type?.icon?.node ?? null) : null;
        const text = seatText?.get(`${obj.id}/${s.key}`) ?? s.label;
        return (
          <g
            key={s.key}
            data-seat-key={s.key}
            data-seat-id={s.id}
            data-category={s.categoryId}
            data-seat-type={s.seatType}
            style={cursor ? { cursor } : undefined}
          >
            <SeatShape
              x={s.x}
              y={s.y}
              r={s.radius}
              shape={type?.shape}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
              dash={dash}
              icon={icon}
              iconColor={textFill}
              iconTransform={counter(s.x, s.y)}
            />
            {s.radius >= 6 && !s.disabled && !hideLabels && !icon && (
              <text
                x={s.x}
                y={s.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={s.radius * (text.length > 3 ? 0.58 : text.length > 2 ? 0.7 : 0.9)}
                fill={textFill}
                pointerEvents="none"
                transform={counter(s.x, s.y)}
              >
                {text}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}
