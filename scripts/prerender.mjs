import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import { verifyBuild } from './verify-build.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const dist = join(project, 'dist');
const cache = join(project, 'node_modules', '.cache');
const marker = '<div id="root"></div>';
const canonical = 'https://tehopiha.fi/';

// Declare a short fallback so a late or broken client bundle cannot hide the hero.
const startHero = `<script>
if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  document.documentElement.classList.add('hero-intro-pending');
  setTimeout(() => document.documentElement.classList.remove('hero-intro-pending'), 1200);
}
</script>`;

await mkdir(cache, { recursive: true });
const temporary = await mkdtemp(join(cache, 'tehopiha-prerender-'));
try {
  // The Node entry uses the same Vite config and React components as the client.
  await build({
    root: project,
    build: {
      ssr: 'src/entry-server.tsx',
      outDir: temporary,
      copyPublicDir: false,
      rolldownOptions: { output: { entryFileNames: 'entry.mjs', codeSplitting: false } },
    },
    ssr: { noExternal: ['gsap'] },
  });
  const { renderHome } = await import(pathToFileURL(join(temporary, 'entry.mjs')).href);
  const year = new Date().getFullYear();
  const { markup, schema, expectedBodyText } = renderHome(canonical, year);
  const json = JSON.stringify(schema).replaceAll('<', '\\u003c');
  // React emits image preload hints before the tree. Place them in the document head.
  const preloads = markup.match(/^(?:<link rel="preload"[^>]*>)+/)?.[0] ?? '';
  const body = markup.slice(preloads.length);
  const index = join(dist, 'index.html');
  const template = await readFile(index, 'utf8');
  if (template.split(marker).length !== 2 || template.split('</head>').length !== 2) {
    throw new Error('Expected exactly one empty React root and one HTML head');
  }
  const html = template
    .replace(marker, () => `<div id="root" data-prerendered="${year}">${body}</div>`)
    .replace('</head>', () => `${preloads}<script type="application/ld+json">${json}</script>
${startHero}
</head>`);

  await verifyBuild(dist, html, { canonical, expectedBodyText });
  await writeFile(index, html);
  console.log('Verified static home content, canonical, structured data, robots.txt and sitemap.xml.');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
