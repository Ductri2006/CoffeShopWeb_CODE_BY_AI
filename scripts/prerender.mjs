import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const distHtmlPath = path.join(distDir, 'index.html');
const ssrOutDir = path.join(rootDir, '.vite-ssr');
const viteBinPath = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

const DEFAULT_SITE_ORIGIN = 'https://phuongcac.vn';

async function run() {
  if (!fs.existsSync(distHtmlPath)) {
    throw new Error(`Missing built HTML at ${distHtmlPath}. Run vite build first.`);
  }

  try {
    execFileSync(
      process.execPath,
      [viteBinPath, 'build', '--ssr', 'src/entry-server.tsx', '--outDir', '.vite-ssr'],
      { cwd: rootDir, stdio: 'inherit' },
    );

    const candidates = ['entry-server.js', 'entry-server.mjs'];
    const entryFile = candidates
      .map((name) => path.join(ssrOutDir, name))
      .find((candidate) => fs.existsSync(candidate));

    if (!entryFile) {
      throw new Error(`Could not locate SSR bundle in ${ssrOutDir}`);
    }

    const ssrModule = await import(pathToFileURL(entryFile).href);
    if (typeof ssrModule.render !== 'function') {
      throw new Error('SSR entry module does not export a render() function.');
    }

    const appHtml = ssrModule.render();
    if (typeof appHtml !== 'string' || appHtml.trim().length === 0) {
      throw new Error('SSR render() returned empty HTML.');
    }

    let html = fs.readFileSync(distHtmlPath, 'utf8');
    const rootPlaceholderRe = /<div\s+id=["']root["']\s*>\s*<\/div>/;
    if (!rootPlaceholderRe.test(html)) {
      throw new Error('Could not find <div id="root"></div> placeholder in dist/index.html.');
    }

    html = html.replace(rootPlaceholderRe, () => `<div id="root">${appHtml}</div>`);

    const customSiteUrl = process.env.VITE_SITE_URL?.trim().replace(/\/+$/, '');
    if (customSiteUrl) {
      html = html.split(DEFAULT_SITE_ORIGIN).join(customSiteUrl);
      for (const extraFile of ['robots.txt', 'sitemap.xml']) {
        const extraPath = path.join(distDir, extraFile);
        if (fs.existsSync(extraPath)) {
          const updated = fs
            .readFileSync(extraPath, 'utf8')
            .split(DEFAULT_SITE_ORIGIN)
            .join(customSiteUrl);
          fs.writeFileSync(extraPath, updated, 'utf8');
        }
      }
    }

    if (!/<h1\b/i.test(html) || !/<main\b/i.test(html)) {
      throw new Error('Prerender verification failed: missing <h1> or <main> in dist/index.html.');
    }

    fs.writeFileSync(distHtmlPath, html, 'utf8');
    console.log(
      `[prerender] Injected static HTML (${appHtml.length} chars) into ${path.relative(rootDir, distHtmlPath)}; verified <h1> and <main>.`,
    );
  } finally {
    fs.rmSync(ssrOutDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('[prerender] Failed:', err);
  process.exitCode = 1;
});
