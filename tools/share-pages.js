#!/usr/bin/env node
/* Emit the entry pages: the routes that carry their own head in a file.

   A fragment never reaches the server, so a route's own title, description and
   image can only be served from a document of its own. Each page here is the
   same shell as index.html with the head written for that route, plus a <base>
   pointing at the site root so every relative URL inside the shell still
   resolves. The words live in share.js, written by hand route by route; this
   script only stamps them into the head and never writes prose of its own.

   Run after tools/stamp.js (the script tags it copies must already be stamped).
   It rewrites the block between the share:start / share:end markers in
   index.html as well, so the root page and the entry pages cannot drift. */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const ORIGIN = 'https://mo3taz-talalini.github.io/syria-atlas/';
const IMAGE = 'assets/share/syria-card-1200x630.png';
const IMAGE_ALT = 'ورق كريمي، وكلمة «سوريا» بخط أميري، وصورة قلعة الحصن من الأرشيف';

const ROUTES = [
  ['', '#/'],
  ['index/', '#/index'],
  ['gov/aleppo/', '#/gov/aleppo'],
  ['gov/homs/', '#/gov/homs'],
  ['gov/latakia/', '#/gov/latakia'],
  ['gov/damascus/', '#/gov/damascus']
];

/* share.js is a browser script that assigns to window; read it as one */
const win = {};
new Function('window', fs.readFileSync(path.join(root, 'share.js'), 'utf8'))(win);
const SHARE = win.ATLAS_SHARE || {};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function headBlock(route, dir) {
  const r = SHARE[route];
  if (!r) throw new Error('no share text for ' + route);
  const url = ORIGIN + dir;
  const img = ORIGIN + IMAGE;
  return [
    '<!-- share:start -->',
    '<!-- the card: written by hand in share.js, stamped by tools/share-pages.js -->',
    '<title>' + esc(r.t) + '</title>',
    '<meta name="description" content="' + esc(r.d) + '">',
    '<link rel="canonical" href="' + url + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="سوريا">',
    '<meta property="og:locale" content="ar_AR">',
    '<meta property="og:title" content="' + esc(r.t) + '">',
    '<meta property="og:description" content="' + esc(r.d) + '">',
    '<meta property="og:url" content="' + url + '">',
    '<meta property="og:image" content="' + img + '">',
    '<meta property="og:image:type" content="image/png">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:image:alt" content="' + esc(IMAGE_ALT) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<meta name="twitter:title" content="' + esc(r.t) + '">',
    '<meta name="twitter:description" content="' + esc(r.d) + '">',
    '<meta name="twitter:image" content="' + img + '">',
    '<!-- share:end -->'
  ].join('\n');
}

function replaceBlock(html, block) {
  const re = /<!-- share:start -->[\s\S]*?<!-- share:end -->/;
  if (!re.test(html)) throw new Error('share markers not found');
  return html.replace(re, block);
}

const shell = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

/* the root page: the same block, generated from the same source */
fs.writeFileSync(path.join(root, 'index.html'), replaceBlock(shell, headBlock('#/', '')));

ROUTES.slice(1).forEach(([dir, route]) => {
  let html = replaceBlock(shell, headBlock(route, dir));
  html = html.replace('<html lang="ar" dir="rtl">', '<html lang="ar" dir="rtl" data-route="' + route + '">');
  /* one base, so the shell's relative URLs and its #/ links resolve from the
     site root exactly as they do on the root page */
  html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/syria-atlas/">');
  const out = path.join(root, dir);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), html);
  console.log('wrote ' + dir + 'index.html for ' + route);
});
console.log('wrote index.html for #/');
