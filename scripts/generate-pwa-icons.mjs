/**
 * Rasterize the Codewire favicon into the PNG sizes installability requires.
 *
 * Maskable and Apple touch icons use a full-bleed square background: Android
 * adaptive icons crop to a circle, and iOS applies its own mask. The mark is
 * scaled into the inner 80% safe zone on the maskable icon so the copper C
 * is not clipped.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = join(root, "public");
const favicon = readFileSync(join(publicDir, "favicon.svg"));

const MARK = `
  <path d="M352 140 a150 150 0 1 0 0 232"
        fill="none" stroke="#c2683a" stroke-width="56" stroke-linecap="round"/>
  <circle cx="256" cy="256" r="26" fill="#e2e8f0"/>
`;

function squareSvg(size, { rounded, scale }) {
  const inset = ((1 - scale) / 2) * 512;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${rounded ? 96 : 0}" fill="#0f172a"/>
  <g transform="translate(${inset} ${inset}) scale(${scale})">${MARK}</g>
</svg>`);
}

async function writePng(svg, size, filename) {
  await sharp(svg).resize(size, size).png({ compressionLevel: 9 }).toFile(
    join(publicDir, filename),
  );
}

await writePng(favicon, 192, "icon-192.png");
await writePng(favicon, 512, "icon-512.png");
await writePng(squareSvg(512, { rounded: false, scale: 0.8 }), 512, "icon-512-maskable.png");
await writePng(squareSvg(180, { rounded: false, scale: 1 }), 180, "apple-touch-icon.png");

console.log("wrote PWA icons to public/");
