/* Generates the hero avatars from assets-src/avatars/{en,ru,kk}.png → public/avatars/
   Run with: npm run images  (only needed when a source image changes)

   One avatar per language (same face, outfit matches the language):
     en → casual (hoodie) · ru → smart-casual (blazer) · kk → national costume (shapan + borik)

   Sizes: the sources are square (1024²) but the frame is 4:5 and the parallax layer is
   112% of the frame's height, so object-fit: cover draws the square ≈ 1.4× the frame's
   width: ≤ 504 CSS px on phones (360px frame), ≤ 616 px on desktop (440px frame).
   480/720/1024 cover those at 1x–2x; 1024 = source width, never upscaled.
   The PNG sources are ~1.5 MB each, so they stay out of public/ and are never shipped.
   They are also kept OUT of git (.gitignore: assets-src/): the repo is public and the
   committed WebP files in public/avatars are all the site needs. Keep the PNGs locally
   (or anywhere private) to regenerate the WebPs. */
import sharp from 'sharp';
import fs from 'node:fs';

const SRC = 'assets-src/avatars';
const OUT = 'public/avatars';
const LANGS = ['en', 'ru', 'kk'];
const WIDTHS = [480, 720, 1024];
fs.mkdirSync(OUT, { recursive: true });

for (const lang of LANGS) {
  for (const w of WIDTHS) {
    await sharp(`${SRC}/${lang}.png`)
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 78, effort: 6 })
      .toFile(`${OUT}/${lang}-${w}.webp`);
  }
}

for (const f of fs.readdirSync(OUT).sort()) {
  console.log(f.padEnd(16), (fs.statSync(`${OUT}/${f}`).size / 1024).toFixed(1), 'KB');
}
