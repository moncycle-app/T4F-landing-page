/**
 * Geometry of the dial (components/Dial.astro and the link preview images): a cycle chart rolled into a
 * circle. Each value is the length of one day's bar, from 0 to 1: low and irregular, then a plateau.
 * Day 1 is at the bottom and the days run clockwise, so the long bars point to the right (page margin).
 */
const days = [
  0.3, 0.22, 0.27, 0.16, 0.24, 0.14, 0.21, 0.1, 0.18, 0.12, 0.2, 0.08, 0.14, 0.04,
  0.42, 0.62, 0.8, 0.9, 0.84, 0.97, 0.92, 1, 0.93, 0.98, 0.86, 0.74, 0.5,
];

export const VIEW_BOX = '-200 -200 400 400';
export const CORE_RADIUS = 44;
export const STROKE = 13;
/** Distance from the centre to the start of the bars, and length of the longest one */
const INNER = 84;
const LONGEST = 106;

export const dialBars = days.map((value, i) => {
  const angle = (i / days.length) * 2 * Math.PI + Math.PI / 2;
  const at = (radius: number, fn: (a: number) => number) => Number((radius * fn(angle)).toFixed(1));
  const outer = INNER + LONGEST * value;
  return { x1: at(INNER, Math.cos), y1: at(INNER, Math.sin), x2: at(outer, Math.cos), y2: at(outer, Math.sin) };
});

/** Standalone SVG of the dial, for the link preview images */
export const dialSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW_BOX}"><circle r="${CORE_RADIUS}" fill="${color}"/>` +
  `<g stroke="${color}" stroke-width="${STROKE}" stroke-linecap="round">` +
  dialBars.map((b) => `<line x1="${b.x1}" y1="${b.y1}" x2="${b.x2}" y2="${b.y2}"/>`).join('') +
  '</g></svg>';
