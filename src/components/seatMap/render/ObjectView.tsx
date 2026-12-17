/**
 * Renders one map object as SVG. Used by the builder canvas, the viewer and the
 * static SVG export, so it must not depend on editor state beyond its props.
 * In 'editor' mode it adds invisible hit areas and shows removed seats.
 */
import { memo } from 'react';
import type { Category, MapObject, SeatTypeDef } from '../types';
import { SeatGroup } from './SeatGroup';
import { IconShapes, isDark, LineView } from './primitives';

/** 'editor' adds hit areas and shows removed seats; 'viewer' is what visitors see. */
export type RenderMode = 'editor' | 'viewer';

export interface ObjectViewProps {
  obj: MapObject;
  categories: Record<string, Category>;
  /** Seat types by id (see seatTypeIndex); seats of unknown types render as standard. */
  seatTypes?: Record<string, SeatTypeDef>;
  mode: RenderMode;
  /** Editor: seat keys (`row:index`) highlighted while editing seats. */
  selectedSeatKeys?: ReadonlySet<string>;
  /** Viewer: seat ids picked by the user. */
  selectedSeatIds?: ReadonlySet<string>;
  /** Viewer: seat ids that cannot be picked. */
  unavailableSeatIds?: ReadonlySet<string>;
  /** Text to show on seats instead of their label, keyed by `${objectId}/${seatKey}`. */
  seatText?: ReadonlyMap<string, string>;
  /** Hide seat numbers and row labels. */
  hideLabels?: boolean;
  dimmed?: boolean;
}

/** SVG transform placing an object: translate to its center, then rotate. */
function transformOf(o: MapObject) {
  return `translate(${o.x} ${o.y})${o.rotation ? ` rotate(${o.rotation})` : ''}`;
}

/** Draws one object according to its type. */
function ObjectViewImpl(props: ObjectViewProps) {
  const { obj, dimmed } = props;
  const common = {
    'data-object-id': obj.id,
    transform: transformOf(obj),
    opacity: dimmed ? 0.3 : undefined,
  };

  switch (obj.type) {
    case 'block':
    case 'table':
    case 'polygon':
      return (
        <g {...common}>
          <SeatGroup {...props} obj={obj} />
        </g>
      );
    case 'shape': {
      const tier = obj.categoryId ? props.categories[obj.categoryId] : undefined;
      const label = obj.capacity > 0 ? `${obj.label || 'GA'} · ${obj.capacity}` : obj.label;
      const dark = isDark(obj.fill);
      return (
        <g {...common}>
          {obj.shape === 'rect' ? (
            <rect
              x={-obj.width / 2}
              y={-obj.height / 2}
              width={obj.width}
              height={obj.height}
              rx={obj.cornerRadius}
              fill={obj.fill}
              stroke={tier?.color ?? obj.stroke}
              strokeWidth={tier ? 2 : 1}
            />
          ) : (
            <ellipse
              rx={obj.width / 2}
              ry={obj.height / 2}
              fill={obj.fill}
              stroke={tier?.color ?? obj.stroke}
              strokeWidth={tier ? 2 : 1}
            />
          )}
          {label && (
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={Math.min(20, Math.max(10, obj.height / 3.2))}
              fontWeight={600}
              fill={dark ? '#f8fafc' : '#334155'}
              pointerEvents="none"
              letterSpacing={0.5}
            >
              {label}
            </text>
          )}
        </g>
      );
    }
    case 'text':
      return (
        <g {...common}>
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={obj.fontSize}
            fontWeight={obj.bold ? 700 : 400}
            fill={obj.color}
          >
            {obj.text}
          </text>
        </g>
      );
    case 'line':
      return (
        <g {...common}>
          <LineView obj={obj} hitArea={props.mode === 'editor'} />
        </g>
      );
    case 'image':
      return (
        <g {...common} pointerEvents={obj.locked ? 'none' : undefined}>
          <image
            href={obj.href}
            x={-obj.width / 2}
            y={-obj.height / 2}
            width={obj.width}
            height={obj.height}
            opacity={obj.opacity}
            preserveAspectRatio="none"
          />
          {props.mode === 'editor' && (
            <rect
              x={-obj.width / 2}
              y={-obj.height / 2}
              width={obj.width}
              height={obj.height}
              fill="transparent"
              stroke={obj.href ? 'none' : '#94a3b8'}
              strokeDasharray="4 3"
            />
          )}
        </g>
      );
    case 'icon': {
      const k = obj.size / 24;
      return (
        <g {...common} color={obj.color}>
          {obj.background ? (
            <circle r={obj.size * 0.75} fill={obj.background} />
          ) : (
            props.mode === 'editor' && <rect x={-obj.size / 2} y={-obj.size / 2} width={obj.size} height={obj.size} fill="transparent" />
          )}
          <g
            transform={`scale(${k}) translate(-12 -12)`}
            fill="none"
            stroke="currentColor"
            strokeWidth={obj.strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <IconShapes node={obj.node} />
          </g>
        </g>
      );
    }
  }
}

/** Memoized: objects are immutable, so unchanged objects skip re-rendering. */
export const ObjectView = memo(ObjectViewImpl);

/** Categories by id, for quick lookup while rendering seats. */
export function categoryIndex(categories: Category[]): Record<string, Category> {
  return Object.fromEntries(categories.map((c) => [c.id, c]));
}
