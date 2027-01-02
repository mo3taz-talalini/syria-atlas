#!/usr/bin/env python3
"""Generate 404.html: the archive answers literally.

The page a wrong address lands on does not apologise. It reads the address,
finds the place it names among the archive's own records, and says what the
archive holds for that place: how many photographs, and one of them, with the
record's own caption and credit. The count is computed here, from data.js, at
build time; nothing on the page is a number typed by hand.

Inputs, all of them the site's own:
  data.js              records: entities, photographs, captions, credits
  l10n.js              the English names the site already uses
  assets/<file>        the photographs themselves (dimensions read from the file)
  git show main:404.html   the redirect block, copied verbatim and untouched

Output: 404.html at the repository root.

Run from the repository root:  python3 tools/build-404.py
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = '/syria-atlas'


def read(name):
    with open(os.path.join(ROOT, name), encoding='utf-8') as f:
        return f.read()


def archive():
    s = read('data.js')
    return json.loads(s[s.index('{'):].rstrip().rstrip(';'))


def site_strings(lang):
    with open(os.path.join(ROOT, 'i18n', 'store.json'), encoding='utf-8') as f:
        return json.load(f)['strings'][lang]


def credit_line(x, ar):
    """The credit the site itself writes: a template over maker, repository and
    rights (or the collection), never a sentence typed here."""
    unknown = ar.get('ui.unknown', '')
    if x.get('collection'):
        return ar['tpl.credit_collection'].format(
            maker=x.get('maker') or unknown, collection=x['collection'],
            repo=x.get('repo') or unknown, rights=x.get('rights') or unknown)
    if x.get('maker') and x.get('repo') and x.get('rights'):
        return ar['tpl.credit'].format(maker=x['maker'], repo=x['repo'],
                                       rights=x['rights'])
    return x.get('credit') or ''


def english_names():
    s = read('l10n.js')
    i = s.index('"names"')
    j = s.index('{', i)
    depth = 0
    for k in range(j, len(s)):
        if s[k] == '{':
            depth += 1
        elif s[k] == '}':
            depth -= 1
            if depth == 0:
                return json.loads(s[j:k + 1])['en']
    raise ValueError('names block not closed')


def redirect_block():
    """The route list and location.replace, verbatim.

    Taken from the 404.html already in the tree (every version of the page
    carries the same block), or from main when the tree has none yet. The block
    is never written by this script: it is copied, byte for byte."""
    src = ''
    path = os.path.join(ROOT, '404.html')
    if os.path.exists(path):
        with open(path, encoding='utf-8') as f:
            src = f.read()
    if not re.search(r'<script>.*?</script>', src, re.S):
        src = subprocess.run(['git', 'show', 'main:404.html'], cwd=ROOT,
                             capture_output=True, text=True).stdout
    m = re.search(r'<script>.*?</script>', src, re.S)
    if not m:
        raise ValueError('no redirect block to copy')
    return m.group(0)


def image_size(path):
    try:
        from PIL import Image
    except ImportError:
        return None, None
    with Image.open(os.path.join(ROOT, path)) as im:
        return im.size


def main():
    A = archive()
    EN = english_names()
    AR = site_strings('ar')
    E = {e['id']: e for e in A['entities']}

    def chain(eid):
        out = []
        while eid and eid in E:
            out.append(eid)
            eid = E[eid].get('parent')
        return out

    levels = {'governorate': 'g', 'city': 'c', 'landmark': 'l'}
    places = [e for e in A['entities'] if e.get('level') in levels]

    table = {}
    missing = []
    for p in places:
        pid = p['id']
        mine = [x for x in A['images'] if pid in chain(x['entity'])]
        with_file = []
        for x in mine:
            f = x.get('tile') or x.get('local')
            if f and os.path.exists(os.path.join(ROOT, 'assets', f)):
                with_file.append((x, f))
        # one photograph: a captioned record first, then one with only a
        # name, then anything the archive holds a file for
        pick = None
        for want in ('caption', 'name', None):
            for x, f in with_file:
                if want and not x.get(want):
                    continue
                pick = (x, f)
                break
            if pick:
                break
        row = {'i': pid.split(':', 1)[1],
               'n': EN.get(pid) or p['name_ar'], 'l': levels[p['level']],
               'c': len(mine)}
        if pick:
            x, f = pick
            w, h = x.get('w'), x.get('h')
            if not (w and h):
                w, h = image_size('assets/' + f)
            row.update({
                'f': f, 'w': w, 'h': h,
                'cap': x.get('caption') or x.get('name') or '',
                'cr': credit_line(x, AR),
            })
        else:
            missing.append(pid)
        table[pid] = row

    counts = {
        'g': sum(1 for p in places if p['level'] == 'governorate'),
        'c': sum(1 for p in places if p['level'] == 'city'),
        'l': sum(1 for p in places if p['level'] == 'landmark'),
    }

    data = json.dumps(table, ensure_ascii=False, separators=(',', ':'))
    counts_js = json.dumps(counts, separators=(',', ':'))

    page = TEMPLATE.format(
        redirect=redirect_block(),
        data=data,
        counts=counts_js,
        totals_sentence='%d governorates, %d cities and %d landmarks'
        % (counts['g'], counts['c'], counts['l']),
        site=SITE,
    )
    out = os.path.join(ROOT, '404.html')
    with open(out, 'w', encoding='utf-8') as f:
        f.write(page)
    n = len(page.encode('utf-8'))
    print('404.html  %d bytes  %d places  %d with a photograph'
          % (n, len(table), len(table) - len(missing)))
    if missing:
        print('no photograph with a usable file for: ' + ', '.join(missing))
    return 0


TEMPLATE = '''<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<base href="{site}/">
<title>Page not found \u2014 Syria</title>
<!-- GitHub Pages serves this file for every path it does not have. A path that
     names a known route is sent to that route; anything else lands here.

     The page answers literally. It reads the address, matches the place it
     names against the archive's own records (tolerating a doubled letter, a
     space or a hyphen), and says what the archive holds for that place: the
     number of photographs, one of them with the record's own caption and
     credit. Nothing on this page is invented: the counts and the photograph
     come from data.js, built into the table below by tools/build-404.py, and
     the English names are the ones the site already uses. A path that names
     nothing in the archive gets the dry version, with the real totals.

     No apology, no stamp, no icon, no library, no new typeface. The paper, the
     ink and the two fonts are the site's own. The redirect above is unchanged.

     The base element is here because a wrong path can be two segments deep
     (/gov/hamaa): without it, fonts/ and assets/ would resolve under /gov/. -->
{redirect}
<style>
  @font-face{{font-family:Amiri;font-style:normal;font-weight:400;font-display:swap;
    src:url(fonts/Amiri-400-arabic.woff2) format('woff2')}}
  @font-face{{font-family:Plex;font-style:normal;font-weight:400;font-display:swap;
    src:url(fonts/IBMPlexSansArabic-400-latin.woff2) format('woff2')}}
  :root{{--paper:#EFE8DA;--ink:#0D0C0A;--ink-2:#4C463C;--ink-muted:#6E6659;
    --rule:#D3C9B4}}
  *{{box-sizing:border-box}}
  /* html carries the height, so the body's 100% is definite and the block sits
     in the middle of the window instead of against its top */
  html{{height:100%}}
  html,body{{margin:0;min-height:100%;background:var(--paper);color:var(--ink)}}
  body{{font-family:Plex,system-ui,sans-serif;display:flex;justify-content:center;
    align-items:center;padding:44px 22px}}
  main{{width:100%;max-width:620px}}
  .lead{{margin:0;font-size:19px;line-height:1.55;color:var(--ink);
    overflow-wrap:break-word}}
  /* the photograph: one, at its own proportion, capped so a tall plate cannot
     take the window */
  figure{{margin:30px 0 0}}
  figure img{{display:block;width:auto;height:auto;max-width:100%;max-height:56vh}}
  figcaption{{margin:12px 0 0;padding:0}}
  .cap{{display:block;font-family:Amiri,serif;font-size:15px;line-height:1.7;
    color:var(--ink-2)}}
  .credit{{display:block;margin:6px 0 0;font-family:Amiri,serif;font-size:12px;
    line-height:1.6;color:var(--ink-muted)}}
  .archivist{{margin:28px 0 0;padding:18px 0 0;font-size:15px;line-height:1.6;
    color:var(--ink-2);border-top:1px solid var(--rule)}}
  a{{display:inline-block;margin-top:26px;padding-bottom:2px;font-size:14px;
    color:var(--ink);text-decoration:none;border-bottom:1px solid var(--rule)}}
  a:hover{{border-bottom-color:var(--ink-2)}}
  a:focus-visible{{outline:2px solid var(--ink-2);outline-offset:3px}}
  [hidden]{{display:none}}
</style>
</head>
<body>
<main>
  <p class="lead" id="lead">You asked for this address. The archive holds
    {totals_sentence}. The request is not one of them.</p>
  <figure id="fig" hidden>
    <img id="img" alt="" width="1" height="1">
    <figcaption>
      <span class="cap" id="cap" lang="ar" dir="rtl"></span>
      <span class="credit" id="cred" lang="ar" dir="rtl"></span>
    </figcaption>
  </figure>
  <p class="archivist" id="arch" hidden>The archivist checked the index, the
    second drawer, and asked the guard. The page is not here. He has gone to
    make tea. The photographs are.</p>
  <a href="{site}/#/">To the map</a>
</main>
<script>
/* the table: one row per place the archive knows, keyed by its site id, built
   from data.js by tools/build-404.py. n = English name, l = level, c = number
   of photographs held for that place, f/w/h = one of them, cap/cr = its own
   caption and credit. */
var ATLAS_404 = {data};
var ATLAS_404_TOTALS = {counts};
(function(){{
  var B = '{site}';
  var LEAD = document.getElementById('lead');
  var FIG = document.getElementById('fig');
  var ARCH = document.getElementById('arch');
  var LV = {{gov:'g', city:'c', landmark:'l', index:'g'}};

  /* a doubled letter, a space, a hyphen, an accent of the keyboard rather than
     of the name: all of them are the same request. Everything but the letters
     is dropped, then runs of one letter collapse to one. */
  function key(s){{
    return String(s).toLowerCase().replace(/[^a-z0-9]/g,'').replace(/(.)\\1+/g,'$1');
  }}

  /* what the address asks for: an optional level prefix, then a name */
  function shown(){{
    var p = location.pathname;
    if (p.indexOf(B) === 0) p = p.slice(B.length);
    return p || '/';
  }}

  function asked(){{
    var p = location.pathname;
    if (p.indexOf(B) === 0) p = p.slice(B.length);
    var parts = p.replace(/^\\/+|\\/+$/g,'').split('/').filter(Boolean);
    if (!parts.length) return {{name:'', level:null}};
    var head = parts[0].toLowerCase();
    var rest = (parts.length > 1 && LV[head]) ? parts.slice(1) : parts;
    var name = rest.join('-');
    try {{ name = decodeURIComponent(name); }} catch (e) {{}}
    return {{name: name, level: (parts.length > 1 && LV[head]) ? LV[head] : null}};
  }}

  /* the place the name matches: the level the address asked for first, then
     any other level that carries the same name */
  function find(name, level){{
    var k = key(name), fallback = null, id;
    if (!k) return null;
    for (id in ATLAS_404){{
      if (!Object.prototype.hasOwnProperty.call(ATLAS_404, id)) continue;
      var row = ATLAS_404[id];
      if (key(row.i) !== k && key(row.n) !== k) continue;
      if (level && row.l === level) return row;
      if (!fallback) fallback = row;
    }}
    return fallback;
  }}

  /* the count is the archive's, the sentence is the page's: one photograph is
     not "none of them" */
  function sentence(count, subject){{
    if (!count) return 'The archive holds no photographs of ' + subject + '.';
    return 'The archive holds ' + count + ' photograph' + (count === 1 ? '' : 's') +
      ' of ' + subject + '.';
  }}

  function main(){{
    var q = asked(), r = find(q.name, q.level), path = shown();
    if (r){{
      var subject = /^(City|Citadel|Roman Theatre) of /.test(r.n) ? 'the ' + r.n : r.n;
      /* the address as the visitor wrote it, with the doubled letter, the
         space or the hyphen still in it, before the page corrects it */
      LEAD.textContent = 'You asked for ' + path + '. ' +
        'The archive has no page about ' + subject + '. ' + sentence(r.c, subject);
      document.title = r.n + ' \u2014 page not found \u2014 Syria';
      if (r.f){{
        var img = document.getElementById('img');
        img.alt = r.cap;
        if (r.w && r.h){{ img.width = r.w; img.height = r.h; }}
        img.src = 'assets/' + r.f;
        var cap = document.getElementById('cap');
        cap.textContent = r.cap;
        var cr = document.getElementById('cred');
        cr.textContent = r.cr;
        if (!r.cr) cr.hidden = true;
        FIG.hidden = false;
      }}
      ARCH.hidden = false;
    }} else {{
      LEAD.textContent = 'You asked for ' + path + '. ' +
        'The archive holds ' + ATLAS_404_TOTALS.g + ' governorates, ' +
        ATLAS_404_TOTALS.c + ' cities and ' + ATLAS_404_TOTALS.l + ' landmarks. ' +
        'The request is not one of them.';
    }}
  }}
  main();
}})();
</script>
</body>
</html>
'''

if __name__ == '__main__':
    sys.exit(main())
