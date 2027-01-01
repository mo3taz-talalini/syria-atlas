#!/usr/bin/env node
/* Stamp every script and stylesheet URL in index.html with a build hash, so a
   browser cannot run yesterday's app.js against today's markup. Idempotent. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.resolve(__dirname, '..');
const files = ['app.js', 'base.css', 'data.js', 'l10n.js', 'assets.js', 'theme-boot.js', 'share.js'];
const h = crypto.createHash('sha256');
files.forEach(f => { try { h.update(fs.readFileSync(path.join(root, f))); } catch (e) {} });
const v = h.digest('hex').slice(0, 12);
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/\?v=[0-9a-f]+/g, '');
files.forEach(f => {
  const esc = f.replace('.', '\\.');
  html = html.replace(new RegExp('(href|src)="' + esc + '"', 'g'), '$1="' + f + '?v=' + v + '"');
});
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('stamped v=' + v);
