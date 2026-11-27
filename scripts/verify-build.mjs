import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function verifyBuild(dist, html, { canonical, expectedBodyText }) {
  const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? '';
  const body = html.match(/<body>([\s\S]*?)<\/body>/)?.[1] ?? '';
  const main = body.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
  const bodyText = body.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, '');
  const hasHeading = /<h1\b[^>]*>\s*\S[^]*?<\/h1>/.test(main);
  const anchors = ['etusivu', 'palvelut', 'tyonaytteet', 'yhteystiedot'];
  if (!body.includes('data-prerendered=') || !hasHeading ||
      expectedBodyText.some(value => !bodyText.includes(value)) ||
      anchors.some(anchor => !main.includes(`id="${anchor}"`) || !body.includes(`href="#${anchor}"`))) {
    throw new Error('The static homepage is missing its visible content or internal links');
  }
  const canonicals = head.match(/<link rel="canonical" href="[^"]+"\s*\/?>/g) ?? [];
  if (canonicals.length !== 1 || !canonicals[0].includes(`href="${canonical}"`)) {
    throw new Error('The homepage is missing its unique canonical URL');
  }
  const data = head.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  const graph = JSON.parse(data ?? 'null')?.['@graph'];
  if (!graph?.some(entry => entry['@type'] === 'Organization') ||
      !graph.some(entry => entry['@type'] === 'Service')) {
    throw new Error('The homepage is missing Organization or Service structured data');
  }
  const robots = await readFile(join(dist, 'robots.txt'), 'utf8');
  const sitemap = await readFile(join(dist, 'sitemap.xml'), 'utf8');
  if (robots.trim().replaceAll('\r\n', '\n') !== `User-agent: *
Disallow:

Sitemap: ${canonical}sitemap.xml`) {
    throw new Error('robots.txt must allow crawling and point to the canonical sitemap');
  }
  // This single-page sitemap has a deliberately small, exact schema.
  const compactSitemap = sitemap.trim().replace(/>\s+</g, '><');
  const expectedSitemap = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    `<url><loc>${canonical}</loc></url></urlset>`;
  if (compactSitemap !== expectedSitemap) {
    throw new Error('sitemap.xml must contain exactly the canonical homepage');
  }
}
