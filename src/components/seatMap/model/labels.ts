/**
 * Row and seat labels: letter sequences ("A", "B" … "Z", "AA", "AB" …),
 * doubled letters ("AA", "BB", "CC" …, common for balconies), numbers, letters
 * to skip (theaters often have no row I or O), and how a seat's
 * human-readable id is put together.
 */
export function indexToLetters(i: number): string {
  let s = '';
  let n = i + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Inverse of indexToLetters ("A" → 0, "AA" → 26); -1 if not letters. */
function lettersToIndex(s: string): number {
  let n = 0;
  for (const ch of s.toUpperCase()) {
    const c = ch.charCodeAt(0) - 64;
    if (c < 1 || c > 26) return -1;
    n = n * 26 + c;
  }
  return n - 1;
}

/**
 * Label `offset` steps after `start`.
 * - "1" → "2", "3" … (numbers)
 * - "A" → "B" … "Z", "AA", "AB" … (spreadsheet-style letters; lower case stays lower case)
 * - "AA" (one letter repeated) → "BB", "CC" … (doubled letters)
 * - anything else → "VIP1", "VIP2" …
 * Letter labels made only of letters in `skip` (e.g. "IO") are left out, so
 * with skip "IO" the rows go … H, J, K, L, M, N, P …
 */
export function labelAt(start: string, offset: number, skip = ''): string {
  const t = start.trim();
  if (!t) return '';
  if (/^-?\d+$/.test(t)) return String(parseInt(t, 10) + offset);
  const repeat = /^([a-z])\1+$/i.test(t) ? t.length : 1;
  let idx = lettersToIndex(repeat > 1 ? t[0] : t);
  if (idx < 0) return `${t}${offset + 1}`;

  const skipSet = new Set(skip.toUpperCase().replace(/[^A-Z]/g, ''));
  const make = (i: number) => indexToLetters(i).repeat(repeat);
  const skipped = (i: number) => skipSet.size > 0 && [...make(i)].every((ch) => skipSet.has(ch));
  while (skipped(idx)) idx++;
  for (let n = 0; n < offset; n++) {
    idx++;
    while (skipped(idx)) idx++;
  }
  const out = make(idx);
  return t === t.toLowerCase() ? out.toLowerCase() : out;
}

/** Seat number label of the n-th seat (0-based) when numbering starts at `start` and goes up by `step`. */
export function seatNumberAt(start: number, step: number | undefined, n: number): string {
  return String(start + n * (step || 1));
}

/** Seat id such as "101-C-5"; empty parts are left out. */
export function seatId(section: string, row: string, seat: string) {
  return [section, row, seat].filter(Boolean).join('-');
}
