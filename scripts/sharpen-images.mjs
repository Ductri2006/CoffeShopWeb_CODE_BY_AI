// Rebuild delivery variants from the original JPEGs. Never re-encode a derivative.
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { IMAGE_MANIFEST } from '../src/generated/imageManifest.ts';

const output = 'public/images/opt';
const verifyOnly = process.argv.includes('--verify');
const indexOnly = process.argv.includes('--index');
const versions = {};
const entries = Object.entries(IMAGE_MANIFEST).filter(([, e]) => e.fallbackExt === 'jpg');
let bytes = 0;

async function render([src, entry]) {
  const original = await readFile('public' + src);
  const { slug, widths, thumbWidths = [], width } = entry;
  const dir = join(output, slug);
  if (!verifyOnly) await mkdir(dir, { recursive: true });
  const poster = slug.startsWith('posters/');
  const hash = createHash('sha256');
  const save = async (name, data) => {
    hash.update(data);
    bytes += data.length;
    if (verifyOnly || indexOnly) return;
    const path = join(dir, name);
    const existing = await readFile(path).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (!existing?.equals(data)) await writeFile(path, data);
  };

  async function variant(w, thumb, avifOnly = false) {
    const name = thumb ? 'thumb-' + w : 'w' + w;
    if (verifyOnly || indexOnly) {
      const formats = avifOnly ? ['avif'] : ['avif', 'webp'];
      if (thumb && w === thumbWidths[0]) formats.push('jpg');
      for (const ext of formats) {
        const file = name + '.' + ext;
        const data = await readFile(join(dir, file));
        const info = await sharp(data).metadata();
        // Decoder shrink-on-load may round a resized photo by one pixel.
        const delta = Math.abs(info.height - Math.round(entry.height * w / width));
        if (info.width !== w || (thumb ? info.height !== w : delta > (w === width ? 0 : 1))) {
          throw new Error('Unexpected image dimensions: ' + join(dir, file));
        }
        await save(file, data);
      }
      return;
    }
    const photo = sharp(original).autoOrient().resize({
      width: w, height: thumb ? w : undefined, fit: 'cover',
      withoutEnlargement: true, kernel: sharp.kernel.lanczos3,
    });
    // libvips sharpens luminance only. Limit bright/dark halos and avoid
    // amplifying noise or ringing around the small type on printed menus.
    photo.sharpen({
      sigma: thumb ? 0.65 : poster ? 0.7 : w >= 1200 ? 1.05 : 0.85,
      m1: 0.12, m2: poster ? 0.75 : 1.55, x1: 2.5, y2: 6, y3: 8,
    });
    await save(name + '.avif', await photo.clone().avif({
      quality: poster ? 63 : thumb ? 62 : 57, effort: 4,
      chromaSubsampling: poster ? '4:4:4' : '4:2:0',
    }).toBuffer());
    if (avifOnly) return;
    await save(name + '.webp', await photo.clone().webp({
      quality: poster ? 84 : 80, effort: 5, smartSubsample: true,
    }).toBuffer());
    if (thumb && w === thumbWidths[0]) {
      await save(name + '.jpg', await photo.clone().jpeg({ quality: 88, mozjpeg: true }).toBuffer());
    }
  }
  for (const w of widths) await variant(w, false);
  for (const w of thumbWidths) await variant(w, true);
  // Retain the original file for large posters so that prices are lossless
  // relative to the source. Other photos get a native-resolution AVIF.
  const full = !poster && width > widths.at(-1);
  if (full) await variant(width, false, true);
  versions[src] = { revision: hash.digest('hex').slice(0, 10), full };
}

const queue = [...entries];
async function worker() {
  while (queue.length) await render(queue.shift());
}
await Promise.all([worker(), worker()]);
const sorted = Object.fromEntries(entries.map(([src]) => [src, versions[src]]));
async function update(file, content) {
  if (!verifyOnly) return writeFile(file, content);
  if (content !== await readFile(file, 'utf8')) throw new Error('Stale image references in ' + file);
}
await update('src/generated/photoVersions.json', JSON.stringify(sorted, null, 2) + '\n');

// These static URLs must use the same revision as the matching <picture>.
const hero = '/images/papaxot-courtyard.jpg';
const { slug, widths, width } = IMAGE_MANIFEST[hero];
const preload = [...widths, width].map(w =>
  `/images/opt/${slug}/w${w}.avif?v=${versions[hero].revision} ${w}w`
).join(', ');
const html = await readFile('index.html', 'utf8');
await update('index.html', html.replace(/imagesrcset="[^"]*papaxot-courtyard[^"]*"/, `imagesrcset="${preload}"`));
const css = await readFile('src/styles/experience.css', 'utf8');
await update('src/styles/experience.css', css.replace(
  /(\/images\/opt\/(.+?)\/w800\.webp)\?v=\w+/g,
  (_, path, key) => path + '?v=' + versions['/images/' + key + '.jpg'].revision,
));
console.log(entries.length + ' photos, ' + (bytes / 1048576).toFixed(2) + ' MiB');
