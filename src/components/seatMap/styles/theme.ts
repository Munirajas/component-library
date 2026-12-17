/**
 * Theme overrides for the builder and viewer. Colors, radii and shadows of
 * the stylesheet are `--smb-*` custom properties on the root element; a theme
 * sets them inline, so a host app can match its palette without a stylesheet.
 */
import type { CSSProperties } from 'react';

export interface SeatMapTheme {
  /** Buttons, active tools and selection handles. */
  accent?: string;
  accentHover?: string;
  /** Tint behind active toggles and hovered rows. */
  accentSoft?: string;
  focusBorder?: string;
  /** Full box-shadow value drawn around focused controls. */
  focusRing?: string;
  /** Ghost buttons and secondary text. */
  secondary?: string;
  border?: string;
  text?: string;
  muted?: string;
  /** Panel and toolbar background. */
  background?: string;
  /** Toolbar, status bar and section header background. */
  tertiaryBackground?: string;
  /** Canvas background behind the map. */
  canvas?: string;
  danger?: string;
  radiusSm?: string;
  radius?: string;
  radiusLg?: string;
  shadowSm?: string;
  shadow?: string;
  /** Font of the controls (the map's own font is the `fontFamily` prop). */
  fontFamily?: string;
  fontSize?: string;
}

const VARIABLES: Record<Exclude<keyof SeatMapTheme, 'fontFamily' | 'fontSize'>, string> = {
  accent: '--smb-accent',
  accentHover: '--smb-accent-hover',
  accentSoft: '--smb-accent-soft',
  focusBorder: '--smb-focus-border',
  focusRing: '--smb-focus-ring',
  secondary: '--smb-secondary',
  border: '--smb-border',
  text: '--smb-text',
  muted: '--smb-muted',
  background: '--smb-bg',
  tertiaryBackground: '--smb-tertiary-bg',
  canvas: '--smb-canvas',
  danger: '--smb-danger',
  radiusSm: '--smb-radius-sm',
  radius: '--smb-radius',
  radiusLg: '--smb-radius-lg',
  shadowSm: '--smb-shadow-sm',
  shadow: '--smb-shadow',
};

/** Inline style that applies a theme to the builder's or viewer's root element. */
export function themeStyle(theme: SeatMapTheme | undefined): CSSProperties {
  const style: Record<string, string> = {};
  if (!theme) return style;
  for (const [key, value] of Object.entries(theme) as [keyof SeatMapTheme, string | undefined][]) {
    if (value == null) continue;
    if (key === 'fontFamily' || key === 'fontSize') style[key] = value;
    else style[VARIABLES[key]] = value;
  }
  return style;
}
