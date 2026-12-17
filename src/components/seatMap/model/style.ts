/**
 * Section styling (background, border, padding, margin) for seat sections.
 * Styles are optional on stored objects; `sectionStyle` fills in the defaults.
 */
import type { SectionStyle } from '../types';

/** Style used for anything a section does not set: no box, 10px padding, no margin. */
export const DEFAULT_SECTION_STYLE: Required<SectionStyle> = {
  fill: null,
  stroke: null,
  strokeWidth: 1,
  cornerRadius: 8,
  padding: 10,
  margin: 0,
  width: 0,
  height: 0,
};

/** The style of a seat section with defaults filled in. */
export function sectionStyle(o: { style?: SectionStyle }): Required<SectionStyle> {
  const s = { ...DEFAULT_SECTION_STYLE };
  if (o.style) for (const [k, v] of Object.entries(o.style)) if (v !== undefined) (s as Record<string, unknown>)[k] = v;
  return s;
}

