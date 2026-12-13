// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';
import keystatic from '@keystatic/astro';
import react from '@astrojs/react';
import fs from 'node:fs';
import path from 'node:path';

// Sitemap lastmod from article frontmatter: max(updatedDate, pubDate).
// Articles with future-dated frontmatter (queue pattern, already live)
// get NO lastmod rather than a false freshness signal; they start
// emitting automatically once their date passes. Fully defensive —
// any read/parse failure yields an empty map, build never breaks.
function loadArticleDates() {
  const map = new Map();
  try {
    const dir = path.join(process.cwd(), 'src/content/articles');
    const today = new Date().toISOString().slice(0, 10);
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.mdx')) continue;
      const text = fs.readFileSync(path.join(dir, file), 'utf8').slice(0, 3000);
      if (/^draft:\s*true/m.test(text)) continue;
      const pub = text.match(/^pubDate:\s*"?([0-9]{4}-[0-9]{2}-[0-9]{2})/m)?.[1];
      const upd = text.match(/^updatedDate:\s*"?([0-9]{4}-[0-9]{2}-[0-9]{2})/m)?.[1];
      const date = [pub, upd].filter(Boolean).sort().pop();
      if (date && date <= today) map.set(file.replace(/\.mdx$/, ''), date);
    }
  } catch {
    // No lastmod is better than a broken build.
  }
  return map;
}
const articleDates = loadArticleDates();

// Site URL — CHANGE THIS when the real domain is purchased.
// cozytinyspace.com was checked available on 18 Nov 2026 (NOT confirmed).
// This is the single place the domain lives; canonicals, OG tags, RSS and
// the sitemap all derive from it.
export default defineConfig({
  site: 'https://cozytinyspace.com',
  trailingSlash: 'ignore',

  // Hybrid output - allows Keystatic admin panel on server routes
  output: 'hybrid',
  adapter: cloudflare({
    mode: 'directory',
  }),

  integrations: [
    mdx(),
    react(),
    keystatic(), // Re-enabled for local dev
    sitemap({
      filter: (page) => !page.includes('/search') && !page.includes('/keystatic'),
      serialize: (item) => {
        const seg = item.url.replace(/\/+$/, '').split('/').pop();
        const date = seg && articleDates.get(seg);
        if (date) item.lastmod = date;
        return item;
      },
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
  },
});
