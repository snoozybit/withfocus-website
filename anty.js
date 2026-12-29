/* anty.js: how the small ant MOVES (its look is in anty-look.js, so the artwork can be swapped).
   - Lives in a page-sized overlay with pointer-events:none, so it never blocks a click.
   - Moves only while the reader scrolls (and may finish its last few steps). It walks along element edges and
     the page margin, never across text, and does a small job at each stop. Otherwise it idles quietly.
   - Hidden below 760px. With prefers-reduced-motion it sits still by the sign-up card.
   - "Hide the ant" is remembered in localStorage (focus.antHidden). No dependencies.
   - Other scripts can ask it to wave: document.dispatchEvent(new CustomEvent('focus:ant-wave')). */
(() => {
  'use strict';
  const L = window.FocusAntLook; if (!L) return;
  const KEY = 'focus.antHidden', OX = L.ox, OY = L.oy;
  const wide = matchMedia('(min-width: 760px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let hidden = false; try { hidden = localStorage.getItem(KEY) === '1'; } catch (e) {}

  // Stops, top to bottom: where it stands (an element's top edge, or fy of its height) and the job it does there.
  const STOPS = [
    { sel: '.stage .app', fx: .07, job: 'drop', to: '#needs', prop: 'card' },          // carries a card into the inbox
    { sel: '#autopilot', fx: .1, job: 'stamp' },                                     // stamps a check on the corner
    { sel: '#discover', fx: .1, job: 'dot', prop: 'dot' },                           // carries a dot
    { sel: '#ask-h', fx: 0, fy: 1, dx: -32, job: 'look', narrow: { sel: '#ask', fx: .04, fy: 0, dx: 0 } },
    { sel: '#sec-h', fx: 0, fy: 1, dx: -32, job: 'look', narrow: { sel: '#security', fx: .04, fy: 0, dx: 0 } },
    { sel: '#faq .faq', fx: 0, dx: -26, job: 'look' },
    { sel: '#qt', fx: .1, job: 'wave' },                                            // sits by the sign-up card and waves
  ];

  const css = `
.anty-layer{position:absolute;left:0;top:0;width:100%;overflow:hidden;pointer-events:none;z-index:15}
.anty-ant{position:absolute;left:0;top:0;width:${L.w}px;height:${L.h}px;transform-origin:${OX}px ${OY}px;will-change:transform}
.anty-fly{position:absolute;left:0;top:0;pointer-events:none}
.anty-fly.card{width:9px;height:7px;border-radius:1.5px;background:#fff;box-shadow:0 0 0 .8px #1C2B1E}
.anty-fly.dot,.anty-rest{width:5px;height:5px;border-radius:50%;background:#3D7154;box-shadow:0 0 0 .8px #1C2B1E}
.anty-rest{position:absolute;pointer-events:none}
.anty-ping{animation:anty-ping 1.2s ease-out}
@keyframes anty-ping{0%{outline:0 solid rgba(61,113,84,.35)}30%{outline:5px solid rgba(61,113,84,.22)}100%{outline:10px solid rgba(61,113,84,0)}}
.anty-stamp{position:absolute;left:-9px;top:-9px;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#3D7154;color:#fff;box-shadow:0 0 0 3px var(--bg,#F7F5F0);pointer-events:none;animation:anty-stamp .45s cubic-bezier(.3,1.6,.5,1)}
.anty-stamp svg{width:13px;height:13px}
@keyframes anty-stamp{0%{transform:scale(1.8);opacity:0}100%{transform:scale(1);opacity:1}}
.anty-toggle{position:fixed;left:14px;bottom:14px;z-index:41;display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 10px;border:0;border-radius:999px;background:rgba(255,255,255,.82);box-shadow:inset 0 0 0 1px rgba(28,43,30,.12);font:500 12px/1 inherit;color:#5B665E;cursor:pointer;opacity:.6;transition:opacity .2s ease;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.anty-toggle:hover,.anty-toggle:focus-visible{opacity:1}
.anty-toggle:focus-visible{outline:2px solid #3D7154;outline-offset:2px}
.anty-toggle svg{width:14px;height:14px}
@media (max-width:759px){.anty-layer,.anty-toggle{display:none!important}}
@media (prefers-reduced-motion:reduce){.anty-ant *,.anty-ant{animation:none!important;transition:none!important}}` + L.css;
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="15" cy="10" r="5" fill="#6FA585" stroke="#1C2B1E" stroke-width="1.5"/><circle cx="8" cy="14" r="4" fill="#6FA585" stroke="#1C2B1E" stroke-width="1.5"/></svg>';

  function init() {
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    const layer = document.createElement('div'); layer.className = 'anty-layer'; layer.setAttribute('aria-hidden', 'true');
    const ant = document.createElement('div'); ant.className = 'anty-ant'; ant.innerHTML = L.html;
    layer.appendChild(ant); document.body.appendChild(layer);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'anty-toggle';
    document.body.appendChild(btn);

    let stops = [], gutter = null, idx = -1, route = [], ax = 0, ay = 0, face = 1, mode = 'h';
    const rests = {};
    let lastScroll = -1e9, running = false, last = 0, idleT = 0, busy = false;
    const vw = () => document.documentElement.clientWidth;

    function measure() {
      layer.style.height = '0px';
      layer.style.height = document.documentElement.scrollHeight + 'px';
      const sy = scrollY;
      const wrap = document.querySelector('main .wrap, .wrap');
      const left = wrap ? wrap.getBoundingClientRect().left : 0;
      gutter = left >= 64 ? Math.round(left - 30) : null;             // page margin wide enough to walk in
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
    function setProp(p) { ant.classList.remove('p-card', 'p-dot'); if (p) ant.classList.add('p-' + p); }
    function render() {
      const o = mode === 'up' ? ' rotate(90deg) scaleX(-1)' : mode === 'down' ? ' rotate(90deg)' : face < 0 ? ' scaleX(-1)' : '';
      ant.style.transform = `translate3d(${(ax - OX).toFixed(1)}px,${(ay - OY).toFixed(1)}px,0)${o}`;
      ant.classList.toggle('climb', mode !== 'h');
    }
    function plan(t) {
      ant.classList.remove('sit', 'lookd', 'wave'); setProp(t.prop || null);
      const pts = [];
      if (Math.abs(ay - t.y) < 3) pts.push({ x: t.x, y: t.y });
      else if (gutter != null) { if (Math.abs(ax - gutter) > 2) pts.push({ x: gutter, y: ay }); pts.push({ x: gutter, y: t.y }, { x: t.x, y: t.y }); }
      else {                                                             // no margin: leave by the side, come back in by the side
        const out = x => (x < vw() / 2 ? -40 : vw() + 40);
        pts.push({ x: out(ax), y: ay }, { x: out(t.x), y: t.y, jump: true }, { x: t.x, y: t.y });
      }
      route = pts;
    }
    function arrive(s) {
      mode = 'h'; face = s.x < vw() / 2 ? 1 : -1; render();               // turn to face the page
      if (s.job === 'sit') { setProp(null); ant.classList.add('sit'); return; }
      if (s.job === 'wave') { setProp(null); ant.classList.add('sit'); wave(); return; }
      if (s.job === 'look') { ant.classList.add('lookd'); return; }
      if (s.job === 'stamp') {
        ant.classList.add('hop'); setTimeout(() => ant.classList.remove('hop'), 520);
        if (!s.el.querySelector('.anty-stamp')) setTimeout(() => {
          if (getComputedStyle(s.el).position === 'static') s.el.style.position = 'relative';
          const b = document.createElement('span'); b.className = 'anty-stamp'; b.setAttribute('aria-hidden', 'true'); b.innerHTML = CHECK; s.el.appendChild(b);
        }, 260);
        return;
      }
      if (s.job === 'drop' || s.job === 'dot') {
        const isDot = s.job === 'dot', c = L.carry[isDot ? 'dot' : 'card'], from = [ax + face * c[0], ay + c[1]];
        let to;
        if (isDot) to = [ax + face * 26, ay - 2.5];
        else { const tr = document.querySelector(s.to || s.sel), r = (tr || s.el).getBoundingClientRect(); to = [r.left + r.width / 2, r.top + scrollY + 18]; }
        const f = document.createElement('div'); f.className = 'anty-fly ' + (isDot ? 'dot' : 'card'); layer.appendChild(f);
        setProp(null); busy = true;
        const k = (x, y, extra) => Object.assign({ transform: `translate(${x - 4}px,${y - 3}px)` }, extra);
        const anim = f.animate([k(from[0], from[1], { opacity: 1 }), k((from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 14, { opacity: 1 }), k(to[0], to[1], { opacity: isDot ? 1 : 0 })],
          { duration: isDot ? 520 : 760, easing: 'cubic-bezier(.4,0,.3,1)' });
        anim.onfinish = () => {
          f.remove(); busy = false;
          if (isDot) {
            if (!rests[s.sel]) { const d = document.createElement('div'); d.className = 'anty-rest'; d.style.transform = `translate(${to[0] - 2.5}px,${to[1] - 2.5}px)`; layer.appendChild(d); rests[s.sel] = d; }
          } else {
            const tr = document.querySelector(s.to || s.sel); if (tr) { tr.classList.remove('anty-ping'); void tr.offsetWidth; tr.classList.add('anty-ping'); }
          }
        };
      }
    }
    function wave() {
      if (route.length || still.matches) return;
      ant.classList.remove('wave'); void ant.offsetWidth; ant.classList.add('wave'); setTimeout(() => ant.classList.remove('wave'), 1150);
    }
    document.addEventListener('focus:ant-wave', () => { const s = stops[idx]; if (s && s.job === 'wave') wave(); });
    function goTo(i) {
      if (i < 0 || i === idx) return;
      idx = i;
      plan(stops[i]);
    }
    function remaining() { let r = 0, cx = ax, cy = ay; for (const q of route) { if (!q.jump) r += Math.hypot(q.x - cx, q.y - cy); cx = q.x; cy = q.y; } return r; }
    function frame(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      const since = now - lastScroll, scrolling = since < 260;
      if (scrolling) goTo(pick());
      // after the reader stops, Anty may finish its last few steps (about a second at most), so it is never left mid-margin
      if (!scrolling && route.length) {                                  // stopped while Anty was out of view: it is simply there
        const vy = ay - scrollY;
        if (vy < -20 || vy > innerHeight + 20 || ax < -20 || ax > vw() + 20) { const t = stops[idx]; route = []; ax = t.x; ay = t.y; ant.classList.remove('walk'); arrive(t); }
      }
      const left = route.length ? remaining() : 0, finishing = !scrolling && since < 2200 && left > 0 && left < 520;
      if ((scrolling || finishing) && route.length) {
        const t = stops[idx], vh = innerHeight, sy = scrollY;
        // off screen while the target is on screen: come back in at the nearest edge
        if (ay - sy < -40 && t.y > ay) { if (gutter != null) { ax = gutter; ay = sy - 40; route = [{ x: gutter, y: t.y }, { x: t.x, y: t.y }]; } else { route = [{ x: t.x < vw() / 2 ? -40 : vw() + 40, y: t.y, jump: true }, { x: t.x, y: t.y }]; } }
        else if (ay - sy > vh + 40 && t.y < ay) { if (gutter != null) { ax = gutter; ay = sy + vh + 40; route = [{ x: gutter, y: t.y }, { x: t.x, y: t.y }]; } else { route = [{ x: t.x < vw() / 2 ? -40 : vw() + 40, y: t.y, jump: true }, { x: t.x, y: t.y }]; } }
        let p = route[0];
        if (p.jump) { ax = p.x; ay = p.y; route.shift(); p = route[0]; }
        if (p) {
          const rem = remaining();
          const dx = p.x - ax, dy = p.y - ay, d = Math.hypot(dx, dy), step = (scrolling ? clamp(Math.min(rem * 2, 90 + vel * 1.4), 60, 1100) : clamp(rem * 3, 170, 420)) * dt;
          if (Math.abs(dy) > Math.abs(dx)) mode = dy < 0 ? 'up' : 'down'; else { mode = 'h'; if (Math.abs(dx) > .5) face = dx > 0 ? 1 : -1; }
          if (d <= step) { ax = p.x; ay = p.y; route.shift(); if (!route.length) { ant.classList.remove('walk'); arrive(t); } }
          else { ax += dx / d * step; ay += dy / d * step; }
          if (route.length) ant.classList.add('walk');
          render();
        }
      } else ant.classList.remove('walk');
      if (scrolling || finishing) requestAnimationFrame(frame); else running = false;
    }
    let vel = 0, lastY = scrollY;
    function onScroll() {
      const now = performance.now(), dtS = Math.max(16, now - lastScroll);
      vel = now - lastScroll > 300 ? 0 : vel * .6 + Math.min(4000, Math.abs(scrollY - lastY) / dtS * 1000) * .4; lastY = scrollY;
      lastScroll = now;
      if (!running && !still.matches && !hidden && wide.matches) { running = true; last = now; requestAnimationFrame(frame); }
    }
    function idle() {
      clearTimeout(idleT);
      idleT = setTimeout(() => {
        if (!still.matches && !hidden && wide.matches && !route.length && !busy && !document.hidden) {
          const c = ['blink', 'blink', 'twitch', 'look'][Math.floor(Math.random() * 4)];
          ant.classList.add(c); setTimeout(() => ant.classList.remove(c), c === 'look' ? 1400 : 750);
        }
        idle();
      }, 4200 + Math.random() * 4300);
    }
    function place() {                                                    // stand at the current stop with no walking
      measure();
      if (still.matches) { idx = stops.length - 1; }
      else idx = pick();
      const s = stops[idx]; if (!s) return;
      route = []; ax = s.x; ay = s.y; mode = 'h'; face = 1; ant.classList.remove('walk', 'sit', 'lookd');
      setProp(null); render();
      if (still.matches) { ant.classList.add('sit'); return; }
      if (s.job === 'drop') { setProp(s.prop); setTimeout(() => { const n = stops[idx]; if (n && n.sel === s.sel && !route.length) arrive(n); }, 1400); }
      else arrive(s);
    }
    function show() {
      layer.style.display = hidden ? 'none' : '';
      btn.innerHTML = ICON + (hidden ? 'Show the ant' : 'Hide the ant');
      btn.setAttribute('aria-pressed', hidden ? 'true' : 'false');
    }
    btn.addEventListener('click', () => {
      hidden = !hidden; try { localStorage.setItem(KEY, hidden ? '1' : '0'); } catch (e) {}
      show(); if (!hidden) place();
    });

    let rt = 0;
    let lastW = innerWidth;
    const remeasure = () => { clearTimeout(rt); rt = setTimeout(() => {
      if (innerWidth !== lastW) { lastW = innerWidth; for (const k in rests) { rests[k].remove(); delete rests[k]; } }
      const s = stops[idx]; measure();
      const n = s && stops[idx];
      if (n && !route.length) { idx = stops.indexOf(n); ax = n.x; ay = n.y; render(); } else if (n) { idx = -1; goTo(pick()); }
    }, 120); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', remeasure);
    if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);
    (wide.addEventListener ? wide : null)?.addEventListener('change', place);
    (still.addEventListener ? still : null)?.addEventListener('change', place);
    show(); place(); idle();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
