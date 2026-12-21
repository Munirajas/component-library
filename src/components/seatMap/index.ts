/**
 * Public API of the seat map library.
 *
 * Folder layout:
 * - `types.ts`    the JSON data model (SeatMap and its objects)
 * - `model/`      pure functions over that model: factories, seat layout,
 *                 bounds, floors, seat queries / best-seat ranking, transforms
 * - `render/`     React components that draw a map as SVG (shared by all views)
 * - `hooks/`      undo/redo history and SVG pan & zoom
 * - `builder/`    the interactive designer (canvas, toolbar, properties panel)
 * - `viewer/`     the read-only seat picker for booking
 * - `styles/`     the stylesheet for builder and viewer, and the theme variables
 */
export {
  ALL_ACTIONS,
  ALL_TOOLS,
  SeatMapBuilder,
  type SeatMapBuilderAction,
  type SeatMapBuilderProps,
} from './builder/SeatMapBuilder';
export { HINTS, TOOL_KEYS, type Tool } from './builder/tools';
export type { MapPanelSection, SeatSelection } from './builder/panel/PropertiesPanel';
export { IconPicker, loadLucideIcons, type IconLoader, type IconPickerProps } from './builder/IconPicker';
export {
  DEFAULT_VIEWER_TEXT,
  SeatMapViewer,
  type SeatMapViewerProps,
  type SeatMapViewerText,
} from './viewer/SeatMapViewer';
export { SeatMapSvg, exportSvgString, type SeatMapSvgProps } from './render/SeatMapSvg';
export { DEFAULT_FONT_FAMILY } from './render/primitives';
export { themeStyle, type SeatMapTheme } from './styles/theme';
export type { PanZoomOptions, Viewport } from './hooks/usePanZoom';
export {
  createEmptyMap,
  createBlock,
  createTable,
  createShape,
  createPolygon,
  polygonFromWorld,
  createText,
  DEFAULT_CATEGORIES,
} from './model/defaults';
export { createSampleMap } from './model/sampleMap';
export { DEFAULT_SEAT_TYPES, STANDARD_SEAT_TYPE, WHEELCHAIR_SEAT_TYPE, getSeatTypes } from './model/seatTypes';
export { DEFAULT_SECTION_STYLE, sectionStyle } from './model/style';
export { layoutSeats, isSeatObject } from './model/layout';
export { mapBounds } from './model/bounds';
export { getFloors, objectsOnFloor, DEFAULT_FLOOR, MAX_FLOORS } from './model/floors';
export {
  getAllSeats,
  countSeats,
  MAX_SEATS,
  getMapStats,
  getBestSeats,
  rankSeats,
  autoBestSeat,
  effectiveBestSeat,
  type MapStats,
  type RankOptions,
} from './model/seats';
export { toExportJson, fromExportJson } from './model/exportJson';
export { readAutosave, writeAutosave, clearAutosave, type AutosaveStatus } from './hooks/useAutosave';
export { DEFAULT_CURRENCY, formatPrice, getCurrency, migrateMap, categoryLabel, priceRange, splitPriceFromLabel } from './model/pricing';
export {
  alignObjects,
  distributeObjects,
  flipObjects,
  type Align,
  type Distribute,
  type FlipAxis,
} from './model/transform';
export type * from './types';
