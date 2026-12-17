import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import logoSvg from '../../public/images/t4f-logo.svg?raw';
import { dialSvg } from './dial';

/**
 * Renders a link preview image (og:image / twitter:image): 1200×630 JPEG under 300 KB.
 * Same design as the site's covers: flat brand yellow, Shrikhand titles and Figtree text in ink, white 4 and dial.
 * Content is centred so apps that crop to a square thumbnail keep the essentials; the dial, cut by the corner, is
 * decorative and may disappear in the crop.
 */

export const WIDTH = 1200;
export const HEIGHT = 630;
/** WhatsApp ignores images of 300 KB or more: aim for 200 KB, never reach 300 KB */
const TARGET_BYTES = 200 * 1024;
const MAX_BYTES = 300 * 1024;

const colors = { bg: '#e3b607', text: '#16140d', muted: '#453a0c', four: '#ffffff' };

const dataUri = (svg: string) => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
// Logo as on the yellow covers: dark ink, and the yellow 4 turned white
const logo = dataUri(logoSvg.replace(/#e3b604/gi, colors.four));
const dial = dataUri(dialSvg('#ffffff'));
const DIAL = 560;
/** Logo size in the image (1131.2 × 693.88) */
const LOGO_H = 80;
const LOGO_W = Math.round((LOGO_H * 1131.2) / 693.88);

export interface ImageContent {
  /** Small text next to the logo */
  badge: string;
  /** Large heading. Without it: "Tech 4 Fertility" in the brand style. */
  heading?: string;
  /** Text under the heading */
  tagline?: string;
}

// Satori reads static WOFF files (not the site's WOFF2): one file per weight
const require = createRequire(import.meta.url);
type Font = { name: string; data: Buffer; weight: 400 | 500 | 600 | 700 | 800 };
let fonts: Promise<Font[]> | undefined;
function loadFonts() {
  fonts ??= Promise.all([
    ...([500, 600, 700, 800] as const).map(async (weight): Promise<Font> => ({
      name: 'Figtree',
      weight,
      data: await readFile(require.resolve(`@fontsource/figtree/files/figtree-latin-${weight}-normal.woff`)),
    })),
    (async (): Promise<Font> => ({
      name: 'Shrikhand',
      weight: 400,
      data: await readFile(require.resolve('@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff')),
    }))(),
  ]);
  return fonts;
}

type Node = { type: string; props: Record<string, unknown> & { style?: Record<string, unknown> } };
const h = (type: string, style: Record<string, unknown>, children?: unknown, props = {}): Node => ({
  type,
  props: { ...props, style, children },
});

/** Heading size: as large as possible, never under 48px (readable as a thumbnail) */
function headingSize(text: string): number {
  if (text.length <= 30) return 84;
  if (text.length <= 50) return 72;
  if (text.length <= 80) return 60;
  return 52;
}

function tree({ badge, heading, tagline }: ImageContent): Node {
  const title = heading
    ? h('div', { marginTop: 36, fontFamily: 'Shrikhand', fontSize: headingSize(heading), fontWeight: 400, lineHeight: 1.15, textAlign: 'center', textWrap: 'balance', maxWidth: 1040, lineClamp: 4 }, heading)
    : h('div', { display: 'flex', marginTop: 36, fontFamily: 'Shrikhand', fontSize: 112, fontWeight: 400, lineHeight: 1.1 }, [
        h('span', {}, 'Tech'),
        h('span', { color: colors.four, padding: '0 26px' }, '4'),
        h('span', {}, 'Fertility'),
      ]);

  return h(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      // No padding (Satori would add it to the width): the 80px side margins come from each block's maxWidth
      backgroundColor: colors.bg,
      color: colors.text,
      fontFamily: 'Figtree',
    },
    [
      h('img', { position: 'absolute', right: -DIAL / 2, bottom: -DIAL / 2, width: DIAL, height: DIAL }, undefined, { src: dial, width: DIAL, height: DIAL }),
      h('div', { display: 'flex', alignItems: 'center', gap: 24 }, [
        h('img', { width: LOGO_W, height: LOGO_H }, undefined, { src: logo, width: LOGO_W, height: LOGO_H }),
        h('div', { fontSize: 28, fontWeight: 600, letterSpacing: '0.02em', color: colors.muted }, badge),
      ]),
      title,
      tagline
        ? h('div', { marginTop: 32, maxWidth: 940, fontSize: 44, fontWeight: 500, lineHeight: 1.22, textAlign: 'center', textWrap: 'balance' }, tagline)
        : null,
      // Kept clear of the 15px X crops at the top and bottom (2:1 card)
      h('div', { position: 'absolute', bottom: 48, fontSize: 30, fontWeight: 700 }, 'tech4fertility.org'),
    ].filter(Boolean),
  );
}

export async function renderImage(content: ImageContent): Promise<Buffer> {
  const svg = await satori(tree(content) as Parameters<typeof satori>[0], {
    width: WIDTH,
    height: HEIGHT,
    fonts: await loadFonts(),
  });
  const png = new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng();
  // Lower the JPEG quality until the file reaches the target weight
  let jpeg = Buffer.alloc(0);
  for (let quality = 85; quality >= 50; quality -= 5) {
    jpeg = await sharp(png).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (jpeg.length <= TARGET_BYTES) break;
  }
  if (jpeg.length >= MAX_BYTES) throw new Error(`Link preview image too heavy: ${jpeg.length} bytes`);
  return jpeg;
}
