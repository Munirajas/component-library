/** Toolbar buttons and the align / distribute menu. */
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { Align, Distribute } from '../model/transform';
import { IconAlign, IconDistribute } from './icons';
import type { Tool } from './tools';

/** Toolbar button for an on/off setting (snap, labels). */
export function ToggleBtn({
  label,
  on,
  onToggle,
  children,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button
      className={`smb-tool smb-toggle${on ? ' is-active' : ''}`}
      title={`${label}: ${on ? 'on' : 'off'}`}
      aria-label={label}
      aria-pressed={on}
      onClick={onToggle}
    >
      {children}
    </button>
  );
}

/** Entries of the align menu, in display order. */
export const ALIGN_ITEMS: [Align, string][] = [
  ['left', 'Align left'],
  ['hcenter', 'Align center'],
  ['right', 'Align right'],
  ['top', 'Align top'],
  ['vcenter', 'Align middle'],
  ['bottom', 'Align bottom'],
];

/** Toolbar drop-down with align and distribute actions; closes on any outside click. */
export function AlignMenu({
  canAlign,
  canDistribute,
  onAlign,
  onDistribute,
}: {
  canAlign: boolean;
  canDistribute: boolean;
  onAlign: (a: Align) => void;
  onDistribute: (d: Distribute) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const run = (f: () => void) => () => {
    f();
    setOpen(false);
  };
  return (
    <div className="smb-menu-wrap" ref={ref}>
      <button
        className={`smb-tool smb-tool--menu${open ? ' is-active' : ''}`}
        title="Align & distribute (select 2+ objects)"
        aria-label="Align and distribute"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!canAlign}
        onClick={() => setOpen((v) => !v)}
      >
        <IconAlign kind="left" />
        <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor">
          <path d="M1 2.5h6L4 6z" />
        </svg>
      </button>
      {open && (
        <div className="smb-menu" role="menu">
          {ALIGN_ITEMS.map(([a, label]) => (
            <button key={a} role="menuitem" onClick={run(() => onAlign(a))}>
              <IconAlign kind={a} />
              {label}
            </button>
          ))}
          <hr />
          <button role="menuitem" disabled={!canDistribute} onClick={run(() => onDistribute('horizontal'))}>
            <IconDistribute />
            Distribute horizontally
          </button>
          <button role="menuitem" disabled={!canDistribute} onClick={run(() => onDistribute('vertical'))}>
            <IconDistribute vertical />
            Distribute vertically
          </button>
          {!canDistribute && <p>Select 3 or more objects to distribute.</p>}
        </div>
      )}
    </div>
  );
}

/** Toolbar button that activates a drawing / selection tool. */
export function ToolBtn({ tool, cur, set, label, icon }: { tool: Tool; cur: Tool; set: (t: Tool) => void; label: string; icon: ReactNode }) {
  return (
    <button
      className={`smb-tool${cur === tool ? ' is-active' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={cur === tool}
      onClick={() => set(tool)}
    >
      {icon}
    </button>
  );
}

/** Toolbar button for a one-off action (undo, duplicate, zoom …). */
export function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button className="smb-tool" title={label} aria-label={label} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
