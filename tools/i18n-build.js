#!/usr/bin/env node
/* Generates l10n.js from i18n/store.json, and reports completeness against a
   manifest built from the archive and from the keys app.js actually asks for.

     node tools/i18n-build.js            write l10n.js, report
     node tools/i18n-build.js --check    report only, exit 1 if a key is unknown

   The store is the source of truth. Nothing here invents a string: Arabic is
   the source language and its strings are the fallback for every other one. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const store = JSON.parse(read('i18n/store.json'));
const app = read('app.js');
const html = read('index.html');

/* ---- what the code asks for ------------------------------------------- */
const used = { T: new Set(), N: new Set(), NI: new Map(), NL: new Set(), NP: new Set(), NR: new Set() };
for (const m of app.matchAll(/\bT\(\s*'([^']+)'\s*[,)]/g)) used.T.add(m[1]);
for (const m of app.matchAll(/\bN\(\s*'([^']+)'\s*[,)]/g)) used.N.add(m[1]);
for (const m of app.matchAll(/\bNI\(\s*'([^']+)'\s*,\s*'([^']+)'/g)) {
  if (!used.NI.has(m[1])) used.NI.set(m[1], new Set());
  used.NI.get(m[1]).add(m[2]);
}
for (const m of app.matchAll(/\bNL\(\s*'([^']+)'/g)) used.NL.add(m[1]);
for (const m of app.matchAll(/\bNP\(\s*'([^']+)'/g)) used.NP.add(m[1]);
for (const m of app.matchAll(/\bNR\(\s*'([^']+)'/g)) used.NR.add(m[1]);

/* ---- the archive ------------------------------------------------------ */
const ctx = { window: {} };
require('vm').createContext(ctx);
require('vm').runInContext(read('data.js'), ctx);
const A = ctx.window.ARCHIVE;

const manifest = {
  generated: new Date().toISOString().slice(0, 10),
  source: store.meta.source,
  required: {
    strings: Object.keys(store.strings[store.meta.source]).sort(),
    entities: A.entities.map(e => e.id).sort(),
    images: A.images.map(i => ({ id: i.id, fields: ['name', 'caption'] })),
    limits: (A.limits || []).map(l => l.id).sort(),
    claims: (A.claims || []).map(c => c.id).sort(),
    places: (A.places || []).map(p => p.entity).sort(),
    relations: (A.relations || []).map(r => r.id).sort()
  }
};

/* ---- checks ----------------------------------------------------------- */
const problems = [];
const src = store.strings[store.meta.source];
for (const k of used.T) if (!(k in src)) problems.push('T() key not in store: ' + k);
for (const k of Object.keys(src)) if (!used.T.has(k)) problems.push('store key never used: ' + k);
for (const id of used.N) {
  if (!A.entities.some(e => e.id === id) && !store.names[store.meta.source]?.[id])
    problems.push('N() id not in archive: ' + id);
}
for (const [id, fields] of used.NI) {
  const img = A.images.find(i => i.id === id);
  if (!img) problems.push('NI() id not in archive: ' + id);
  for (const f of fields) if (!(f in (img || {}))) problems.push('NI() field not on record: ' + id + '.' + f);
}
for (const id of used.NL) if (!(A.limits || []).some(l => l.id === id)) problems.push('NL() id not in archive: ' + id);
for (const id of used.NP) if (!(A.places || []).some(p => p.entity === id)) problems.push('NP() id not in archive: ' + id);
for (const id of used.NR) if (!(A.relations || []).some(r => r.id === id)) problems.push('NR() id not in archive: ' + id);

/* A publisher string that lands on exactly 160 characters is not a coincidence:
   that is where an ingest cap cut it, mid-word, and the rest of the citation is
   gone. Nothing in this tree truncates the field - this is the alarm for a
   field that arrives already cut. */
for (const s of (A.sources || [])) {
  if ((s.publisher || '').length === 160) problems.push('publisher lands exactly on the 160-character cap, likely truncated: ' + s.id);
}

/* ---- completeness ----------------------------------------------------- */
const completeness = {};
for (const l of store.meta.languages) {
  const code = l.code;
  const s = store.strings[code] || {};
  const n = store.names[code] || {};
  const im = store.images[code] || {};
  const li = store.limits[code] || {};
  const missingStrings = manifest.required.strings.filter(k => !s[k]);
  const missingEntities = code === store.meta.source ? [] : manifest.required.entities.filter(id => !n[id]);
  const missingImages = code === store.meta.source ? [] :
    manifest.required.images.filter(i => !im[i.id] || !im[i.id].name);
  const missingLimits = code === store.meta.source ? [] : manifest.required.limits.filter(id => !li[id]);
  const cl = store.claims[code] || {};
  const missingClaims = code === store.meta.source ? [] : manifest.required.claims.filter(id => !cl[id]);
  const pl = store.places[code] || {};
  const missingPlaces = code === store.meta.source ? [] : manifest.required.places.filter(id => !pl[id]);
  const rl = store.relations[code] || {};
  const missingRelations = code === store.meta.source ? [] : manifest.required.relations.filter(id => !rl[id]);
  const total = manifest.required.strings.length + (code === store.meta.source ? 0 :
    manifest.required.entities.length + manifest.required.images.length + manifest.required.limits.length +
    manifest.required.claims.length + manifest.required.places.length + manifest.required.relations.length);
  const have = total - missingStrings.length - missingEntities.length - missingImages.length - missingLimits.length -
    missingClaims.length - missingPlaces.length - missingRelations.length;
  completeness[code] = {
    percent: total ? Math.round((have / total) * 1000) / 10 : 100,
    strings: { have: manifest.required.strings.length - missingStrings.length, of: manifest.required.strings.length, missing: missingStrings },
    entities: { have: manifest.required.entities.length - missingEntities.length, of: manifest.required.entities.length, missing: missingEntities },
    images: { have: manifest.required.images.length - missingImages.length, of: manifest.required.images.length, missing: missingImages.map(i => i.id) },
    limits: { have: manifest.required.limits.length - missingLimits.length, of: manifest.required.limits.length, missing: missingLimits },
    claims: { have: manifest.required.claims.length - missingClaims.length, of: manifest.required.claims.length, missing: missingClaims },
    places: { have: manifest.required.places.length - missingPlaces.length, of: manifest.required.places.length, missing: missingPlaces },
    relations: { have: manifest.required.relations.length - missingRelations.length, of: manifest.required.relations.length, missing: missingRelations }
  };
}

/* ---- emit ------------------------------------------------------------- */
const runtime = `/* GENERATED by tools/i18n-build.js from i18n/store.json. Do not edit.
   Arabic is the source language; every other language falls back to it.
   ${store.meta.languages.map(l => l.code + ' ' + (completeness[l.code] ? completeness[l.code].percent + '%' : '')).join('  ')} */
window.I18N = (function () {
  var STORE = ${JSON.stringify({ meta: store.meta, strings: store.strings, names: store.names, images: store.images, limits: store.limits, visitor: store.visitor || {}, claims: store.claims || {}, places: store.places || {}, relations: store.relations || {} })};
  var A = window.ARCHIVE || { entities: [], images: [], limits: [] };
  var SRC = STORE.meta.source;
  var byCode = {};
  STORE.meta.languages.forEach(function (l) { byCode[l.code] = l; });
  var E = {}, I = {};
  (A.entities || []).forEach(function (e) { E[e.id] = e; });
  (A.images || []).forEach(function (i) { I[i.id] = i; });
  var lang = SRC;

  function table(name) { return (STORE[name] && STORE[name][lang]) || {}; }
  function fill(s, vars) {
    if (!vars) return s;
    return s.replace(/\\{(\\w+)\\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
  }
  /* interface strings and templates, by key */
  function T(key, vars) {
    var s = table('strings')[key];
    if (s == null) s = STORE.strings[SRC][key];
    return s == null ? key : fill(s, vars);
  }
  /* an entity name, by id */
  function N(id) {
    var t = table('names')[id];
    if (t) return t;
    var e = E[id];
    return e ? e.name_ar : '';
  }
  /* a field of an image record, by id */
  function NI(id, field) {
    var t = table('images')[id];
    if (t && t[field] != null) return t[field];
    var i = I[id];
    return i ? i[field] : '';
  }
  /* the authority's approved visitor sentence for a limit, by id */
  function NV(id) {
    var t = table('visitor')[id];
    return t || '';
  }
  /* the stated basis of a relation, by relation id */
  function NR(id) {
    var t = table('relations')[id];
    return t || '';
  }
  /* the reason a coordinate was chosen, by entity id */
  function NP(id) {
    var t = table('places')[id];
    return t || '';
  }
  /* a claim's text, by id */
  function NC(id) {
    var t = table('claims')[id];
    return t || '';
  }
  /* a limit statement, by id: the store's text for this language, then the
     record's own field for it, and only then the Arabic. */
  function NL(id) {
    var t = table('limits')[id];
    if (t) return t;
    var l = (A.limits || []).filter(function (x) { return x.id === id; })[0];
    if (!l) return '';
    if (lang !== SRC && l.statement) return l.statement;
    return l.statement_ar || '';
  }
  /* direction and typeface travel with the language */
  function set(code) {
    if (!byCode[code]) return false;
    lang = code;
    var l = byCode[code];
    var root = document.documentElement;
    root.setAttribute('lang', code);
    root.setAttribute('dir', l.dir);
    root.setAttribute('data-lang', code);
    if (l.font) {
      if (l.font.ui) root.style.setProperty('--font-ui', l.font.ui);
      if (l.font.display) root.style.setProperty('--font-display', l.font.display);
    }
    return true;
  }
  return {
    languages: STORE.meta.languages,
    current: function () { return lang; },
    source: SRC,
    T: T, N: N, NI: NI, NL: NL, NV: NV, NC: NC, NP: NP, NR: NR, set: set
  };
})();
window.LANGS_OFFERED = window.I18N.languages.map(function (l) {
  return { code: l.code, name: l.name, dir: l.dir, preview: !!l.preview };
});
`;

if (process.argv.includes('--check')) {
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('keys ok');
  for (const c of Object.keys(completeness)) {
    const x = completeness[c];
    console.log(`${c}: ${x.percent}%  strings ${x.strings.have}/${x.strings.of}  entities ${x.entities.have}/${x.entities.of}  images ${x.images.have}/${x.images.of}  limits ${x.limits.have}/${x.limits.of}  claims ${x.claims.have}/${x.claims.of}  places ${x.places.have}/${x.places.of}`);
  }
  process.exit(0);
}

fs.writeFileSync(path.join(ROOT, 'l10n.js'), runtime);
fs.writeFileSync(path.join(ROOT, 'i18n/manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
fs.writeFileSync(path.join(ROOT, 'i18n/completeness.json'), JSON.stringify(completeness, null, 1) + '\n');
console.log('l10n.js written, %d bytes', runtime.length);
for (const c of Object.keys(completeness)) {
  const x = completeness[c];
  console.log(`${c}: ${x.percent}%  strings ${x.strings.have}/${x.strings.of}  entities ${x.entities.have}/${x.entities.of}  images ${x.images.have}/${x.images.of}  limits ${x.limits.have}/${x.limits.of}`);
}
if (problems.length) {
  console.error('\nproblems:\n' + problems.join('\n'));
  process.exit(1);
}
