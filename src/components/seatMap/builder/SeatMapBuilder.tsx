'use client';

/**
 * The seat map designer.
 *
 * Holds the map in an undo/redo history and renders three areas: the toolbar,
 * the SVG canvas, and the properties panel. All pointer interaction on the
 * canvas goes through one small state machine (`DragState`): pointer-down
 * decides what kind of drag starts (pan, move, marquee, create, rotate, resize,
 * line end, polygon corner, best seat point), pointer-move updates the map
 * *transiently* (no history entry per frame), and pointer-up commits it as a
 * single undo step.
 */
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useHistory } from '../hooks/useHistory';
import { type PanZoomOptions, usePanZoom } from '../hooks/usePanZoom';
import { mapBounds, worldBounds } from '../model/bounds';
import {
  createBlock,
  createEmptyMap,
  createIcon,
  createImage,
  createLine,
  createShape,
  createTable,
  createText,
  nextRowLabel,
  polygonFromWorld,
  ROW_SPACING,
  SEAT_SPACING,
} from '../model/defaults';
import { fromExportJson, toExportJson } from '../model/exportJson';
import { floorResolver, getFloors, MAX_FLOORS, objectsOnFloor } from '../model/floors';
import { isSeatObject, layoutSeats } from '../model/layout';
import { intersects, rotatePoint, toLocal, toWorld, uid } from '../model/math';
import { polygonBounds } from '../model/polygon';
import { autoBestSeat, countSeats, getMapStats, MAX_SEATS, rankSeats } from '../model/seats';
import {
  type Align,
  alignObjects,
  type Distribute,
  distributeObjects,
  type FlipAxis,
  flipObjects,
} from '../model/transform';
import { getSeatTypes, seatTypeIndex } from '../model/seatTypes';
import { categoryIndex, ObjectView } from '../render/ObjectView';
import { DEFAULT_FONT_FAMILY } from '../render/primitives';
import { exportSvgString } from '../render/SeatMapSvg';
import { readAutosave, useAutosave, type AutosaveStatus } from '../hooks/useAutosave';
import { PreviewDialog } from './PreviewDialog';
import type {
  Bounds,
  IconNode,
  IconObject,
  ImageObject,
  MapObject,
  Point,
  PolygonSection,
  SeatMap,
  SeatMapExport,
  SeatObject,
  SeatOverride,
  ShapeObject,
} from '../types';
import { type IconLoader, IconPicker } from './IconPicker';
import { rectOf, snapAngle } from './canvasUtils';
import { AlignMenu, IconBtn, ToggleBtn, ToolBtn } from './controls';
import {
  IconCopy,
  IconDuplicate,
  IconEllipse,
  IconFit,
  IconFlip,
  IconBestSeat,
  IconHand,
  IconIcon,
  IconImage,
  IconLabels,
  IconLine,
  IconPaste,
  IconPolygon,
  IconRect,
  IconRow,
  IconSection,
  IconSelect,
  IconSnap,
  IconTable,
  IconText,
  IconUndo,
} from './icons';
import { loadImageFile } from './images';
import { BestSeatMarker, PolygonDraft, SelectionOverlay } from './overlays';
import { type MapPanelSection, PropertiesPanel, type SeatSelection } from './panel/PropertiesPanel';
import { HINTS, type Tool, TOOL_KEYS } from './tools';
import { type SeatMapTheme, themeStyle } from '../styles/theme';
import '../styles/seat-map.css';

/** Objects with width/height resize handles (icons scale uniformly). */
type Resizable = ShapeObject | ImageObject | IconObject;

/** Import / export buttons of the toolbar. */
export type SeatMapBuilderAction = 'import' | 'exportJson' | 'preview' | 'exportSvg';

export interface SeatMapBuilderProps {
  /** Initial map. The builder is uncontrolled; listen with onChange. */
  defaultValue?: SeatMap;
  /**
   * Called after every committed change (not during drags). `doc` is the export
   * document: the map plus every seat with its bestOrder.
   */
  onChange?: (map: SeatMap, doc: SeatMapExport) => void;
  /** Optional save button handler; shown in the toolbar when provided. */
  onSave?: (map: SeatMap, doc: SeatMapExport) => void;
  /** Text of the save button. Default "Save". */
  saveLabel?: string;
  /**
   * localStorage key to autosave under. When set, the map saved there (if any) is
   * restored instead of `defaultValue`, every change is saved a moment later
   * (and at once when the page is hidden or closed), and the status bar shows
   * whether the work is saved. Use clearAutosave(key) to start over.
   */
  autosaveKey?: string;
  /** Milliseconds between a change and its autosave. Default 400. */
  autosaveDelay?: number;
  height?: number | string;
  className?: string;
  /** Inline style of the root element, applied after `theme`. */
  style?: CSSProperties;
  /** Colors, radii and fonts of the editor chrome (see SeatMapTheme). */
  theme?: SeatMapTheme;
  /** Font of labels and seat numbers on the canvas, in the preview and in SVG exports. */
  fontFamily?: string;
  gridSize?: number;
  /** Draw the grid behind the map. Default true. */
  showGrid?: boolean;
  /** Whether snap to grid starts on. Default true. */
  snapToGrid?: boolean;
  /** Whether seat and row labels start visible. Default true. */
  showLabels?: boolean;
  /** Tools offered in the toolbar and by shortcut. Default: all. 'select' is always available. */
  tools?: Tool[];
  /** Tool active at start. Default 'select'. */
  defaultTool?: Tool;
  /** Import / export buttons of the toolbar. Default: all. */
  actions?: SeatMapBuilderAction[];
  /** Sections of the map panel, shown when nothing is selected. Default: all. */
  panelSections?: MapPanelSection[];
  /** Show the toolbar. Default true. */
  showToolbar?: boolean;
  /** Show the properties panel. Default true. */
  showPanel?: boolean;
  /** Show the status bar. Default true. */
  showStatusBar?: boolean;
  /** Show the floor list on the canvas. Default true. */
  showFloors?: boolean;
  /** Show the zoom buttons on the canvas. Default true. */
  showZoomControls?: boolean;
  /** Keyboard handling: tool keys, ⌘ shortcuts, arrows, Delete. Default true. */
  keyboardShortcuts?: boolean;
  /** Most bookable seats a map may have. Default MAX_SEATS. */
  maxSeats?: number;
  /** Most floors a map may have. Default MAX_FLOORS. */
  maxFloors?: number;
  /** Undo steps kept. Default 200. */
  historyLimit?: number;
  /** Pan / zoom limits and wheel behaviour. Default: the wheel pans, ⌘+wheel or pinch zooms. */
  zoom?: PanZoomOptions;
  /** How many best seats to mark on the canvas at start. Default 20. */
  bestSeatCount?: number;
  /** Whether the best seats start highlighted. Default true. */
  highlightBestSeats?: boolean;
  /** Whether the floor below starts shown as a guide. Default true. */
  showFloorBelow?: boolean;
  /** Icon set of the icon picker. Default: Lucide, loaded from lucide-react on demand. Pass a stable function. */
  loadIcons?: IconLoader;
  /** Reports a failed import or image load. Default: window.alert. */
  onError?: (message: string) => void;
  /** Asks before deleting a floor that has objects on it. Default: window.confirm. */
  onConfirm?: (message: string) => boolean;
}

/** Toolbar tool buttons, grouped as displayed. */
const TOOL_GROUPS: Tool[][] = [
  ['select', 'hand'],
  ['row', 'section', 'table', 'polygon'],
  ['rect', 'ellipse', 'line', 'text', 'image', 'icon'],
  ['bestSeat'],
];

const TOOL_BUTTONS: Record<Tool, { label: string; icon: ReactNode }> = {
  select: { label: 'Select (V)', icon: <IconSelect /> },
  hand: { label: 'Pan (H / Space)', icon: <IconHand /> },
  row: { label: 'Row (R)', icon: <IconRow /> },
  section: { label: 'Section (S)', icon: <IconSection /> },
  table: { label: 'Table (T)', icon: <IconTable /> },
  polygon: { label: 'Custom section (P)', icon: <IconPolygon /> },
  rect: { label: 'Rectangle (B)', icon: <IconRect /> },
  ellipse: { label: 'Ellipse (E)', icon: <IconEllipse /> },
  line: { label: 'Line (L)', icon: <IconLine /> },
  text: { label: 'Text (X)', icon: <IconText /> },
  image: { label: 'Image (I)', icon: <IconImage /> },
  icon: { label: 'Icon (O)', icon: <IconIcon /> },
  bestSeat: { label: 'Best seat (F)', icon: <IconBestSeat /> },
};

/** Every tool, in toolbar order. */
export const ALL_TOOLS: Tool[] = TOOL_GROUPS.flat();

/** Every toolbar action, in toolbar order. */
export const ALL_ACTIONS: SeatMapBuilderAction[] = ['import', 'exportJson', 'preview', 'exportSvg'];

const alertError = (message: string) => alert(message);
const confirmAction = (message: string) => confirm(message);

/**
 * What the pointer is doing between pointer-down and pointer-up. Points are in
 * world (map) coordinates unless noted.
 */
type DragState =
  /** Panning the view; sx/sy = screen point where it started, vx/vy = viewport offset then. */
  | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number }
  | {
      /** Moving the selected objects. */
      kind: 'move';
      start: Point;
      /** Position of every moved object when the drag began. */
      orig: Record<string, Point>;
      /** False until the pointer travelled a few pixels, so a click doesn't nudge objects. */
      moved: boolean;
      clickedId: string;
      /** A plain click (no drag) on an already selected object narrows the selection to it. */
      collapseTo: string | null;
    }
  /** Rubber-band selection; `base` is what stays selected (shift adds to it). In seat mode it selects seats. */
  | { kind: 'marquee'; start: Point; current: Point; base: string[]; seatMode: boolean }
  /** Drawing a new row, section, line, rectangle or ellipse; a preview is rendered while dragging. */
  | { kind: 'create'; tool: Tool; start: Point; current: Point; shift: boolean }
  | { kind: 'rotate'; id: string }
  /** Dragging the best seat point (best-seat ranking). */
  | { kind: 'bestSeat' }
  /** Resizing; sx/sy (-1, 0, 1) say which edges the handle moves, `orig` is the object before the drag. */
  | { kind: 'resize'; id: string; sx: number; sy: number; orig: Resizable }
  /** Dragging one end of a line; `fixed` is the other end, which stays put. */
  | { kind: 'line-end'; id: string; fixed: Point; end: 1 | -1 }
  /** Dragging a corner of a custom section. */
  | { kind: 'vertex'; id: string; index: number }
  /**
   * Resizing a seat section: a block or table's box (it stays centered on the
   * seats, so both sides move), or a custom section's outline (the opposite edge stays).
   */
  | { kind: 'box'; id: string; sx: number; sy: number; orig: SeatObject };

/** The seat map designer component. Uncontrolled: pass `defaultValue` and listen to `onChange`. */
export function SeatMapBuilder({
  defaultValue,
  onChange,
  onSave,
  saveLabel = 'Save',
  autosaveKey,
  autosaveDelay,
  height = '100%',
  className,
  style,
  theme,
  fontFamily = DEFAULT_FONT_FAMILY,
  gridSize = 10,
  showGrid: gridEnabled = true,
  snapToGrid = true,
  showLabels: labelsVisible = true,
  tools = ALL_TOOLS,
  defaultTool = 'select',
  actions = ALL_ACTIONS,
  panelSections,
  showToolbar = true,
  showPanel = true,
  showStatusBar = true,
  showFloors = true,
  showZoomControls = true,
  keyboardShortcuts = true,
  maxSeats = MAX_SEATS,
  maxFloors = MAX_FLOORS,
  historyLimit = 200,
  zoom,
  bestSeatCount = 20,
  highlightBestSeats = true,
  showFloorBelow = true,
  loadIcons,
  onError = alertError,
  onConfirm = confirmAction,
}: SeatMapBuilderProps) {
  // read once: the autosaved map, if there is one, wins over defaultValue
  const [restored] = useState(() => (autosaveKey ? readAutosave(autosaveKey) : null));
  /** Set when an edit was refused for going over MAX_SEATS; shows a notice for a few seconds. */
  const [seatLimitHit, setSeatLimitHit] = useState(0);
  // Refuse any edit that adds seats past the limit. Edits that keep or lower the
  // count still go through, so a map that is already over (an old save) stays editable.
  const acceptEdit = useCallback((prev: SeatMap, next: SeatMap) => {
    if (prev.objects === next.objects) return true;
    const after = countSeats(next);
    if (after <= maxSeats || after <= countSeats(prev)) return true;
    // the updater runs inside a state update: report it afterwards
    queueMicrotask(() => setSeatLimitHit(Date.now()));
    return false;
  }, [maxSeats]);
  const history = useHistory<SeatMap>(restored?.map ?? defaultValue ?? createEmptyMap(), historyLimit, acceptEdit);
  const map = history.present;
  const setMap = history.set;

  // --- editor state (not part of the map, not in the undo history) ------------
  const [tool, setTool] = useState<Tool>(defaultTool);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  /** Set while editing individual seats of one section (double-click a section). */
  const [seatSel, setSeatSel] = useState<SeatSelection | null>(null);
  const [snap, setSnap] = useState(snapToGrid);
  /** Space held: temporary pan, like in design tools. */
  const [spaceDown, setSpaceDown] = useState(false);
  const [drag, setDragState] = useState<DragState | null>(null);
  /** One-shot flag: focus the text input in the panel (after placing or double-clicking text). */
  const [focusText, setFocusText] = useState(false);
  /** Pointer position in world coordinates, for the status bar and drawing previews. */
  const [cursor, setCursor] = useState<Point | null>(null);
  const [bestCount, setBestCount] = useState(bestSeatCount);
  const [bestCategory, setBestCategory] = useState<string | undefined>(undefined);
  const [highlightBest, setHighlightBest] = useState(highlightBestSeats);
  const [showLabels, setShowLabels] = useState(labelsVisible);
  const [activeFloor, setActiveFloor] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [ghostBelow, setGhostBelow] = useState(showFloorBelow);
  const [renamingFloor, setRenamingFloor] = useState<string | null>(null);
  const [clipSize, setClipSize] = useState(0);
  /** Corners (world) of the custom section being drawn. */
  const [polyDraft, setPolyDraft] = useState<Point[] | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  /** Where a chosen image file goes: a new image at a point, or replacing an image. */
  const imageTarget = useRef<{ at: Point } | { replace: string } | null>(null);
  /** Icon picker target: a new icon at a point, an icon object to change, or a seat type's icon. */
  const [iconPicker, setIconPicker] = useState<
    { at: Point } | { replace: string; current: string } | { seatType: string; current: string } | null
  >(null);
  const dragRef = useRef<DragState | null>(null);
  const clipboard = useRef<{ objects: MapObject[]; floorId: string }>({ objects: [], floorId: '' });
  const { viewport, setViewport, size, screenToWorld, zoomBy, fitBounds } = usePanZoom(svgRef, zoom);

  // The drag lives in a ref too: pointer events can fire faster than React re-renders,
  // and handlers must always see the latest drag.
  const setDrag = (d: DragState | null) => {
    dragRef.current = d;
    setDragState(d);
  };

  /** Tools the toolbar and the shortcuts offer; 'select' is always one of them. */
  const toolSet = useMemo(() => new Set<Tool>(['select', ...tools]), [tools]);
  const hasTool = (t: Tool) => toolSet.has(t);
  const hasAction = (a: SeatMapBuilderAction) => actions.includes(a);

  // --- derived ------------------------------------------------------------
  const categories = useMemo(() => categoryIndex(map.categories), [map.categories]);
  const seatTypes = useMemo(() => seatTypeIndex(getSeatTypes(map)), [map]);
  const stats = useMemo(() => getMapStats(map), [map]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const floors = useMemo(() => getFloors(map), [map]);
  const floorId = floors.some((f) => f.id === activeFloor) ? activeFloor! : floors[0].id;
  const floorIndex = floors.findIndex((f) => f.id === floorId);
  const floorObjects = useMemo(() => {
    const floorOf = floorResolver(map);
    return map.objects.filter((o) => floorOf(o) === floorId);
  }, [map, floorId]);
  const ghostObjects = useMemo(() => {
    if (!ghostBelow || floorIndex < 1) return [];
    const floorOf = floorResolver(map);
    const below = floors[floorIndex - 1].id;
    return map.objects.filter((o) => floorOf(o) === below);
  }, [map, floors, floorIndex, ghostBelow]);
  const selected = useMemo(() => floorObjects.filter((o) => selectedSet.has(o.id)), [floorObjects, selectedSet]);
  const seatKeySet = useMemo(() => new Set(seatSel?.keys ?? []), [seatSel]);
  const ranked = useMemo(() => rankSeats(map, { categoryId: bestCategory }), [map, bestCategory]);
  const best = useMemo(
    () => ranked.slice(0, bestCount).filter((s) => s.floorId === floorId),
    [ranked, bestCount, floorId],
  );
  const autoPoint = useMemo(() => (map.bestSeat ? null : autoBestSeat(map)), [map]);

  // --- effects --------------------------------------------------------------
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const firstRevision = useRef(history.revision);
  const autosave = useAutosave(autosaveKey, map, history.revision, { delay: autosaveDelay, restoredAt: restored?.savedAt });
  useEffect(() => {
    if (history.revision !== firstRevision.current && onChangeRef.current) onChangeRef.current(map, toExportJson(map));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.revision]);

  // hide the seat limit notice after a few seconds
  useEffect(() => {
    if (!seatLimitHit) return;
    const t = setTimeout(() => setSeatLimitHit(0), 4000);
    return () => clearTimeout(t);
  }, [seatLimitHit]);

  // drop selections that no longer exist on this floor (after undo, delete, moving floors…)
  useEffect(() => {
    const ids = new Set(floorObjects.map((o) => o.id));
    setSelectedIds((s) => (s.every((id) => ids.has(id)) ? s : s.filter((id) => ids.has(id))));
    setSeatSel((s) => (s && !ids.has(s.objectId) ? null : s));
  }, [floorObjects]);

  // fit content once the canvas has a size
  const didFit = useRef(false);
  useEffect(() => {
    if (!didFit.current && size.width > 0) {
      didFit.current = true;
      fitBounds(mapBounds(floorObjects));
    }
  }, [size.width, fitBounds, floorObjects]);

  useEffect(() => {
    if (focusText) setFocusText(false);
  }, [focusText]);

  // leaving the polygon tool drops an unfinished outline
  useEffect(() => {
    if (tool !== 'polygon') setPolyDraft(null);
  }, [tool]);

  // --- helpers --------------------------------------------------------------
  const snapV = useCallback((v: number) => (snap ? Math.round(v / gridSize) * gridSize : v), [snap, gridSize]);
  const snapP = useCallback((p: Point) => ({ x: snapV(p.x), y: snapV(p.y) }), [snapV]);

  const updateObject = useCallback(
    (id: string, patch: Partial<MapObject>) =>
      setMap((m) => ({
        ...m,
        objects: m.objects.map((o) => (o.id === id ? ({ ...o, ...patch } as MapObject) : o)),
      })),
    [setMap],
  );

  const updateMany = useCallback(
    (ids: string[], patch: Partial<MapObject>) => {
      const set = new Set(ids);
      setMap((m) => ({
        ...m,
        objects: m.objects.map((o) => (set.has(o.id) ? ({ ...o, ...patch } as MapObject) : o)),
      }));
    },
    [setMap],
  );

  const updateOverrides = useCallback(
    (objectId: string, keys: string[], patch: Partial<SeatOverride> | null) =>
      setMap((m) => ({
        ...m,
        objects: m.objects.map((o) => {
          if (o.id !== objectId || !isSeatObject(o)) return o;
          const overrides = { ...o.overrides };
          for (const k of keys) {
            if (patch === null) {
              delete overrides[k];
              continue;
            }
            const merged: SeatOverride = { ...overrides[k], ...patch };
            for (const f of Object.keys(merged) as (keyof SeatOverride)[]) if (merged[f] === undefined) delete merged[f];
            if (Object.keys(merged).length) overrides[k] = merged;
            else delete overrides[k];
          }
          return { ...o, overrides };
        }),
      })),
    [setMap],
  );

  const addObjects = useCallback(
    (objs: MapObject[]) => {
      const placed = objs.map((o) => ({ ...o, floorId }));
      setMap((m) => ({ ...m, objects: [...m.objects, ...placed] }));
      setSelectedIds(placed.map((o) => o.id));
      setSeatSel(null);
    },
    [setMap, floorId],
  );

  const deleteSelected = useCallback(() => {
    if (!selectedIds.length) return;
    const set = new Set(selectedIds);
    setMap((m) => ({ ...m, objects: m.objects.filter((o) => !set.has(o.id)) }));
    setSelectedIds([]);
  }, [selectedIds, setMap]);

  const clone = (objs: MapObject[], offset: number) =>
    objs.map((o) => ({ ...structuredClone(o), id: uid(), x: o.x + offset, y: o.y + offset }));

  const duplicate = useCallback(() => {
    if (selected.length) addObjects(clone(selected, gridSize * 2));
  }, [selected, addObjects, gridSize]);

  /** Replaces objects by id with the given new versions (one history entry). */
  const replaceObjects = useCallback(
    (changed: MapObject[]) => {
      if (!changed.length) return;
      const byId = new Map(changed.map((o) => [o.id, o]));
      setMap((m) => ({ ...m, objects: m.objects.map((o) => byId.get(o.id) ?? o) }));
    },
    [setMap],
  );
  const align = useCallback((a: Align) => replaceObjects(alignObjects(selected, a)), [selected, replaceObjects]);
  const distribute = useCallback(
    (d: Distribute) => replaceObjects(distributeObjects(selected, d)),
    [selected, replaceObjects],
  );
  const flip = useCallback((axis: FlipAxis) => replaceObjects(flipObjects(selected, axis)), [selected, replaceObjects]);

  const copy = useCallback(() => {
    if (!selected.length) return;
    clipboard.current = { objects: structuredClone(selected), floorId };
    setClipSize(selected.length);
  }, [selected, floorId]);

  const paste = useCallback(() => {
    const clip = clipboard.current;
    if (!clip.objects.length) return;
    // same floor: offset so copies don't hide the originals; other floor: keep positions so floors line up
    const offset = clip.floorId === floorId ? gridSize * 2 : 0;
    const copies = clone(clip.objects, offset);
    if (offset) clipboard.current = { objects: copies, floorId };
    addObjects(copies);
  }, [floorId, gridSize, addObjects]);

  // --- floors ---------------------------------------------------------------
  const switchFloor = useCallback((id: string) => {
    setActiveFloor(id);
    setSelectedIds([]);
    setSeatSel(null);
  }, []);

  const addFloor = useCallback(() => {
    if (getFloors(map).length >= maxFloors) return;
    const id = uid();
    setMap((m) => {
      const fl = getFloors(m);
      if (fl.length >= maxFloors) return m;
      const top = fl[fl.length - 1];
      return {
        ...m,
        floors: [...fl, { id, name: `Level ${fl.length + 1}`, elevation: (top.elevation || 0) + 300 }],
      };
    });
    switchFloor(id);
  }, [map, setMap, switchFloor, maxFloors]);

  const renameFloor = useCallback(
    (id: string, name: string) => {
      const n = name.trim();
      if (n) setMap((m) => ({ ...m, floors: getFloors(m).map((f) => (f.id === id ? { ...f, name: n } : f)) }));
      setRenamingFloor(null);
    },
    [setMap],
  );

  const deleteFloor = useCallback(
    (id: string) => {
      const fl = getFloors(map);
      if (fl.length < 2) return;
      const floorOf = floorResolver(map);
      const count = map.objects.filter((o) => floorOf(o) === id).length;
      const name = fl.find((f) => f.id === id)?.name ?? 'this floor';
      if (count && !onConfirm(`Delete “${name}” and its ${count} object${count > 1 ? 's' : ''}? You can undo this.`))
        return;
      setMap((m) => {
        const of = floorResolver(m);
        return {
          ...m,
          floors: getFloors(m).filter((f) => f.id !== id),
          objects: m.objects.filter((o) => of(o) !== id),
        };
      });
      const i = fl.findIndex((f) => f.id === id);
      switchFloor(fl[i > 0 ? i - 1 : 1].id);
    },
    [map, setMap, switchFloor, onConfirm],
  );

  const enterSeatMode = useCallback((id: string, keys: string[] = []) => {
    setSelectedIds([id]);
    setSeatSel({ objectId: id, keys });
    setTool('select');
  }, []);

  const finishPolygon = useCallback(
    (pts: Point[] | null) => {
      setPolyDraft(null);
      setTool('select');
      if (!pts || pts.length < 3) return;
      const n = map.objects.filter((o) => o.type === 'polygon' || (o.type === 'block' && o.rows > 1)).length;
      addObjects([polygonFromWorld(pts, { label: `Section ${n + 1}` })]);
    },
    [map.objects, addObjects],
  );

  /** Moves a custom section's origin back to the center of its outline (the seat grid is unaffected). */
  const recenterPolygon = (o: PolygonSection): PolygonSection => {
    const b = polygonBounds(o.points);
    const c = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    if (Math.abs(c.x) < 1e-6 && Math.abs(c.y) < 1e-6) return o;
    const w = rotatePoint(c, o.rotation);
    return { ...o, x: o.x + w.x, y: o.y + w.y, points: o.points.map((p) => ({ x: p.x - c.x, y: p.y - c.y })) };
  };

  const updatePolygon = (id: string, f: (o: PolygonSection) => PolygonSection, transient: boolean) =>
    history.set(
      (m) => ({ ...m, objects: m.objects.map((o) => (o.id === id && o.type === 'polygon' ? f(o) : o)) }),
      transient ? { transient: true } : undefined,
    );

  // --- object creation from a drag -----------------------------------------
  const buildFromDrag = useCallback(
    (t: Tool, a: Point, b: Point, shift: boolean, isFinal: boolean): MapObject | null => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const tiny = len < 8;
      if (tiny && !isFinal) return null;
      const blocks = map.objects.filter((o) => o.type === 'block');

      if (t === 'row') {
        if (tiny) return createBlock({ x: a.x, y: a.y, rowLabelStart: nextRowLabel(blocks.length) });
        let angle = Math.atan2(dy, dx);
        if (shift) angle = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12);
        const n = Math.max(1, Math.round(len / SEAT_SPACING) + 1);
        const span = (n - 1) * SEAT_SPACING;
        return createBlock({
          x: a.x + (Math.cos(angle) * span) / 2,
          y: a.y + (Math.sin(angle) * span) / 2,
          rotation: (angle * 180) / Math.PI,
          seatsPerRow: n,
          rowLabelStart: nextRowLabel(blocks.length),
        });
      }
      if (t === 'section') {
        const label = `Section ${blocks.filter((o) => o.type === 'block' && o.rows > 1).length + 1}`;
        if (tiny)
          return createBlock({ x: a.x, y: a.y, rows: 5, seatsPerRow: 10, label, showLabel: true, rowLabelPosition: 'both' });
        const minX = Math.min(a.x, b.x);
        const minY = Math.min(a.y, b.y);
        const cols = Math.max(1, Math.floor(Math.abs(dx) / SEAT_SPACING) + 1);
        const rows = Math.max(1, Math.floor(Math.abs(dy) / ROW_SPACING) + 1);
        return createBlock({
          x: minX + ((cols - 1) * SEAT_SPACING) / 2,
          y: minY + ((rows - 1) * ROW_SPACING) / 2,
          rows,
          seatsPerRow: cols,
          label,
          showLabel: true,
          rowLabelPosition: 'both',
        });
      }
      if (t === 'line') {
        if (tiny) return createLine({ x: a.x, y: a.y });
        const end = shift ? snapAngle(a, b) : b;
        return createLine({
          x: (a.x + end.x) / 2,
          y: (a.y + end.y) / 2,
          length: Math.hypot(end.x - a.x, end.y - a.y),
          rotation: (Math.atan2(end.y - a.y, end.x - a.x) * 180) / Math.PI,
        });
      }
      if (t === 'rect' || t === 'ellipse') {
        if (tiny)
          return createShape({
            shape: t,
            x: a.x,
            y: a.y,
            ...(t === 'ellipse' ? { width: 120, height: 120 } : {}),
          });
        let w = Math.abs(dx);
        let h = Math.abs(dy);
        if (shift) w = h = Math.max(w, h);
        return createShape({
          shape: t,
          x: a.x + (Math.sign(dx) * w) / 2,
          y: a.y + (Math.sign(dy) * h) / 2,
          width: Math.max(4, w),
          height: Math.max(4, h),
        });
      }
      return null;
    },
    [map.objects],
  );

  // --- pointer handling -----------------------------------------------------
  /**
   * Decides what a press on the canvas does, in priority order: pan (middle
   * button, hand tool, space) → a handle of the selection → seats while editing
   * seats → an object (select / start moving) → empty space (marquee) → the
   * active drawing tool.
   */
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 2) return;
    rootRef.current?.focus({ preventScroll: true });
    const svg = svgRef.current!;
    svg.setPointerCapture(e.pointerId);
    const raw = screenToWorld(e.clientX, e.clientY);
    const target = e.target as Element;
    const handleEl = target.closest('[data-handle]');
    const objEl = target.closest('[data-object-id]');
    const seatEl = target.closest('[data-seat-key]');
    const objId = objEl?.getAttribute('data-object-id') ?? null;

    if (e.button === 1 || tool === 'hand' || spaceDown) {
      setDrag({ kind: 'pan', sx: e.clientX, sy: e.clientY, vx: viewport.x, vy: viewport.y });
      return;
    }

    if (tool === 'select') {
      if (handleEl) {
        const h = handleEl.getAttribute('data-handle')!;
        const poly = selected[0]?.type === 'polygon' ? selected[0] : null;
        if (poly && /^[vm]\d+$/.test(h)) {
          const i = Number(h.slice(1));
          if (h[0] === 'v' && e.altKey) {
            // ⌥-click removes a corner (a polygon keeps at least three)
            if (poly.points.length > 3)
              updatePolygon(poly.id, (o) => recenterPolygon({ ...o, points: o.points.filter((_, j) => j !== i) }), false);
            return;
          }
          history.begin();
          if (h[0] === 'm') {
            // a midpoint handle inserts a corner there and drags it
            const a = poly.points[i];
            const b = poly.points[(i + 1) % poly.points.length];
            const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            updatePolygon(poly.id, (o) => ({ ...o, points: [...o.points.slice(0, i + 1), mid, ...o.points.slice(i + 1)] }), true);
            setDrag({ kind: 'vertex', id: poly.id, index: i + 1 });
          } else setDrag({ kind: 'vertex', id: poly.id, index: i });
          return;
        }
        history.begin();
        if (h === 'bestSeat') {
          setDrag({ kind: 'bestSeat' });
          return;
        }
        const obj = selected[0];
        if (h === 'rotate') setDrag({ kind: 'rotate', id: obj.id });
        else if (obj.type === 'line' && (h === 'p1' || h === 'p2')) {
          const end = h === 'p2' ? 1 : -1;
          setDrag({ kind: 'line-end', id: obj.id, end, fixed: toWorld(obj, { x: (-end * obj.length) / 2, y: 0 }) });
        } else if (isSeatObject(obj)) {
          const sx = h.includes('e') ? 1 : h.includes('w') ? -1 : 0;
          const sy = h.includes('s') ? 1 : h.includes('n') ? -1 : 0;
          setDrag({ kind: 'box', id: obj.id, sx, sy, orig: obj });
        } else if (obj.type === 'shape' || obj.type === 'image' || obj.type === 'icon') {
          const sx = h.includes('e') ? 1 : h.includes('w') ? -1 : 0;
          const sy = h.includes('s') ? 1 : h.includes('n') ? -1 : 0;
          setDrag({ kind: 'resize', id: obj.id, sx, sy, orig: obj });
        }
        return;
      }

      if (seatSel) {
        if (seatEl && objId === seatSel.objectId) {
          const key = seatEl.getAttribute('data-seat-key')!;
          setSeatSel((s) => {
            if (!s) return s;
            if (e.shiftKey || e.metaKey)
              return { ...s, keys: s.keys.includes(key) ? s.keys.filter((k) => k !== key) : [...s.keys, key] };
            return { ...s, keys: [key] };
          });
          return;
        }
        if (objId && objId !== seatSel.objectId) {
          // clicking another object leaves seat mode
          setSeatSel(null);
        } else {
          setDrag({
            kind: 'marquee',
            start: raw,
            current: raw,
            base: e.shiftKey ? seatSel.keys : [],
            seatMode: true,
          });
          if (!e.shiftKey) setSeatSel({ ...seatSel, keys: [] });
          return;
        }
      }

      if (objId) {
        const wasSelected = selectedSet.has(objId);
        let ids = selectedIds;
        if (e.shiftKey || e.metaKey) {
          ids = wasSelected ? ids.filter((i) => i !== objId) : [...ids, objId];
          setSelectedIds(ids);
          if (wasSelected) return;
        } else if (!wasSelected) {
          ids = [objId];
          setSelectedIds(ids);
        }
        const orig: Record<string, Point> = {};
        for (const o of map.objects) if (ids.includes(o.id)) orig[o.id] = { x: o.x, y: o.y };
        history.begin();
        setDrag({
          kind: 'move',
          start: raw,
          orig,
          moved: false,
          clickedId: objId,
          collapseTo: wasSelected && !e.shiftKey && ids.length > 1 ? objId : null,
        });
        return;
      }

      setDrag({ kind: 'marquee', start: raw, current: raw, base: e.shiftKey ? selectedIds : [], seatMode: false });
      if (!e.shiftKey) setSelectedIds([]);
      return;
    }

    if (tool === 'polygon') {
      const pts = polyDraft ?? [];
      const last = pts[pts.length - 1];
      let p = snapP(raw);
      if (last && e.shiftKey) p = snapP(snapAngle(last, p));
      // clicking the first corner closes the shape
      if (pts.length >= 3 && Math.hypot(p.x - pts[0].x, p.y - pts[0].y) * viewport.scale < 10) {
        finishPolygon(pts);
        return;
      }
      // the clicks of a double-click land on the same spot: don't add it twice
      if (last && Math.hypot(p.x - last.x, p.y - last.y) * viewport.scale < 3) return;
      setPolyDraft([...pts, p]);
      return;
    }

    const p = snapP(raw);
    if (tool === 'bestSeat') {
      setMap((m) => ({ ...m, bestSeat: { ...p, floorId } }));
      setSelectedIds([]);
      setSeatSel(null);
      setTool('select');
      return;
    }
    if (tool === 'table') {
      const n = map.objects.filter((o) => o.type === 'table').length;
      addObjects([createTable({ x: p.x, y: p.y, label: `T${n + 1}` })]);
      setTool('select');
      return;
    }
    if (tool === 'image') {
      imageTarget.current = { at: p };
      imageRef.current?.click();
      setTool('select');
      return;
    }
    if (tool === 'icon') {
      setIconPicker({ at: p });
      setTool('select');
      return;
    }
    if (tool === 'text') {
      addObjects([createText({ x: p.x, y: p.y })]);
      setFocusText(true);
      setTool('select');
      return;
    }
    setDrag({ kind: 'create', tool, start: p, current: p, shift: e.shiftKey });
  };

  /** Updates the active drag. Map changes are transient here; pointer-up commits them. */
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const raw = screenToWorld(e.clientX, e.clientY);
    setCursor(raw);
    const d = dragRef.current;
    if (!d) return;

    switch (d.kind) {
      case 'pan':
        setViewport((v) => ({ ...v, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }));
        break;
      case 'move': {
        const dx = snapV(raw.x - d.start.x);
        const dy = snapV(raw.y - d.start.y);
        if (!d.moved && Math.hypot(raw.x - d.start.x, raw.y - d.start.y) * viewport.scale < 3) return;
        dragRef.current = { ...d, moved: true };
        history.set(
          (m) => ({
            ...m,
            objects: m.objects.map((o) => (d.orig[o.id] ? { ...o, x: d.orig[o.id].x + dx, y: d.orig[o.id].y + dy } : o)),
          }),
          { transient: true },
        );
        break;
      }
      case 'marquee':
        setDrag({ ...d, current: raw });
        break;
      case 'bestSeat': {
        const p = snapP(raw);
        history.set((m) => ({ ...m, bestSeat: { ...p, floorId } }), { transient: true });
        break;
      }
      case 'create':
        setDrag({ ...d, current: snapP(raw), shift: e.shiftKey });
        break;
      case 'rotate': {
        const obj = map.objects.find((o) => o.id === d.id);
        if (!obj) return;
        let deg = (Math.atan2(raw.y - obj.y, raw.x - obj.x) * 180) / Math.PI + 90;
        deg = e.shiftKey ? Math.round(deg / 15) * 15 : Math.round(deg);
        deg = ((deg + 540) % 360) - 180;
        history.set(
          (m) => ({ ...m, objects: m.objects.map((o) => (o.id === d.id ? { ...o, rotation: deg } : o)) }),
          { transient: true },
        );
        break;
      }
      case 'resize': {
        const o = d.orig;
        const w0 = o.type === 'icon' ? o.size : o.width;
        const h0 = o.type === 'icon' ? o.size : o.height;
        const p = toLocal(o, snapP(raw));
        const corner = d.sx !== 0 && d.sy !== 0;
        // icons always scale uniformly; image corners keep the aspect ratio (shift frees it);
        // shape corners are free (shift keeps the aspect ratio)
        const keep = o.type === 'icon' || (corner && (o.type === 'image' ? !e.shiftKey : e.shiftKey));
        // the opposite edge / corner stays put
        const ox = (-d.sx * w0) / 2;
        const oy = (-d.sy * h0) / 2;
        let w = d.sx ? Math.max(4, Math.abs(p.x - ox)) : w0;
        let h = d.sy ? Math.max(4, Math.abs(p.y - oy)) : h0;
        if (keep) {
          const s = corner ? Math.max(w / w0, h / h0) : d.sx ? w / w0 : h / h0;
          w = Math.max(4, w0 * s);
          h = Math.max(4, h0 * s);
        }
        const c = toWorld(o, { x: d.sx ? ox + (d.sx * w) / 2 : 0, y: d.sy ? oy + (d.sy * h) / 2 : 0 });
        const patch = o.type === 'icon' ? { size: w } : { width: w, height: h };
        history.set(
          (m) => ({
            ...m,
            objects: m.objects.map((ob) => (ob.id === d.id ? ({ ...ob, x: c.x, y: c.y, ...patch } as MapObject) : ob)),
          }),
          { transient: true },
        );
        break;
      }
      case 'vertex': {
        const obj = map.objects.find((o) => o.id === d.id);
        if (!obj || obj.type !== 'polygon') return;
        const q = toLocal(obj, snapP(raw));
        updatePolygon(d.id, (o) => ({ ...o, points: o.points.map((pt, j) => (j === d.index ? q : pt)) }), true);
        break;
      }
      case 'box': {
        const o = d.orig;
        const p = toLocal(o, snapP(raw));
        if (o.type === 'polygon') {
          // scale the outline away from the opposite edge
          const b = polygonBounds(o.points);
          const ax = d.sx > 0 ? b.minX : b.maxX;
          const ay = d.sy > 0 ? b.minY : b.maxY;
          const kx = d.sx && b.maxX > b.minX ? Math.max(8, d.sx * (p.x - ax)) / (b.maxX - b.minX) : 1;
          const ky = d.sy && b.maxY > b.minY ? Math.max(8, d.sy * (p.y - ay)) / (b.maxY - b.minY) : 1;
          updatePolygon(
            d.id,
            (cur) => ({ ...cur, points: o.points.map((q) => ({ x: ax + (q.x - ax) * kx, y: ay + (q.y - ay) * ky })) }),
            true,
          );
        } else {
          // a fixed box size, centered on the seats: the handle sets the distance from the center
          const lb = layoutSeats(o).bounds;
          const patch: { width?: number; height?: number } = {};
          if (d.sx) patch.width = Math.max(8, 2 * Math.abs(p.x - (lb.minX + lb.maxX) / 2));
          if (d.sy) patch.height = Math.max(8, 2 * Math.abs(p.y - (lb.minY + lb.maxY) / 2));
          history.set(
            (m) => ({
              ...m,
              objects: m.objects.map((ob) =>
                ob.id === d.id && isSeatObject(ob) ? { ...ob, style: { ...ob.style, ...patch } } : ob,
              ),
            }),
            { transient: true },
          );
        }
        break;
      }
      case 'line-end': {
        let b = snapP(raw);
        if (e.shiftKey) b = snapAngle(d.fixed, b);
        const [p1, p2] = d.end === 1 ? [d.fixed, b] : [b, d.fixed];
        const length = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const rotation = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
        history.set(
          (m) => ({
            ...m,
            objects: m.objects.map((ob) =>
              ob.id === d.id ? { ...ob, x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2, length, rotation } : ob,
            ),
          }),
          { transient: true },
        );
        break;
      }
    }
  };

  /** Ends the drag: commits the history transaction, applies marquee hits or creates the drawn object. */
  const onPointerUp = () => {
    const d = dragRef.current;
    if (!d) return;
    setDrag(null);

    switch (d.kind) {
      case 'move':
        history.commit();
        if (!d.moved && d.collapseTo) setSelectedIds([d.collapseTo]);
        break;
      case 'rotate':
      case 'resize':
      case 'line-end':
      case 'bestSeat':
        history.commit();
        break;
      case 'vertex':
      case 'box':
        updatePolygon(d.id, recenterPolygon, true);
        history.commit();
        break;
      case 'marquee': {
        const box = rectOf(d.start, d.current);
        if (box.maxX - box.minX < 2 && box.maxY - box.minY < 2) {
          if (d.seatMode && !d.base.length) setSeatSel(null);
          break;
        }
        if (d.seatMode && seatSel) {
          const obj = map.objects.find((o) => o.id === seatSel.objectId);
          if (!obj || !isSeatObject(obj)) break;
          const hits = layoutSeats(obj)
            .seats.filter((s) => {
              const w = toWorld(obj, s);
              return w.x >= box.minX && w.x <= box.maxX && w.y >= box.minY && w.y <= box.maxY;
            })
            .map((s) => s.key);
          setSeatSel({ ...seatSel, keys: [...new Set([...d.base, ...hits])] });
        } else {
          const hits = floorObjects.filter((o) => intersects(worldBounds(o), box)).map((o) => o.id);
          setSelectedIds([...new Set([...d.base, ...hits])]);
        }
        break;
      }
      case 'create': {
        const obj = buildFromDrag(d.tool, d.start, d.current, d.shift, true);
        if (obj) addObjects([obj]);
        setTool('select');
        break;
      }
    }
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    if (tool === 'polygon') {
      finishPolygon(polyDraft);
      return;
    }
    if (tool !== 'select') return;
    // onPointerDown captures the pointer on the <svg>, so the dblclick's target is the
    // <svg> itself; hit-test at the cursor to find the block and seat that were clicked
    const target = document.elementFromPoint(e.clientX, e.clientY) ?? (e.target as Element);
    const id = target.closest('[data-object-id]')?.getAttribute('data-object-id');
    const obj = map.objects.find((o) => o.id === id);
    if (!obj) return;
    if (isSeatObject(obj) && !(obj.type === 'polygon' && !obj.seated)) {
      const key = target.closest('[data-seat-key]')?.getAttribute('data-seat-key');
      enterSeatMode(obj.id, key ? [key] : []);
    } else if (obj.type === 'text') {
      setSelectedIds([obj.id]);
      setFocusText(true);
    }
  };

  // --- keyboard -------------------------------------------------------------
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!keyboardShortcuts) return;
    const el = e.target as HTMLElement;
    if (el.closest('input, textarea, select, [contenteditable="true"]')) return;
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();

    if (e.key === ' ') {
      e.preventDefault();
      setSpaceDown(true);
      return;
    }
    if (polyDraft) {
      if (e.key === 'Enter') {
        e.preventDefault();
        finishPolygon(polyDraft);
        return;
      }
      if (e.key === 'Escape') {
        setPolyDraft(null);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        setPolyDraft(polyDraft.length > 1 ? polyDraft.slice(0, -1) : null);
        return;
      }
    }
    if (mod && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) history.redo();
      else history.undo();
      return;
    }
    if (mod && k === 'y') {
      e.preventDefault();
      history.redo();
      return;
    }
    if (mod && k === 'd') {
      e.preventDefault();
      duplicate();
      return;
    }
    if (mod && k === 'a') {
      e.preventDefault();
      if (seatSel) {
        const obj = map.objects.find((o) => o.id === seatSel.objectId);
        if (obj && isSeatObject(obj)) setSeatSel({ ...seatSel, keys: layoutSeats(obj).seats.map((s) => s.key) });
      } else setSelectedIds(floorObjects.map((o) => o.id));
      return;
    }
    if (mod && k === 'c') {
      copy();
      return;
    }
    if (mod && k === 'x') {
      copy();
      deleteSelected();
      return;
    }
    if (mod && k === 'v') {
      paste();
      return;
    }
    if (e.shiftKey && !mod && k === 'h') {
      flip('horizontal');
      return;
    }
    if (e.shiftKey && !mod && k === 'v') {
      flip('vertical');
      return;
    }
    if (!mod && k === "'") {
      setShowLabels((v) => !v);
      return;
    }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      const next = floors[floorIndex + (e.key === 'PageUp' ? 1 : -1)];
      if (next) switchFloor(next.id);
      return;
    }
    if (mod && k === 's' && onSave) {
      e.preventDefault();
      onSave(map, toExportJson(map));
      return;
    }
    if (mod && (k === '=' || k === '+')) {
      e.preventDefault();
      zoomBy(1.25);
      return;
    }
    if (mod && k === '-') {
      e.preventDefault();
      zoomBy(0.8);
      return;
    }
    if (e.shiftKey && k === '1') {
      fitBounds(mapBounds(floorObjects));
      return;
    }
    if (e.key === 'Escape') {
      if (dragRef.current) return;
      if (seatSel) setSeatSel(null);
      else if (tool !== 'select') setTool('select');
      else setSelectedIds([]);
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      if (seatSel?.keys.length) updateOverrides(seatSel.objectId, seatSel.keys, { disabled: true });
      else if (!seatSel) deleteSelected();
      return;
    }
    if (e.key.startsWith('Arrow') && selectedIds.length && !seatSel) {
      e.preventDefault();
      const step = e.shiftKey ? gridSize * 5 : snap ? gridSize : 1;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
      const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      setMap((m) => ({
        ...m,
        objects: m.objects.map((o) => (selectedSet.has(o.id) ? { ...o, x: o.x + dx, y: o.y + dy } : o)),
      }));
      return;
    }
    if (!mod && !e.altKey && TOOL_KEYS[k] && hasTool(TOOL_KEYS[k])) {
      setSeatSel(null);
      setTool(TOOL_KEYS[k]);
    }
  };

  const onKeyUp = (e: React.KeyboardEvent) => {
    if (e.key === ' ') setSpaceDown(false);
  };

  // --- import / export ------------------------------------------------------
  const download = (name: string, data: string, type: string) => {
    const url = URL.createObjectURL(new Blob([data], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const fileBase = (map.name || 'seat-map').replace(/[^\w-]+/g, '-').toLowerCase();
  const downloadSvg = (fid: string, labels: boolean) => {
    const floor = floors.find((f) => f.id === fid) ?? floors[0];
    download(
      floors.length > 1 ? `${fileBase}-${floor.name.replace(/[^\w-]+/g, '-').toLowerCase()}.svg` : `${fileBase}.svg`,
      exportSvgString(map, { floorId: floor.id, hideLabels: !labels, fontFamily }),
      'image/svg+xml',
    );
  };

  const importJson = async (file: File) => {
    try {
      const parsed = fromExportJson(JSON.parse(await file.text()) as SeatMap);
      if (!parsed || !Array.isArray(parsed.objects) || !Array.isArray(parsed.categories))
        throw new Error('Not a seat map file');
      const seats = countSeats(parsed);
      if (seats > maxSeats)
        throw new Error(`the file has ${seats} seats; a map can have up to ${maxSeats}`);
      setMap({ ...createEmptyMap(), ...parsed });
      setSelectedIds([]);
      setSeatSel(null);
      setActiveFloor(null);
      requestAnimationFrame(() => fitBounds(mapBounds(objectsOnFloor(parsed, getFloors(parsed)[0].id))));
    } catch (err) {
      onError(`Could not import: ${(err as Error).message}`);
    }
  };

  const placeImage = async (file: File, target: { at: Point } | { replace: string }) => {
    try {
      const { href, width, height } = await loadImageFile(file);
      // fit new images into 400 world units, keeping the aspect ratio
      const s = Math.min(1, 400 / Math.max(width, height));
      if ('replace' in target) {
        const old = map.objects.find((o) => o.id === target.replace);
        const keepW = old?.type === 'image' ? old.width : width * s;
        updateObject(target.replace, { href, width: keepW, height: (keepW * height) / width } as Partial<MapObject>);
      } else {
        addObjects([createImage({ href, x: target.at.x, y: target.at.y, width: width * s, height: height * s })]);
      }
    } catch (err) {
      onError(`Could not load image: ${(err as Error).message}`);
    }
  };

  const pickIcon = (name: string, node: IconNode) => {
    const p = iconPicker;
    setIconPicker(null);
    if (!p) return;
    if ('replace' in p) updateObject(p.replace, { name, node } as Partial<MapObject>);
    else if ('seatType' in p)
      setMap((m) => ({
        ...m,
        seatTypes: getSeatTypes(m).map((t) => (t.id === p.seatType ? { ...t, icon: { name, node } } : t)),
      }));
    else addObjects([createIcon({ x: p.at.x, y: p.at.y, name, node })]);
    rootRef.current?.focus({ preventScroll: true });
  };

  // --- render ---------------------------------------------------------------
  const preview =
    drag?.kind === 'create' ? buildFromDrag(drag.tool, drag.start, drag.current, drag.shift, false) : null;
  const marquee = drag?.kind === 'marquee' ? rectOf(drag.start, drag.current) : null;
  const k = 1 / viewport.scale;
  const visible: Bounds = {
    minX: -viewport.x * k,
    minY: -viewport.y * k,
    maxX: (size.width - viewport.x) * k,
    maxY: (size.height - viewport.y) * k,
  };
  const showGrid = gridEnabled && gridSize * viewport.scale >= 6;
  const panning = drag?.kind === 'pan';
  const canvasCursor =
    panning ? 'grabbing' : tool === 'hand' || spaceDown ? 'grab' : tool === 'select' ? 'default' : 'crosshair';

  return (
    <div
      ref={rootRef}
      className={`smb-root${className ? ` ${className}` : ''}`}
      style={{ height, ...themeStyle(theme), ...style }}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onBlur={() => setSpaceDown(false)}
    >
      {showToolbar && (
        <div className="smb-toolbar">
          {TOOL_GROUPS.map((group, i) => {
            const shown = group.filter(hasTool);
            return shown.length > 0 ? (
              <div key={i} className="smb-toolgroup">
                {shown.map((t) => (
                  <ToolBtn key={t} tool={t} cur={tool} set={setTool} label={TOOL_BUTTONS[t].label} icon={TOOL_BUTTONS[t].icon} />
                ))}
              </div>
            ) : null;
          })}
          <div className="smb-toolgroup">
            <IconBtn label="Undo (⌘Z)" disabled={!history.canUndo} onClick={history.undo}>
              <IconUndo />
            </IconBtn>
            <IconBtn label="Redo (⌘⇧Z)" disabled={!history.canRedo} onClick={history.redo}>
              <IconUndo flip />
            </IconBtn>
          </div>
          <div className="smb-toolgroup">
            <IconBtn label="Duplicate (⌘D)" disabled={!selected.length || !!seatSel} onClick={duplicate}>
              <IconDuplicate />
            </IconBtn>
            <IconBtn label="Copy (⌘C)" disabled={!selected.length || !!seatSel} onClick={copy}>
              <IconCopy />
            </IconBtn>
            <IconBtn
              label={clipSize ? `Paste ${clipSize} object${clipSize > 1 ? 's' : ''} (⌘V)` : 'Paste (⌘V)'}
              disabled={!clipSize}
              onClick={paste}
            >
              <IconPaste />
            </IconBtn>
          </div>
          <div className="smb-toolgroup">
            <AlignMenu
              canAlign={selected.length >= 2 && !seatSel}
              canDistribute={selected.length >= 3 && !seatSel}
              onAlign={align}
              onDistribute={distribute}
            />
            <IconBtn label="Flip horizontal (⇧H)" disabled={!selected.length || !!seatSel} onClick={() => flip('horizontal')}>
              <IconFlip />
            </IconBtn>
            <IconBtn label="Flip vertical (⇧V)" disabled={!selected.length || !!seatSel} onClick={() => flip('vertical')}>
              <IconFlip vertical />
            </IconBtn>
          </div>
          <div className="smb-spacer" />
          <div className="smb-toolgroup">
            <ToggleBtn label="Snap to grid" on={snap} onToggle={() => setSnap((v) => !v)}>
              <IconSnap />
            </ToggleBtn>
            <ToggleBtn label="Seat & row labels (')" on={showLabels} onToggle={() => setShowLabels((v) => !v)}>
              <IconLabels />
            </ToggleBtn>
          </div>
          <div className="smb-toolgroup">
            {hasAction('import') && (
              <button className="smb-btn smb-btn--ghost" onClick={() => fileRef.current?.click()}>
                Import
              </button>
            )}
            {hasAction('exportJson') && (
              <button
                className="smb-btn smb-btn--ghost"
                onClick={() => download(`${fileBase}.json`, JSON.stringify(toExportJson(map), null, 2), 'application/json')}
              >
                JSON
              </button>
            )}
            {hasAction('preview') && (
              <button className="smb-btn smb-btn--ghost" title="Preview the SVG rendering" onClick={() => setPreviewOpen(true)}>
                Preview
              </button>
            )}
            {hasAction('exportSvg') && (
              <button
                className="smb-btn smb-btn--ghost"
                title={floors.length > 1 ? `Export “${floors[floorIndex].name}” as SVG` : 'Export as SVG'}
                onClick={() => downloadSvg(floorId, showLabels)}
              >
                SVG
              </button>
            )}
            {onSave && (
              <button className="smb-btn smb-btn--primary" onClick={() => onSave(map, toExportJson(map))}>
                {saveLabel}
              </button>
            )}
          </div>
        </div>
      )}
      <input
        ref={imageRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          const target = imageTarget.current;
          imageTarget.current = null;
          e.target.value = '';
          if (f && target) placeImage(f, target);
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) importJson(f);
          e.target.value = '';
        }}
      />

      <div className="smb-main">
        <div
          className="smb-canvas-wrap"
          onDragOver={(e) => {
            if ([...e.dataTransfer.items].some((i) => i.type.startsWith('image/'))) e.preventDefault();
          }}
          onDrop={(e) => {
            const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'));
            if (!files.length) return;
            e.preventDefault();
            const at = snapP(screenToWorld(e.clientX, e.clientY));
            files.forEach((f, i) => placeImage(f, { at: { x: at.x + i * 20, y: at.y + i * 20 } }));
          }}
        >
          <svg
            ref={svgRef}
            className="smb-canvas"
            style={{ cursor: canvasCursor }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={() => setCursor(null)}
            onDoubleClick={onDoubleClick}
            onContextMenu={(e) => e.preventDefault()}
            fontFamily={fontFamily}
          >
            <defs>
              <pattern id="smb-grid" width={gridSize} height={gridSize} patternUnits="userSpaceOnUse">
                <path d={`M ${gridSize} 0 L 0 0 0 ${gridSize}`} fill="none" stroke="#e2e8f0" strokeWidth={k} />
              </pattern>
              <pattern
                id="smb-grid-major"
                width={gridSize * 10}
                height={gridSize * 10}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${gridSize * 10} 0 L 0 0 0 ${gridSize * 10}`}
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth={k}
                />
              </pattern>
            </defs>
            <g transform={`translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`}>
              {[showGrid ? 'smb-grid' : null, gridEnabled ? 'smb-grid-major' : null].map(
                (id) =>
                  id && (
                    <rect
                      key={id}
                      x={visible.minX}
                      y={visible.minY}
                      width={visible.maxX - visible.minX}
                      height={visible.maxY - visible.minY}
                      fill={`url(#${id})`}
                      pointerEvents="none"
                    />
                  ),
              )}

              {ghostObjects.length > 0 && (
                <g opacity={0.16} pointerEvents="none">
                  {ghostObjects.map((o) => (
                    <ObjectView key={o.id} obj={o} categories={categories}
                  seatTypes={seatTypes} mode="viewer" hideLabels />
                  ))}
                </g>
              )}

              {floorObjects.map((o) => (
                <ObjectView
                  key={o.id}
                  obj={o}
                  categories={categories}
                  seatTypes={seatTypes}
                  mode="editor"
                  hideLabels={!showLabels}
                  selectedSeatKeys={seatSel?.objectId === o.id ? seatKeySet : undefined}
                  dimmed={!!seatSel && seatSel.objectId !== o.id}
                />
              ))}

              {preview && (
                <g opacity={0.55} pointerEvents="none">
                  <ObjectView obj={preview} categories={categories}
                  seatTypes={seatTypes} mode="editor" hideLabels={!showLabels} />
                </g>
              )}

              {polyDraft && (
                <PolygonDraft
                  pts={polyDraft}
                  cursor={cursor && snapP(cursor)}
                  scale={viewport.scale}
                />
              )}

              {highlightBest && !seatSel && (
                <g pointerEvents="none">
                  {best.map((s) => (
                    <g key={`${s.objectId}/${s.key}`}>
                      <circle cx={s.wx} cy={s.wy} r={s.radius + 3} fill="none" stroke="#eab308" strokeWidth={2.5} />
                      {s.rank <= 99 && (
                        <g transform={`translate(${s.wx + s.radius} ${s.wy - s.radius})`}>
                          <circle r={6} fill="#eab308" />
                          <text textAnchor="middle" dominantBaseline="central" fontSize={7} fontWeight={700} fill="#422006">
                            {s.rank}
                          </text>
                        </g>
                      )}
                    </g>
                  ))}
                </g>
              )}

              {(map.bestSeat ?? autoPoint) && floorResolver(map)((map.bestSeat ?? autoPoint)!) === floorId && (
                <BestSeatMarker
                  p={(map.bestSeat ?? autoPoint)!}
                  auto={!map.bestSeat}
                  scale={viewport.scale}
                  interactive={tool === 'select' && !seatSel}
                />
              )}

              {!seatSel &&
                selected.map((o) => (
                  <SelectionOverlay
                    key={o.id}
                    obj={o}
                    scale={viewport.scale}
                    handles={selected.length === 1 && !drag}
                  />
                ))}
              {seatSel &&
                selected.map((o) => <SelectionOverlay key={o.id} obj={o} scale={viewport.scale} handles={false} seatMode />)}

              {marquee && (
                <rect
                  x={marquee.minX}
                  y={marquee.minY}
                  width={marquee.maxX - marquee.minX}
                  height={marquee.maxY - marquee.minY}
                  fill="rgba(79,70,229,0.08)"
                  stroke="#0d6efd"
                  strokeWidth={k}
                  strokeDasharray={`${4 * k} ${3 * k}`}
                  pointerEvents="none"
                />
              )}
            </g>
          </svg>

          {floorObjects.length === 0 && (
            <div className="smb-empty">
              <strong>Start your seat map</strong>
              <span>
                Pick the <b>Row</b> or <b>Section</b> tool and drag on the canvas, or add a <b>Table</b>.
              </span>
              {floors.length > 1 && <span>Paste objects from another floor to keep their positions.</span>}
            </div>
          )}

          {seatLimitHit > 0 ? (
            <div className="smb-banner smb-banner--danger" role="alert">
              Seat limit reached: a map can have up to {maxSeats} seats
            </div>
          ) : (
            seatSel && <div className="smb-banner">Editing seats · press Esc or click “Done” to finish</div>
          )}

          {/* stacked like the building: top floor at the top */}
          {showFloors && (
            <div className="smb-floors" role="tablist" aria-label="Floors" aria-orientation="vertical">
              <button
                className="smb-floor-add"
                title={floors.length >= maxFloors ? `A map can have up to ${maxFloors} floors` : 'Add floor'}
                aria-label="Add floor"
                disabled={floors.length >= maxFloors}
                onClick={addFloor}
              >
                + Floor
              </button>
              {[...floors].reverse().map((f) => (
                <div
                  key={f.id}
                  role="tab"
                  aria-selected={f.id === floorId}
                  className={`smb-floor-tab${f.id === floorId ? ' is-active' : ''}`}
                  title="Click to switch · double-click to rename · PageUp/PageDown"
                  onClick={() => f.id !== floorId && switchFloor(f.id)}
                  onDoubleClick={() => setRenamingFloor(f.id)}
                >
                  {renamingFloor === f.id ? (
                    <input
                      autoFocus
                      defaultValue={f.name}
                      onFocus={(e) => e.target.select()}
                      onBlur={(e) => renameFloor(f.id, e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') renameFloor(f.id, e.currentTarget.value);
                        if (e.key === 'Escape') setRenamingFloor(null);
                      }}
                    />
                  ) : (
                    <span>{f.name}</span>
                  )}
                  <span className="smb-floor-count">{stats.byFloor[f.id] ?? 0}</span>
                </div>
              ))}
            </div>
          )}

          {showZoomControls && (
            <div className="smb-zoom">
              <IconBtn label="Zoom out (⌘−)" onClick={() => zoomBy(0.8)}>
                −
              </IconBtn>
              <button className="smb-zoom-value" title="Reset to 100%" onClick={() => zoomBy(1 / viewport.scale)}>
                {Math.round(viewport.scale * 100)}%
              </button>
              <IconBtn label="Zoom in (⌘+)" onClick={() => zoomBy(1.25)}>
                +
              </IconBtn>
              <IconBtn label="Fit to content (⇧1)" onClick={() => fitBounds(mapBounds(floorObjects))}>
                <IconFit />
              </IconBtn>
            </div>
          )}
        </div>

        {showPanel && (
          <aside className="smb-panel">
            <PropertiesPanel
              map={map}
              stats={stats}
              selected={selected}
              seatSelection={seatSel}
              focusText={focusText}
              onUpdate={updateObject}
              onUpdateMany={updateMany}
              onUpdateOverrides={updateOverrides}
              onSetMap={setMap}
              onEnterSeatMode={(id) => enterSeatMode(id)}
              onExitSeatMode={() => setSeatSel(null)}
              onDelete={deleteSelected}
              onDuplicate={duplicate}
              onAlign={align}
              ranked={ranked}
              bestCount={bestCount}
              onBestCount={setBestCount}
              bestCategory={bestCategory}
              onBestCategory={setBestCategory}
              highlightBest={highlightBest}
              onHighlightBest={setHighlightBest}
              onPickBestSeat={() => {
                setSeatSel(null);
                setTool('bestSeat');
              }}
              onClearBestSeat={() => setMap((m) => ({ ...m, bestSeat: null }))}
              onPickIcon={(id) => {
                const o = map.objects.find((ob) => ob.id === id);
                setIconPicker({ replace: id, current: o?.type === 'icon' ? o.name : '' });
              }}
              onPickSeatTypeIcon={(typeId) =>
                setIconPicker({ seatType: typeId, current: getSeatTypes(map).find((t) => t.id === typeId)?.icon?.name ?? '' })
              }
              onReplaceImage={(id) => {
                imageTarget.current = { replace: id };
                imageRef.current?.click();
              }}
              onFocusSeat={(objectId, key) => enterSeatMode(objectId, [key])}
              activeFloorId={floorId}
              ghostBelow={ghostBelow}
              onGhostBelow={setGhostBelow}
              onDeleteFloor={deleteFloor}
              sections={panelSections}
            />
          </aside>
        )}
      </div>

      {previewOpen && (
        <PreviewDialog
          map={map}
          floorId={floorId}
          showLabels={showLabels}
          onDownload={downloadSvg}
          fontFamily={fontFamily}
          onClose={() => {
            setPreviewOpen(false);
            rootRef.current?.focus({ preventScroll: true });
          }}
        />
      )}

      {iconPicker && (
        <IconPicker
          current={'current' in iconPicker ? iconPicker.current : undefined}
          onPick={pickIcon}
          loadIcons={loadIcons}
          onClose={() => {
            setIconPicker(null);
            rootRef.current?.focus({ preventScroll: true });
          }}
        />
      )}

      {showStatusBar && (
        <div className="smb-status">
          <span>{HINTS[tool]}</span>
          <span className="smb-spacer" />
          {stats.duplicateIds.length > 0 && (
            <span className="smb-status-warn">⚠ {stats.duplicateIds.length} duplicate seat ids</span>
          )}
          <span
            className={stats.seats >= maxSeats ? 'smb-status-warn' : undefined}
            title={`A map can have up to ${maxSeats} seats`}
          >
            {stats.seats} / {maxSeats} seats{stats.gaCapacity ? ` + ${stats.gaCapacity} GA` : ''}
          </span>
          {autosaveKey && <AutosaveIndicator status={autosave} />}
          {cursor && (
            <span className="smb-mono">
              {Math.round(cursor.x)}, {Math.round(cursor.y)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** Status bar note: "Saving…", "Saved 2:41 PM" or why the map could not be saved. */
function AutosaveIndicator({ status }: { status: AutosaveStatus }) {
  switch (status.state) {
    case 'idle':
      return <span>Autosave on</span>;
    case 'pending':
      return <span>Saving…</span>;
    case 'saved':
      return (
        <span title={new Date(status.at).toLocaleString()}>
          ✓ Saved {new Date(status.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
        </span>
      );
    case 'error':
      return <span className="smb-status-warn">⚠ {status.message}</span>;
  }
}
