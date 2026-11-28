/* Glass icons loader.
   Desktop: loads the live three.js scene (glass3d.js).
   Phones/tablets: no WebGL at all. The icon filmstrips are pre-baked (assets/img/gems/*.webp,
   made from glass3d.js's own bake) and played with CSS, so phones skip ~600KB of JS and the bake. */
(() => {
  const root = document.documentElement;
  const PHONE = innerWidth < 900 || matchMedia('(pointer:coarse)').matches;
  if (!PHONE) {
    const s = document.createElement('script'); s.src = '/assets/js/glass3d.js?v=12'; document.head.appendChild(s);
    return;
  }
  const ALL = ['heart', 'smiley', 'bolt', 'bubble', 'rocket', 'asterisk', 'cursor', 'at', 'hashtag', 'bell', 'plane'];

  // inner pages: two icons either side of the closing CTA
  document.querySelectorAll('.pfoot__glass').forEach(h => {
    ['rocket', 'heart'].forEach((n, i) => { const b = document.createElement('b'); b.className = 'pf-gem pf-gem--' + (i + 1); b.innerHTML = `<i class="gem" style="--g:var(--gem-${n});animation-delay:${(-i * 1.3).toFixed(1)}s"></i>`; h.appendChild(b); });
    h.classList.add('is-on');
  });

  // inner pages: three icons pinned down the page (left / right / left)
  const pageHost = document.getElementById('pageGlass');
  if (pageHost) {
    ['heart', 'rocket', 'asterisk'].forEach((n, i) => { const b = document.createElement('b'); b.className = 'pg-gem'; b.style.top = (22 + i * 28) + '%'; b.style[i % 2 ? 'right' : 'left'] = '6%'; b.innerHTML = `<i class="gem" style="--g:var(--gem-${n});animation-delay:${(-i * 1.1).toFixed(1)}s"></i>`; pageHost.appendChild(b); });
    const fit = () => { pageHost.style.height = '0px'; pageHost.style.height = document.documentElement.scrollHeight + 'px'; };
    fit(); addEventListener('load', fit); addEventListener('resize', fit); setTimeout(fit, 2000); setTimeout(fit, 5000); document.fonts?.ready.then(fit);
    pageHost.classList.add('is-on');
  }

  // homepage intro waits for this
  if (document.getElementById('heroStickers')) dispatchEvent(new Event('drvn:glass-ready'));

  // show the icons once the ones this page uses have loaded
  const used = [...new Set([...document.querySelectorAll('[data-gem]')].map(e => e.dataset.gem)
    .concat([...document.querySelectorAll('.gem')].map(e => (e.style.getPropertyValue('--g').match(/--gem-([a-z]+)/) || [])[1])))]
    .filter(n => ALL.includes(n));
  // after the page (and the header video) have had the bandwidth, like the old in-browser bake
  const go = () => {
    ALL.forEach(n => root.style.setProperty('--gem-' + n, `url(/assets/img/gems/${n}.webp)`));
    let left = used.length;
    const ready = () => { root.classList.add('gem-ready'); dispatchEvent(new Event('drvn:gems')); };
    if (!left) return ready();
    used.forEach(n => { const im = new Image(); im.onload = im.onerror = () => { if (--left === 0) ready(); }; im.src = `/assets/img/gems/${n}.webp`; });
  };
  const later = () => setTimeout(() => (window.requestIdleCallback || setTimeout)(go, { timeout: 1500 }), document.getElementById('heroVideo') ? 2500 : 800);
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
})();
