import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { register } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const distHtmlPath = path.join(distDir, 'index.html');
const legacySsrOutDir = path.join(rootDir, '.vite-ssr');
const viteBinPath = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

const DEFAULT_SITE_ORIGIN = 'https://phuongcac.vn';

async function run() {
  if (!fs.existsSync(distHtmlPath)) {
    throw new Error(`Missing built HTML at ${distHtmlPath}. Run vite build first.`);
  }

  const ssrOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pc-vite-ssr-'));

  try {
    execFileSync(
      process.execPath,
      [
        viteBinPath,
        'build',
        '--ssr',
        'src/entry-server.tsx',
        '--outDir',
        ssrOutDir,
        '--emptyOutDir',
      ],
      { cwd: rootDir, stdio: 'inherit' },
    );

    const candidates = ['entry-server.js', 'entry-server.mjs'];
    const entryFile = candidates
      .map((name) => path.join(ssrOutDir, name))
      .find((candidate) => fs.existsSync(candidate));

    if (!entryFile) {
      throw new Error(`Could not locate SSR bundle in ${ssrOutDir}`);
    }

    const ssrOutDirUrl = pathToFileURL(ssrOutDir + path.sep).href;
    const rootPkgUrl = pathToFileURL(path.join(rootDir, 'package.json')).href;
    register(
      `data:text/javascript,${encodeURIComponent(`
        export function resolve(specifier, context, nextResolve) {
          const isBareSpecifier =
            !specifier.startsWith('.') &&
            !specifier.startsWith('/') &&
            !specifier.startsWith('node:') &&
            !specifier.startsWith('file:') &&
            !specifier.startsWith('data:');
          if (isBareSpecifier && context.parentURL?.startsWith(${JSON.stringify(ssrOutDirUrl)})) {
            return nextResolve(specifier, { ...context, parentURL: ${JSON.stringify(rootPkgUrl)} });
          }
          return nextResolve(specifier, context);
        }
      `)}`,
    );

    const ssrModule = await import(pathToFileURL(entryFile).href);
    if (typeof ssrModule.render !== 'function') {
      throw new Error('SSR entry module does not export a render() function.');
    }

    const appHtml = ssrModule.render();
    if (typeof appHtml !== 'string' || appHtml.trim().length === 0) {
      throw new Error('SSR render() returned empty HTML.');
    }

    // React 19 renderToString prepends <link rel="preload" as="image" .../> inside #root;
    // strip those so #root contains clean markup and <head> keeps the single AVIF Hero preload.
    const cleanedAppHtml = appHtml.replace(
      /^(?:\s*<link\b[^>]*rel=["']preload["'][^>]*\/?>)+/i,
      '',
    );

    let html = fs.readFileSync(distHtmlPath, 'utf8');
    const rootPlaceholderRe = /<div\s+id=["']root["']\s*>\s*<\/div>/;
    if (!rootPlaceholderRe.test(html)) {
      throw new Error('Could not find <div id="root"></div> placeholder in dist/index.html.');
    }

    html = html.replace(rootPlaceholderRe, () => `<div id="root">${cleanedAppHtml}</div>`);

    const resolvedSiteUrl =
      process.env.VITE_SITE_URL?.trim() ||
      (process.env.VERCEL_ENV === 'production' &&
      process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
        : process.env.VERCEL_URL?.trim()
          ? `https://${process.env.VERCEL_URL.trim()}`
          : '');
    const customSiteUrl = resolvedSiteUrl.replace(/\/+$/, '');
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
      `[prerender] Injected static HTML (${cleanedAppHtml.length} chars) into ${path.relative(rootDir, distHtmlPath)}; verified <h1> and <main>.`,
    );
  } finally {
    for (const dir of [ssrOutDir, legacySsrOutDir]) {
      try {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
      } catch {
        // Ignore transient Windows file-lock errors on imported ESM temp bundles.
      }
    }
  }
}

run().catch((err) => {
  console.error('[prerender] Failed:', err);
  process.exitCode = 1;
});
