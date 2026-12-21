/**
 * Price helpers: price formatting, category labels with their price range, and
 * migration of maps saved by older versions (single-price `pricing` tiers, or
 * categories with the price kept in the label).
 */
import type { Category, SeatMap } from '../types';

/** Currency used when a map has none. */
export const DEFAULT_CURRENCY = 'USD';

/** The map's currency code, or DEFAULT_CURRENCY. */
export function getCurrency(map: Pick<SeatMap, 'currency'>): string {
  return map.currency || DEFAULT_CURRENCY;
}

/** Formats a price like "$89" or "€89.50"; empty string when there is no price. */
export function formatPrice(price: number | undefined | null, currency = DEFAULT_CURRENCY): string {
  if (price == null || !Number.isFinite(price)) return '';
  const opts: Intl.NumberFormatOptions = { style: 'currency', currency, minimumFractionDigits: Number.isInteger(price) ? 0 : 2 };
  try {
    return new Intl.NumberFormat(undefined, opts).format(price);
  } catch {
    // unknown currency code
    return `${price} ${currency}`;
  }
}

/** The amounts set on a category, lowest first. */
function amounts(c: Category): number[] {
  return c.prices.map((p) => p.amount).filter((a): a is number => a != null && Number.isFinite(a)).sort((a, b) => a - b);
}

/** "$85" for one price, "$75–$85" for several, empty string when no amount is set. */
export function priceRange(c: Category, currency = DEFAULT_CURRENCY): string {
  const a = amounts(c);
  if (!a.length) return '';
  const lo = formatPrice(a[0], currency);
  const hi = formatPrice(a[a.length - 1], currency);
  return lo === hi ? lo : `${lo}–${hi}`;
}

/** "Front Orchestra · $75–$85" (label and price range), or just the label when no amount is set. */
export function categoryLabel(c: Category, currency = DEFAULT_CURRENCY): string {
  const range = priceRange(c, currency);
  return range ? `${c.label} · ${range}` : c.label;
}

const SYMBOLS: Record<string, string> = { $: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY' };

/**
 * Splits a trailing price off a label: "Balcony · $59" → { label: "Balcony", price: 59, currency: "USD" }.
 * Accepts the separators · - – — | : and needs a currency symbol ($ € £ ¥) before or after the
 * number, so names like "Level - 2" are left alone. Returns null when there is no price.
 */
export function splitPriceFromLabel(label: string): { label: string; price: number; currency: string } | null {
  const m = /^(.*?)\s*[·\-–—|:]\s*(?:([$€£¥])\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*([$€£¥]))\s*$/.exec(label);
  if (!m || !m[1].trim()) return null;
  return { label: m[1].trim(), price: Number((m[3] ?? m[4]).replace(',', '.')), currency: SYMBOLS[m[2] ?? m[5]] };
}

type Legacy = Record<string, unknown>;

/** Label given to the single price of a category migrated from an older map. */
const MIGRATED_PRICE_LABEL = 'Regular';

/** Renames `pricingId` (the previous name) to `categoryId` on an object or override. */
function renameId<T extends Legacy>(o: T): T {
  if (!('pricingId' in o)) return o;
  const { pricingId, ...rest } = o;
  return (rest.categoryId === undefined ? { ...rest, categoryId: pricingId } : rest) as unknown as T;
}

/**
 * Brings a map saved by an older version up to date:
 * - `pricing` tiers with one `price` (and `pricingId` on objects and per-seat overrides)
 *   become `categories` with a `prices` list (and `categoryId`);
 * - the oldest `categories`, with the price written in the label ("Balcony · $59"),
 *   get that price moved into their `prices` list;
 * - `focalPoint` becomes `bestSeat`.
 * Maps that are already current are returned unchanged.
 */
export function migrateMap(input: SeatMap): SeatMap {
  return migrateCategories(migrateBestSeat(input));
}

/** `focalPoint` (the previous name) → `bestSeat`; drops the old export's derived `bestOrderFocalPoint`. */
function migrateBestSeat(input: SeatMap): SeatMap {
  const raw = input as unknown as Legacy;
  if (!('focalPoint' in raw) && !('bestOrderFocalPoint' in raw)) return input;
  const { focalPoint, bestOrderFocalPoint: _derived, ...rest } = raw;
  if (focalPoint === undefined) return rest as unknown as SeatMap;
  return (rest.bestSeat === undefined ? { ...rest, bestSeat: focalPoint } : rest) as unknown as SeatMap;
}

function migrateCategories(input: SeatMap): SeatMap {
  const raw = input as unknown as Legacy;
  const fromPricing = Array.isArray(raw.pricing) && !Array.isArray(raw.categories);
  const list = (fromPricing ? raw.pricing : raw.categories) as Legacy[] | undefined;
  if (!Array.isArray(list)) return input;
  if (!fromPricing && list.every((c) => Array.isArray(c.prices))) return input;

  const { pricing: _old, ...rest } = raw;
  let currency = rest.currency as string | undefined;
  const categories = list.map((c): Category => {
    if (Array.isArray(c.prices)) return c as unknown as Category;
    const { price, ...base } = c as Legacy & { id: string; label: string; color: string; price?: number };
    let label = base.label;
    let amount = typeof price === 'number' ? price : undefined;
    if (amount === undefined && !fromPricing) {
      const split = splitPriceFromLabel(label);
      if (split) {
        currency ??= split.currency;
        label = split.label;
        amount = split.price;
      }
    }
    const prices = amount === undefined ? [] : [{ id: `${base.id}-price`, label: MIGRATED_PRICE_LABEL, amount }];
    return { ...base, label, prices };
  });
  const objects = ((rest.objects as Legacy[]) ?? []).map((o) => {
    const next = renameId(o);
    const ov = next.overrides as Record<string, Legacy> | undefined;
    return ov ? { ...next, overrides: Object.fromEntries(Object.entries(ov).map(([k, v]) => [k, renameId(v)])) } : next;
  });
  return { ...(rest as unknown as SeatMap), categories, objects: objects as unknown as SeatMap['objects'], ...(currency ? { currency } : {}) };
}
