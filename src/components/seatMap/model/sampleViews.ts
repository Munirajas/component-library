/**
 * Illustrated "view from seats" pictures for the demo venue. Each is a small
 * SVG (as a data URL) of the stage seen from a section: nearer sections see a
 * bigger stage, side sections see it off-center, the balcony looks down over
 * a rail, and boxes see it from a steep angle past a column.
 * Real maps would use photos instead.
 */

export interface ViewOptions {
  /** 0 = front row, 1 = back of the house. */
  depth: number;
  /** -1 = far house left … 1 = far house right (the stage shifts the other way). */
  side?: number;
  /** Looking down from the balcony. */
  elevated?: boolean;
  /** Part of the stage is hidden behind a column. */
  column?: 'left' | 'right';
}

const W = 320;
const H = 180;

/** Builds the view picture as an SVG data URL. */
export function stageView({ depth, side = 0, elevated = false, column }: ViewOptions): string {
  const scale = 1 - depth * 0.55;
  const sw = 250 * scale; // proscenium width
  const sh = 120 * scale; // proscenium height
  const cx = W / 2 - side * 70 * (1 - depth * 0.3);
  const top = elevated ? 10 + 8 * (1 - depth) : 22 + 20 * depth;
  const floorY = top + sh;
  const x0 = cx - sw / 2;
  const x1 = cx + sw / 2;
  // stage floor: a trapezoid toward the viewer, flatter from above
  const lip = (elevated ? 22 : 12) * scale;
  const parts: string[] = [];
  parts.push(`<defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141226"/><stop offset="1" stop-color="#262340"/></linearGradient>
    <radialGradient id="light" cx="0.5" cy="0.25" r="0.8"><stop offset="0" stop-color="#ffe7b0"/><stop offset="0.6" stop-color="#d99b4a"/><stop offset="1" stop-color="#7a4a26"/></radialGradient>
    <linearGradient id="curtain" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7f1d1d"/><stop offset="0.5" stop-color="#b91c1c"/><stop offset="1" stop-color="#7f1d1d"/></linearGradient>
  </defs>`);
  parts.push(`<rect width="${W}" height="${H}" fill="url(#wall)"/>`);
  // proscenium frame, lit stage, curtains and valance
  parts.push(`<rect x="${x0 - 8 * scale}" y="${top - 10 * scale}" width="${sw + 16 * scale}" height="${sh + 10 * scale}" fill="#3b3557"/>`);
  parts.push(`<rect x="${x0}" y="${top}" width="${sw}" height="${sh}" fill="url(#light)"/>`);
  parts.push(`<rect x="${x0}" y="${top}" width="${sw * 0.12}" height="${sh}" fill="url(#curtain)"/>`);
  parts.push(`<rect x="${x1 - sw * 0.12}" y="${top}" width="${sw * 0.12}" height="${sh}" fill="url(#curtain)"/>`);
  parts.push(`<rect x="${x0}" y="${top}" width="${sw}" height="${sh * 0.1}" fill="#991b1b"/>`);
  // set pieces: two figures on stage
  for (const [fx, fh] of [
    [0.4, 0.42],
    [0.6, 0.38],
  ]) {
    const px = x0 + sw * fx;
    const ph = sh * fh;
    parts.push(
      `<rect x="${px - ph * 0.12}" y="${floorY - ph * 0.82}" width="${ph * 0.24}" height="${ph * 0.82}" rx="${ph * 0.1}" fill="#3b2a1e" opacity="0.85"/>`,
      `<circle cx="${px}" cy="${floorY - ph * 0.92}" r="${ph * 0.12}" fill="#3b2a1e" opacity="0.85"/>`,
    );
  }
  parts.push(
    `<path d="M${x0} ${floorY} L${x1} ${floorY} L${x1 + lip * 2} ${floorY + lip} L${x0 - lip * 2} ${floorY + lip} Z" fill="#5b3a22"/>`,
  );
  // rows of seat backs in front of the viewer (more of them further back)
  const rows = elevated ? 0 : Math.round(2 + depth * 4);
  for (let r = rows; r >= 1; r--) {
    const y = H - r * (11 + 4 * (1 - r / (rows + 1)));
    const size = 16 - r * 1.2;
    for (let x = -size + ((r % 2) * size) / 2; x < W + size; x += size * 1.15)
      parts.push(`<rect x="${x}" y="${y}" width="${size}" height="${size * 1.3}" rx="${size * 0.3}" fill="${r % 2 ? '#2c2747' : '#332d52'}"/>`);
  }
  if (elevated) {
    // orchestra seats far below, then the balcony rail in the foreground
    for (let r = 0; r < 6; r++) {
      const y = floorY + lip + 8 + r * 9;
      for (let x = 20 + (r % 2) * 5; x < W - 20; x += 10) parts.push(`<rect x="${x}" y="${y}" width="7" height="6" rx="2" fill="#3a3460"/>`);
    }
    parts.push(`<rect x="0" y="${H - 26}" width="${W}" height="26" fill="#4b4470"/>`);
    parts.push(`<rect x="0" y="${H - 30}" width="${W}" height="6" fill="#6b6396"/>`);
  }
  if (column) {
    const cxCol = column === 'left' ? 40 : W - 40;
    parts.push(`<rect x="${cxCol - 22}" y="0" width="44" height="${H}" fill="#0d0b1a"/>`);
    parts.push(`<rect x="${cxCol - 22}" y="0" width="8" height="${H}" fill="#221e38"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join('')}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
