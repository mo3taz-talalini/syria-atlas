/* Two seams between long photographic sections, and a footer that waits
   behind the page instead of following it.

   Nothing here invents content: the seam's colour is read from the photograph
   actually above it, and where there is no photograph above, there is no seam.
   Reduced motion gets the plain page. A page that does not scroll gets the
   plain footer, because a lift that never moves is not a lift. */
(function(){
  var doc = document.documentElement;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- the colour of the photograph above ---------- */
  var canvas = document.createElement('canvas');
  canvas.width = 8; canvas.height = 8;
  var cx = canvas.getContext('2d', {willReadFrequently: true});
  var tintCache = new WeakMap();

  function tintOf(img){
    if (!img || !img.complete || !img.naturalWidth) return null;
    if (tintCache.has(img)) return tintCache.get(img);
    var out = null;
    try {
      /* the bottom band of the frame is what meets the next section */
      var sh = Math.max(1, Math.floor(img.naturalHeight * 0.12));
      cx.clearRect(0, 0, 8, 8);
      cx.drawImage(img, 0, img.naturalHeight - sh, img.naturalWidth, sh, 0, 0, 8, 8);
      var d = cx.getImageData(0, 0, 8, 8).data;
      var r = 0, g = 0, b = 0, n = 0;
      for (var i = 0; i < d.length; i += 4){ r += d[i]; g += d[i+1]; b += d[i+2]; n++; }
      out = [Math.round(r/n), Math.round(g/n), Math.round(b/n)];
    } catch (e) { out = null; }
    tintCache.set(img, out);
    return out;
  }

  /* ---------- which blocks may take a seam ---------- */
  var SEAMABLE = '.sec, .geo, .claims, .sources, .limits, .apparatus, .next, .hero + .sec';

  function activeLevel(){
    var on = document.querySelector('.level.is-on');
    return on || null;
  }

  function clearSeams(level){
    var old = level.querySelectorAll(':scope > .seam');
    for (var i = 0; i < old.length; i++) old[i].remove();
  }

  function buildSeams(){
    var level = activeLevel();
    if (!level) return;
    clearSeams(level);
    if (RM.matches) return;

    var kids = Array.prototype.slice.call(level.children);
    var lastPhoto = null;
    for (var i = 0; i < kids.length; i++){
      var el = kids[i];
      var imgs = el.querySelectorAll('img');
      var seamBefore = null;
      if (lastPhoto && el.matches(SEAMABLE)){
        /* the first seam may not sit between the header and the first
           section: the header is already a composition of its own */
        var prev = el.previousElementSibling;
        if (prev && !prev.classList.contains('ghero')) seamBefore = el;
      }
      if (seamBefore){
        var seam = document.createElement('div');
        seam.className = 'seam';
        seam.setAttribute('aria-hidden', 'true');
        /* a photograph below the fold has not loaded yet, so its colour is not
           readable at build time. The seam exists from the start and takes its
           tint the moment that photograph decodes; until then it is paper, not
           a made-up colour. */
        var paint = (function(img, el){
          return function(){
            var tint = tintOf(img);
            if (!tint) return;
            el.style.setProperty('--seam-tint', 'rgb(' + tint[0] + ',' + tint[1] + ',' + tint[2] + ')');
            el.classList.add('tinted');
          };
        })(lastPhoto, seam);
        paint();
        if (!seam.classList.contains('tinted')) lastPhoto.addEventListener('load', paint, {once: true});
        level.insertBefore(seam, seamBefore);
      }
      /* remember the nearest photograph above this point */
      var all = el.querySelectorAll('img');
      for (var j = 0; j < all.length; j++) lastPhoto = all[j];
    }
  }

  /* ---------- the footer that waits ---------- */
  function measureFooter(){
    var f = document.querySelector('.foot');
    if (!f) return;
    var h = Math.ceil(f.getBoundingClientRect().height);
    doc.style.setProperty('--foot-h', h + 'px');
  }

  function footerState(){
    var f = document.querySelector('.foot');
    if (!f) return;
    measureFooter();
    var scrollable = doc.scrollHeight > window.innerHeight + 4;
    doc.classList.toggle('foot-reveal', scrollable && !RM.matches);
  }

  function refresh(){
    buildSeams();
    footerState();
  }

  window.seamsRefresh = refresh;

  var t = null;
  function later(){ clearTimeout(t); t = setTimeout(refresh, 60); }

  window.addEventListener('resize', later);
  window.addEventListener('hashchange', later);
  window.addEventListener('load', later);
  if (RM.addEventListener) RM.addEventListener('change', later);
  else if (RM.addListener) RM.addListener(later);
  document.addEventListener('DOMContentLoaded', later);
  later();
  setTimeout(refresh, 400);
})();
