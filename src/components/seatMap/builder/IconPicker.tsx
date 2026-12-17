/**
 * Searchable icon picker dialog. The icon set is loaded on demand (Lucide, from
 * lucide-react, unless the builder is given another loader), and the chosen
 * icon's drawing data is copied into the map, so rendering a map never needs
 * the icon library.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { IconShapes } from '../render/primitives';
import type { IconNode } from '../types';

/** Shown first: icons that are useful on venue maps. Missing names are skipped. */
const VENUE_ICONS = [
  'Accessibility', 'Toilet', 'Baby', 'Bath', 'DoorOpen', 'DoorClosed', 'LogIn', 'LogOut',
  'Info', 'CircleHelp', 'Ticket', 'Coffee', 'Beer', 'Wine', 'Martini', 'CupSoda', 'GlassWater',
  'Utensils', 'UtensilsCrossed', 'Pizza', 'Popcorn', 'ShoppingBag', 'Shirt', 'Music', 'Mic',
  'Speaker', 'Drama', 'Theater', 'Camera', 'CameraOff', 'Cigarette', 'CigaretteOff', 'Cross',
  'Hospital', 'Siren', 'FireExtinguisher', 'TriangleAlert', 'Ban', 'ArrowUpDown', 'ArrowUp',
  'ArrowRight', 'ArrowDown', 'ArrowLeft', 'MapPin', 'Flag', 'Star', 'Heart', 'Wifi', 'Phone',
  'CircleParking', 'Car', 'Bus', 'TrainFront', 'Bike', 'Lock', 'ShieldCheck', 'Users', 'User',
  'Ear', 'Eye', 'HandHeart', 'Dog', 'Luggage', 'Umbrella',
];

/** Cap on rendered results so typing a single letter stays fast. */
const MAX_RESULTS = 300;

/** Where the picker gets its icons: a name → drawing map, loaded on demand. */
export type IconLoader = () => Promise<Record<string, IconNode>>;

/** A lucide-react icon component: its `render` returns an element carrying the icon's drawing. */
interface LucideComponent {
  render?: (props: object, ref: null) => { props?: { iconNode?: IconNode } } | null;
}

/**
 * Loads the full Lucide set from lucide-react on demand, as its own bundle
 * chunk, and reads each icon's drawing data off its component.
 */
export const loadLucideIcons: IconLoader = async () => {
  const { icons } = await import('lucide-react');
  const out: Record<string, IconNode> = {};
  for (const [name, component] of Object.entries(icons as unknown as Record<string, LucideComponent>)) {
    const node = component.render?.({}, null)?.props?.iconNode;
    if (node) out[name] = node;
  }
  return out;
};

/** Loaded icon sets, one per loader. */
const cache = new WeakMap<IconLoader, Record<string, IconNode>>();

/** "ArrowBigUp" → "arrow big up", for searching by word. */
const words = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();

export interface IconPickerProps {
  /** Currently selected icon name, highlighted in the grid. */
  current?: string;
  onPick: (name: string, node: IconNode) => void;
  onClose: () => void;
  /** Icon set to offer. Default: Lucide. Pass a stable function so the set is loaded once. */
  loadIcons?: IconLoader;
}

/** Modal dialog: search the Lucide set and pick an icon. Esc or a click outside closes it. */
export function IconPicker({ current, onPick, onClose, loadIcons = loadLucideIcons }: IconPickerProps) {
  const [icons, setIcons] = useState<Record<string, IconNode> | null>(() => cache.get(loadIcons) ?? null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    if (!icons)
      loadIcons()
        .then((set) => {
          cache.set(loadIcons, set);
          setIcons(set);
        })
        .catch((e: Error) => setError(e.message));
  }, [icons, loadIcons]);

  const names = useMemo(() => (icons ? Object.keys(icons) : []), [icons]);
  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!icons) return [];
    if (!q) return [];
    const terms = q.split(/\s+/);
    const hit = names.filter((n) => {
      const w = words(n);
      return terms.every((t) => w.includes(t) || n.toLowerCase().includes(t));
    });
    // names that start with the query first
    return hit.sort((a, b) => Number(!words(a).startsWith(q)) - Number(!words(b).startsWith(q)));
  }, [icons, names, q]);
  const venue = useMemo(() => (icons ? VENUE_ICONS.filter((n) => icons[n]) : []), [icons]);

  const pick = (name: string) => icons && onPick(name, icons[name]);

  const grid = (list: string[]) => (
    <div className="smb-icon-grid">
      {list.map((n) => (
        <button
          key={n}
          className={n === current ? 'is-current' : undefined}
          title={words(n)}
          onClick={() => pick(n)}
        >
          <svg
            viewBox="0 0 24 24"
            width={22}
            height={22}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <IconShapes node={icons![n]} />
          </svg>
          <span>{words(n)}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="smb-modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="smb-modal smb-icon-picker"
        role="dialog"
        aria-label="Choose an icon"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') onClose();
          if (e.key === 'Enter' && matches[0]) pick(matches[0]);
        }}
      >
        <header>
          <h3>Choose an icon</h3>
          <button className="smb-icon-btn" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <input
          ref={inputRef}
          className="smb-icon-search"
          type="search"
          placeholder={icons ? `Search ${names.length} icons…` : 'Loading icons…'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="smb-icon-results">
          {error && <p className="smb-warning">Could not load icons: {error}</p>}
          {!icons && !error && <p className="smb-hint">Loading icons…</p>}
          {icons && !q && (
            <>
              <h4>Venue</h4>
              {grid(venue)}
              <h4>All icons</h4>
              {grid(names.slice(0, MAX_RESULTS))}
              <p className="smb-hint">Search to see all {names.length} icons.</p>
            </>
          )}
          {icons && q && (
            <>
              {matches.length === 0 && <p className="smb-hint">No icons match “{query}”.</p>}
              {grid(matches.slice(0, MAX_RESULTS))}
              {matches.length > MAX_RESULTS && (
                <p className="smb-hint">
                  Showing {MAX_RESULTS} of {matches.length}. Refine the search to see more.
                </p>
              )}
            </>
          )}
        </div>
        <footer>
          Icons from{' '}
          <a href="https://lucide.dev" target="_blank" rel="noreferrer">
            Lucide
          </a>{' '}
          (ISC license)
        </footer>
      </div>
    </div>
  );
}
