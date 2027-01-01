(function(){
  var D = window.ARCHIVE;
  /* ---- language ---------------------------------------------------------
     Every visible string is asked for by key at render time. There is no
     dictionary keyed by Arabic text and no walker over the DOM: anything
     composed from parts is a template, so the parts travel with the string.
     Arabic is the source language and the fallback for every other one. */
  var I18N = window.I18N;
  function T(key, vars){ return I18N ? I18N.T(key, vars) : key; }
  function N(id){ return I18N ? I18N.N(id) : (E[id] ? E[id].name_ar : ''); }
  function NI(id, field){ return I18N ? I18N.NI(id, field) : ''; }
  /* A plate is an <img> only when the file is in the build. No manifest means
     assume present; an empty manifest means nothing ships and the record shows. */
  function hasAsset(f){ var m = window.ASSET_MANIFEST; return !m || m.indexOf(f) >= 0; }
  function capOf(i){
    var n = (NI(i.id,'name')||'').trim(), c = (NI(i.id,'caption')||'').trim();
    var norm = function(x){ return x.replace(/[\s.،؛]+$/,''); };
    return (c && norm(c) !== norm(n)) ? c : '';
  }
  function recordPlate(i){
    return '<p class="nm">' + (NI(i.id,'name')||'') + '</p>' +
      (capOf(i) ? '<p class="cap">' + capOf(i) + '</p>' : '') +
      '<p class="cr">' + creditLine(i) + '</p>' +
      '<p class="plate-note">' + T('ui.plate_not_in_build') + '</p>';
  }
  function NV(id){ return I18N ? I18N.NV(id) : ''; }
  function NL(id){ return I18N ? I18N.NL(id) : ''; }
  function NP(id){ return (I18N && I18N.NP) ? I18N.NP(id) : ''; }
  function NR(id){ return (I18N && I18N.NR) ? I18N.NR(id) : ''; }
  /* The credit is a template, not a stored sentence: maker, repository and
     licence are facts and each language orders them its own way. */
  function creditLine(i){
    var line;
    if (i.collection) line = T('tpl.credit_collection', {maker: i.maker || T('ui.unknown'),
      collection: i.collection, repo: i.repo || T('ui.unavailable'), rights: i.rights || T('ui.unverified')});
    else if (i.maker && i.repo && i.rights) line = T('tpl.credit', {maker: i.maker, repo: i.repo, rights: i.rights});
    else line = i.credit || '';
    /* the record holds a date and a precision for every image; the page shows
       both, and says so plainly when the date is not established */
    if (i.date){
      var PREC = {undated:'ui.precision.undated', year:'ui.precision.year', month:'ui.precision.month', circa:'ui.precision.circa', range:'ui.precision.range'};
      var p = i.precision && i.precision !== 'day' ? ' (' + T(PREC[i.precision] || 'ui.precision.year') + ')' : '';
      line += ' · ' + i.date + p;
    } else {
      line += ' · ' + T('ui.date_not_stated');
    }
    return line;
  }
  var E = {}; D.entities.forEach(function(e){ E[e.id] = e; });
  var S = {}; (D.sources || []).forEach(function(x){ S[x.id] = x; });
  var svg = document.querySelector('svg.map');
  var regions = Array.prototype.slice.call(svg.querySelectorAll('.rg'));
  var readout = document.querySelector('.readout');
  var enterBtn = document.querySelector('.enter');
  var who = readout.querySelector('.who');
  var sel = null;
  var marks = Array.prototype.slice.call(document.querySelectorAll('.mark'));

  function nameOf(id){ return N(id); }
  /* The shell ships with the source language written into it: the map's region
     titles, the marks, the readout's default line, the buttons. Those are
     strings like any other, so they are set from the store on every language
     change rather than left to be found and rewritten afterwards. */
  function hydrateShell(){
    document.title = T('ui.page_title');
    var cm = document.querySelector('nav.crumbs'); if (cm) cm.setAttribute('aria-label', T('ui.crumbs_label'));
    var ls = document.querySelector('.langsel'); if (ls) ls.setAttribute('aria-label', T('ui.language'));
    var mp = document.querySelector('svg.map'); if (mp) mp.setAttribute('aria-label', T('ui.map_label'));
    var en = document.querySelector('.enter'); if (en) en.textContent = T('ui.enter_button') + ' ' + T('ui.arrow');
    var al = document.querySelector('.alt a'); if (al) al.textContent = T('ui.kicker.index') + ' ' + T('ui.arrow');
    var hm = document.querySelector('.crumbs a[href="#/"]'); if (hm) hm.textContent = T('ui.syria');
    var wh = document.querySelector('.readout .who'); if (wh && !sel) wh.textContent = T('ui.choose_gov');
    var ft = document.querySelector('.foot span'); if (ft) ft.textContent = T('ui.boundaries');
    var tm = document.querySelector('.foot a[href="#/"]'); if (tm) tm.textContent = T('ui.to_map');
    var tf = document.querySelector('.themefollow'); if (tf) tf.textContent = T('ui.theme_follow');
    Array.prototype.forEach.call(document.querySelectorAll('.govrow[data-gov]'), function(a){
      var n = a.querySelector('.n');
      if (n) n.textContent = N('gov:' + a.getAttribute('data-gov'));
    });
    Array.prototype.forEach.call(document.querySelectorAll('path.rg[data-gov]'), function(p){
      var nm = N('gov:' + p.getAttribute('data-gov'));
      p.setAttribute('aria-label', nm);
      var t = p.querySelector('title'); if (t) t.textContent = nm;
      var lab = p.nextElementSibling;
      if (lab && lab.classList && lab.classList.contains('rg-label')) lab.textContent = nm;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.mark[data-href]'), function(m){
      var h = m.getAttribute('data-href') || '';
      var id = h.replace('#/', '').replace('/', ':');
      var nm = N(id);
      m.setAttribute('aria-label', nm);
      var t = m.querySelector('title'); if (t) t.textContent = nm;
    });
  }
  function setSel(govId, silent){
    sel = govId;
    regions.forEach(function(r){ r.classList.toggle('is-sel', r.getAttribute('data-gov') === govId); });
    marks.forEach(function(m){ m.classList.toggle('is-on', m.getAttribute('data-gov') === govId); });
    document.body.setAttribute('data-mode', govId ? 'focus' : 'national');
    if (govId){
      var nameHtml = '<b>' + nameOf('gov:' + govId) + '</b>';
      if (silent){ setWho(nameHtml, 0); }
      else { flyTo(govFrame(govId), CAM.gov); setWho(nameHtml, CAM.gov); }
      enterBtn.classList.add('is-on');
      enterBtn.setAttribute('aria-label', T('tpl.enter', {name: nameOf('gov:' + govId)}));
      if (!silent) readout.setAttribute('aria-live', 'polite');
    } else {
      setWho(T('ui.choose_gov'), 0);
      if (!silent) flyTo(VB0, CAM.back);
      enterBtn.classList.remove('is-on');
    }
  }
  function go(hash){ location.hash = hash; }

  // the mark keeps a constant size on screen, whatever the map is scaled to
  function sizeMarks(){
    var vb = svg.viewBox.baseVal;
    var w = svg.getBoundingClientRect().width || 1;
    var k = vb.width / w;
    marks.forEach(function(g){
      var ring = g.querySelector('.mk-ring'), dot = g.querySelector('.mk-dot'), hit = g.querySelector('.hit');
      var city = g.classList.contains('mark-city');
      if (dot) dot.setAttribute('r', ((city ? 2.2 : 3.4) * k).toFixed(2));
      if (ring) ring.setAttribute('r', ((city ? 9.0 : 3.4) * k).toFixed(2));
      if (hit) hit.setAttribute('r', ((city ? 9.0 : 5.0) * k).toFixed(2));
      if (hit) hit.setAttribute('stroke-width', ((city ? 9.0 : 10.0) * k).toFixed(2));
      if (ring) ring.setAttribute('stroke-width', (1.2 * k).toFixed(2));
    });
  }
  window.addEventListener('resize', sizeMarks);

  marks.forEach(function(g){
    function open(){
      var dest = g.getAttribute('data-href');
      if (REDUCED){ go(dest); return; }
      flyTo(markFrame(g), CAM.place, function(){ go(dest); });
    }
    g.addEventListener('click', function(ev){ ev.stopPropagation(); open(); });
    g.addEventListener('keydown', function(ev){
      if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); open(); }
    });
  });

  regions.forEach(function(r){
    var id = r.getAttribute('data-gov');
    r.addEventListener('click', function(){
      if (document.body.dataset.level !== 'syria') { go('#/gov/' + id); return; }
      if (sel === id) { go('#/gov/' + id); } else { setSel(id); }
    });
    r.addEventListener('focus', function(){ if (document.body.dataset.level === 'syria') readout.setAttribute('aria-live', 'polite'); });
    r.addEventListener('keydown', function(ev){
      if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault();
        setSel(id, true); go('#/gov/' + id); }
    });
  });
  enterBtn.addEventListener('click', function(){ if (sel) go('#/gov/' + sel); });

  // ---- rendering, all from the archive ----------------------------------
  /* a hero plate is a hero, not a plate in the sequence: it must not appear twice */
  function imagesOf(id){ return D.images.filter(function(i){ return i.entity === id && !i.hero3d && !i.retired; }); }
  function accepted(c){ return !c.publication || c.publication === 'accepted'; }
  function claimsOf(id){ return D.claims.filter(function(c){ return c.subject === id && accepted(c); }); }
  function kidsOf(id){ return (D.children[id] || []).map(function(k){ return E[k]; }).filter(Boolean); }

  function fig(i, first){
    if (!hasAsset(i.tile || i.local)) return '<figure class="fig-record"><figcaption>' + recordPlate(i) + '</figcaption></figure>';
    var src = 'assets/' + (i.tile || i.local);
    var cap = capOf(i) ? '<p class="cap">' + capOf(i) + '</p>' : '';
    return '<figure class="plate' + (first ? ' is-first' : '') + '">' +
      '<img src="' + src + '" alt="' + (NI(i.id, 'name') || '') + '" data-band="' + (i.band || 'centre') + '" ' +
      (i.w ? 'width="' + i.w + '" height="' + i.h + '" ' : '') + 'decoding="async" loading="lazy">' +
      '<div class="meta"><p class="nm">' + (NI(i.id, 'name') || '') + '</p>' + cap +
      '<p class="cr">' + creditLine(i) + '</p></div></figure>';
  }
  function nextList(items, label){
    if (!items.length) return '<div class="empty"></div>';
    /* an empty heading is not a heading: where a group carries no name the
       list stands on its own rather than emitting an empty h2 into the page */
    return '<div class="next">' + (label ? '<h2>' + label + '</h2>' : '') +
      '<ul>' + items.join('') + '</ul></div>';
  }

  function renderSyria(){}


  /* A claim is the page's evidence, so it carries its source, the place in
     that source, and the passage itself. Nothing whose publication state is
     not accepted reaches this function. */
  function branchClaims(ids){
    var out=[];
    ids.forEach(function(id){
      D.claims.forEach(function(c){
        if (c.subject === id && accepted(c)) out.push(c);
      });
    });
    return out;
  }
  /* one evidence entry, in the shape the governorate page uses: the source,
     where in it, and the passage itself behind a disclosure */
  function evidenceLine(e, fallback){
    var sid = e.source || fallback;
    return '<p class="cl-s">' + (sid ? srcLink(sid) : '') +
      (e.locator ? ' <span class="cl-l"><span class="cl-lb">' + T('ui.claim_locator') + ':</span> <bdi>' +
        e.locator + '</bdi></span>' : '') + '</p>' +
      (e.quotation ? '<details class="cl-q"><summary>' + T('ui.claim_quote') + '</summary><p dir="auto">' +
        e.quotation + '</p></details>' : '');
  }
  function claimBlock(c){
    /* every evidence entry the record holds, not only the first: a claim can
       rest on several passages, and each is named with its own locator */
    var evs = (c.evidence || []).filter(function(e){ return e && (e.source || e.quotation); });
    if (!evs.length) evs = [{}];
    /* the sentence, the title and the locator each carry their own direction:
       an Arabic title inside an English line cannot reorder the Latin beside
       it, and the label never sits inside a run of the other language */
    return '<li class="cl"><p class="cl-t" dir="auto">' + claimText(c) + '</p>' +
      evs.map(function(ev){ return evidenceLine(ev, (c.sources || [])[0]); }).join('') +
      (c.reason_ar ? '<p class="cl-why"><span class="cl-wl">' + T('ui.claim_why') + '</span> <bdi>' + c.reason_ar + '</bdi></p>' : '') +
      '</li>';
  }
  /* What this page holds, counted from what it renders: a number and what it
     counts, each line a plain link to its own section. No line appears for a
     section that is not on the page, and no number is estimated. */
  function inventory(cl, geo, groups, limitsHtml){
    var withLoc = cl.filter(function(c){ return ((c.evidence || [])[0] || {}).locator; }).length;
    var marks = (geo.match(/class="gp"/g) || []).length;
    var marked = (geo.match(/class="geo-c"/g) || []).length;
    var plates = groups.reduce(function(n, gr){ return n + gr.imgs.length; }, 0);
    var limits = (limitsHtml.match(/<li[ >]/g) || []).length;
    /* in the order the sections run: the map, the pictures, the claims, the
       limits. The counts are unchanged; only the order follows the page. */
    var rows = [];
    if (marks) rows.push(['#gov-geo', marks,
      marked === marks ? T('ui.inv_geo_all') : T('ui.inv_geo_some', { n: marked })]);
    if (plates) rows.push(['#gov-plates', plates, T('ui.inv_plates')]);
    if (cl.length) rows.push(['#gov-claims', cl.length,
      withLoc === cl.length ? T('ui.inv_claims_all') : T('ui.inv_claims_some', { n: withLoc })]);
    if (limits) rows.push(['#gov-limits', limits, T('ui.inv_limits')]);
    if (!rows.length) return '';
    return '<nav class="inv" aria-label="' + T('ui.inv_label') + '"><ul class="inv-list">' +
      rows.map(function(r){
        return '<li><a href="' + r[0] + '"><span class="inv-n">' + r[1] + '</span> ' +
          '<span class="inv-k">' + r[2] + '</span></a></li>';
      }).join('') + '</ul></nav>';
  }
  function renderGov(gid){
    var g = E['gov:' + gid];
    if (!g) return;
    var el = document.getElementById('level-gov');
    var imgs = imagesOf(g.id);
    var kids = kidsOf(g.id);
    /* A record that belongs to an archival collection can never open a
       governorate page. He said it on 29 December: the governorates carry no
       old photograph and no black and white; old plates belong to the history
       section. So the opening plate is the first image that is not part of a
       collection, and where the archive has none the page opens on its own
       typography and says so rather than falling back to an old plate. */
    var hero = null;
    for (var hi = 0; hi < imgs.length; hi++){
      if (!imgs[hi].collection) { hero = imgs[hi]; break; }
    }
    /* a place the archive holds no coordinate for is marked in its own row:
       the map cannot show it, and the row says so rather than leaving the
       reader to notice that the count and the list disagree */
    var rows = kids.map(function(k){
      var onMap = (D.places || []).some(function(pl){ return pl.entity === k.id; });
      return '<li><a href="#' + (k.level === 'city' ? '/city/' : '/landmark/') + (k.id ? k.id.replace(/^(city|landmark):/, '') : gid) + '">' +
        '<span class="big">' + N(k.id) + '</span>' +
        '<span class="small">' + (k.level === 'city' ? T('ui.city') : T('ui.kicker.landmark')) +
          (onMap ? '' : ' <span class="tag">' + T('ui.tag.no_map_pos') + '</span>') + '</span></a></li>';
    });
    var prov = (g.name_ar_status === 'provisional');
    /* plates as a sequence, grouped by what they show */
    var groups = [];
    groups.push({ id: g.id, imgs: imgs.slice(1) });
    kids.forEach(function(k){
      var ks = imagesOf(k.id);
      if (ks.length) groups.push({ id: k.id, imgs: ks });
    });
    var branchIds = [g.id].concat(kids.map(function(k){ return k.id; }));
    var cl = branchClaims(branchIds);

    /* The page is built twice. The first pass writes it with no records on it
       and collects every source the page cites; the footer then holds those
       records, and the second pass writes each citation as a link to the
       record it names. What is listed at the foot is exactly what is cited
       above it, because it is the same walk. */
    var cited = [];
    function build(){
      /* the subtitle says what the reader is looking at; the provisional
         status rides on the title itself, visible without a tap, so the word
         محافظة cannot be read as a claim that the name is settled */
      var head = '<div class="gov-head"><div class="gov-titles">' +
        '<h1 class="title">' + N(g.id) + '</h1>' +
        /* the provisional tag sits beside the heading, not inside it: inside,
           the heading's own text and accessible name read as "Latakia
           provisional name", which asserts the tag as part of the place's name
           and is the opposite of what the tag is for */
        (prov ? '<span class="tag">' + T('ui.prov_name') + '</span>' : '') +
        '<p class="prov">' + T('ui.governorate') + '</p>' +
        '</div></div>';
      var rec = prov && !g.documented_by ? '<p class="rec-note">' + T('ui.name_undocumented') + '</p>' : '';
      var noPlate = !hero ? '<p class="plate-note">' + T('ui.no_modern_plate') + '</p>' : '';
      var heroHtml = hero ? '<figure class="hero">' +
        (hasAsset(hero.tile || hero.local)
          ? '<span class="hero-frame"><picture>' +
            (hero.local_tall ? '<source media="(max-width:719px)" srcset="assets/' + hero.local_tall + '">' : '') +
            '<img class="plx" data-plx="hero" src="assets/' + (hero.tile || hero.local) + '" alt="' + (hero.alt || NI(hero.id,'name') || '') + '" width="' + (hero.w || 1600) + '" height="' + (hero.h || 960) + '">' +
            '</picture></span>'
          : '') +
        '<figcaption><span class="cap">' + (capOf(hero) || NI(hero.id,'name') || '') + '</span>' +
        '<span class="cr">' + creditLine(hero) + '</span>' +
        '<details class="rec-det"><summary>' + T('set.record') + '</summary>' + record(hero) + '</details>' +
        '</figcaption></figure>' : '';
      /* the archive's own geometry, cloned from the national map, cropped to
         the places this governorate has coordinates for */
      var geo = geoBlock(String(g.id).replace(/^gov:/, ''), kids);
      var seq = groups.filter(function(gr){ return gr.imgs.length; }).map(function(gr){
        return '<h2 class="seq-h">' + N(gr.id) + '</h2>' +
          gr.imgs.map(function(i){ return plate(i, false); }).join('');
      }).join('');
      var claimsNote = '<p class="claims-note">' + T('ui.claims_note_tpl').replace('{n}', cl.length) + '</p>';
      var claimsSec = cl.length
        ? '<section class="claims" id="gov-claims"><h2 class="sec-h">' + T('ui.claims_title') + '</h2><ul class="cl-list">' +
          cl.map(claimBlock).join('') + '</ul></section>'
        : '';
      var limitsHtml = limitsBlock(g.id, true);
      var platesSec = seq ? '<h2 class="sec-h" id="gov-plates">' + T('ui.plates_title') + '</h2>' + seq : '';
      var places = kids.length
        ? '<div class="places" id="gov-places">' + nextList(rows, T('ui.into_gov')) + '</div>'
        : (kids.length ? '' : '<p class="endnote">' + T('ui.end_gov') + '</p>');
      var inv = inventory(cl, geo, groups, limitsHtml);
      /* names short enough that all six sit inside one phone row: a section
         the reader cannot see in the strip has not been announced at all */
      var tocItems = [];
      if (kids.length) tocItems.push(['#gov-places', T('ui.toc_places')]);
      if (geo) tocItems.push(['#gov-geo', T('ui.toc_map')]);
      if (platesSec) tocItems.push(['#gov-plates', T('ui.toc_plates')]);
      if (claimsSec) tocItems.push(['#gov-claims', T('ui.toc_claims')]);
      if (limitsHtml) tocItems.push(['#gov-limits', T('ui.toc_limits')]);
      if (cited.length) tocItems.push(['#gov-sources', T('ui.toc_sources')]);
      return { head: head, hero: heroHtml + noPlate, rec: rec, note: claimsNote, inv: inv,
        toc: tocStrip(tocItems), places: places, geo: geo, plates: platesSec,
        claims: claimsSec, limits: limitsHtml,
        alt: '<p class="alt"><a href="#/index/' + g.site_id + '">' + T('ui.gov_index') + ' ←</a></p>' };
    }
    recordIds = null; citedIds = {};
    build();
    cited = Object.keys(citedIds).sort();
    citedIds = null;
    recordIds = {};
    cited.forEach(function(id){ recordIds[id] = 1; });
    var page = build();
    el.innerHTML = page.head + page.hero + page.rec + page.note + page.inv + page.toc +
      page.places + page.geo + page.plates + page.claims + page.limits +
      sourcesFooter(cited) + page.alt;
    Array.prototype.forEach.call(el.querySelectorAll('.mk'), function(b, i){ b.textContent = i + 1; });
    /* the seams and the footer are measured against the page that was just
       written, so they are rebuilt here rather than guessed at from a timer */
    if (window.seamsRefresh) window.seamsRefresh();
  }

  /* The locator: the country drawn as a hairline and this governorate filled
     solid, its name under it at 11px. No markers, no leaders, no callouts: the
     places are in the table below with their coordinates and their sources, and
     the map is not an index of them. */
  function geoBlock(gid, kids){
    var src = document.querySelector('svg.map');
    if (!src) return '';
    var shape = src.querySelector('path.rg[data-gov="' + gid + '"]');
    var marks = src.querySelectorAll('g.mark[data-gov="' + gid + '"]');
    if (!shape) return '';
    var pts = [];
    var coord = {};
    (D.places || []).forEach(function(pl){
      var a = (pl.assertions || []).filter(function(x){ return x.id === pl.used; })[0] || (pl.assertions || [])[0];
      if (!a || typeof a.lat !== 'number') return;
      var acc = a.accuracy_m;
      var dp = acc >= 1000 ? 2 : acc >= 100 ? 3 : acc >= 10 ? 3 : 4;
      coord[pl.entity] = {
        text: a.lat.toFixed(dp) + ', ' + a.lon.toFixed(dp),
        acc: (typeof acc === 'number' ? acc : null),
        src: a.source || null
      };
    });
    Array.prototype.forEach.call(marks, function(m){
      var c = m.querySelector('.mk-dot');
      if (!c) return;
      var href = m.getAttribute('data-href') || '';
      var ent = href.replace(/^#\//, '').replace(/\//, ':');
      pts.push({ label: (m.getAttribute('aria-label') || ''), href: href, coord: coord[ent] || '' });
    });
    if (!pts.length) return '';
    var ug = pts.filter(function(p){ return /أوغاريت|Ugarit/i.test(p.label); })[0];
    var rel = ug ? '<p class="rel-note">' + T('ui.rel_lead') + '</p>' : '';
    var line = Array.prototype.map.call(src.querySelectorAll('path.rg'), function(p){
      return '<path class="loc-line" d="' + p.getAttribute('d') + '"/>';
    }).join('');
    return '<section class="geo" id="gov-geo"><h2 class="sec-h">' + T('ui.geo_title') + '</h2>' +
      '<figure class="geo-map"><svg class="loc" viewBox="' + (src.getAttribute('viewBox') || '') + '" role="img" aria-label="' + N('gov:' + gid) + '">' +
        line + '<path class="loc-fill" d="' + shape.getAttribute('d') + '"/></svg>' +
      '<figcaption class="geo-cap">' + N('gov:' + gid) + '</figcaption></figure>' +
      '<div class="geo-txt"><p class="geo-lead">' + T('ui.geo_lead') + '</p>' +
      '<ul class="geo-list">' + pts.map(function(p, i){ return '<li><span class="geo-n">' + (i + 1) + '</span><a href="' + (p.href || '#') + '">' + p.label + '</a>' +
        (p.coord ? '<span class="geo-c"><span dir="ltr">' + p.coord.text + '</span>' +
            (p.coord.acc !== null ? ' <span class="geo-acc">' + T('ui.acc') + ' ' + T('unit.m', {n: p.coord.acc}) + '</span>' : '') +
            (p.coord.src ? ' ' + srcLink(p.coord.src) + '</span>' : '</span>') + '</span>' : '') + '</li>'; }).join('') + '</ul>' +
      rel + '</div></section>';
  }

  function provTag(e){
    /* The authority's ruling of 23 Dec 2026: the approval of the display form
       stands, and the tag says only that the spelling is not verified in a
       geographic reference. The same ruling places the caveat once per page in
       the knowledge limits, so the inline tag shows only where a record's
       status differs from the page's dominant status. */
    var dom = (D.nameStatus || {}).dominant;
    return (e && e.name_ar_status && e.name_ar_status !== dom)
      ? ' <span class="tag">' + T('ui.provisional') + '</span>' : '';
  }
  function landmarkRow(l, where){
    return '<li><a href="#/landmark/' + l.id.replace('landmark:', '') + '"><span class="big">' +
      N(l.id) + provTag(l) + '</span><span class="small">' + where + '</span></a></li>';
  }

  function renderCity(slug){
    var c = E['city:' + slug] || Object.keys(E).map(function(k){ return E[k]; })
      .filter(function(e){ return e.level === 'city' && govOf(e.id) && govOf(e.id).site_id === slug; })[0];
    if (!c) return;
    recordIds = null;   /* no records section on a city page */
    var el = document.getElementById('level-city');
    var imgs = imagesOf(c.id);
    var areas = kidsOf(c.id);
    var rows = [];
    areas.forEach(function(a){
      if (a.level === 'landmark'){
        rows.push(landmarkRow(a, N(c.id)));
        return;
      }
      kidsOf(a.id).forEach(function(l){
        if (l.level === 'landmark') rows.push(landmarkRow(l, N(a.id)));
      });
    });
    /* No hero on a city page. A city page is mostly a pointer to what is in
       that city, so the word is the object of the first screen, the screen
       ends where its content ends, and the landmarks carry it: the same quiet
       list the places index uses, name on a hairline, each one opening its
       chapter. A photograph the archive happens to hold for the city is an
       ordinary plate below, with its record at the edge, like every other
       photograph here; it does not get to be the page's identity. */
    el.innerHTML = '<p class="kicker">' + T('ui.city') + '</p>' +
      '<h1 class="title">' + N(c.id) + '</h1>' +
      (rows.length ? '<div class="places" id="city-places">' + nextList(rows, T('ui.landmarks')) + '</div>' : '') +
      imgs.map(function(i,n){ return fig(i, n === 0); }).join('') +
      (rows.length ? '' : '<p class="endnote">' + T('ui.end_city') + '</p>') +
      (govOf(c.id) ? '<p class="city-foot"><a href="#/index/' + govOf(c.id).site_id + '">' +
        T('ui.toc_places') + ' · ' + N(govOf(c.id).id) + '</a></p>' : '') +
      limitsBlock(c.id);
  }

  function srcKey(id){ return String(id).replace(/[^a-zA-Z0-9]+/g, '-'); }
  function srcLabel(id){ var x = S[id]; return x ? (x.publisher || x.title || id) : id; }
  /* The source records a page is about to render. A citation is written as a
     link only where its target exists in the document; elsewhere it is the
     same words without an anchor that goes nowhere. */
  var recordIds = null;
  var citedIds = null;   /* collected while a page is built, for its footer */
  function recordIdsFor(structs){
    var used = {};
    structs.forEach(function(s){
      claimsOf(s.id).forEach(function(c){ (c.sources || []).forEach(function(x){ used[x] = 1; }); });
      imagesOf(s.id).forEach(function(i){ if (i.source) used[i.source] = 1; });
    });
    return used;
  }
  function srcLink(id){
    if (citedIds) citedIds[id] = 1;
    var label = '<bdi>' + srcLabel(id) + '</bdi>';
    return (recordIds && recordIds[id])
      ? '<a class="srclink" href="#src-' + srcKey(id) + '">' + label + '</a>'
      : '<span class="srcname">' + label + '</span>';
  }
  function srcList(ids){
    if (!ids || !ids.length) return '';
    return '<p class="srcs">' + T('ui.sources') + ' ' + ids.map(srcLink).join(' · ') + '</p>';
  }
  function basisLabel(b){
    var s = String(b || '').toLowerCase();
    if (!s) return T('ui.date_basis.unverified');
    if (/not established|no capture date/.test(s)) return T('ui.date_basis.unverified');
    var exif = /exif/.test(s), desc = /description/.test(s);
    if (exif && desc) return T('ui.date_basis.exif_desc');
    if (exif) return T('ui.date_basis.exif');
    if (desc || /stated on the image record/.test(s)) return T('ui.date_basis.desc');
    return T('ui.date_basis.unverified');
  }
  /* A claim's text is an archive record, addressed by its id: Arabic is the
     source and a language supplies its own text for the ids it has translated. */
  function claimText(c){
    /* Arabic is the record's own text. In English the record's text_en comes
       first, then a reviewed translation from the store, and only then the
       Arabic, so a missing translation is visible as Arabic rather than
       silently passed off as English. */
    if (I18N && I18N.current() === 'en'){
      return c.text_en || ((I18N.NC && I18N.NC(c.id)) || '') || c.text_ar || '';
    }
    return c.text_ar || '';
  }
  function row(k, v){ return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
  function unk(t){ return '<span class="unk">' + t + '</span>'; }

  function record(i){
    var rows = [], e = E[i.entity];
    if (e) rows.push(row(T('ui.row.subject'), N(e.id)));
    rows.push(row(T('ui.row.maker'), i.maker ? i.maker : unk(T('ui.unknown'))));
    rows.push(row(T('ui.row.holder'), i.holder
      ? i.holder + (i.holder_state === 'documented-association' ? ' <span class="tag">' + T('ui.tag.documented_association') + '</span>' : '')
      : unk(T('ui.unverified'))));
    rows.push(row(T('ui.row.repo'), i.source_url
      ? '<a href="' + i.source_url + '" rel="noopener">' + (i.repo || T('ui.record')) + '</a>'
      : (i.repo || unk(T('ui.unavailable')))));
    rows.push(row(T('ui.row.rights'), i.rights
      ? (i.rights_url ? '<a href="' + i.rights_url + '" rel="noopener">' + i.rights + '</a>' : i.rights)
      : unk(T('ui.unverified'))));
    rows.push(row(T('ui.row.date'), (i.date
      ? '<span dir="ltr">' + i.date + '</span>' + (i.precision && i.precision !== 'day'
          ? ' <span class="tag">' + (i.precision === 'year' ? T('ui.tag.year') : i.precision) + '</span>' : '')
      : unk(T('ui.undated'))) +
      (i.source ? ((recordIds && recordIds[i.source])
        ? ' <a class="basis" href="#src-' + srcKey(i.source) + '">' + basisLabel(i.basis) + '</a>'
        : ' <span class="basis">' + basisLabel(i.basis) + '</span>') : '')));
    if (i.ref) rows.push(row(T('ui.row.ref'), '<span dir="ltr">' + i.ref + '</span>'));
    if (i.ow) rows.push(row(T('ui.row.dims'), '<span dir="ltr">' + i.ow + ' × ' + i.oh + ' px</span>'));
    if (NI(i.id, 'crop') || i.crop_ar) rows.push(row(T('ui.row.processing'), NI(i.id, 'crop') || i.crop_ar));
    if (i.collection) rows.push(row(T('ui.row.collection'), i.collection));
    if (i.identification) rows.push(row(T('ui.row.identification'), i.identification.statement));
    if (i.source) rows.push(row(T('ui.row.source_record'), srcLink(i.source)));
    (function(){
      var said = [];
      (D.claims || []).forEach(function(c){
        if (c.subject !== i.id) return;
        (c.evidence || []).forEach(function(e){
          if (e.relation === 'data' && e.quotation && said.indexOf(e.quotation) < 0) said.push(e.quotation);
        });
      });
      if (said.length) rows.push(row(T('ui.row.file_says'), '<bdi>' + said.join(' · ') + '</bdi>'));
    })();
    /* an empty field reads as a broken record, not as an honest absence */
    rows = rows.map(function(r){
      var isDesc = /row\.desc/.test(r);
      return r.replace(/<dd([^>]*)>\s*<\/dd>/, function(m, attr){
        return '<dd' + attr + ' class="unk">' + T(isDesc ? 'ui.desc_absent' : 'ui.absent') + '</dd>';
      });
    });
    return '<dl class="rec">' + rows.join('') + '</dl>';
  }

  function plate(i, first){
    if (!hasAsset(i.tile || i.local)) return '<div class="plate-record">' + recordPlate(i) + '</div>';
    var src = 'assets/' + (i.tile || i.local);
    return '<figure class="plate' + (first ? ' is-first' : '') + '" id="' + srcKey(i.id) + '">' +
      '<img src="' + src + '" alt="' + (NI(i.id, 'name') || '') + '" data-band="' + (i.band || 'centre') + '" ' +
      (i.w ? 'width="' + i.w + '" height="' + i.h + '" ' : '') + 'decoding="async" loading="lazy">' +
      '<figcaption><p class="nm">' + (NI(i.id, 'name') || '') + '</p>' +
      (capOf(i) ? '<p class="cap">' + capOf(i) + '</p>' : '') +
      ((NI(i.id, 'caption_note') || i.caption_note) ? '<p class="capnote">' + (NI(i.id, 'caption_note') || i.caption_note) + '</p>' : '') +
      '<p class="cr">' + creditLine(i) + '</p>' + record(i) + '</figcaption></figure>';
  }

  function sectionsOf(l){
    /* a section is a structure of the landmark, or an entity a relation binds to it */
    var own = kidsOf(l.id).filter(function(e){ return e.kind === 'structure'; });
    var rel = [];
    (D.relations || []).forEach(function(r){
      var other = r.subject === l.id ? r.object : (r.object === l.id ? r.subject : null);
      if (!other) return;
      var e = E[other];
      if (!e || own.indexOf(e) >= 0) return;
      rel.push({entity: e, relation: r, direction: r.subject === l.id ? 'out' : 'in'});
    });
    return {own: own, related: rel};
  }

  /* one record entry: the same form inline citations name and the same form
     the page footer lists, with the id an inline citation points at */
  function regItem(id){
    var x = S[id] || {};
    return '<li id="src-' + srcKey(id) + '"><span class="pub">' + (x.publisher || id) + '</span>' +
      (x.title ? ' <span class="ttl">' + x.title + '</span>' : '') +
      '<span class="meta">' +
      (x.url ? '<a class="url" dir="ltr" href="' + x.url + '" rel="noopener">' + x.url + '</a>'
             : '<span class="unk">' + T('ui.no_link') + '</span>') +
      (x.accessed ? '<span class="acc">' + T('ui.accessed') + ' ' + x.accessed + '</span>' : '') +
      '<span class="held">' + (x.held ? T('ui.held') : T('ui.unheld')) + '</span></span></li>';
  }
  /* What kind of source an id is, read from the records rather than from its
     name: a source an image cites is an image record, one a coordinate cites
     is a coordinate source, and anything else the page cites is documentary. */
  function sourceKind(id){
    if ((D.images || []).some(function(i){ return i.source === id; })) return 'image';
    if ((D.places || []).some(function(p){
      return (p.assertions || []).some(function(a){ return a.source === id; });
    })) return 'coord';
    return 'doc';
  }
  /* The sources this page cites, listed once at the foot behind a closed
     disclosure: closed it is one line that counts them, open it is the whole
     list, grouped by what kind of source each one is. */
  function sourcesFooter(ids){
    if (!ids.length) return '';
    var order = [['doc', T('ui.src_group_claims')], ['coord', T('ui.src_group_coords')],
                 ['image', T('ui.src_group_images')]];
    var by = { doc: [], coord: [], image: [] };
    ids.forEach(function(id){ by[sourceKind(id)].push(id); });
    var body = order.filter(function(gr){ return by[gr[0]].length; }).map(function(gr){
      return '<div class="src-group"><h3>' + gr[1] + '</h3><ol class="reg">' +
        by[gr[0]].map(regItem).join('') + '</ol></div>';
    }).join('');
    return '<section class="sources" id="gov-sources"><details class="src-disc">' +
      '<summary>' + T('ui.src_summary', { n: ids.length }) + '</summary>' + body +
      '</details></section>';
  }
  /* names only, no counts: the page's own sections, in the order they run */
  function tocStrip(items){
    if (!items.length) return '';
    return '<nav class="toc" aria-label="' + T('ui.toc_label') + '"><ul>' +
      items.map(function(it){ return '<li><a href="' + it[0] + '">' + it[1] + '</a></li>'; }).join('') +
      '</ul><span class="toc-prog" aria-hidden="true"></span></nav>';
  }
  function apparatus(structs, lid){
    var used = recordIdsFor(structs), noCap = 0, noHolder = 0, total = 0, unheld = {};
    structs.forEach(function(s){
      imagesOf(s.id).forEach(function(i){
        total++; if (!i.caption) noCap++;
        if (!i.holder) noHolder++;
      });
    });
    Object.keys(used).forEach(function(id){ if (!(S[id] && S[id].held)) unheld[id] = 1; });
    var reg = Object.keys(used).sort().map(regItem).join('');
    return '<section class="apparatus"><h2 class="ah">' + T('ui.records') + '</h2><ol class="reg">' + reg + '</ol>' +
      '<h2 class="ah">' + T('ui.unknowns') + '</h2><ul class="unknowns">' +
      '<li>' + T('tpl.unknowns.nocap', {n: noCap, total: total}) + '</li>' +
      '<li>' + T('tpl.unknowns.noholder', {n: noHolder, total: total}) + '</li>' +
      '<li>' + T('tpl.unknowns.unheld', {n: Object.keys(unheld).length}) + '</li>' +
      '</ul></section>';
  }

  /* Two limits carry an approved visitor sentence of the authority's (23 Dec 2026).
     Those sentences now live in the translation store (visitor entries), so the
     archive record stays untouched and each language carries its own wording. */
  function limitsBlock(id, wholeBranch){
    var ls = (D.limits || []).filter(function(x){
      if (!wholeBranch) return (x.applies_to || []).indexOf(id) >= 0;
      /* a governorate's register holds the limits that belong to its own
         branch: one limit written for another governorate stays there. */
      return (x.applies_to || []).some(function(t){
        var g = E[t] ? govOf(t) : null;
        return !!g && g.id === id;
      });
    });
    if (!ls.length) return '';
    var statusItem = '';
    var dom = (D.nameStatus || {}).dominant;
    if (dom === 'provisional' || dom === 'mixed'){
      var scope = (E[id] && E[id].level === 'governorate') ? id : (govOf(id) && govOf(id).site_id);
      var names = (D.entities || []).filter(function(e){
        if (e.name_ar_status !== 'provisional') return false;
        var g = govOf(e.id);
        return g && g.site_id === scope;
      }).map(function(e){ return N(e.id); })
        .filter(function(n, i, a){ return a.indexOf(n) === i; });
      if (names.length){
        statusItem = '<li><p class="limit-main">' + T('ui.provisional') + '</p>' +
          '<p class="limit-detail">' + names.join(T('ui.list_sep')) + '</p></li>';
      }
    }
    return '<section class="limits"' + (wholeBranch ? ' id="gov-limits"' : '') +
      '><h2 class="ah">' + T('ui.limits') + '</h2><ul class="limitlist">' + statusItem +
      ls.map(function(x){
        var shown = NV(x.id);
        var record = NL(x.id) || x.statement_ar || '';
        return '<li id="' + srcKey(x.id) + '">' +
          '<p class="limit-main">' + (shown || record) + '</p>' +
          (shown ? '<p class="limit-detail">' + record + '</p>' : '') +
          /* the consequence prints in the page's own language: the Arabic
             sentence where the archive holds one, the English field where it
             does not. Two limits carry none in either language, by ruling. */
          ((function(){
             var ar = I18N && I18N.current() === 'ar';
             var txt = ar ? (x.consequence_ar || '') : (x.consequence || '');
             return txt ? '<p class="cons">' + txt + '</p>' : '';
           })()) +
          /* One record's six reasons exist only in English. They are kept whole
             and verbatim, but behind a disclosure that names the language in
             its summary, so the reader is told before meeting another script.
             Nothing is translated, paraphrased, cleaned or dropped. */
          ((I18N && I18N.current() === 'ar' && x.held_reasons === 'en' && x.statement)
            ? '<details class="limit-why"><summary>' + T('ui.reasons_en') + '</summary>' +
              '<p class="why-en" lang="en" dir="ltr">' + x.statement + '</p></details>'
            : '') + '</li>';
      }).join('') + '</ul></section>';
  }

  function locationBlock(l){
    var place = (D.places || []).filter(function(x){ return x.entity === l.id; })[0];
    if (!place) return '';
    var rows = place.assertions.map(function(a){
      var method = /@osm$/.test(a.id) ? T('ui.method.osm') : T('ui.method.published');
      var unref = a.unreferenced ? ' <span class="tag">' + T('ui.tag.unreferenced') + '</span>' : '';
      return '<tr><td>' + srcLink(a.source) + '</td><td>' + method + unref + '</td><td dir="ltr">' +
        a.lat.toFixed(6) + ', ' + a.lon.toFixed(6) + '</td><td>' + T('unit.m', {n: a.accuracy_m}) + '</td></tr>';
    }).join('');
    return '<h2 class="ah">' + T('ui.location') + '</h2><table class="conf"><thead><tr><th>' + T('ui.col.source') + '</th><th>' + T('ui.col.method') + '</th>' +
      '<th>' + T('ui.col.coords') + '</th><th>' + T('ui.col.accuracy') + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="confline">' + T('tpl.separation', {distance: '<b>' + T('unit.m', {n: place.separation_m}) + '</b>'}) + '</p>' +
      ((NP(place.entity) || place.used_reason_ar) ? '<details class="why"><summary>' + T('ui.basis_choice') + '</summary><p>' +
        (NP(place.entity) || place.used_reason_ar) + '</p><details class="why-rec"><summary>' + T('ui.record_location') + '</summary>' +
        '<pre dir="ltr">' + String(JSON.stringify(place, null, 1)).replace(/</g, '&lt;') + '</pre>' +
        '</details></details>' : '');
  }

  function containmentBlock(l){
    var out = [];
    (D.relations || []).forEach(function(r){
      var other = r.subject === l.id ? E[r.object] : (r.object === l.id ? E[r.subject] : null);
      if (!other) return;
      /* Predicate labels in Arabic. 'adjacent-to' is «على مقربة من», the
         authority's wording of 23 Dec 2026, chosen because it does not imply
         physical contiguity and keeps the documented distance. A predicate with
         no approved label prints no label rather than Latin. */
      var verb = r.predicate === 'contains'
        ? (r.subject === l.id ? T('ui.pred.contains') : T('ui.pred.contains_landmark'))
        : r.predicate === 'contained-by' ? T('ui.pred.contained_by')
        : r.predicate === 'adjacent-to' ? T('ui.pred.adjacent') : '';
      out.push('<li>' + (verb ? '<span class="rel-verb">' + verb + '</span>' : '') +
        '<span class="rel-name">' + N(other.id) + provTag(other) + '</span>' +
        '<span class="rel-src">' + (r.sources || []).map(srcLink).join(' · ') + '</span>' +
        ((NR(r.id) || r.basis_ar) ? '<details class="why"><summary>' + T('ui.basis_relation') + '</summary><p>' + (NR(r.id) || r.basis_ar) + '</p></details>' : '') +
        '</li>');
    });
    if (!out.length) return '';
    return '<h2 class="ah">' + T('ui.spatial_relation') + '</h2><ul class="rels">' + out.join('') + '</ul>';
  }


  /* A film exists only where the archive holds two dated views of the same
     subject. Its dates and credits come from those two records, never from
     the filename: Qalat's earlier view is recorded as a range, not a year. */
  var VIEWS = {
    'landmark:qalat-salah-ed-din': { poster: 'films/qalat-1934-2006-poster.jpg',
      src: 'films/qalat-1934-2006.mp4', a: 'img:qalat-matson-1934', b: 'img:qalat-general-2006' },
    'landmark:ugarit': { poster: 'films/ugarit-1987-2006-poster.jpg',
      src: 'films/ugarit-1987-2006.mp4', a: 'img:ugarit-general-1987', b: 'img:ugarit-general-2006' },
    'landmark:bosra-theatre': { poster: 'films/bosra-1938-2010-poster.jpg',
      src: 'films/bosra-1938-2010.mp4', a: 'img:bosra-1938-matson', b: 'img:bosra-exterior-2010' }
  };

  /* A date is printed in the shape the record gives it: a range stays a range,
     a year stays a year, and a month or a day is spelled in the reader's
     language rather than left as an ISO fragment. */
  function fmtDate(d){
    if (!d) return '';
    var loc = langCode() === 'ar' ? 'ar' : 'en';
    var m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d))) {
      try { return new Intl.DateTimeFormat(loc, {day:'numeric',month:'long',year:'numeric'})
        .format(new Date(Date.UTC(+m[1], +m[2]-1, +m[3]))); } catch(e){ return d; }
    }
    if ((m = /^(\d{4})-(\d{2})$/.exec(d))) {
      try { return new Intl.DateTimeFormat(loc, {month:'long',year:'numeric'})
        .format(new Date(Date.UTC(+m[1], +m[2]-1, 1))); } catch(e){ return d; }
    }
    return d;
  }


  /* A sourced sentence carries a mark; the source opens level with it in the
     margin, and under the sentence on a phone. A sentence the archive cannot
     support gets no mark at all. */
  var claimNo = 0;
  function srcEntry(id){
    var img = E[id];
    if (img && /^img:/.test(id)) return '<span class="src-plate">' + creditLine(img) + '</span>';
    var s = S[id];
    if (!s) return '<span class="src-plate">' + srcLink(id) + '</span>';
    var bits = [];
    if (s.title) bits.push('<span class="src-t"><bdi>' + s.title + '</bdi></span>');
    if (s.publisher) bits.push('<span class="src-p">' + s.publisher + '</span>');
    if (s.accessed) bits.push('<span class="src-a">' + T('ui.accessed') + ' ' + s.accessed + '</span>');
    var body = bits.join(' · ');
    return s.url ? '<a class="src-u" href="' + s.url + '" rel="noopener">' + body + '</a>' : body;
  }
  function claimRow(c){
    if (!c) return '';
    var txt = claimText(c);
    if (!txt) return '';
    var ids = (c.sources || []).filter(function(v, i, a){ return a.indexOf(v) === i; });
    if (!ids.length) return '<div class="rd"><p class="rd-p" dir="auto">' + txt + '</p></div>';
    claimNo += 1;
    var n = claimNo, dom = 'c' + n;
    return '<div class="rd"><p class="rd-p" dir="auto">' + txt +
      '<button class="mk" type="button" aria-expanded="false" aria-controls="' + dom + '" ' +
      'aria-label="' + T('ui.source_mark') + ' ' + n + '">' + n + '</button></p>' +
      '<aside class="src" id="' + dom + '">' + ids.map(srcEntry).join('') +
      (c.evidence && c.evidence.length
        ? '<div class="ev">' + c.evidence.map(function(e){ return evidenceLine(e, ids[0]); }).join('') + '</div>'
        : '') + '</aside></div>';
  }

  function viewsBlock(lid){
    var f = VIEWS[lid]; if (!f) return '';
    var a = D.images.filter(function(i){ return i.id === f.a; })[0],
        b = f.b ? D.images.filter(function(i){ return i.id === f.b; })[0] : null;
    var da = a ? fmtDate(a.date || '') : '', db = b ? fmtDate(b.date || '') : '';
    var range = /\d{4}-\d{4}/.test(a ? (a.date || '') : '');
    return '<figure class="cut">' +
      '<video class="cut-v" poster="' + f.poster + '" preload="none" muted playsinline ' +
      'width="1280" height="800"><source src="' + f.src + '" type="video/mp4"></video>' +
      '<button class="cut-play" type="button">' + T('ui.views.play') + '</button>' +
      '<figcaption><span class="cut-cap">' + N(lid) + '</span>' +
      '<span class="cut-dates"><span>' + T('ui.views.first') + ': ' + da + '</span>' +
      '<span>' + T('ui.views.second') + ': ' + db + '</span></span>' +
      '<span class="cut-cr">' + (a ? creditLine(a) : '') + (b ? ' · ' + creditLine(b) : '') + '</span>' +
      (range ? '<p class="cut-note">' + T('ui.views.range_note') + '</p>' : '') +
      '</figcaption></figure>';
  }


  /* A depth-layered hero: ONE photograph, five CSS masks over it. Nothing is
     cut into a separate file, so the hero costs no extra bytes; the planes are
     shapes over the same image, and at rest they stack back into the original
     plate exactly. The nearest plane moves about 3% of the section's height
     across the whole scroll of the section; the sky does not move at all. */
  function hero3d(id){
    var img = (D.images || []).filter(function(i){ return i.entity === id && i.hero3d; })[0];
    if (!img) return '';
    var src = 'assets/' + (img.tile || img.local);
    var planes = (img.planes || []);
    var stack = planes.map(function(p, k){
      return '<span class="pl pl-' + k + '" style="clip-path:' + p.clip + ';--f:' + p.f + '">' +
        '<img src="' + src + '" alt="" aria-hidden="true" width="' + (img.w || 1200) + '" height="' + (img.h || 675) + '" decoding="async"></span>';
    }).join('');
    return '<figure class="hero hero3d" data-hero3d>' +
      '<div class="pl-stack">' +
        '<img class="pl-base" src="' + src + '" alt="' + (img.alt || '') + '" width="' + (img.w || 1200) + '" height="' + (img.h || 675) + '">' +
        stack +
      '</div>' +
      '<figcaption><span class="cap">' + (capOf(img) || '') + '</span>' +
      '<span class="cr">' + creditLine(img) + '</span></figcaption></figure>';
  }
  /* ---- a documentary set ------------------------------------------------
     Four photographs of one room are not a gallery: one plate leads, the rest
     are ranked under it in the order the room is read, and a single rule down
     the side carries the plate numbers. Nothing here loads on the page: each
     photograph keeps its sources in data attributes until the reader opens
     the set, and the ones below the first wait for the reader to reach them. */
  function esc(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function photoSet(entityId){
    var sets = (D.photo_sets || []).filter(function(s){ return s.entity === entityId; });
    if (!sets.length) return '';
    return sets.map(function(s){
      var ps = s.plates || [], bodyId = 'dset-body-' + String(s.id).replace(/[^a-z0-9]+/gi, '-');
      var cr = s.collection_record || {};
      var items = ps.map(function(p, i){
        var r = p.renditions || [];
        var big = r.length ? r[r.length - 1] : {file: '', w: p.ow, h: p.oh};
        var srcset = r.map(function(x){ return 'assets/' + x.file + ' ' + x.w + 'w'; }).join(', ');
        var sizes = i === 0 ? '(min-width:720px) 600px, calc(100vw - 54px)' : '(min-width:720px) 470px, calc(78vw - 40px)';
        /* the four facts are the same four on every plate, so they are stated
           once for the set, in the closing block, and not repeated under each
           photograph where the fourth repetition is not read. They stay in the
           data, per item. The plate keeps its caption, its catalogued title and
           the way to its own original. */
        return '<li class="dset-pl' + (i === 0 ? ' is-lead' : '') + '">' +
          '<figure>' +
          '<span class="dset-img"><span class="dset-wait" aria-hidden="true">' + esc(p.plate) + '</span>' +
            '<img alt="' + esc(p.caption || '') + '"' +
            ' data-src="assets/' + esc(big.file) + '"' +
            (srcset ? ' data-srcset="' + esc(srcset) + '"' : '') +
            ' data-plate="' + esc(p.plate) + '"' +
            ' sizes="' + sizes + '" width="' + p.ow + '" height="' + p.oh + '" decoding="async"></span>' +
          '<figcaption>' +
            '<span class="dset-no">' + T('set.plate') + ' <bdi>' + esc(p.plate) + '</bdi></span>' +
            '<span class="cap">' + esc(p.caption || '') + '</span>' +
            '<span class="dset-fr"><bdi>' + T('set.catalogued') + '</bdi> <span dir="ltr">' + esc(p.title_fr) + '</span></span>' +
            '<span class="dset-src"><a href="' + esc(p.source_url) + '" rel="noopener">' + T('set.source_link') + '</a></span>' +
          '</figcaption></figure></li>';
      }).join('');
      var coll = '<details class="rec-det dset-coll"><summary>' + T('set.collection_record') + '</summary>' +
        '<dl class="rec">' +
          row(T('ui.row.maker'), esc(cr.maker || '')) +
          row(T('ui.row.repo'), cr.url ? '<a href="' + esc(cr.url) + '" rel="noopener">' + esc(cr.repo || '') + '</a>' : esc(cr.repo || '')) +
          row(T('set.date'), '<bdi>' + esc(cr.date || '') + '</bdi>') +
          row(T('ui.row.rights'), esc(cr.rights || '')) +
          row(T('set.enquiry'), esc(cr.enquiry || '')) +
        '</dl></details>';
      return '<section class="dset" id="' + esc(String(s.id).replace(/[^a-z0-9]+/gi, '-')) + '">' +
        '<h2 class="dset-h">' + esc(s.heading || '') + '</h2>' +
        '<p class="dset-title">' + esc(s.title || '') + '</p>' +
        '<p class="dset-lede">' + esc(s.description || '') + '</p>' +
        '<button class="dset-open" type="button" aria-expanded="false" aria-controls="' + bodyId + '">' +
          '<span class="dset-open-t">' + T('set.open') + '</span>' +
          '<span class="dset-open-s">' + T('tpl.count_plates').replace('{n}', ps.length) + '</span>' +
        '</button>' +
        '<div class="dset-body" id="' + bodyId + '" hidden>' +
          '<ol class="dset-seq" role="list">' + items + '</ol>' +
          '<p class="cr dset-rights">' + esc(s.rights_statement || '') +
            (s.limits_statement ? ' ' + esc(s.limits_statement) : '') + '</p>' +
          coll +
        '</div></section>';
    }).join('');
  }

  function renderLandmark(lid){
    var l = E[lid];
    if (!l) return;
    claimNo = 0;
    var el = document.getElementById('level-landmark');
    var lede = claimsOf(l.id).filter(function(c){ return /lede/.test(c.id); })[0];
    var parts = sectionsOf(l);
    var all = parts.own.slice();
    parts.related.forEach(function(r){ all.push(r.entity); });
    /* every entity this page will render, known before the first citation is
       written, so the records list and the links that point at it agree */
    recordIds = recordIdsFor(all);
    var secs = parts.own.map(function(s){ return section(s, null); });
    parts.related.forEach(function(r){ secs.push(section(r.entity, r.relation)); });
    el.innerHTML = '<p class="kicker">' + T('ui.kicker.landmark') + '</p><h1 class="title">' + N(l.id) + provTag(l) + '</h1>' +
      hero3d(l.id) +
      claimRow(lede) +
      photoSet(l.id) +
      containmentBlock(l) +
      (function(){ var im = imagesOf(l.id), views = viewsBlock(l.id);
        if (views) return views + im.slice(1).map(function(i){ return plate(i, false); }).join('');
        return im.map(function(i,n){ return plate(i, n === 0); }).join(''); })() + secs.join('') +
      locationBlock(l) + limitsBlock(l.id) + apparatus(all, l.id);
    /* marks are numbered in reading order, so a missing number always
       means a missing source and never a rendering slip */
    Array.prototype.forEach.call(el.querySelectorAll('.mk'), function(b, i){ b.textContent = i + 1; });
    /* the seams and the footer are measured against the page that was just
       written, so they are rebuilt here rather than guessed at from a timer */
    if (window.seamsRefresh) window.seamsRefresh();
  }

  function section(s, relation){
    var cs = claimsOf(s.id);
    var title = cs.filter(function(c){ return /title/.test(c.id); })[0];
    var intro = cs.filter(function(c){ return /intro/.test(c.id); })[0];
    var num = title ? (String(title.id).match(/sec(\d+)/) || [])[1] : null;
    var rel = (relation && (relation.predicate === 'contains' || relation.predicate === 'contained-by'))
      ? '<p class="relnote">' + T('ui.relation_note') + '</p>'
      : '';
    return '<section class="sec" id="sec' + (num || '') + '">' +
      '<p class="num">' + (num || '') + '</p>' +
      '<h3>' + (title ? claimText(title) : N(s.id)) + '</h3>' +
      (title ? srcList(title.sources) : '') +
      (title && title.evidence && title.evidence.length
        ? '<details class="sec-ev"><summary>' + T('ui.evidence') + '</summary>' +
          title.evidence.map(function(e){ return evidenceLine(e, (title.sources || [])[0]); }).join('') + '</details>'
        : '') + rel +
      claimRow(intro) +
      imagesOf(s.id).map(plate).join('') + '</section>';
  }

  function chainOf(id){
    var out = [], e = E[id];
    while (e){ out.unshift(e); e = e.parent ? E[e.parent] : null; }
    return out;
  }
  function govOf(id){
    var c = chainOf(id).filter(function(e){ return e.level === 'governorate'; });
    return c.length ? c[c.length - 1] : null;
  }
  function hrefOf(e){
    if (e.level === 'landmark') return '#/landmark/' + e.id.replace('landmark:', '');
    if (e.level === 'city'){ return '#/city/' + e.id.replace('city:', ''); }
    if (e.level === 'area'){
      var l = Object.keys(E).map(function(k){ return E[k]; })
        .filter(function(x){ return x.level === 'landmark' && x.parent === e.id; })[0];
      return l ? '#/landmark/' + l.id.replace('landmark:', '') : '#/';
    }
    if (e.level === 'governorate') return '#/gov/' + e.site_id;
    return '#/';
  }
  function renderIndex(gid){
    var el = document.getElementById('level-index');
    recordIds = null;   /* no records section on the places index */
    var all = Object.keys(E).map(function(k){ return E[k]; })
      .filter(function(e){ return e.level === 'city' || e.level === 'landmark'; });
    var places = all.filter(function(e){
      if (gid && (!govOf(e.id) || govOf(e.id).site_id !== gid)) return false;
      if (e.level === 'area') return Object.keys(E).some(function(k){
        return E[k].level === 'landmark' && E[k].parent === e.id; });
      return true;
    });
    var rows = places.map(function(e){
      var path = chainOf(e.id).slice(1, -1).map(function(x){ return N(x.id); }).join(' · ');
      return '<li><a href="' + hrefOf(e) + '"><span class="big">' + N(e.id) + provTag(e) + '</span>' +
        '<span class="small">' + path + '</span></a></li>';
    });
    var g = gid ? E['gov:' + gid] : null;
    el.innerHTML = '<p class="kicker">' + T('ui.kicker.index') + '</p>' +
      '<h1 class="title">' + (g ? N(g.id) : T('ui.places')) + '</h1>' +
      '<p class="count">' + T('tpl.count_places', {n: places.length}) + '</p>' +
      nextList(rows, '') +
      /* the archive's own bibliography, counted. The figure is the length of
         the sources list in the data file, never a written-in number. */
      '<p class="src-count"><span class="lbl">' + T('ui.sources').replace(/[:：]\s*$/, '') +
        '</span> <span class="n" data-count-to="0">0</span></p>';
  }


  // ---- language: only a complete language is offered ----------------------
  var LANG_KEY = 'atlas-lang';
  var langMask = null;
  var switching = false;
  function langCode(){ return document.documentElement.getAttribute('data-lang') || 'ar'; }
  /* There is no walker over the DOM any more: a string is asked for by key
     where it is rendered, so nothing has to be found again afterwards. */
  function setLang(code){
    /* direction and typeface travel with the language: I18N.set applies both */
    if (!(I18N && I18N.set(code))) return false;
    try { localStorage.setItem(LANG_KEY, code); } catch (e) {}
    hydrateShell();
    repaint();
    var sel = document.querySelector('.langsel');
    if (sel) sel.value = code;
    return true;
  }
  function switchLang(code){
    if (switching || code === langCode()) return false;
    if (!(window.LANGS_OFFERED || []).some(function(l){ return l.code === code; })) return false;
    if (REDUCED){ return setLang(code); }
    if (!langMask){
      langMask = document.createElement('div');
      langMask.className = 'langmask';
      document.body.appendChild(langMask);
    }
    switching = true;
    langMask.classList.add('on');
    requestAnimationFrame(function(){ langMask.classList.add('vis'); });
    setTimeout(function(){
      setLang(code);
      var ready = Promise.race([
        (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve(),
        new Promise(function(r){ setTimeout(r, 120); })
      ]);
      ready.then(function(){
        setTimeout(function(){
          if (langMask) langMask.classList.remove('vis');
          /* the veil must never be removed by a transition completing: reduced
             motion, a background tab or a dropped frame would leave the reader
             behind it. Take the node out on a timer whatever the transition did. */
          setTimeout(function(){
            if (langMask){
              langMask.classList.remove('on', 'vis');
              if (langMask.parentNode) langMask.parentNode.removeChild(langMask);
              langMask = null;
            }
            switching = false;
          }, 260);
        }, 70);
      });
    }, 190);
    return true;
  }
  var langSel = document.querySelector('.langsel');
  if (langSel){
    langSel.innerHTML = (window.LANGS_OFFERED || []).map(function(l){
      return '<option value="' + l.code + '">' + l.name + '</option>';
    }).join('');
    langSel.value = langCode();
    langSel.addEventListener('change', function(){ switchLang(langSel.value); });
  }
  window.LANG = {switch: switchLang, current: langCode, offered: function(){ return (window.LANGS_OFFERED || []).map(function(l){ return l.code; }); }};

  // ---- theme: follow the system unless the visitor overrides it ----------
  // The switch itself is a utility of its own: a radial wash of the target
  // paper from the control's centre, the swap made under full coverage, then
  // a fade. Nothing on the page is ever seen in an intermediate colour.
  var THEME_KEY = 'atlas-theme';
  var themeBtn = document.querySelector('.themebtn');
  var themeFollow = document.querySelector('.themefollow');
  var longPressed = false;
  function sysNight(){
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function themeNow(){
    return document.documentElement.getAttribute('data-theme') || (sysNight() ? 'night' : 'day');
  }
  /* the pill carries the state itself: the knob travels and the icon morphs,
     so there is no glyph to swap here, only the label for a screen reader */
  function themeGlyph(){
    if (!themeBtn) return;
    var t = themeNow();
    themeBtn.setAttribute('aria-label', t === 'night' ? T('ui.day_mode') : T('ui.night_mode'));
  }
  /* The theme switch: the whole page's tone travels to the other theme over
     about a second, front-loaded, and the geometry does not move. Measured
     from the reel he sent: 188 to 27.7 in 1.15 s on the way down, 28 to 188
     in 1.0 s on the way up, no wipe and no clip. The pill's knob and its icon
     run on their own clock beside it. */
  var ThemeSwitch = (function(){
    var busy = false;
    var FADE_MS = 1100;
    var SETTLE_MS = 1250;
    function write(t){
      var root = document.documentElement;
      root.setAttribute('data-theme', t);
      try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', t === 'night' ? '#0E0C08' : '#F3EEE2');
      themeGlyph();
    }
    function to(target, origin){
      var root = document.documentElement;
      var t = target || (themeNow() === 'night' ? 'day' : 'night');
      if (REDUCED){ write(t); return true; }
      if (busy) return false;
      busy = true;
      root.classList.add('theme-fade');
      write(t);
      setTimeout(function(){
        root.classList.remove('theme-fade');
        busy = false;
      }, SETTLE_MS);
      return true;
    }
    return {to: to, busy: function(){ return busy; },
            pressAt: function(p){}};
  })();
  if (themeBtn){
    /* the circle starts where the finger landed, not at the screen's centre */
    themeBtn.addEventListener('pointerdown', function(ev){
      ThemeSwitch.pressAt({x: ev.clientX, y: ev.clientY});
    }, {passive: true});
    themeBtn.addEventListener('click', function(){
      if (longPressed){ longPressed = false; return; }
      ThemeSwitch.to(themeNow() === 'night' ? 'day' : 'night', themeBtn);
    });
    var pressTimer = null;
    themeBtn.addEventListener('pointerdown', function(){
      longPressed = false;
      pressTimer = setTimeout(function(){
        pressTimer = null; longPressed = true;
        ThemeSwitch.to(null, themeBtn);
      }, 600);
    });
    var clearPress = function(){ if (pressTimer){ clearTimeout(pressTimer); pressTimer = null; } };
    themeBtn.addEventListener('pointerup', clearPress);
    themeBtn.addEventListener('pointerleave', clearPress);
    themeBtn.addEventListener('pointercancel', clearPress);
  }
  if (themeFollow) themeFollow.addEventListener('click', function(){
    if (!document.documentElement.getAttribute('data-theme')) return;
    ThemeSwitch.to(null, themeFollow);
  });
  if (window.matchMedia){
    var mqTheme = window.matchMedia('(prefers-color-scheme: dark)');
    var onScheme = function(){
      themeGlyph();
      if (!document.documentElement.getAttribute('data-theme')){
        /* not a visitor action: no choreography, the tokens simply follow */
        document.documentElement.classList.add('theming');
        setTimeout(function(){ document.documentElement.classList.remove('theming'); }, 30);
      }
    };
    if (mqTheme.addEventListener) mqTheme.addEventListener('change', onScheme);
    else if (mqTheme.addListener) mqTheme.addListener(onScheme);
  }
  themeGlyph();

  // ---- motion: the authority's specification of 23 Dec 2026 --------------
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (window.matchMedia){
    var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var onReduce = function(){ REDUCED = mqReduce.matches; };
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', onReduce);
    else if (mqReduce.addListener) mqReduce.addListener(onReduce);
  }
  var CAM = {level: 500, gov: 500, place: 500, back: 500};
  var EASE_OUT = 'cubic-bezier(0,0,.2,1)';
  /* the base frame carries 8 units of padding on every side: a camera frame that
   ends exactly on the drawing clips the outermost label by a pixel, and moving
   the label to suit the frame is the wrong repair */
  var VB0 = {x: -150.0, y: -45.8, w: 1236.0, h: 991.7};
  var camToken = 0;
  function clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function easeAt(p){                       /* ease-out, the camera's curve */
    var x1 = 0, y1 = 0, x2 = .2, y2 = 1, t = p;
    for (var i = 0; i < 8; i++){
      var cx = 3*x1, bx = 3*(x2-x1)-cx, ax = 1-cx-bx;
      var x = ((ax*t + bx)*t + cx)*t - p;
      var dx = (3*ax*t + 2*bx)*t + cx;
      if (Math.abs(x) < 1e-6 || Math.abs(dx) < 1e-6) break;
      t = clamp(t - x/dx, 0, 1);
    }
    var cy = 3*y1, by = 3*(y2-y1)-cy, ay = 1-cy-by;
    return ((ay*t + by)*t + cy)*t;
  }
  function vbNow(){ var v = svg.viewBox.baseVal; return {x: v.x, y: v.y, w: v.width, h: v.height}; }
  function setVB(o){
    svg.setAttribute('viewBox', o.x.toFixed(2) + ' ' + o.y.toFixed(2) + ' ' + o.w.toFixed(2) + ' ' + o.h.toFixed(2));
    sizeMarks();
  }
  function flyTo(target, dur, done){
    camToken++;
    var tok = camToken;
    if (REDUCED || !dur){ setVB(target); if (done) done(); return; }
    var from = vbNow(), t0 = performance.now();
    function step(t){
      if (tok !== camToken) return;
      var p = Math.min(1, (t - t0) / dur), e = easeAt(p);
      setVB({x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e,
             w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e});
      if (p < 1) requestAnimationFrame(step); else if (done) done();
    }
    requestAnimationFrame(step);
  }
  /* the frame keeps the governorate's neighbours in view: the camera never
     hides the geographical context it is moving inside */
  function govFrame(id){
    var r = regions.filter(function(x){ return x.getAttribute('data-gov') === id; })[0];
    if (!r) return VB0;
    var b = r.getBBox();
    var w = Math.max(b.width * 2.1, VB0.w * 0.42);
    var h = w * VB0.h / VB0.w;
    if (h < b.height * 1.5){ h = b.height * 1.5; w = h * VB0.w / VB0.h; }
    var cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    var fx = clamp(cx - w/2, VB0.x, VB0.x + VB0.w - w);
    var fy = clamp(cy - h/2, VB0.y, VB0.y + VB0.h - h);
    /* the selected label is the answer the map is asking for: keep it inside
       the frame with room around it rather than jammed against the edge */
    /* room around the selected label: it is the answer the map is asking for,
       and a label jammed against the frame edge is not an answer */
    var pad = 76;
    w = Math.min(VB0.w, w + pad * 2);
    h = Math.min(VB0.h, h + pad * 2);
    fx = clamp(fx - pad, VB0.x, VB0.x + VB0.w - w);
    fy = clamp(fy - pad, VB0.y, VB0.y + VB0.h - h);
    return {x: fx, y: fy, w: w, h: h};
  }
  function markFrame(g){
    var d = g.querySelector('.mk-dot');
    var cx = parseFloat(d.getAttribute('cx')), cy = parseFloat(d.getAttribute('cy'));
    var w = VB0.w * 0.5, h = VB0.h * 0.5;
    return {x: clamp(cx - w/2, VB0.x, VB0.x + VB0.w - w),
            y: clamp(cy - h/2, VB0.y, VB0.y + VB0.h - h), w: w, h: h};
  }
  var whoTimer = null;
  function setWho(html, delay){
    clearTimeout(whoTimer);
    if (REDUCED || !delay){ who.classList.remove('is-wait'); who.innerHTML = html; return; }
    who.classList.add('is-wait');
    whoTimer = setTimeout(function(){ who.innerHTML = html; who.classList.remove('is-wait'); }, delay);
  }

  // ---- photographs: press feedback, enlargement, plate to plate -----------
  var viewer = null, vA = null, vB = null, vCur = null, vSet = [], vIdx = 0;
  function fitRect(nw, nh){
    var maxW = Math.min(window.innerWidth * 0.92, 1700), maxH = window.innerHeight * 0.86;
    var s = Math.min(maxW / nw, maxH / nh);
    var w = Math.round(nw * s), h = Math.round(nh * s);
    return {left: Math.round((window.innerWidth - w) / 2),
            top: Math.round((window.innerHeight - h) / 2), w: w, h: h};
  }
  function buildViewer(){
    viewer = document.createElement('div');
    viewer.className = 'viewer';
    viewer.setAttribute('role', 'dialog');
    viewer.setAttribute('aria-modal', 'true');
    viewer.innerHTML = '<div class="dim"></div>' +
      '<img class="vimg a" alt=""><img class="vimg b" alt="">' +
      '<button class="vbtn vclose" type="button" aria-label="' + T('ui.close') + '">×</button>' +
      '<button class="vbtn vprev" type="button" aria-label="' + T('ui.prev') + '">›</button>' +
      '<button class="vbtn vnext" type="button" aria-label="' + T('ui.next') + '">‹</button>';
    document.body.appendChild(viewer);
    vA = viewer.querySelector('.vimg.a');
    vB = viewer.querySelector('.vimg.b');
    vCur = vA;
    vA.style.opacity = '1'; vB.style.opacity = '0';
    viewer.querySelector('.vclose').addEventListener('click', closeViewer);
    viewer.querySelector('.vprev').addEventListener('click', function(){ stepPlate(-1); });
    viewer.querySelector('.vnext').addEventListener('click', function(){ stepPlate(1); });
    viewer.addEventListener('click', function(e){
      if (e.target === viewer || (e.target.className || '').indexOf('dim') === 0) closeViewer();
    });
    document.addEventListener('keydown', function(e){
      if (!viewer.classList.contains('is-on')) return;
      if (e.key === 'Escape'){ e.preventDefault(); closeViewer(); }
      else if (e.key === 'ArrowRight'){ stepPlate(1); }
      else if (e.key === 'ArrowLeft'){ stepPlate(-1); }
    });
  }
  function plateImages(){
    return Array.prototype.slice.call(document.querySelectorAll('.level.is-on figure.plate img'));
  }
  function openViewer(img){
    if (!viewer) buildViewer();
    var set = plateImages();
    var i = set.indexOf(img);
    if (i < 0) return;
    vSet = set; vIdx = i;
    var r = img.getBoundingClientRect();
    var t = fitRect(img.naturalWidth || 1200, img.naturalHeight || 800);
    vCur = vA; vA.style.opacity = '1'; vB.style.opacity = '0';
    vA.src = img.currentSrc || img.src;
    vA.alt = img.alt || '';
    vA.style.width = t.w + 'px'; vA.style.height = t.h + 'px';
    vA.style.left = t.left + 'px'; vA.style.top = t.top + 'px';
    vA.style.transition = 'none';
    vA.style.transform = 'translate(' + (r.left - t.left) + 'px,' + (r.top - t.top) + 'px) scale(' +
      (r.width / t.w) + ',' + (r.height / t.h) + ')';
    viewer.classList.add('is-on');
    document.documentElement.style.overflow = 'hidden';
    void vA.offsetWidth;
    if (!REDUCED) vA.style.transition = 'transform 450ms var(--ease-arrive)';
    vA.style.transform = 'translate(0,0) scale(1,1)';
    requestAnimationFrame(function(){ viewer.classList.add('is-in'); });
    viewer.querySelector('.vclose').focus();
  }
  function closeViewerSilently(){
    if (!viewer || !viewer.classList.contains('is-on')) return;
    viewer.classList.remove('is-on');
    viewer.classList.remove('is-in');
    document.documentElement.style.overflow = '';
  }
  function closeViewer(){
    if (!viewer || !viewer.classList.contains('is-on')) return;
    var pageImg = vSet[vIdx];
    var back = pageImg ? pageImg.getBoundingClientRect() : null;
    viewer.classList.remove('is-in');
    var done = function(){
      viewer.classList.remove('is-on');
      vCur.style.transition = 'none';
      vCur.style.transform = '';
      vCur.style.opacity = '1';
      document.documentElement.style.overflow = '';
      if (pageImg && pageImg.focus) pageImg.focus();
    };
    if (REDUCED || !back){ done(); return; }
    var l = parseFloat(vCur.style.left) || 0, t = parseFloat(vCur.style.top) || 0;
    var w = parseFloat(vCur.style.width) || 1, h = parseFloat(vCur.style.height) || 1;
    vCur.style.transition = 'transform 350ms var(--ease-arrive)';
    vCur.style.transform = 'translate(' + (back.left - l) + 'px,' + (back.top - t) + 'px) scale(' +
      (back.width / w) + ',' + (back.height / h) + ')';
    setTimeout(done, 350);
  }
  function stepPlate(dir){
    var n = vIdx + dir;
    if (n < 0 || n >= vSet.length) return;
    vIdx = n;
    var img = vSet[vIdx];
    var t = fitRect(img.naturalWidth || 1200, img.naturalHeight || 800);
    var other = (vCur === vA) ? vB : vA;
    other.src = img.currentSrc || img.src;
    other.alt = img.alt || '';
    other.style.width = t.w + 'px'; other.style.height = t.h + 'px';
    other.style.left = t.left + 'px'; other.style.top = t.top + 'px';
    other.style.transform = 'translate(0,0) scale(1,1)';
    if (REDUCED){
      other.style.transition = 'none'; other.style.opacity = '1';
      vCur.style.transition = 'none'; vCur.style.opacity = '0';
      vCur = other;
      return;
    }
    other.style.transition = 'opacity 350ms var(--ease-arrive)';
    vCur.style.transition = 'opacity 350ms var(--ease-arrive)';
    other.style.opacity = '1';
    vCur.style.opacity = '0';
    vCur = other;
  }
  document.addEventListener('pointerdown', function(e){
    var img = e.target.closest ? e.target.closest('.plate img') : null;
    if (!img) return;
    var f = img.closest('.plate');
    if (f) f.classList.add('is-press');
  });
  document.addEventListener('pointerup', function(){
    Array.prototype.forEach.call(document.querySelectorAll('.plate.is-press'), function(f){
      f.classList.remove('is-press');
    });
  });
  document.addEventListener('click', function(e){
    var img = e.target.closest ? e.target.closest('.plate img') : null;
    if (!img) return;
    e.preventDefault();
    openViewer(img);
  });
  function bindIndexHints(){
    Array.prototype.forEach.call(document.querySelectorAll('#level-index .next a'), function(a){
      var href = a.getAttribute('href');
      var mk = marks.filter(function(m){ return m.getAttribute('data-href') === href; })[0];
      if (!mk) return;
      a.addEventListener('pointerenter', function(){ mk.classList.add('is-hint'); });
      a.addEventListener('pointerleave', function(){ mk.classList.remove('is-hint'); });
    });
  }

  // ---- routing -----------------------------------------------------------
  var crumbs = document.querySelector('.crumbs');
  /* The last crumb is the place you are standing on, so it is not a link: a
     self-link is either a no-op or, as it was on every governorate page, a
     plain path ("/gov/latakia") with no hash for the router to read, which
     leaves the site and lands on a 404. Only the crumbs above it link. */
  function crumb(items){
    return items.map(function(it, n){
      var last = n === items.length - 1;
      return (last ? '<span class="cur" aria-current="page">' + it.name + '</span>'
                   : '<a href="' + it.href + '">' + it.name + '</a>') +
             (last ? '' : '<span class="sep" aria-hidden="true">' + T('ui.arrow') + '</span>');
    }).join('');
  }
  /* asked for at paint time, not captured once at load */
  function HOME(){ return [{name: T('ui.syria'), href: '#/'}]; }

  /* The address carries two different things: a route (it starts with a
     slash) and an in-page anchor (a section of this page, or a source
     record). An anchor is not a route: the browser has already jumped to it,
     and repainting the level here would throw the reader back to the country
     map. routeOverride paints a route while the address holds an anchor, for
     a reader who opens or reloads such a link directly. */
  var routeOverride = null;
  var pendingAnchor = null;
  function anchorHash(h){ return !!h && h.charAt(0) !== '/'; }

  /* an entry page names its route in the document itself: its address carries
     no fragment, and the head it ships has to describe the page it opens */
  var entryRoute = document.documentElement.getAttribute('data-route') || null;
  function routeHash(){ return routeOverride || location.hash || entryRoute || '#/'; }

  /* ---- the card ---------------------------------------------------------
     A card is read by something that never runs this page, so the words also
     live in the head of the document (and, route by route, in the entry pages
     under gov/ and index/). This block keeps the open document honest: the tab
     title and the tags follow the route, so two routes in one document never
     claim the same title. The text itself is in share.js, written by hand for
     each route. */
  var SITE = 'https://mo3taz-talalini.github.io/syria-atlas/';
  /* the routes that are also served as a file of their own, and where */
  var PATHS = {'#/': '', '#/index': 'index/', '#/gov/aleppo': 'gov/aleppo/',
    '#/gov/homs': 'gov/homs/', '#/gov/latakia': 'gov/latakia/',
    '#/gov/damascus': 'gov/damascus/'};
  function canonicalOf(h){
    if (Object.prototype.hasOwnProperty.call(PATHS, h)) return SITE + PATHS[h];
    return SITE + h;   /* h already carries its hash */
  }
  function metaTag(attr, name, value){
    var el = document.head.querySelector('meta[' + attr + '="' + name + '"]');
    if (!el){ el = document.createElement('meta'); el.setAttribute(attr, name); document.head.appendChild(el); }
    el.setAttribute('content', value);
  }
  function linkTag(rel, href){
    var el = document.head.querySelector('link[rel="' + rel + '"]');
    if (!el){ el = document.createElement('link'); el.setAttribute('rel', rel); document.head.appendChild(el); }
    el.setAttribute('href', href);
  }
  function nameFor(h){
    var m = h.match(/^\/(gov|city|landmark)\/([a-z-]+)$/);
    if (!m) return '';
    var e = E[m[1] + ':' + m[2]];
    return e ? N(e.id) : '';
  }
  function shareText(h){
    var ar = window.ATLAS_SHARE || {}, en = window.ATLAS_SHARE_EN || {};
    var bare = h.replace(/^#/, '');       /* the route without its hash */
    var lvl = levelOf(bare);
    if (langCode() === 'en'){
      var rec = en[h] || en[lvl] || en['#/'];
      var nm = nameFor(h);
      return {t: (nm && rec.t === 'Syria') ? nm + ' — Syria' : rec.t, d: rec.d};
    }
    if (ar[h]) return ar[h];
    /* the one route family without a line of its own: a governorate's places
       index borrows the index's description and the governorate's name */
    if (bare.indexOf('/index/') === 0 && ar['#/index']){
      var ge = E['gov:' + bare.split('/')[2]];
      return {t: 'فهرس أماكن ' + (ge ? N(ge.id) : '') + ' — ' + T('ui.syria'), d: ar['#/index'].d};
    }
    return {t: T('ui.page_title'), d: (ar['#/'] || {}).d || ''};
  }
  function applyShare(h){
    var s = shareText(h);
    if (s.t) document.title = s.t;
    metaTag('name', 'description', s.d);
    metaTag('property', 'og:title', s.t);
    metaTag('property', 'og:description', s.d);
    metaTag('property', 'og:url', canonicalOf(h));
    metaTag('name', 'twitter:title', s.t);
    metaTag('name', 'twitter:description', s.d);
    linkTag('canonical', canonicalOf(h));
  }

  function paint(){
    var h = routeHash().replace(/^#/, '') || '/';
    applyShare('#' + h);
    if (!anchorHash(h)) { try { sessionStorage.setItem('atlas:route', h); } catch (e) {} }
    document.body.dataset.level = /^\/index/.test(h) ? 'index' : /^\/gov/.test(h) ? 'gov'
      : /^\/city/.test(h) ? 'city' : /^\/landmark/.test(h) ? 'landmark' : 'syria';
    var m;
    document.querySelectorAll('.level').forEach(function(l){ l.classList.remove('is-on'); });
    if (h.indexOf('/index') === 0){
      var ig = h.split('/')[2] || null;
      renderIndex(ig);
      crumbs.innerHTML = ig
        ? crumb(HOME().concat([{name: nameOf('gov:' + ig), href: '#/gov/' + ig},
                             {name: T('ui.kicker.index'), href: h}]))
        : crumb(HOME().concat([{name: T('ui.kicker.index'), href: h}]));
      document.getElementById('level-index').classList.add('is-on');
      window.scrollTo(0, 0);
      return;
    }
    if ((m = h.match(/^\/gov\/([a-z-]+)$/))){
      renderGov(m[1]); setSel(m[1], true);
      crumbs.innerHTML = crumb(HOME().concat([{name: nameOf('gov:' + m[1]), href: h}]));
      document.getElementById('level-gov').classList.add('is-on');
    } else if ((m = h.match(/^\/city\/([a-z-]+)$/))){
      var cty = E['city:' + m[1]] || Object.keys(E).map(function(k){ return E[k]; })
        .filter(function(e){ return e.level === 'city' && govOf(e.id) && govOf(e.id).site_id === m[1]; })[0];
      renderCity(m[1]);
      var cg = cty ? govOf(cty.id) : null;
      setSel(cg ? cg.site_id : null, true);
      crumbs.innerHTML = crumb(HOME().concat([
        {name: cg ? N(cg.id) : '', href: '#/gov/' + (cg ? cg.site_id : '')},
        {name: cty ? N(cty.id) : '', href: h}]));
      document.getElementById('level-city').classList.add('is-on');
    } else if ((m = h.match(/^\/landmark\/([a-z-]+)$/))){
      var l = E['landmark:' + m[1]];
      renderLandmark('landmark:' + m[1]);
      var chain = chainOf(l.id);
      var gov = chain.filter(function(x){ return x.level === 'governorate'; })[0];
      setSel(gov ? gov.site_id : null, true);
      var items = [{name: T('ui.syria'), href: '#/'}];
      chain.forEach(function(x){
        if (x.level === 'governorate') items.push({name: N(x.id), href: '#/gov/' + x.site_id});
        else if (x.level === 'city') items.push({name: N(x.id), href: '#/city/' + x.id.replace('city:', '')});
        else if (x.level === 'landmark') items.push({name: N(x.id), href: '#/landmark/' + x.id.replace('landmark:', '')});
      });
      crumbs.innerHTML = crumb(items);
      document.getElementById('level-landmark').classList.add('is-on');
    } else {
      recordIds = null;
      setSel(null); crumbs.innerHTML = crumb(HOME());
      document.getElementById('level-syria').classList.add('is-on');
    }
    window.scrollTo(0, 0);
    sizeMarks();
  }
  var ORDER = {syria: 0, index: 0, gov: 1, city: 2, landmark: 3};
  var lastLevel = null;
  function levelOf(h){
    return h.indexOf('/index') === 0 ? 'index' : h.indexOf('/gov') === 0 ? 'gov'
      : h.indexOf('/city') === 0 ? 'city' : h.indexOf('/landmark') === 0 ? 'landmark' : 'syria';
  }
  function fadeMarks(){
    /* the marker set changes at the level transition and cross-fades over
       200 ms centred on the middle of the 500 ms camera move */
    if (REDUCED) return;
    svg.classList.add('marks-mid');
    setTimeout(function(){ svg.classList.remove('marks-mid'); }, 150);
  }
  function afterPaint(h, next){
    var seg = h.split('/');
    fadeMarks();
    if (next === 'syria'){
      flyTo(VB0, CAM.back);
    } else {
      /* the locator keeps the whole country in frame: a zoomed locator clips
         the country at its own viewport edge, which reads as a box */
      flyTo(VB0, CAM.level);
    }
    closeViewerSilently();
    if (next === 'index') bindIndexHints();
  }
  var routeToken = 0;
  function route(){
    var h = routeHash().replace(/^#/, '') || '/';
    if (anchorHash(h)){
      /* a citation can point at a record inside a closed disclosure: the
         browser cannot scroll to something that is not there, so open it
         first and then go */
      var t = document.getElementById(h);
      if (t && t.closest){
        var d = t.closest('details');
        if (d && !d.open){
          d.open = true;
          setTimeout(function(){ t.scrollIntoView(); }, 0);
        }
      }
      return;
    }
    var next = levelOf(h);
    var back = lastLevel !== null && ORDER[next] < ORDER[lastLevel];
    var tok = ++routeToken;
    var run = function(){
      if (tok !== routeToken) return;
      paint();
      afterPaint(h, next);
      lastLevel = next;
      if (pendingAnchor){
        var t = document.getElementById(pendingAnchor);
        pendingAnchor = null;
        if (t) t.scrollIntoView();
      }
    };
    if (back && !REDUCED){
      var cur = document.querySelector('.level.is-on');
      if (cur){
        cur.style.transition = 'opacity .2s var(--ease)';
        cur.style.opacity = '0';
        setTimeout(function(){
          if (tok !== routeToken) return;
          cur.style.transition = '';
          cur.style.opacity = '';
          run();
        }, 200);
        return;
      }
    }
    run();
  }
  /* repaint the level the reader is on, even when the address holds an anchor */
  function repaint(){
    if (anchorHash((location.hash || '').replace(/^#/, ''))){
      try { routeOverride = sessionStorage.getItem('atlas:route'); } catch (e) { routeOverride = null; }
    }
    route();
  }
  window.addEventListener('hashchange', function(){
    routeOverride = null;
    pendingAnchor = null;
    route();
  });
  /* opened on an anchor: paint the level the reader came from, then land on
     the anchor. With nothing remembered, the country map is the right page. */
  (function(){
    var boot = (location.hash || '').replace(/^#/, '');
    if (!anchorHash(boot)) return;
    pendingAnchor = boot;
    try { routeOverride = sessionStorage.getItem('atlas:route'); } catch (e) { routeOverride = null; }
    if (!routeOverride) pendingAnchor = null;
  })();
  /* one delegated listener for the whole set, so it survives every repaint,
     and no listener of any kind that would stand between the reader and the
     browser's own zoom */
  function dsetWire(){
    var obs = ('IntersectionObserver' in window) ? new IntersectionObserver(function(entries){
      for (var i = 0; i < entries.length; i++){
        if (entries[i].isIntersecting){ dsetLoad(entries[i].target); obs.unobserve(entries[i].target); }
      }
    }, {rootMargin: '0px'}) : null;

    function dsetLoad(img){
      if (!img || !img.dataset || img.dataset.loaded) return;
      img.dataset.loaded = '1';
      img.addEventListener('error', function(){ dsetFail(img); }, {once: true});
      if (img.dataset.srcset) img.setAttribute('srcset', img.dataset.srcset);
      if (img.dataset.src) img.setAttribute('src', img.dataset.src);
    }
    function dsetFail(img){
      var wrap = img.parentNode;
      if (!wrap || wrap.querySelector('.dset-fail')) return;
      var card = document.createElement('div');
      card.className = 'dset-fail';
      card.setAttribute('data-src', img.dataset.src || '');
      card.setAttribute('data-srcset', img.dataset.srcset || '');
      card.setAttribute('data-plate', img.dataset.plate || '');
      card.innerHTML = '<b><bdi>' + esc(img.dataset.plate || '') + '</bdi></b>' +
        '<span>' + T('set.fail') + '</span>' +
        '<button class="dset-retry" type="button">' + T('set.retry') + '</button>';
      img.hidden = true;
      wrap.insertBefore(card, img);
    }
    function dsetOpen(btn){
      var body = document.getElementById(btn.getAttribute('aria-controls'));
      if (!body) return;
      var open = btn.getAttribute('aria-expanded') === 'true';
      if (open){
        btn.setAttribute('aria-expanded', 'false');
        btn.querySelector('.dset-open-t').textContent = T('set.open');
        body.hidden = true;
        return;
      }
      btn.setAttribute('aria-expanded', 'true');
      btn.querySelector('.dset-open-t').textContent = T('set.close');
      body.hidden = false;
      var imgs = body.querySelectorAll('.dset-img img');
      /* the leading plate at once; the rest when the reader reaches them */
      if (imgs.length) dsetLoad(imgs[0]);
      for (var i = 1; i < imgs.length; i++){
        if (obs) obs.observe(imgs[i]); else dsetLoad(imgs[i]);
      }
    }
    function dsetRetry(btn){
      var card = btn.parentNode, wrap = card.parentNode;
      var img = wrap.querySelector('img');
      if (!img) return;
      img.hidden = false;
      delete img.dataset.loaded;
      card.parentNode.removeChild(card);
      dsetLoad(img);
    }
    document.addEventListener('click', function(ev){
      var t = ev.target;
      if (!t || !t.closest) return;
      var open = t.closest('.dset-open');
      if (open){ ev.preventDefault(); dsetOpen(open); return; }
      var retry = t.closest('.dset-retry');
      if (retry){ ev.preventDefault(); dsetRetry(retry); }
    });
  }

  hydrateShell();
  dsetWire();
  route();
  /* release the blocks base.css holds until the route is painted, in the same
     frame as that paint, so the first frame the reader sees is the right page */
  document.documentElement.setAttribute('data-routed', '');
})();

/* films: no autoplay, no loop, no sound; plays once when asked */
document.addEventListener('click', function(ev){
  var b = ev.target.closest ? ev.target.closest('.cut-play') : null;
  if (!b) return;
  var v = b.parentNode.querySelector('.cut-v');
  if (!v) return;
  b.hidden = true;
  v.play();
  v.addEventListener('ended', function(){ b.hidden = false; b.textContent = T('ui.views.again'); });
});

/* On a phone the map's labels were hidden, which left unlabelled shapes.
   The larger governorates carry their name at phone size; any shape the
   visitor touches shows its name too, so no shape is anonymous.
   This runs wherever the map is drawn or redrawn, not once at parse time. */
(function(){
  var majors = {aleppo:1, hasakah:1, 'deir-ez-zor':1, raqqa:1, homs:1, hama:1, idlib:1, latakia:1};
  function labelize(){
   try {
    var svg = document.querySelector('svg.map');
    if (!svg) return false;
    var paths = svg.querySelectorAll('path.rg');
    if (!paths.length) return false;
    var labels = svg.querySelectorAll('text.rg-label');
    if (!labels.length) return false;
    Array.prototype.forEach.call(labels, function(t){
      if (t.getAttribute('data-gov')) return;
      /* the label follows its own shape in the document, so the shape is the
         authority for which governorate it is. Matching on the printed name
         broke in English, where the label has already been translated by the
         time this runs. */
      var g = null, n = t.previousElementSibling;
      while (n && !g) {
        if (n.tagName && n.tagName.toLowerCase() === 'path' && n.getAttribute('data-gov')) g = n.getAttribute('data-gov');
        n = n.previousElementSibling;
      }
      if (!g) {
        var name = (t.textContent || '').trim();
        for (var i = 0; i < paths.length; i++) {
          if ((paths[i].getAttribute('aria-label') || '').trim() === name) { g = paths[i].getAttribute('data-gov'); break; }
        }
      }
      if (!g) return;
      t.setAttribute('data-gov', g);
      if (majors[g]) t.classList.add('lb-major');
    });
    sync();
    return true;
   } catch (e) {
    if (window.console && console.error) console.error('labelize failed', e);
    return false;
   }
  }
  function sync(){
    var svg = document.querySelector('svg.map');
    if (!svg) return;
    var sel = svg.querySelector('path.rg.is-sel');
    var g = sel ? sel.getAttribute('data-gov') : null;
    Array.prototype.forEach.call(svg.querySelectorAll('text.rg-label'), function(t){
      t.classList.toggle('lb-sel', !!g && t.getAttribute('data-gov') === g);
    });
  }
  window.__labelize = labelize;
  labelize();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', labelize);
  window.addEventListener('load', labelize);
  window.addEventListener('resize', labelize);
  window.addEventListener('orientationchange', labelize);
  document.addEventListener('hashchange', labelize);
  var pending = false;
  new MutationObserver(function(){
    if (pending) return;
    pending = true;
    requestAnimationFrame(function(){ pending = false; labelize(); });
  }).observe(document.documentElement, {childList: true, subtree: true});
  var svg0 = document.querySelector('svg.map');
  if (svg0) new MutationObserver(sync).observe(svg0, {attributes:true, subtree:true, attributeFilter:['class']});
})();

/* source marks: the margin opens for the sentences in view; on a phone the
   mark opens the source under its own sentence and closes it again */
(function(){
  var marks = document.querySelectorAll('.mk');
  if (!marks.length) return;
  document.addEventListener('click', function(ev){
    var b = ev.target.closest ? ev.target.closest('.mk') : null;
    if (!b) return;
    var a = document.getElementById(b.getAttribute('aria-controls'));
    if (!a) return;
    var open = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', open ? 'false' : 'true');
    a.classList.toggle('is-open', !open);
    a.dataset.user = '1';
  });
  if (!('IntersectionObserver' in window)) return;
  var wide = window.matchMedia('(min-width:820px)');
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      var a = e.target.parentNode.querySelector('.src');
      if (!a || a.dataset.user) return;
      if (wide.matches) a.classList.toggle('is-open', e.isIntersecting);
    });
  }, {rootMargin: '-10% 0px -10% 0px'});
  document.querySelectorAll('.rd-p').forEach(function(p){ io.observe(p); });
})();


/* The contents strip: which section the reader is in, and a connector that
   grows from the completed step toward the next one. Reader-driven only: it
   moves when the page moves, never on its own. The labels stay where they are. */
(function(){
  var nav = null, items = [], prog = null, segs = [], cur = -1, lastT = 0;
  function reduced(){
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function rowTop(r){ return Math.round(r.top); }
  /* the labels' own rows: the strip wraps at 390, and one left/width pair
     cannot describe a step that leaves the row it started on */
  function rows(){
    var out = [];
    items.forEach(function(li){
      var r = li.getBoundingClientRect(), t = rowTop(r);
      var row = out.filter(function(x){ return Math.abs(x.top - t) < 2; })[0];
      if (!row){ row = {top: t, items: []}; out.push(row); }
      row.items.push({li: li, r: r});
    });
    out.sort(function(a, b){ return a.top - b.top; });
    return out;
  }
  /* one segment per row the step crosses, drawn on that row's baseline */
  function segsFor(i){
    if (!items.length) return [];
    var base = nav.getBoundingClientRect();
    var a = items[Math.max(0, i - 1)].getBoundingClientRect();
    var b = items[i].getBoundingClientRect();
    var out = [];
    function push(x1, x2, r){
      var left = Math.min(x1, x2) - base.left, w = Math.abs(x2 - x1);
      out.push({left: left, width: Math.max(2, w), top: r.bottom - base.top - 1});
    }
    if (i === 0){ push(a.left, a.right, a); return out; }
    if (Math.abs(a.top - b.top) < 2){ push(a.left, b.left, a); return out; }
    /* the step leaves its row: run to the end of that row, then from the start
       of the next row to the label the reader is in */
    var rs = rows(), ra = null, rb = null;
    rs.forEach(function(row){
      row.items.forEach(function(it){
        if (it.li === items[Math.max(0, i - 1)]) ra = row;
        if (it.li === items[i]) rb = row;
      });
    });
    if (!ra || !rb) { push(a.left, b.left, a); return out; }
    var aEnd = a.left;
    ra.items.forEach(function(it){ aEnd = Math.min(aEnd, it.r.left); });
    push(a.left, aEnd, a);
    var bStart = b.right;
    rb.items.forEach(function(it){ bStart = Math.max(bStart, it.r.right); });
    push(bStart, b.left, b);
    return out;
  }
  /* the reader's place is the place of the SECTION, not of the label: the
     labels all sit on the strip, so measuring them would read the whole strip
     as passed the moment the strip scrolls away */
  function targets(){
    return items.map(function(li){
      var a = li.querySelector('a');
      var id = a ? (a.getAttribute('href') || '').replace(/^#/, '') : '';
      return id ? document.getElementById(id) : null;
    });
  }
  function paint(){
    if (!nav || !items.length || !prog) return;
    var line = window.innerHeight * 0.42, idx = 0;
    var secs = targets();
    for (var i = 0; i < secs.length; i++){
      if (secs[i] && secs[i].getBoundingClientRect().top <= line) idx = i;
    }
    /* the end of the page is the last section, whether or not its top ever
       crossed the line. 24 px: a fraction of a line of text, so it cannot fire
       while an earlier section still has something to read, and wide enough to
       survive fractional scroll positions and a phone's rubber-band overscroll,
       where the maximum scroll can be a few pixels off. */
    var sc = document.scrollingElement || document.documentElement;
    var maxY = Math.max(0, sc.scrollHeight - window.innerHeight);
    var y = window.scrollY || window.pageYOffset || 0;
    if (items.length && maxY - y <= 24) idx = items.length - 1;
    if (idx === cur) return;
    cur = idx;
    items.forEach(function(li, j){
      var a = li.querySelector('a');
      if (!a) return;
      if (j === idx) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    var gs = segsFor(idx);
    if (!gs.length) return;
    while (segs.length < gs.length){
      var el = document.createElement('i');
      el.className = 'toc-seg';
      prog.appendChild(el);
      segs.push(el);
    }
    segs.forEach(function(el, k){
      var g = gs[k];
      if (!g){ el.classList.remove('on'); return; }
      el.style.left = g.left + 'px';
      el.style.width = g.width + 'px';
      el.style.top = g.top + 'px';
      el.classList.add('on');
    });
    prog.classList.add('on');
  }
  /* read on the scroll itself, at most once every 60 ms: a throttled frame can
     be skipped, and a connector that lags the reader is worse than none */
  function tick(){
    var now = Date.now();
    if (now - lastT < 60) return;
    lastT = now;
    paint();
  }
  function wire(){
    crumbH();
    var n = document.querySelector('.toc');
    if (!n || n === nav) return;
    nav = n;
    items = Array.prototype.slice.call(n.querySelectorAll('li'));
    prog = n.querySelector('.toc-prog');
    if (!prog){
      prog = document.createElement('span');
      prog.className = 'toc-prog';
      prog.setAttribute('aria-hidden', 'true');
      n.appendChild(prog);
    }
    segs = [];
    if (reduced()) prog.classList.add('is-still');
    cur = -1;
    paint();
  }
  /* The contents strip sticks below the breadcrumb, so it needs the
     breadcrumb's real height rather than a guessed number: 36.38 px on a
     phone, 56.91 to 58 px on a desktop. Measured here, re-measured on resize,
     and read by base.css as var(--crumbs-h). */
  function crumbH(){
    var c = document.querySelector('.crumbs');
    if (!c) return;
    var h = c.getBoundingClientRect().height;
    if (h > 0) document.documentElement.style.setProperty('--crumbs-h', (Math.round(h * 100) / 100) + 'px');
  }
  window.addEventListener('scroll', tick, {passive: true});
  window.addEventListener('resize', function(){ crumbH(); if (nav){ cur = -1; tick(); } });
  document.addEventListener('hashchange', function(){ setTimeout(wire, 60); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  new MutationObserver(function(){
    if (document.querySelector('.toc') !== nav) wire();
  }).observe(document.documentElement, {childList: true, subtree: true});
  /* a reading for the harness, so a measurement need not guess at internals */
  window.__tocState = function(){
    return {current: cur, segs: segs.map(function(el){
      return {left: el.style.left, width: el.style.width, top: el.style.top, on: el.classList.contains('on')};
    })};
  };
})();

/* A selected passage: a small toolbar above it. Two actions, no more: copy
   the words, or open the source the sentence rests on. It stays off
   photographs, coordinates, citations and limits statements. */
(function(){
  var bar = null, down = null, downAt = 0, lastTap = 0, moved = false, hideTimer = 0;
  function reduced(){
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function TT(k){ return window.I18N ? window.I18N.T(k) : k; }
  function hide(){
    if (!bar) return;
    var b = bar; bar = null;
    if (reduced()){ b.remove(); return; }
    b.classList.remove('on');
    setTimeout(function(){ b.remove(); }, 140);
  }
  function legacyCopy(txt){
    try {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function copied(btn, txt){
    btn.textContent = TT('ui.sel_copied');
    btn.classList.add('is-done');
    if (bar) bar.dataset.copied = '1';
    if (bar) bar.dataset.copiedLen = String(txt.length);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 1100);
  }
  function copy(btn, txt){
    /* the confirmation is the reader's only evidence, and a clipboard write can
       be refused for reasons they cannot see: show it, then try the clipboard */
    copied(btn, txt);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(txt).then(null, function(){ legacyCopy(txt); });
        return;
      }
    } catch (e) {}
    legacyCopy(txt);
  }
  function place(rect){
    if (!bar) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var bw = bar.offsetWidth, bh = bar.offsetHeight;
    var top = rect.top - bh - 10;
    if (top < 8) top = Math.min(rect.bottom + 10, vh - bh - 8);
    var left = rect.left + rect.width / 2 - bw / 2;
    left = Math.max(8, Math.min(left, vw - bw - 8));
    bar.style.top = Math.round(top) + 'px';
    bar.style.left = Math.round(left) + 'px';
  }
  function show(range, txt){
    var rect = range.getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)){ hide(); return; }
    var node = range.startContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    var row = el && el.closest ? el.closest('.rd') : null;
    var mark = row ? row.querySelector('.mk') : null;
    if (bar){
      var old = bar.querySelector('.sel-src');
      if (old) old.style.display = mark ? '' : 'none';
      bar.dataset.text = txt;
      place(rect);
      return;
    }
    bar = document.createElement('div');
    bar.className = 'selbar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', TT('ui.sel_bar'));
    bar.dataset.text = txt;
    var cp = document.createElement('button');
    cp.type = 'button';
    cp.className = 'sel-cp';
    cp.textContent = TT('ui.sel_copy');
    cp.addEventListener('click', function(ev){
      ev.preventDefault(); ev.stopPropagation();
      copy(cp, txt);
    });
    bar.appendChild(cp);
    if (mark){
      var sb = document.createElement('button');
      sb.type = 'button';
      sb.className = 'sel-src';
      sb.textContent = TT('ui.sel_source');
      sb.addEventListener('click', function(ev){
        ev.preventDefault(); ev.stopPropagation();
        if (mark.getAttribute('aria-expanded') !== 'true') mark.click();
        var panel = document.getElementById(mark.getAttribute('aria-controls'));
        hide();
        if (panel) setTimeout(function(){
          panel.scrollIntoView({block: 'center', behavior: reduced() ? 'auto' : 'smooth'});
        }, 0);
      });
      bar.appendChild(sb);
    }
    document.body.appendChild(bar);
    place(rect);
    if (reduced()) bar.classList.add('on');
    else requestAnimationFrame(function(){ if (bar) bar.classList.add('on'); });
  }
  document.addEventListener('pointerdown', function(ev){
    if (bar && !bar.contains(ev.target)) hide();
    down = {x: ev.clientX, y: ev.clientY};
    downAt = Date.now();
    moved = false;
  }, true);
  document.addEventListener('pointermove', function(ev){
    if (down && (Math.abs(ev.clientX - down.x) > 8 || Math.abs(ev.clientY - down.y) > 8)){
      moved = true;
      lastTap = 0;   /* a drag is not a tap: it may summon the toolbar at once */
    }
  }, true);
  document.addEventListener('pointerup', function(){
    if (down && !moved && Date.now() - downAt < 350) lastTap = Date.now();
    down = null;
  }, true);
  document.addEventListener('selectionchange', function(){
    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed){ hide(); return; }
    var txt = String(sel.toString() || '').trim();
    if (txt.length < 3){ hide(); return; }
    /* a stray double-tap selects a word and summons nothing */
    if (Date.now() - lastTap < 600){ hide(); return; }
    var range = sel.getRangeAt(0);
    var node = range.startContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || !el.closest || !el.closest('main')){ hide(); return; }
    if (el.closest('figure, .plate, .coords, .limitlist, .src, .reg, .apparatus')){ hide(); return; }
    show(range, txt);
  });
  window.addEventListener('scroll', function(){ if (bar) hide(); }, {passive: true});
})();


/* Depth without a camera: still layers travel at fractions of the scroll.
   Transform only, never a filter: a blurred layer over a moving one re-renders
   everything beneath it every frame, and that is what turns a phone into a
   slideshow. The type never moves; only the ground does.

   THE RULE THIS CODE OBEYS: no layer may reach the end of its travel while it
   is still on screen. Travel is therefore a proportion of the layer's own
   height, and it is spent across the whole range over which the layer is
   visible, so a layer that is on screen is always still moving. A fixed pixel
   travel is a constant, and a page is not. */
(function(){
  var layers = [];
  function reduced(){
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  /* the window in which the reader can see the layer at all */
  function window0(top, h, vh){
    var enter = top - vh;           /* its top touches the bottom of the screen */
    var leave = top + h;            /* its bottom leaves the top of the screen */
    /* an element already on screen when the page opens has no entering phase
       the reader can see: its range starts at the top of the page, so that it
       begins at zero offset rather than part way through */
    if (enter < 0) enter = 0;
    return [enter, leave > enter ? leave : enter + 1];
  }
  function measure(){
    layers = [];
    var vh = window.innerHeight, y = window.scrollY || 0;
    function add(el, travelPx, scale, frame){
      if (!el) return;
      /* the window is the whole block the reader sees, not just the painted
         element: the hero's travel must last until its caption has left too */
      var r = (frame || el).getBoundingClientRect();
      var top = r.top + y, h = r.height;
      if (!h) return;
      var w = window0(top, h, vh);
      layers.push({el: el, frac: travelPx / h, scale: scale, top: top, h: h,
                   enter: w[0], span: w[1] - w[0], last: null});
    }
    /* 12% of the viewport, spent across the hero's whole visible range: the
       plate is the layer the reader is looking at first, so it carries the
       most travel the photograph's own crop will allow */
    add(document.querySelector('.level.is-on figure.hero:not([data-hero3d]) img'), 0.12 * vh, 1.45,
        document.querySelector('.level.is-on figure.hero:not([data-hero3d])'));
    /* The locator map carries no transform. It is a pinned locator 117 px tall
       that is off screen before the reader is reading, and a 16 px drift on it
       is not depth: it is a thing that twitches once and stops. One moving
       layer, the photograph, and therefore no exception to the rule above. */
    return layers.length;
  }
  function frame(){
    /* the hero node is replaced on every route paint: never keep transforming
       a node that is no longer in the document */
    var live = document.querySelector('.level.is-on figure.hero:not([data-hero3d]) img');
    if (!live) return;
    if (!layers.length || layers[0].el !== live){
      if (measure()){ for (var k = 0; k < layers.length; k++) layers[k].el.classList.add('plx'); }
      /* and then paint in this same frame. Returning here left a jump showing
         the value it held before the jump until the reader scrolled again,
         which is the freeze: the frame that measures and the frame that paints
         have to be the same frame. */
      if (!layers.length) return;
    }
    var y = window.scrollY || window.pageYOffset || 0;
    for (var i = 0; i < layers.length; i++){
      var l = layers[i];
      var p = (y - l.enter) / l.span;
      if (p < 0) p = 0; else if (p > 1) p = 1;   /* only at the edges of sight */
      var travel = l.frac * l.h;
      var t = p * travel;
      /* the guard must never trust a cache over the DOM: a re-render clears the
         inline style and a cached value would then keep it cleared forever */
      if (l.last !== null && Math.abs(t - l.last) < 0.5 && l.el.style.transform) continue;
      l.last = t;
      l.el.style.transform = 'translate3d(0,' + t.toFixed(2) + 'px,0)' +
        (l.scale !== 1 ? ' scale(' + l.scale + ')' : '');
    }
  }
  var queued = false;
  function tick(){ if (!queued){ queued = true; requestAnimationFrame(function(){ queued = false; frame(); }); } }
  function rest(){
    for (var i = 0; i < layers.length; i++){ layers[i].el.style.transform = ''; layers[i].last = null; }
  }
  function build(){
    if (!measure()) return;
    if (reduced()){ rest(); return; }
    for (var i = 0; i < layers.length; i++) layers[i].el.classList.add('plx');
    frame();
  }
  /* paint on the scroll event itself and let the frame tick smooth the rest:
     a scheduled frame can be dropped or delayed, and a dropped frame after a
     jump is a hero that sits still while the page has moved */
  window.addEventListener('scroll', function(){ if (!reduced()){ frame(); tick(); } }, {passive: true});
  window.addEventListener('resize', function(){ if (!reduced()) build(); });
  window.addEventListener('orientationchange', function(){ if (!reduced()) build(); });
  document.addEventListener('visibilitychange', function(){
    if (!document.hidden && !reduced()){ queued = false; build(); tick(); }
  });
  document.addEventListener('hashchange', function(){ setTimeout(function(){ if (!reduced()) build(); }, 80); });
  /* a route change replaces the hero node; the measured window belonged to the
     node that no longer exists, so measure again whenever the page is repainted */
  new MutationObserver(function(){
    if (!layers.length) return;
    var live = document.querySelector('.level.is-on figure.hero:not([data-hero3d]) img');
    if (live && layers[0].el !== live){ if (!reduced()) build(); }
  }).observe(document.documentElement, {childList: true, subtree: true});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
  window.__plx = function(){ return {n: layers.length, layers: layers.map(function(l){
    return {sel: l.el.getAttribute('data-plx') || l.el.tagName, t: l.last,
            enter: l.enter, span: l.span, h: l.h, frac: l.frac};
  })}; };
})();

/* A selected passage: a small toolbar above it. Two actions, no more: copy
   the words, or open the source the sentence rests on. It stays off
   photographs, coordinates, citations and limits statements. */
(function(){
  var bar = null, down = null, downAt = 0, lastTap = 0, moved = false, hideTimer = 0;
  function reduced(){
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function TT(k){ return window.I18N ? window.I18N.T(k) : k; }
  function hide(){
    if (!bar) return;
    var b = bar; bar = null;
    if (reduced()){ b.remove(); return; }
    b.classList.remove('on');
    setTimeout(function(){ b.remove(); }, 140);
  }
  function legacyCopy(txt){
    try {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function copied(btn, txt){
    btn.textContent = TT('ui.sel_copied');
    btn.classList.add('is-done');
    if (bar) bar.dataset.copied = '1';
    if (bar) bar.dataset.copiedLen = String(txt.length);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 1100);
  }
  function copy(btn, txt){
    /* the confirmation is the reader's only evidence, and a clipboard write can
       be refused for reasons they cannot see: show it, then try the clipboard */
    copied(btn, txt);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(txt).then(null, function(){ legacyCopy(txt); });
        return;
      }
    } catch (e) {}
    legacyCopy(txt);
  }
  function place(rect){
    if (!bar) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var bw = bar.offsetWidth, bh = bar.offsetHeight;
    var top = rect.top - bh - 10;
    if (top < 8) top = Math.min(rect.bottom + 10, vh - bh - 8);
    var left = rect.left + rect.width / 2 - bw / 2;
    left = Math.max(8, Math.min(left, vw - bw - 8));
    bar.style.top = Math.round(top) + 'px';
    bar.style.left = Math.round(left) + 'px';
  }
  function show(range, txt){
    var rect = range.getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)){ hide(); return; }
    var node = range.startContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    var row = el && el.closest ? el.closest('.rd') : null;
    var mark = row ? row.querySelector('.mk') : null;
    if (bar){
      var old = bar.querySelector('.sel-src');
      if (old) old.style.display = mark ? '' : 'none';
      bar.dataset.text = txt;
      place(rect);
      return;
    }
    bar = document.createElement('div');
    bar.className = 'selbar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', TT('ui.sel_bar'));
    bar.dataset.text = txt;
    var cp = document.createElement('button');
    cp.type = 'button';
    cp.className = 'sel-cp';
    cp.textContent = TT('ui.sel_copy');
    cp.addEventListener('click', function(ev){
      ev.preventDefault(); ev.stopPropagation();
      copy(cp, txt);
    });
    bar.appendChild(cp);
    if (mark){
      var sb = document.createElement('button');
      sb.type = 'button';
      sb.className = 'sel-src';
      sb.textContent = TT('ui.sel_source');
      sb.addEventListener('click', function(ev){
        ev.preventDefault(); ev.stopPropagation();
        if (mark.getAttribute('aria-expanded') !== 'true') mark.click();
        var panel = document.getElementById(mark.getAttribute('aria-controls'));
        hide();
        if (panel) setTimeout(function(){
          panel.scrollIntoView({block: 'center', behavior: reduced() ? 'auto' : 'smooth'});
        }, 0);
      });
      bar.appendChild(sb);
    }
    document.body.appendChild(bar);
    place(rect);
    if (reduced()) bar.classList.add('on');
    else requestAnimationFrame(function(){ if (bar) bar.classList.add('on'); });
  }
  document.addEventListener('pointerdown', function(ev){
    if (bar && !bar.contains(ev.target)) hide();
    down = {x: ev.clientX, y: ev.clientY};
    downAt = Date.now();
    moved = false;
  }, true);
  document.addEventListener('pointermove', function(ev){
    if (down && (Math.abs(ev.clientX - down.x) > 8 || Math.abs(ev.clientY - down.y) > 8)){
      moved = true;
      lastTap = 0;   /* a drag is not a tap: it may summon the toolbar at once */
    }
  }, true);
  document.addEventListener('pointerup', function(){
    if (down && !moved && Date.now() - downAt < 350) lastTap = Date.now();
    down = null;
  }, true);
  document.addEventListener('selectionchange', function(){
    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed){ hide(); return; }
    var txt = String(sel.toString() || '').trim();
    if (txt.length < 3){ hide(); return; }
    /* a stray double-tap selects a word and summons nothing */
    if (Date.now() - lastTap < 600){ hide(); return; }
    var range = sel.getRangeAt(0);
    var node = range.startContainer;
    var el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || !el.closest || !el.closest('main')){ hide(); return; }
    if (el.closest('figure, .plate, .coords, .limitlist, .src, .reg, .apparatus')){ hide(); return; }
    show(range, txt);
  });
  window.addEventListener('scroll', function(){ if (bar) hide(); }, {passive: true});
})();




/* The locator's place on a phone: after the photograph, before the record.
   On a wide screen it goes back where it belongs, in the header. */
(function(){
  var mq = window.matchMedia('(max-width:719px)');
  function place(){
    var shell = document.querySelector('.map-shell');
    var main = document.querySelector('main');
    if (!shell || !main) return;
    var lvl = document.body.getAttribute('data-level');
    var host = lvl === 'gov' ? document.getElementById('level-gov')
             : lvl === 'landmark' ? document.getElementById('level-landmark') : null;
    var hero = host ? host.querySelector('figure.hero') : null;
    var phone = mq.matches && (lvl === 'gov' || lvl === 'landmark');
    if (phone && hero && hero.parentElement){
      if (shell.previousElementSibling !== hero || shell.parentElement !== hero.parentElement){
        hero.parentElement.insertBefore(shell, hero.nextSibling);
      }
    } else if (shell.parentElement !== document.body){
      document.body.insertBefore(shell, main);
    }
  }
  window.addEventListener('resize', place);
  window.addEventListener('orientationchange', place);
  document.addEventListener('hashchange', function(){ setTimeout(place, 60); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', place);
  else place();
  new MutationObserver(place).observe(document.documentElement, {childList: true, subtree: true});
})();


/* The layered hero, moved by the reader and by nothing else.
   Vertical and scale only: a single plate has one camera position, so sideways
   travel would be the tell. The nearest plane spends about 3% of the section's
   height across the whole scroll of the section; the sky a sixth of that. The
   pointer adds at most 3 px at a phone width, lerped, and it decays to zero
   when the pointer stops. Nothing moves when the reader is doing neither. */
(function(){
  var hero = null, planes = [], maxTravel = 25, pointerMax = 3, lerp = 0.07;
  var raf = 0, py = 0, target = 0, lastPointerAt = 0, idleTimer = 0;
  function reduced(){
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function gather(){
    hero = document.querySelector('.level.is-on [data-hero3d]');
    planes = hero ? Array.prototype.slice.call(hero.querySelectorAll('.pl')) : [];
    maxTravel = Math.round(window.innerHeight * 0.03);
    pointerMax = window.innerWidth < 720 ? 3 : 6;
    if (!planes.length) return false;
    var fs = planes.map(function(p){ return parseFloat(p.style.getPropertyValue('--f')) || 0; });
    planes.forEach(function(p, i){ p.dataset.f = fs[i]; });
    return true;
  }
  /* The route paints the page after the address changes, and it may paint it
     more than once. A timer that guesses when the new hero exists is a guess,
     and when it guesses early the planes below belong to the page that has
     just been replaced: the hero then sits still for the whole visit. So the
     test is not the clock, it is the page: anything that is not the hero on
     screen right now is stale, and is read again before it is used. */
  function stale(){
    if (!hero || !hero.isConnected) return true;
    return document.querySelector('.level.is-on [data-hero3d]') !== hero;
  }
  /* The reader meets the hero at the top of the screen, so that is where the
     planes are furthest apart: the spread is mapped to the hero's rise to the
     top of the viewport, not to the middle of its passage. */
  function progress(){
    if (!hero) return 0;
    var r = hero.getBoundingClientRect(), vh = window.innerHeight;
    var q = (vh - r.top) / vh;
    return q < 0 ? 0 : q > 1 ? 1 : q;
  }
  function paint(){
    raf = 0;
    if (stale() && !gather()) return;
    if (!planes.length) return;
    var p = progress(), move = false;
    /* the photograph breathes as the reader comes down to it: 1.0 to 1.05
       across its passage, which is the part a still frame can show */
    var stack = hero.querySelector('.pl-stack');
    if (stack){
      var sc = 1 + 0.05 * p;
      if (Math.abs(sc - (parseFloat(stack.dataset.s || '1'))) > 0.001){
        stack.style.transform = 'scale(' + sc.toFixed(4) + ')';
        stack.dataset.s = sc;
      }
    }
    for (var i = 0; i < planes.length; i++){
      var pl = planes[i], f = parseFloat(pl.dataset.f) || 0;
      var y = p * maxTravel * f + py * f;
      var cur = parseFloat(pl.dataset.y || '0');
      if (Math.abs(y - cur) > 0.01){ pl.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)'; pl.dataset.y = y; }
      if (Math.abs(y - cur) > 0.02) move = true;
    }
    if (move || Math.abs(target - py) > 0.05) raf = requestAnimationFrame(step);
  }
  function step(){
    raf = 0;
    var d = target - py;
    if (Math.abs(d) > 0.05) py += d * lerp; else py = target;
    paint();
  }
  function kick(){ if (!raf && !reduced()) raf = requestAnimationFrame(step); }
  function onScroll(){ if (!reduced()) kick(); }
  function onPointer(e){
    if (reduced() || !hero) return;
    var r = hero.getBoundingClientRect();
    var mid = r.top + r.height / 2, half = Math.max(1, r.height / 2);
    var d = (e.clientY - mid) / half;
    d = Math.max(-1, Math.min(1, d));
    target = -d * pointerMax;
    lastPointerAt = Date.now();
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function(){ target = 0; kick(); }, 500);
    kick();
  }
  function build(){ if (reduced()) return; if (gather()) paint(); }
  /* the hero node is replaced by the route's paint, at a moment the route
     decides and not this module: watch the tree rather than time it */
  var moTimer = 0;
  if (window.MutationObserver){
    new MutationObserver(function(){
      if (!stale()) return;
      clearTimeout(moTimer);
      moTimer = setTimeout(build, 0);
    }).observe(document.documentElement, {childList: true, subtree: true});
  }
  window.addEventListener('scroll', onScroll, {passive: true});
  window.addEventListener('resize', function(){ build(); }, {passive: true});
  if (window.matchMedia && window.matchMedia('(pointer:fine)').matches){
    window.addEventListener('pointermove', onPointer, {passive: true});
  }
  document.addEventListener('hashchange', function(){ setTimeout(build, 80); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
  window.__hero3d = function(){ return {planes: planes.length, maxTravel: maxTravel,
    y: planes.map(function(p){ return +(p.dataset.y || 0); }) }; };
})();

/* ---- one motion, in the content only -------------------------------------
   The hairline under a section heading draws itself once as the heading
   enters the reading area. Both are about 320ms, one element at a
   time, nothing in the chrome, nothing that replays: the observer stops
   watching an element the moment it has arrived. Reduced motion, and a browser
   without IntersectionObserver, get the end state and no transition at all. */
(function(){
  /* One observer for the page, one state per block: the block carries .is-in
     and every child reads it, so a child can never be left half-faded on its
     own. A block already on screen when the page arrives is settled before the
     first paint; a block the reader jumps past is settled in the same frame;
     reduced motion, and a browser without IntersectionObserver, get the final
     state with no transition at all. */
  var SEL = '.sec-h, .seq-h, .sec, h1.sy-line, h1.title, figure.hero, figure.plate';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!('IntersectionObserver' in window) || (reduce && reduce.matches)) return;
  var html = document.documentElement;
  function vh(){ return window.innerHeight; }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, {rootMargin: '0px 0px -10% 0px', threshold: 0.06});
  /* the page's name is clipped by a mask and rises into place */
  function masks(root){
    Array.prototype.forEach.call(root.querySelectorAll('h1.sy-line, h1.title'), function(h){
      if (h.dataset.mvMask) return;
      h.dataset.mvMask = '1';
      var clip = document.createElement('span');
      clip.className = 'mv-clip';
      var w = document.createElement('span');
      w.className = 'mv-w';
      while (h.firstChild) w.appendChild(h.firstChild);
      clip.appendChild(w);
      h.appendChild(clip);
      h.classList.add('mv-mask');
    });
  }
  function settle(el){
    el.classList.add('mv-now');
    el.classList.add('is-in');
    io.unobserve(el);
  }
  function scan(){
    masks(document);
    Array.prototype.forEach.call(document.querySelectorAll(SEL), function(el){
      if (el.dataset.mv) return;
      el.dataset.mv = '1';
      /* the page's own name plays its reveal once even when it starts on
         screen: it is the identity of the page arriving, not content the
         reader has to wait for, and it is legible in a third of a second */
      var isName = el.tagName === 'H1';
      if (!isName && el.getBoundingClientRect().top < vh() * 0.9) settle(el);
      else io.observe(el);
    });
    html.classList.add('mv-ready');
  }
  /* a fast scroll must not strand a block: anything that should already have
     arrived and has not lands in its final state in the same frame */
  var queued = null;
  function sweep(){
    queued = null;
    Array.prototype.forEach.call(document.querySelectorAll(SEL), function(el){
      if (el.classList.contains('is-in')) return;
      if (el.getBoundingClientRect().bottom < vh() * 0.9) settle(el);
    });
    drift();
  }
  function queue(){ if (!queued) queued = requestAnimationFrame(sweep); }
  /* the image keeps moving with the page: a few percent over its whole travel,
     scroll-linked, never a loop and never a bounce */
  var drifting = [];
  function collect(){
    drifting = Array.prototype.slice.call(document.querySelectorAll('figure.plate img, figure.hero .hero-frame'));
    drift();
  }
  function drift(){
    var h = vh();
    for (var i = 0; i < drifting.length; i++){
      var el = drifting[i], r = el.getBoundingClientRect();
      if (r.bottom < -h || r.top > h * 2) continue;
      var p = (r.top + r.height / 2 - h / 2) / (h + r.height);
      if (p > 1) p = 1;
      if (p < -1) p = -1;
      el.style.setProperty('--dy', (p * -14).toFixed(2) + 'px');
    }
  }
  ['gov','landmark','city'].forEach(function(k){
    var el = document.getElementById('level-' + k);
    if (el && 'MutationObserver' in window){
      new MutationObserver(function(){ setTimeout(function(){ collect(); queue(); }, 40); })
        .observe(el, {childList: true});
    }
  });
  window.addEventListener('hashchange', function(){ setTimeout(function(){ collect(); queue(); }, 90); });
  window.addEventListener('scroll', queue, {passive: true});
  window.addEventListener('resize', queue, {passive: true});
  scan();
  collect();
  setTimeout(function(){ collect(); queue(); }, 200);
  setTimeout(function(){ collect(); queue(); }, 800);
})();

/* ---- the first screen leaves slower than its word ----------------------
   The photograph slides under the page as the reader scrolls away, at about
   six tenths of the page's rate, while the word travels with the page and its
   credit stays on the plate. It is the page moving that does this: nothing
   plays, nothing arrives. */
(function(){
  var open = document.querySelector('.sy-open');
  if (!open) return;
  var img = open.querySelector('.sy-plate img');
  if (!img) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var queued = false;
  function apply(){
    queued = false;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var h = open.offsetHeight || 1;
    if (y > h * 1.2) y = h * 1.2;
    img.style.setProperty('--py', (y * 0.4).toFixed(1) + 'px');
  }
  window.addEventListener('scroll', function(){
    if (!queued){ queued = true; requestAnimationFrame(apply); }
  }, {passive: true});
  apply();
})();

/* ---- the bibliography counts itself up ---------------------------------
   One figure, once, on the index footer: the number of sources the archive
   actually cites, taken from the data rather than written in. It counts from
   zero when the block first comes into view, in 1.1 s, and never again on the
   same load. Reduced motion prints the final figure and skips the count. */
(function(){
  var el = document.querySelector('.src-count .n');
  if (!el) return;
  var bib = document.querySelectorAll('.bib-list li').length;
  var to = bib || parseInt(el.getAttribute('data-count-to'), 10);
  if (!isFinite(to) || to <= 0) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var done = false;
  function group(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function land(){ el.textContent = group(to); }
  if (reduce || !('IntersectionObserver' in window)){ land(); return; }
  function run(){
    if (done) return; done = true;
    var t0 = null, DUR = 1100;
    function step(now){
      if (t0 === null) t0 = now;
      var p = Math.min(1, (now - t0) / DUR);
      var e = 1 - Math.pow(1 - p, 3);      /* ease-out cubic */
      el.textContent = group(Math.round(to * e));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  el.textContent = group(0);
  new IntersectionObserver(function(entries){
    entries.forEach(function(en){ if (en.isIntersecting) run(); });
  }, {threshold: 0.6}).observe(el.parentNode);
})();
