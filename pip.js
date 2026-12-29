/* pip.js: how Pip, the Focus ant, MOVES. Its look (sprite, poses, idle moments) is in pip-look.js.
   - Lives in a page-sized overlay with pointer-events:none, so it never blocks a click.
   - Moves only while the reader scrolls (and may finish its last few steps). It walks along the page margin and
     along element edges, never across text, with the walk cycle for its direction (up, down or sideways), so its
     face stays upright. Its soft contact shadow is painted in the Flow frames. At each stop it does a small thing that fits the section.
   - Stopped, it plays a random cute moment every few seconds (blink and idle most often, never the same twice in
     a row) and curls up asleep after a long quiet spell.
   - Hidden below 760px. With prefers-reduced-motion it stands still by the sign-up card.
   - "Hide Pip" is remembered in localStorage (focus.pipHidden). No dependencies.
   - Other scripts can ask it to wave: document.dispatchEvent(new CustomEvent('focus:pip-wave')). */
(() => {
  'use strict';
  const L = window.FocusPipLook; if (!L) return;
  const KEY = 'focus.pipHidden', SZ = L.size, P = L.poses, [FX, FY] = L.feet;
  const wide = matchMedia('(min-width: 760px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let hidden = false; try { hidden = localStorage.getItem(KEY) === '1'; } catch (e) {}

  // Stops, top to bottom. Pip's feet stand at fx/fy of the element (fy 0 = on its top edge), plus dx.
  // look: which way it faces there. pose: what it does on arrival. narrow: replaces the stop when there's no margin.
  const STOPS = [
    { sel: '.stage .app', fx: .07, look: 1, pose: 'peek', hold: 3400 },                  // peeks over the inbox's edge
    { sel: '#autopilot', fx: .08, look: 1, pose: 'curious' },
    { sel: '#discover', fx: .08, look: 1, pose: 'hug', hold: 3000 },                     // hugs the green dot
    { sel: '#ask-h', fx: 0, fy: .5, dx: -30, look: 1, pose: 'curious', narrow: { sel: '#ask', fx: .05, fy: 0, dx: 0 } },
    { sel: '#pkr', fx: 0, fy: .5, dx: -30, look: 1, pose: 'joy', narrow: { sel: '#pkr', fx: .92, fy: 0, dx: 0 } },
    { sel: '#faq .faq', fx: 0, dx: -26, look: 1, pose: 'sip', hold: 2600 },
    { sel: '#qt', fx: 0, fy: .5, dx: -30, look: 1, pose: 'wave', narrow: { sel: '#qt', fx: .9, fy: 0, dx: 0 } },   // waves at sign-up
  ];

  const css = `
.pip-layer{position:absolute;left:0;top:0;width:100%;overflow:hidden;pointer-events:none;z-index:15}
.pip{position:absolute;left:0;top:0;width:${SZ}px;height:${SZ}px;transform-origin:${FX}px ${FY}px;will-change:transform;
  background:url(${L.src}) 0 0/${SZ * L.count}px ${SZ}px no-repeat}
.pip-toggle{position:fixed;left:14px;bottom:14px;z-index:41;display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 10px 0 4px;border:0;border-radius:999px;background:rgba(255,255,255,.82);box-shadow:inset 0 0 0 1px rgba(28,43,30,.12);font:500 12px/1 inherit;color:#5B665E;cursor:pointer;opacity:.6;transition:opacity .2s ease;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.pip-toggle:hover,.pip-toggle:focus-visible{opacity:1}
.pip-toggle:focus-visible{outline:2px solid #3D7154;outline-offset:2px}
.pip-toggle i{width:24px;height:24px;background:url(${L.src}) ${-P.idle * 24}px 0/${24 * L.count}px 24px no-repeat}
@media (max-width:759px){.pip-layer,.pip-toggle{display:none!important}}`;

  function init() {
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    const layer = document.createElement('div'); layer.className = 'pip-layer'; layer.setAttribute('aria-hidden', 'true');
    const pip = document.createElement('div'); pip.className = 'pip';
    layer.append(pip); document.body.appendChild(layer);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pip-toggle';
    document.body.appendChild(btn);

    let stops = [], gutter = null, idx = -1, route = [], ax = 0, ay = 0;
    let dir = 'side', face = 1, walking = false, walkDist = 0, pose = 'idle', lift = 0, frame = -1;
    let poseT = 0, momentT = 0, sleepT = 0, lastMoment = '', lastScroll = -1e9, running = false, last = 0, vel = 0, lastY = scrollY;
    const vw = () => document.documentElement.clientWidth;

    function measure() {
      layer.style.height = '0px';
      layer.style.height = document.documentElement.scrollHeight + 'px';
      const sy = scrollY, wrap = document.querySelector('main .wrap, .wrap');
      const left = wrap ? wrap.getBoundingClientRect().left : 0;
      gutter = left >= 64 ? Math.round(left - 30) : null;               // a page margin wide enough to walk in
      stops = STOPS.map(s0 => {
        const s = gutter == null && s0.narrow ? Object.assign({}, s0, s0.narrow) : s0;
        const el = document.querySelector(s.sel); if (!el) return null;
        const r = el.getBoundingClientRect(); if (!r.width) return null;
        return Object.assign({}, s, { el, x: Math.round(clamp(r.left + r.width * s.fx + (s.dx || 0), 26, vw() - 26)), y: Math.round(r.top + r.height * (s.fy || 0) + sy) });
      }).filter(Boolean);
    }
    function pick() {
      if (!stops.length) return -1;
      const top = scrollY, mid = top + innerHeight * .62;
      let i = 0; for (let k = 0; k < stops.length; k++) if (stops[k].y < mid) i = k;
      if (stops[i].y < top + 100 && stops[i + 1] && stops[i + 1].y < top + innerHeight - 60) i++;
      return i;
    }
    function render() {
      let f, mirror;
      if (walking) { const c = L.walk[dir]; f = c[Math.floor(walkDist / L.stride) % c.length]; mirror = dir === 'side' && face !== L.sideFaces; }
      else { f = P[pose] != null ? P[pose] : P.idle; mirror = face !== L.poseFaces; }
      if (f !== frame) { frame = f; pip.style.backgroundPosition = `${-f * SZ}px 0`; }
      pip.style.transform = `translate3d(${(ax - FX).toFixed(1)}px,${(ay - FY - lift).toFixed(1)}px,0)${mirror ? ' scaleX(-1)' : ''}`;
    }
    function setPose(p, ms, then) {                                         // show a pose, for ms (then back to idle)
      clearTimeout(poseT); pose = p; render();
      if (p === 'hop') hop();
      if (ms) poseT = setTimeout(() => { pose = 'idle'; render(); then && then(); }, ms);
    }
    function hop() {
      if (still.matches) return;
      const t0 = performance.now(), step = now => { const t = (now - t0) / 650; lift = t < 1 ? Math.sin(t * Math.PI) * 7 : 0; render(); if (t < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    function moments() {                                                    // a random cute moment every few seconds
      clearTimeout(momentT);
      momentT = setTimeout(() => {
        if (!walking && !route.length && pose === 'idle' && !still.matches && !hidden && wide.matches && !document.hidden) {
          const pool = L.moments.filter(m => m[0] !== lastMoment), sum = pool.reduce((a, m) => a + m[1], 0);
          let r = Math.random() * sum, m = pool[0];
          for (const q of pool) { r -= q[1]; if (r <= 0) { m = q; break; } }
          lastMoment = m[0]; setPose(m[0], m[2]);
        }
        moments();
      }, 3000 + Math.random() * 3500);
    }
    function dozeLater() {
      clearTimeout(sleepT);
      sleepT = setTimeout(() => { if (!route.length && !walking) { clearTimeout(momentT); clearTimeout(poseT); pose = 'asleep'; render(); } }, 25000);
    }
    function arrive(s) {
      walking = false; face = s.look || 1;
      setPose(s.pose || 'idle', s.hold || 2200, moments);
      dozeLater();
    }
    function plan(t) {
      clearTimeout(sleepT); clearTimeout(momentT); clearTimeout(poseT); pose = 'idle';
      const pts = [];
      if (Math.abs(ay - t.y) < 3) pts.push({ x: t.x, y: t.y });
      else if (gutter != null) { if (Math.abs(ax - gutter) > 2) pts.push({ x: gutter, y: ay }); pts.push({ x: gutter, y: t.y }, { x: t.x, y: t.y }); }
      else {                                                                // no margin: leave by the side, come back in by the side
        const out = x => (x < vw() / 2 ? -40 : vw() + 40);
        pts.push({ x: out(ax), y: ay }, { x: out(t.x), y: t.y, jump: true }, { x: t.x, y: t.y });
      }
      route = pts;
    }
    document.addEventListener('focus:pip-wave', () => { const s = stops[idx]; if (s && s.pose === 'wave' && !route.length && !walking && !still.matches) setPose('wave', 1500); });
    function goTo(i) { if (i < 0 || i === idx) return; idx = i; plan(stops[i]); }
    function remaining() { let r = 0, cx = ax, cy = ay; for (const q of route) { if (!q.jump) r += Math.hypot(q.x - cx, q.y - cy); cx = q.x; cy = q.y; } return r; }
    function tick(now) {
      const dt = clamp((now - last) / 1000, 0, .05); last = Math.max(last, now);
      const since = now - lastScroll, scrolling = since < 260;
      if (scrolling) goTo(pick());
      if (!scrolling && route.length) {                                    // stopped while Pip was out of view: it is simply there
        const vy = ay - scrollY;
        if (vy < -30 || vy > innerHeight + 30 || ax < -30 || ax > vw() + 30) { const t = stops[idx]; route = []; ax = t.x; ay = t.y; arrive(t); }
      }
      // after the reader stops, Pip may finish its last few steps, so it is never left in the middle of the margin
      const left = route.length ? remaining() : 0, finishing = !scrolling && since < 2200 && route.length > 0 && left < 520;
      if ((scrolling || finishing) && route.length) {
        const t = stops[idx], vh = innerHeight, sy = scrollY, edge = x => (x < vw() / 2 ? -40 : vw() + 40);
        if (ay - sy < -40 && t.y > ay) { if (gutter != null) { ax = gutter; ay = sy - 40; route = [{ x: gutter, y: t.y }, { x: t.x, y: t.y }]; } else route = [{ x: edge(t.x), y: t.y, jump: true }, { x: t.x, y: t.y }]; }
        else if (ay - sy > vh + 40 && t.y < ay) { if (gutter != null) { ax = gutter; ay = sy + vh + 40; route = [{ x: gutter, y: t.y }, { x: t.x, y: t.y }]; } else route = [{ x: edge(t.x), y: t.y, jump: true }, { x: t.x, y: t.y }]; }
        let p = route[0];
        if (p.jump) { ax = p.x; ay = p.y; route.shift(); p = route[0]; }
        if (p) {
          const rem = remaining(), dx = p.x - ax, dy = p.y - ay, d = Math.hypot(dx, dy);
          const step = (scrolling ? clamp(Math.min(rem * 2, 90 + vel * 1.4), 60, 1100) : clamp(rem * 3, 170, 420)) * dt;
          walking = true;
          if (d > .5) { if (Math.abs(dy) > Math.abs(dx)) dir = dy < 0 ? 'up' : 'down'; else { dir = 'side'; face = dx > 0 ? 1 : -1; } }
          if (d <= step || d < .01) { ax = p.x; ay = p.y; walkDist += d; route.shift(); if (!route.length) arrive(t); }
          else { ax += dx / d * step; ay += dy / d * step; walkDist += step; }
          render();
        }
      } else if (walking) { walking = false; render(); }
      if (scrolling || finishing) requestAnimationFrame(tick); else running = false;
    }
    function onScroll() {
      const now = performance.now(), dtS = Math.max(16, now - lastScroll);
      vel = now - lastScroll > 300 ? 0 : vel * .6 + Math.min(4000, Math.abs(scrollY - lastY) / dtS * 1000) * .4; lastY = scrollY;
      lastScroll = now;
      if (pose === 'asleep') { setPose('blink', 400, moments); dozeLater(); }   // wakes up
      if (!running && !still.matches && !hidden && wide.matches) { running = true; last = now; requestAnimationFrame(tick); }
    }
    function place() {                                                      // stand at the current stop with no walking
      measure();
      idx = still.matches ? stops.length - 1 : pick();
      const s = stops[idx]; if (!s) return;
      route = []; ax = s.x; ay = s.y; walking = false; face = s.look || 1;
      if (still.matches) { clearTimeout(momentT); clearTimeout(poseT); clearTimeout(sleepT); pose = 'idle'; render(); return; }
      arrive(s);
    }
    function show() {
      layer.style.display = hidden ? 'none' : '';
      btn.innerHTML = '<i aria-hidden="true"></i>' + (hidden ? 'Show Pip' : 'Hide Pip');
      btn.setAttribute('aria-pressed', hidden ? 'true' : 'false');
    }
    btn.addEventListener('click', () => {
      hidden = !hidden; try { localStorage.setItem(KEY, hidden ? '1' : '0'); } catch (e) {}
      show(); if (!hidden) place();
    });

    let rt = 0;
    const remeasure = () => { clearTimeout(rt); rt = setTimeout(() => {
      measure();
      const n = stops[idx]; if (!n) return;
      if (!route.length) { ax = n.x; ay = n.y; render(); } else { idx = -1; goTo(pick()); }
    }, 120); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', remeasure);
    if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);
    wide.addEventListener && wide.addEventListener('change', place);
    still.addEventListener && still.addEventListener('change', place);
    show(); place();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
