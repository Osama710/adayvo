// Generates the ADAYVO brand assets (SVG + PNG) from one mark definition.
// Run: npm run brand -w @adayvo/web   (needs the dev dependencies: sharp, opentype.js, @fontsource/manrope@5)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import opentype from 'opentype.js';

const require = createRequire(import.meta.url);
const pub = new URL('../public/', import.meta.url).pathname;
mkdirSync(join(pub, 'brand'), { recursive: true });
mkdirSync(join(pub, 'icons'), { recursive: true });

const C = { forest: '#244D3B', ivory: '#F4F0E7', charcoal: '#252923', amber: '#D6A45D', mint: '#8DBB9E' };

// The mark: an A whose right leg is a winding path rising to the apex, with a sun low between the legs.
const mark = (stroke, sun, sunStyle = 'fill') => `
  <path d="M12 53 29 13" stroke="${stroke}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M29 13C33 31 53 33 52 53" stroke="${stroke}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  ${sunStyle === 'fill' ? `<circle cx="34" cy="44" r="5.5" fill="${sun}"/>` : `<circle cx="34" cy="44" r="4.2" stroke="${sun}" stroke-width="2.6"/>`}`;

const wrap = (w, h, body, bg = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none">${bg}${body}</svg>\n`;

// Wordmark converted to outlines so it renders identically everywhere (no font needed).
const fontPath = join(dirname(require.resolve('@fontsource/manrope/package.json')), 'files/manrope-latin-800-normal.woff');
const buf = readFileSync(fontPath);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const SIZE = 30;
const OPTS = { kerning: true, letterSpacing: 0.09 };
const wordPath = (x, y, fill) => {
  const d = font.getPath('ADAYVO', x, y, SIZE, OPTS).toPathData(2);
  return `<path d="${d}" fill="${fill}"/>`;
};
const wordWidth = font.getAdvanceWidth('ADAYVO', SIZE, OPTS);
const primary = (markStroke, sun, wordFill) => {
  const w = Math.ceil(64 + 14 + wordWidth + 4);
  return wrap(w, 64, `<g>${mark(markStroke, sun)}</g>${wordPath(78, 42.5, wordFill)}`);
};

const rounded = (size, bg, body, scale = 1, radius = 0.22) => {
  const s = size * scale;
  const off = (size - s) / 2;
  return wrap(size, size, `<g transform="translate(${off} ${off}) scale(${s / 64})">${body}</g>`, `<rect width="${size}" height="${size}" rx="${size * radius}" fill="${bg}"/>`);
};

const files = {
  'brand/logo-mark.svg': wrap(64, 64, mark(C.forest, C.amber)),
  'brand/logo-mark-dark-bg.svg': wrap(64, 64, mark(C.mint, C.amber)),
  'brand/logo-mark-mono-dark.svg': wrap(64, 64, mark(C.charcoal, C.charcoal, 'ring')),
  'brand/logo-mark-mono-light.svg': wrap(64, 64, mark(C.ivory, C.ivory, 'ring')),
  'brand/logo-primary-light-bg.svg': primary(C.forest, C.amber, C.charcoal),
  'brand/logo-primary-dark-bg.svg': primary(C.mint, C.amber, C.ivory),
  'brand/logo-primary-mono-dark.svg': primary(C.charcoal, C.charcoal, C.charcoal).replace(/<circle cx="34" cy="44" r="5.5" fill="[^"]+"\/>/, `<circle cx="34" cy="44" r="4.2" stroke="${C.charcoal}" stroke-width="2.6"/>`),
  'brand/app-icon.svg': rounded(512, C.forest, mark(C.ivory, C.amber), 0.62),
  'favicon.svg': rounded(64, C.forest, mark(C.ivory, C.amber), 0.78, 0.2),
};
for (const [name, content] of Object.entries(files)) writeFileSync(join(pub, name), content);

const png = async (svg, size, out) =>
  sharp(Buffer.from(svg), { density: 384 }).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(join(pub, out));
const pngW = async (svg, width, out) => sharp(Buffer.from(svg), { density: 384 }).resize({ width }).png().toFile(join(pub, out));

const icon = files['brand/app-icon.svg'];
const maskable = wrap(512, 512, `<g transform="translate(${(512 - 512 * 0.5) / 2} ${(512 - 512 * 0.5) / 2}) scale(${(512 * 0.5) / 64})">${mark(C.ivory, C.amber)}</g>`, `<rect width="512" height="512" fill="${C.forest}"/>`);
await png(icon, 512, 'icons/icon-512.png');
await png(icon, 192, 'icons/icon-192.png');
await png(maskable, 512, 'icons/maskable-512.png');
await png(rounded(180, C.forest, mark(C.ivory, C.amber), 0.62, 0), 180, 'apple-touch-icon.png');
await png(files['favicon.svg'], 48, 'icons/favicon-48.png');
await png(files['brand/logo-mark.svg'], 512, 'brand/logo-mark-512.png');
await pngW(files['brand/logo-primary-light-bg.svg'], 1200, 'brand/logo-primary-light-bg.png');
await pngW(files['brand/logo-primary-dark-bg.svg'], 1200, 'brand/logo-primary-dark-bg.png');
console.log('brand assets written to public/');
