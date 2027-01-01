#!/usr/bin/env node
/* Render the share card from tools/share-card.html at exactly 1200x630, then
   squeeze the PNG under 300 KB without touching its size.

   It is a screenshot of a page, not a picture made in an image editor: the
   card is the site's own paper, its own two typefaces and its own opening
   photograph, so it cannot drift away from the page it stands for.

   Needs puppeteer-core (NODE_PATH) and Chrome; pngquant if it is installed. */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const OUT = path.join(root, 'assets', 'share', 'syria-card-1200x630.png');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome-stable';
const puppeteer = require('puppeteer-core');

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' };

function serve() {
  const srv = http.createServer((req, res) => {
    const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!p.startsWith(root)) { res.writeHead(403); return res.end(); }
    fs.readFile(p, (err, buf) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

(async () => {
  const srv = await serve();
  const port = srv.address().port;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--force-device-scale-factor=1'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + port + '/tools/share-card.html', { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all(Array.from(document.images).map(i => i.decode().catch(() => {}))));
  /* a screenshot taken in the same tick as the last font/paint comes back
     blank: wait for two frames and then a beat, so the raster is the page */
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await new Promise(r => setTimeout(r, 600));
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  /* no clip: the viewport is already exactly the card, and a clipped capture
     comes back empty on this Chrome build */
  await page.screenshot({ path: OUT, type: 'png' });
  await browser.close();
  srv.close();

  let size = fs.statSync(OUT).size;
  console.log('rendered ' + OUT + ' ' + size + ' bytes');
  if (size > 300 * 1024) {
    try {
      execFileSync('pngquant', ['--force', '--quality=70-92', '--output', OUT, OUT]);
      size = fs.statSync(OUT).size;
      console.log('pngquant -> ' + size + ' bytes');
    } catch (e) { console.log('pngquant not available: ' + e.message); }
  }
  if (size > 300 * 1024) { console.error('STILL OVER 300 KB'); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });
