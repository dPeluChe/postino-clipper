import { build, context } from 'esbuild';
import { cp, mkdir, readFile, watch as fsWatch } from 'fs/promises';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createWriteStream } from 'fs';
import { ZipArchive } from 'archiver';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = resolve(__dirname, '..');
const distDir = resolve(projectRoot, 'dist');
const buildsDir = resolve(projectRoot, 'builds');

const isWatch = process.argv.includes('--watch');

const entryPoints = {
  'background/background': resolve(projectRoot, 'background/background.js'),
  'content/youtube': resolve(projectRoot, 'content/youtube.js'),
  'content/twitter': resolve(projectRoot, 'content/twitter.js'),
  'content/github': resolve(projectRoot, 'content/github.js'),
  'content/extractor': resolve(projectRoot, 'content/extractor.js'),
  'popup/popup': resolve(projectRoot, 'popup/popup.js'),
};

const staticFiles = [
  ['manifest.json', 'manifest.json'],
  ['content/content.css', 'content/content.css'],
  ['popup/popup.html', 'popup/popup.html'],
  ['popup/popup.css', 'popup/popup.css'],
  ['icons', 'icons'],
];

const buildOptions = {
  entryPoints,
  outdir: distDir,
  bundle: true,
  format: 'iife',
  target: ['chrome110'],
  sourcemap: isWatch,
  minify: !isWatch,
  legalComments: 'none',
  entryNames: '[dir]/[name]',
};

async function copyStatics() {
  for (const [src, dest] of staticFiles) {
    const srcPath = resolve(projectRoot, src);
    const destPath = resolve(distDir, dest);
    await mkdir(dirname(destPath), { recursive: true });
    await cp(srcPath, destPath, { recursive: true }).catch(() => {});
  }
}

async function createZip() {
  await mkdir(buildsDir, { recursive: true });

  const manifest = JSON.parse(await readFile(resolve(distDir, 'manifest.json'), 'utf-8'));
  const version = manifest.version || '0.1.0';
  const date = new Date().toISOString().split('T')[0];
  const zipName = `postino-extension-v${version}-${date}.zip`;
  const zipPath = resolve(buildsDir, zipName);

  const output = createWriteStream(zipPath);
  const archive = new ZipArchive({ zlib: { level: 9 } });

  output.on('close', () => {
    const mb = (archive.pointer() / 1024 / 1024).toFixed(2);
    console.log(`\n📦 ZIP: builds/${zipName} (${mb} MB)`);
  });

  archive.on('error', (err) => { throw err; });
  archive.pipe(output);
  archive.directory(distDir, false);
  await archive.finalize();
}

async function main() {
  await mkdir(distDir, { recursive: true });

  if (isWatch) {
    const ctx = await context(buildOptions);
    await ctx.watch();
    await copyStatics();
    console.log('👀 Watching for changes...');

    // Watch static files
    const watchTargets = staticFiles.map(([src]) => resolve(projectRoot, src));
    for (const target of watchTargets) {
      try {
        const watcher = fsWatch(target, { recursive: true });
        (async () => {
          for await (const _ of watcher) {
            await copyStatics();
            console.log('📋 Static files copied');
          }
        })();
      } catch { /* skip if not found */ }
    }

    process.on('SIGINT', async () => {
      await ctx.dispose();
      process.exit(0);
    });
  } else {
    await build(buildOptions);
    await copyStatics();
    console.log('✅ Build complete');
    await createZip();
  }
}

main().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
