/** Form controls used by the panels: labelled number, text, select, color, checkbox and category inputs. */
import { type ReactNode, useEffect, useState } from 'react';
import { categoryLabel } from '../../model/pricing';
import type { Category } from '../../types';

/** A label above its control. */
export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`smb-field${wide ? ' smb-field--wide' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

/**
 * Number input that keeps the typed text while editing (so "1." or "-" can be typed)
 * and only reports valid, clamped numbers.
 */
export function NumberField({
  label,
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  wide,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  wide?: boolean;
}) {
  const fmt = (v: number) => String(Math.round(v * 100) / 100);
  const [draft, setDraft] = useState(fmt(value));
  useEffect(() => setDraft(fmt(value)), [value]);
  return (
    <Field label={label} wide={wide}>
      <input
        type="number"
        value={draft}
        step={step}
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = parseFloat(e.target.value);
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
        onBlur={() => setDraft(fmt(value))}
      />
    </Field>
  );
}

export function TextField({
  label,
  value,
  onChange,
  wide,
  autoFocus,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  wide?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  return (
    <Field label={label} wide={wide}>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

/** Drop-down over a fixed set of string values. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  wide,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  wide?: boolean;
}) {
  return (
    <Field label={label} wide={wide}>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** Color picker with the hex value next to it. */
export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <div className="smb-color">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
        <code>{value}</code>
      </div>
    </Field>
  );
}

/** A color that can be switched off (null). */
export function OptionalColorField({
  label,
  value,
  onChange,
  fallback,
  mixed,
}: {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  /** Color used when switching on. */
  fallback: string;
  mixed?: boolean;
}) {
  return (
    <div className="smb-field">
      <span>{label}</span>
      <div className="smb-color">
        <input
          type="checkbox"
          checked={!!value}
          ref={(el) => {
            if (el) el.indeterminate = !!mixed;
          }}
          onChange={(e) => onChange(e.target.checked ? (value ?? fallback) : null)}
          aria-label={`${label} on`}
        />
        {value ? (
          <>
            <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
            <code>{value}</code>
          </>
        ) : (
          <span className="smb-muted">{mixed ? 'Mixed' : 'None'}</span>
        )}
      </div>
    </div>
  );
}

/** Checkbox with a label; `indeterminate` shows a mixed state for multi-selections. */
export function CheckField({
  label,
  checked,
  onChange,
  indeterminate,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  indeterminate?: boolean;
}) {
  return (
    <label className="smb-check">
      <input
        type="checkbox"
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = !!indeterminate;
        }}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

/** Category drop-down with a color swatch; can show "Mixed" for multi-selections. */
export function CategoryField({
  label = 'Category',
  value,
  categories,
  onChange,
  emptyLabel = 'None',
  mixed,
  currency,
}: {
  label?: string;
  value: string | undefined;
  categories: Category[];
  /** Currency used to show each category's price range (SeatMap.currency). */
  currency?: string;
  onChange: (v: string | undefined) => void;
  emptyLabel?: string;
  mixed?: boolean;
}) {
  const current = categories.find((c) => c.id === value);
  return (
    <Field label={label} wide>
      <div className="smb-category-select">
        <span className="smb-swatch" style={{ background: current?.color ?? 'transparent' }} />
        <select value={mixed ? '__mixed' : (value ?? '')} onChange={(e) => onChange(e.target.value || undefined)}>
          {mixed && (
            <option value="__mixed" disabled>
              Mixed
            </option>
          )}
          <option value="">{emptyLabel}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {categoryLabel(c, currency)}
            </option>
          ))}
        </select>
      </div>
    </Field>
  );
}
