// Assembles the static prototype into dist/. No dependencies: every page in
// src/pages is a body fragment with a one-line header comment, wrapped in the
// guest or review layout and given the shared header, footer and constants.
//
// Page header comment format (first line of each page file):
//   <!-- page: key | layout | Title | Meta description -->
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, cpSync, rmSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const out = join(root, 'dist');

// Property facts. Each one is listed in the review pages' open items until the
// property and BWH confirm it.
const SITE = {
  HOTEL_NAME: 'Best Western Plus New Orleans Airport Hotel',
  PROPERTY_ID: '19119',
  PHONE_DISPLAY: '(504) 360-2990',
  PHONE_TEL: '+15043602990',
  ADDRESS_LINE: '189 West Airline Drive',
  ADDRESS_CITY: 'Kenner, LA 70062',
  // Official Best Western property page. The SSOB attribution parameter is
  // deliberately absent: BWH Digital Marketing supplies it after review.
  BOOK_URL: 'https://www.bestwestern.com/en_US/book/hotel-details.19119.html',
  REWARDS_URL: 'https://www.bestwesternrewards.com',
  BRAND_URL: 'https://www.bestwestern.com',
  DIRECTIONS_URL:
    'https://www.google.com/maps/dir/?api=1&destination=189+West+Airline+Drive+Kenner+LA+70062',
  // Prescribed wording, reproduced exactly. The year is flagged for corporate
  // confirmation rather than changed here.
  DISCLAIMER:
    'Each BWHS℠ Hotels property is independently owned and operated. ©2024 Best Western International, Inc. All rights reserved.',
};

const read = (p) => readFileSync(p, 'utf8');
const partial = (name) => read(join(src, 'partials', `${name}.html`));

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') ? [p] : [];
  });
}

function fill(html, vars) {
  return html.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
    if (!(k in vars)) throw new Error(`Unknown token ${m}`);
    return vars[k];
  });
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const layouts = { guest: partial('layout-guest'), review: partial('layout-review') };
const pages = walk(join(src, 'pages'));

for (const file of pages) {
  const raw = read(file);
  const head = raw.match(/^<!--\s*page:\s*(.+?)\s*-->\n/);
  if (!head) throw new Error(`Missing page header in ${file}`);
  const [key, layoutName, title, description] = head[1].split('|').map((s) => s.trim());
  const layout = layouts[layoutName];
  if (!layout) throw new Error(`Unknown layout ${layoutName} in ${file}`);

  // Mark the current section in the shared navigation.
  const header = partial('header').replace(
    new RegExp(`data-nav="${key}"`, 'g'),
    'aria-current="page"',
  );

  const vars = {
    ...SITE,
    TITLE: title,
    DESCRIPTION: description,
    HEADER: header,
    FOOTER: partial('footer'),
    BANNER: partial('banner'),
    BODY: raw.slice(head[0].length),
  };
  // Two passes: the partials and body carry tokens of their own.
  let html = fill(fill(layout, vars), vars).replace(/ data-nav="[a-z-]+"/g, '');

  // Headline words wrapped at build time for the masked entrance, so nothing
  // is split at runtime and there is no reflow between paint and animation.
  html = html.replace(/<h1([^>]*) data-split>([\s\S]*?)<\/h1>/g, (m, attrs, text) => {
    let i = 0;
    const words = text.trim().split(/\s+/).map(
      (w) => `<span class="w"><span style="--i:${i++}">${w}</span></span>`,
    );
    return `<h1${attrs.replace(/class="/, 'class="split-words ')}>${words.join(' ')}</h1>`;
  });

  // Every photo slot gets an inner fill layer the motion code can move.
  html = html.replace(/(<div class="photo"[^>]*>)/g, '$1<span class="photo__fill" aria-hidden="true"></span>');

  const dest = join(out, relative(join(src, 'pages'), file));
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, html);
}

cpSync(join(src, 'assets'), join(out, 'assets'), { recursive: true });
writeFileSync(join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(`Built ${pages.length} pages into dist/`);
