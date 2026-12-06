/* Generates responsive hero images from assets-src/portrait.jpg → public/img/
   Run with: npm run images  (only needed when the source photo changes)

   Widths: the photo is shown at ≤360 CSS px on phones and 440 px on desktop.
   360/540/720/880 cover 1x–2x screens for both; 1065 = original width, for 3x phones. */
import sharp from 'sharp';
import fs from 'node:fs';

const SRC = 'assets-src/portrait.jpg';
const OUT = 'public/img';
const WIDTHS = [360, 540, 720, 880, 1065];
fs.mkdirSync(OUT, { recursive: true });

for (const w of WIDTHS) {
  const base = sharp(SRC).resize({ width: w, withoutEnlargement: true });
  // WebP: main format (supported by all current browsers)
  await base.clone().webp({ quality: 78, effort: 6 }).toFile(`${OUT}/portrait-${w}.webp`);
}
// One JPEG fallback for very old browsers (mozjpeg = smaller at the same quality)
await sharp(SRC).resize({ width: 720 }).jpeg({ quality: 78, mozjpeg: true }).toFile(`${OUT}/portrait-720.jpg`);

for (const f of fs.readdirSync(OUT).filter((f) => f.startsWith('portrait-'))) {
  console.log(f.padEnd(20), (fs.statSync(`${OUT}/${f}`).size / 1024).toFixed(1), 'KB');
}
