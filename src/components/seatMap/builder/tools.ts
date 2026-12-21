/** The builder's tools, their keyboard shortcuts and the hint shown in the status bar. */
export type Tool =
  | 'select'
  | 'hand'
  | 'row'
  | 'section'
  | 'table'
  | 'polygon'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'text'
  | 'image'
  | 'icon'
  | 'bestSeat';

/** Single-key shortcuts for the tools. */
export const TOOL_KEYS: Record<string, Tool> = {
  v: 'select',
  h: 'hand',
  r: 'row',
  s: 'section',
  t: 'table',
  p: 'polygon',
  b: 'rect',
  e: 'ellipse',
  x: 'text',
  f: 'bestSeat',
  l: 'line',
  i: 'image',
  o: 'icon',
};

/** Status bar help text for each tool. */
export const HINTS: Record<Tool, string> = {
  select: 'Click to select · drag to move · shift-click to multi-select · double-click a block to edit seats',
  hand: 'Drag to pan the canvas',
  row: 'Drag to draw a row of seats (hold shift to snap the angle) · click for a 10-seat row',
  section: 'Drag a rectangle to fill it with rows of seats · click for a 5×10 section',
  table: 'Click to place a table',
  polygon:
    'Click to add corners · click the first corner, double-click or press Enter to close · ⌫ removes the last corner · shift snaps the angle',
  rect: 'Drag to draw a rectangle (stage, bar, GA area…)',
  ellipse: 'Drag to draw an ellipse',
  text: 'Click to place a text label',
  line: 'Drag to draw a line (hold shift to snap the angle) · add arrows in the panel',
  image: 'Click where the image should go, then choose a file · or drop an image file on the canvas',
  icon: 'Click where the icon should go, then pick one from the Lucide set',
  bestSeat: 'Best seat: click where the action is (stage, screen…). Seats are ranked best-first by distance to it.',
};
