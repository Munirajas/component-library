/**
 * The right-hand properties panel. It picks one of four panels from the
 * current selection: seat editing, a single object, several objects, or the
 * map itself when nothing is selected.
 */
import { isSeatObject } from '../../model/layout';
import type { MapStats } from '../../model/seats';
import type { Align } from '../../model/transform';
import type { MapObject, RankedSeat, SeatMap, SeatOverride } from '../../types';
import { MapPanel } from './MapPanel';
import { MultiPanel } from './MultiPanel';
import { ObjectPanel } from './ObjectPanel';
import { SeatsPanel } from './SeatsPanel';

/** Seats being edited: the section and the keys (`row:index`) of the selected seats. */
export interface SeatSelection {
  objectId: string;
  keys: string[];
}

/** Sections of the map panel (shown when nothing is selected), in display order. */
export type MapPanelSection = 'floor' | 'details' | 'categories' | 'seatTypes' | 'bestSeats' | 'totals' | 'shortcuts';

/** Everything the panels read and the callbacks they use to change the map or the editor state. */
export interface PropertiesPanelProps {
  map: SeatMap;
  stats: MapStats;
  selected: MapObject[];
  seatSelection: SeatSelection | null;
  focusText: boolean;
  onUpdate: (id: string, patch: Partial<MapObject>) => void;
  onUpdateMany: (ids: string[], patch: Partial<MapObject>) => void;
  onUpdateOverrides: (objectId: string, keys: string[], patch: Partial<SeatOverride> | null) => void;
  onSetMap: (updater: (m: SeatMap) => SeatMap) => void;
  onEnterSeatMode: (id: string) => void;
  onExitSeatMode: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onAlign: (a: Align) => void;
  /** Every seat, best first. */
  ranked: RankedSeat[];
  /** How many of the best seats to highlight on the canvas. */
  bestCount: number;
  onBestCount: (n: number) => void;
  bestCategory: string | undefined;
  onBestCategory: (id: string | undefined) => void;
  highlightBest: boolean;
  onHighlightBest: (v: boolean) => void;
  onPickBestSeat: () => void;
  onClearBestSeat: () => void;
  onFocusSeat: (objectId: string, key: string) => void;
  /** Open the icon picker to replace the icon of this object. */
  onPickIcon: (id: string) => void;
  /** Open the icon picker for a seat type. */
  onPickSeatTypeIcon: (typeId: string) => void;
  /** Open a file chooser to replace the image of this object. */
  onReplaceImage: (id: string) => void;
  activeFloorId: string;
  ghostBelow: boolean;
  onGhostBelow: (v: boolean) => void;
  onDeleteFloor: (id: string) => void;
  /** Map panel sections to show. Missing = all of them. */
  sections?: MapPanelSection[];
}

/** Picks the panel for the current selection. */
export function PropertiesPanel(props: PropertiesPanelProps) {
  const { selected, seatSelection, map } = props;

  if (seatSelection) {
    const obj = map.objects.find((o) => o.id === seatSelection.objectId);
    if (obj && isSeatObject(obj)) return <SeatsPanel {...props} obj={obj} />;
  }
  if (selected.length === 1) return <ObjectPanel {...props} obj={selected[0]} />;
  if (selected.length > 1) return <MultiPanel {...props} />;
  return <MapPanel {...props} />;
}
