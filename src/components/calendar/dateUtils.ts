import type { EventInput } from '@fullcalendar/react';
import {
  DEFAULT_CALENDAR_COLOR_THEME,
  DEFAULT_EVENT_LABELS,
  type CalendarColorTheme,
  type CalendarEvent,
  type CalendarEventLabelConfig,
  type CalendarEventLabels,
} from './interfaces';

const ISO_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?(?:Z|[+-]\d{2}:?\d{2})?$/i;

export function toWallClockValue(value: unknown): string | undefined {
  if (value == null || value === '') return undefined;
  if (typeof value !== 'string') return undefined;

  const match = value.trim().match(ISO_DATE_TIME);
  if (!match) return value;

  const [, year, month, day, hour, minute, second] = match;
  if (hour == null) return `${year}-${month}-${day}`;
  return `${year}-${month}-${day}T${hour}:${minute}:${second ?? '00'}`;
}

export function resolveLabelConfig(
  event: CalendarEvent,
  eventLabels?: CalendarEventLabels,
): CalendarEventLabelConfig | undefined {
  const labels = { ...DEFAULT_EVENT_LABELS, ...normalizeLabelMap(eventLabels) };
  const key = event.label || event.type || event.status || 'default';
  return labels[key] ?? labels.default;
}

function normalizeLabelMap(
  eventLabels?: CalendarEventLabels,
): Record<string, CalendarEventLabelConfig> {
  if (!eventLabels) return {};
  if (Array.isArray(eventLabels)) {
    return Object.fromEntries(eventLabels.map((label) => [label.key, label]));
  }
  return Object.entries(eventLabels).reduce<Record<string, CalendarEventLabelConfig>>(
    (acc, [key, value]) => {
      if (typeof value === 'string') {
        acc[key] = { key, name: key, color: value, textColor: '#ffffff' };
      } else {
        acc[key] = value;
      }
      return acc;
    },
    {},
  );
}

export function resolveEventColors(
  event: CalendarEvent,
  eventLabels?: CalendarEventLabels,
  colorMap?: Record<string, string>,
): { color: string; contrastColor: string } {
  const mapped =
    (event.type && colorMap?.[event.type]) ||
    (event.status && colorMap?.[event.status]) ||
    (event.label && colorMap?.[event.label]);
  const label = resolveLabelConfig(event, eventLabels);
  const color =
    event.color ||
    event.backgroundColor ||
    event.borderColor ||
    mapped ||
    label?.color ||
    DEFAULT_CALENDAR_COLOR_THEME.event;
  const contrastColor =
    event.contrastColor ||
    event.textColor ||
    label?.textColor ||
    DEFAULT_CALENDAR_COLOR_THEME.eventText;
  return { color, contrastColor };
}

export function normalizeCalendarEvent(
  event: CalendarEvent,
  eventLabels?: CalendarEventLabels,
  colorMap?: Record<string, string>,
): EventInput {
  const colors = resolveEventColors(event, eventLabels, colorMap);
  const start = toWallClockValue(event.start) ?? event.start;
  const end = toWallClockValue(event.end);

  return {
    ...event,
    id: event.id,
    title: event.title,
    start,
    end,
    allDay: event.allDay,
    className: event.className,
    display: event.display,
    editable: event.editable,
    ...(event.url ? { url: event.url } : {}),
    color: colors.color,
    contrastColor: colors.contrastColor,
    extendedProps: {
      description: event.description,
      location: event.location,
      recurring: event.recurring,
      type: event.type,
      status: event.status,
      label: event.label,
      originalStart: event.start,
      originalEnd: event.end,
      ...event.extendedProps,
    },
  };
}

export function eventMatchesSearch(event: EventInput, query: string): boolean {
  const term = query.trim().toLowerCase();
  if (!term) return true;

  const extras = (event.extendedProps ?? {}) as Record<string, unknown>;
  const allDay = Boolean(event.allDay);
  const recurring = Boolean(extras.recurring);
  const haystack = [
    event.title,
    extras.description,
    extras.location,
    extras.type,
    extras.status,
    extras.label,
    extras.originalStart,
    extras.originalEnd,
    event.start,
    event.end,
    allDay ? 'all day allday' : '',
    recurring ? 'recurring repeat' : '',
  ]
    .filter((value) => value != null)
    .map((value) => String(value).toLowerCase())
    .join(' ');

  return haystack.includes(term);
}

export function eventOverlapsRange(
  event: EventInput,
  rangeStart: Date,
  rangeEnd: Date,
): boolean {
  const start = parseWallClockDate(event.start);
  const end = parseWallClockDate(event.end) ?? start;
  if (!start) return true;
  const eventEnd = end && end > start ? end : new Date(start.getTime() + 1);
  return start < rangeEnd && eventEnd > rangeStart;
}

export function parseWallClockDate(value: unknown): Date | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const wall = toWallClockValue(value);
  if (!wall) return null;
  const normalized = wall.includes('T') ? wall : `${wall}T00:00:00`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatMonthEventTime(
  value: Date | null | undefined,
  allDay = false,
): string {
  if (!value || allDay || Number.isNaN(value.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(value);
}

export function formatCalendarDateTime(value: unknown, allDay = false): string {
  const date = parseWallClockDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(allDay ? {} : { hour: 'numeric', minute: '2-digit' }),
  }).format(date);
}

export function formatCalendarDuration(start: unknown, end: unknown): string | null {
  const startDate = parseWallClockDate(start);
  const endDate = parseWallClockDate(end);
  if (!startDate || !endDate) return null;
  const minutes = Math.round((endDate.getTime() - startDate.getTime()) / 60000);
  if (minutes <= 0) return null;
  const days = Math.floor(minutes / (60 * 24));
  const hours = Math.floor((minutes % (60 * 24)) / 60);
  const mins = minutes % 60;
  const parts = [
    days ? `${days}d` : '',
    hours ? `${hours}h` : '',
    mins ? `${mins}m` : '',
  ].filter(Boolean);
  return parts.join(' ') || null;
}

export interface CalendarTooltipRow {
  label: string;
  value: string;
}

export function calendarEventTooltipRows(input: {
  title: string;
  start: unknown;
  end?: unknown;
  allDay?: boolean;
  status?: unknown;
  type?: unknown;
}): CalendarTooltipRow[] {
  const rows: CalendarTooltipRow[] = [
    { label: 'Title', value: input.title || '—' },
    { label: 'Start', value: formatCalendarDateTime(input.start, input.allDay) },
    { label: 'End', value: formatCalendarDateTime(input.end, input.allDay) },
  ];
  const duration = formatCalendarDuration(input.start, input.end);
  if (duration) rows.push({ label: 'Duration', value: duration });
  const status = textValue(input.status);
  const type = textValue(input.type);
  if (status) rows.push({ label: 'Status', value: status });
  if (type && type !== status) rows.push({ label: 'Type', value: type });
  return rows;
}

function textValue(value: unknown): string {
  if (value == null) return '';
  const text = String(value).trim();
  return text.toLowerCase() === 'null' ? '' : text;
}

export function mergeColorTheme(
  theme?: CalendarColorTheme,
): Required<CalendarColorTheme> {
  return { ...DEFAULT_CALENDAR_COLOR_THEME, ...theme };
}

export function getResolvedLabels(
  eventLabels?: CalendarEventLabels,
): CalendarEventLabelConfig[] {
  if (Array.isArray(eventLabels) && eventLabels.length > 0) {
    return eventLabels;
  }
  if (eventLabels && Object.keys(eventLabels).length > 0) {
    return Object.values(normalizeLabelMap(eventLabels));
  }
  const labels = { ...DEFAULT_EVENT_LABELS };
  const order = ['default', 'blackout', 'holiday', 'reserved', 'custom'];
  const seen = new Set<string>();
  const result: CalendarEventLabelConfig[] = [];

  for (const key of [...order, ...Object.keys(labels)]) {
    if (seen.has(key) || !labels[key]) continue;
    seen.add(key);
    result.push(labels[key]);
  }

  return result;
}
