import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ASSETS = path.join(DIST, 'assets');

function ensureDir(dirPath) {
  if (fs.existsSync(dirPath)) return;
  const parent = path.dirname(dirPath);
  if (parent && parent !== dirPath && !fs.existsSync(parent)) ensureDir(parent);
  try { fs.mkdirSync(dirPath); } catch (e) { if (!fs.existsSync(dirPath)) throw e; }
}

ensureDir(ASSETS);

function collectRawContent(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectRawContent(full, out);
    else if (/\.(tsx|ts|jsx|js|html)$/.test(entry.name)) {
      out.push({ raw: fs.readFileSync(full, 'utf8'), extension: path.extname(entry.name).slice(1) });
    }
  }
  return out;
}

const rawContents = [
  { raw: fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), extension: 'html' },
  ...collectRawContent(path.join(ROOT, 'src')),
];

// 1. Compile Tailwind CSS using raw content (100% UNC-safe, zero fast-glob path mangling)
const cssInput = fs.readFileSync(path.join(ROOT, 'src', 'index.css'), 'utf8');
const cssResult = await postcss([
  tailwindcss({
    content: rawContents,
    theme: {
      extend: {
        fontFamily: {
          sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
          mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'monospace'],
        },
      },
    },
    plugins: [],
  }),
  autoprefixer(),
]).process(cssInput, {
  from: path.join(ROOT, 'src', 'index.css'),
  to: path.join(ASSETS, 'app.css'),
});
fs.writeFileSync(path.join(ASSETS, 'app.css'), cssResult.css, 'utf8');

// 2. Bundle React TypeScript app with esbuild (works cleanly over UNC & POSIX)
await esbuild.build({
  entryPoints: [path.join(ROOT, 'src', 'main.tsx')],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2022'],
  jsx: 'automatic',
  outfile: path.join(ASSETS, 'app.js'),
  external: ['*.css'],
  plugins: [
    {
      name: 'ignore-css-imports',
      setup(build) {
        build.onResolve({ filter: /\.css$/ }, () => ({ path: 'ignored-css', namespace: 'ignore-css' }));
        build.onLoad({ filter: /.*/, namespace: 'ignore-css' }, () => ({ contents: '', loader: 'js' }));
      },
    },
  ],
});

// 3. Emit production dist/index.html
const rawHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const prodHtml = rawHtml
  .replace('</head>', '    <link rel="stylesheet" href="/assets/app.css" />\n  </head>')
  .replace('<script type="module" src="/src/main.tsx"></script>', '<script type="module" src="/assets/app.js"></script>');

fs.writeFileSync(path.join(DIST, 'index.html'), prodHtml, 'utf8');
console.log('[build-client] Built dist/index.html, dist/assets/app.js, dist/assets/app.css ✓');
