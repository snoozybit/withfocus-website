/* pip.js: how Pip, the Focus ant, MOVES. Seen from above, Pip walks on the page.
   Its look (the sprite and which frame is which) is in pip-look.js, so the artwork can be swapped.
   - Lives in a page-sized overlay with pointer-events:none, so it never blocks a click.
   - Moves only while the reader scrolls (and may finish its last few steps). It walks along the page margin and
     along element edges, never across text, turns to face where it goes, and does a small job at each stop.
     Stopped, it idles (an antenna twitch now and then) and curls up asleep after a long quiet spell.
   - Hidden below 760px. With prefers-reduced-motion it sits still by the sign-up card.
   - "Hide Pip" is remembered in localStorage (focus.pipHidden). No dependencies.
   - Other scripts can ask it to wave: document.dispatchEvent(new CustomEvent('focus:pip-wave')). */
(() => {
  'use strict';
  const L = window.FocusPipLook; if (!L) return;
  const KEY = 'focus.pipHidden', SZ = L.size, F = L.frames, HALF = SZ / 2;
  const wide = matchMedia('(min-width: 760px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const angDiff = (a, b) => { let d = b - a; while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
  let hidden = false; try { hidden = localStorage.getItem(KEY) === '1'; } catch (e) {}

  // Stops, top to bottom. Pip's centre stands at fx/fy of the element (fy 0 = its top edge), facing `face` degrees
  // (0 = up the page, 90 = right, 180 = down). `narrow` replaces the stop when there is no page margin to walk in.
  const STOPS = [
    { sel: '.stage .app', fx: .07, face: 180, job: 'drop', to: '#needs', prop: 'card' },            // a card into the inbox
    { sel: '#autopilot', fx: .08, face: 180, job: 'drop', to: '#autopilot .you', prop: 'card' },  // a card to "Needs your OK"
    { sel: '#discover', fx: .08, face: 180, job: 'dot', prop: 'dot' },                            // carries a green dot
    { sel: '#ask-h', fx: 0, fy: .5, dx: -30, face: 90, job: 'look', narrow: { sel: '#ask', fx: .05, fy: 0, dx: 0, face: 180 } },
    { sel: '#pkr', fx: .08, face: 180, job: 'stamp' },                                           // stamps the passkey card
    { sel: '#faq .faq', fx: 0, dx: -26, face: 135, job: 'look' },
    { sel: '#qt', fx: 0, fy: .5, dx: -30, face: 90, job: 'wave' },                                            // waves by the sign-up card
  ];

  const css = `
.pip-layer{position:absolute;left:0;top:0;width:100%;overflow:hidden;pointer-events:none;z-index:15}
.pip{position:absolute;left:0;top:0;width:${SZ}px;height:${SZ}px;will-change:transform}
.pip-shadow{position:absolute;left:0;top:0;width:${SZ}px;height:${SZ}px;border-radius:50%;background:radial-gradient(closest-side,rgba(28,43,30,.16),rgba(28,43,30,.07) 55%,rgba(28,43,30,0));will-change:transform}
.pip-body{position:absolute;inset:0;background:url(${L.src}) 0 0/${SZ * L.count}px ${SZ}px no-repeat}
.pip-prop{position:absolute;left:50%;top:50%;opacity:0;transition:opacity .2s ease}
.pip-prop.card{width:11px;height:8px;margin:-4px 0 0 -5.5px;border-radius:1.5px;background:#fff;box-shadow:0 0 0 .8px rgba(28,43,30,.55),0 1px 2px rgba(28,43,30,.2)}
.pip-prop.dot{width:7px;height:7px;margin:-3.5px 0 0 -3.5px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#7ED38F,#2F8F45)}
.pip.carry-card .pip-prop.card,.pip.carry-dot .pip-prop.dot{opacity:1}
.pip-fly{position:absolute;left:0;top:0;pointer-events:none}
.pip-fly.card{width:11px;height:8px;border-radius:1.5px;background:#fff;box-shadow:0 0 0 .8px rgba(28,43,30,.55)}
.pip-fly.dot,.pip-rest{width:7px;height:7px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#7ED38F,#2F8F45)}
.pip-rest{position:absolute;pointer-events:none}
.pip-ping{animation:pip-ping 1.2s ease-out}
@keyframes pip-ping{0%{outline:0 solid rgba(61,113,84,.35)}30%{outline:5px solid rgba(61,113,84,.22)}100%{outline:10px solid rgba(61,113,84,0)}}
.pip-stamp{position:absolute;top:-9px;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#3D7154;color:#fff;box-shadow:0 0 0 3px var(--bg,#F7F5F0);pointer-events:none;animation:pip-stamp .45s cubic-bezier(.3,1.6,.5,1);z-index:1}
.pip-stamp svg{width:13px;height:13px}
@keyframes pip-stamp{0%{transform:scale(1.8);opacity:0}100%{transform:scale(1);opacity:1}}
.pip-toggle{position:fixed;left:14px;bottom:14px;z-index:41;display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 10px 0 6px;border:0;border-radius:999px;background:rgba(255,255,255,.82);box-shadow:inset 0 0 0 1px rgba(28,43,30,.12);font:500 12px/1 inherit;color:#5B665E;cursor:pointer;opacity:.6;transition:opacity .2s ease;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.pip-toggle:hover,.pip-toggle:focus-visible{opacity:1}
.pip-toggle:focus-visible{outline:2px solid #3D7154;outline-offset:2px}
.pip-toggle i{width:20px;height:20px;background:url(${L.src}) ${-F.idle * 20}px 0/${20 * L.count}px 20px no-repeat}
@media (max-width:759px){.pip-layer,.pip-toggle{display:none!important}}`;
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function init() {
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    const layer = document.createElement('div'); layer.className = 'pip-layer'; layer.setAttribute('aria-hidden', 'true');
    const shadow = document.createElement('div'); shadow.className = 'pip-shadow';
    const pip = document.createElement('div'); pip.className = 'pip';
    pip.innerHTML = '<div class="pip-body"></div><i class="pip-prop card"></i><i class="pip-prop dot"></i>';
    const bodyEl = pip.firstChild, props = pip.querySelectorAll('.pip-prop');
    layer.append(shadow, pip); document.body.appendChild(layer);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pip-toggle';
    document.body.appendChild(btn);

    let stops = [], gutter = null, idx = -1, route = [], ax = 0, ay = 0, ang = 180, mode = 'idle';
    let frame = F.idle, walkDist = 0, scale = 1, pose = null, poseT = 0, sleepT = 0, idleT = 0, busy = false;
    let lastScroll = -1e9, running = false, last = 0, vel = 0, lastY = scrollY;
    const rests = {};
    const vw = () => document.documentElement.clientWidth;

    function measure() {
      layer.style.height = '0px';
      layer.style.height = document.documentElement.scrollHeight + 'px';
      const sy = scrollY, wrap = document.querySelector('main .wrap, .wrap');
      const left = wrap ? wrap.getBoundingClientRect().left : 0;
      gutter = left >= 64 ? Math.round(left - 30) : null;              // a page margin wide enough to walk in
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
    function carry(p) { pip.classList.toggle('carry-card', p === 'card'); pip.classList.toggle('carry-dot', p === 'dot'); }
    function render() {
      const f = mode === 'walk' ? F.walk[Math.floor(walkDist / L.stride) % F.walk.length] : (pose != null ? pose : F.idle);
      if (f !== frame) { frame = f; bodyEl.style.backgroundPosition = `${-f * SZ}px 0`; }
      const x = (ax - HALF).toFixed(1), y = (ay - HALF).toFixed(1);
      pip.style.transform = `translate3d(${x}px,${y}px,0) rotate(${ang.toFixed(1)}deg) scale(${scale})`;
      shadow.style.transform = `translate3d(${(ax - HALF + 1.5).toFixed(1)}px,${(ay - HALF + 2.5).toFixed(1)}px,0) scale(${(.72 * scale).toFixed(3)},${(.82 * scale).toFixed(3)})`;
      const [cx, cy] = L.carry; props.forEach(p => { p.style.transform = `translate(${cx}px,${cy}px)`; });
    }
    function setPose(p, ms) {                                               // a pose frame, for ms (or until changed)
      clearTimeout(poseT); pose = p; render();
      if (ms) poseT = setTimeout(() => { pose = null; render(); }, ms);
    }
    function plan(t) {
      clearTimeout(sleepT); setPose(null); carry(t.prop || null);
      const pts = [];
      if (Math.abs(ay - t.y) < 3) pts.push({ x: t.x, y: t.y });
      else if (gutter != null) { if (Math.abs(ax - gutter) > 2) pts.push({ x: gutter, y: ay }); pts.push({ x: gutter, y: t.y }, { x: t.x, y: t.y }); }
      else {                                                                // no margin: leave by the side, come back in by the side
        const out = x => (x < vw() / 2 ? -40 : vw() + 40);
        pts.push({ x: out(ax), y: ay }, { x: out(t.x), y: t.y, jump: true }, { x: t.x, y: t.y });
      }
      route = pts;
    }
    function dozeLater() { clearTimeout(sleepT); sleepT = setTimeout(() => { if (!route.length && !busy) setPose(F.asleep); }, 25000); }
    function turnTo(deg, then) {                                            // turn in place, gently
      const step = () => {
        const d = angDiff(ang, deg);
        if (Math.abs(d) < 1.5 || still.matches) { ang = deg; render(); then && then(); return; }
        ang += d * .2; render(); requestAnimationFrame(step);
      };
      step();
    }
    function arrive(s) {
      mode = 'idle'; render();
      turnTo(s.face == null ? 180 : s.face, () => job(s));
    }
    function job(s) {
      dozeLater();
      if (s.job === 'wave') { carry(null); wave(); return; }
      if (s.job === 'look') { carry(null); return; }
      if (s.job === 'stamp') {
        carry(null); setPose(F.stamp, 900); bump();
        if (!s.el.querySelector('.pip-stamp')) setTimeout(() => {
          if (getComputedStyle(s.el).position === 'static') s.el.style.position = 'relative';
          const b = document.createElement('span'); b.className = 'pip-stamp'; b.setAttribute('aria-hidden', 'true'); b.innerHTML = CHECK;
          b.style[s.fx > .5 ? 'right' : 'left'] = '-9px'; s.el.appendChild(b);
        }, 300);
        return;
      }
      if (s.job === 'drop' || s.job === 'dot') {
        const isDot = s.job === 'dot';
        carry(null); setPose(isDot ? F.dot : F.card); busy = true;
        const a = ang * Math.PI / 180, [cx, cy] = L.carry, from = [ax + cx * Math.cos(a) - cy * Math.sin(a), ay + cx * Math.sin(a) + cy * Math.cos(a)];
        let to;
        if (isDot) to = [ax + Math.sin(a) * 26, ay - Math.cos(a) * 26];
        else { const tr = document.querySelector(s.to) || s.el, r = tr.getBoundingClientRect(); to = [r.left + r.width / 2, r.top + scrollY + Math.min(22, r.height / 2)]; }
        setTimeout(() => {
          setPose(null);
          const f = document.createElement('div'); f.className = 'pip-fly ' + (isDot ? 'dot' : 'card'); layer.appendChild(f);
          const k = (x, y, o) => ({ transform: `translate(${x - 5}px,${y - 4}px)`, opacity: o });
          f.animate([k(from[0], from[1], 1), k((from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 14, 1), k(to[0], to[1], isDot ? 1 : 0)],
            { duration: isDot ? 520 : 760, easing: 'cubic-bezier(.4,0,.3,1)' }).onfinish = () => {
            f.remove(); busy = false;
            if (isDot) {
              if (!rests[s.sel]) { const d = document.createElement('div'); d.className = 'pip-rest'; d.style.transform = `translate(${to[0] - 3.5}px,${to[1] - 3.5}px)`; layer.appendChild(d); rests[s.sel] = d; }
            } else { const tr = document.querySelector(s.to); if (tr) { tr.classList.remove('pip-ping'); void tr.offsetWidth; tr.classList.add('pip-ping'); } }
          };
        }, 700);
      }
    }
    function bump() {                                                       // a small press, seen from above
      if (still.matches) return;
      const t0 = performance.now(), step = now => { const t = (now - t0) / 420; scale = t < 1 ? 1 + Math.sin(t * Math.PI) * .12 : 1; render(); if (t < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    function wave() { if (route.length || still.matches) return; setPose(F.wave, 1300); dozeLater(); }
    document.addEventListener('focus:pip-wave', () => { const s = stops[idx]; if (s && s.job === 'wave' && !route.length) wave(); });
    function goTo(i) { if (i < 0 || i === idx) return; idx = i; plan(stops[i]); }
    function remaining() { let r = 0, cx = ax, cy = ay; for (const q of route) { if (!q.jump) r += Math.hypot(q.x - cx, q.y - cy); cx = q.x; cy = q.y; } return r; }
    function tick(now) {
      const dt = clamp((now - last) / 1000, 0, .05); last = Math.max(last, now);
      const since = now - lastScroll, scrolling = since < 260;
      if (scrolling) goTo(pick());
      if (!scrolling && route.length) {                                    // stopped while Pip was out of view: it is simply there
        const vy = ay - scrollY;
        if (vy < -30 || vy > innerHeight + 30 || ax < -30 || ax > vw() + 30) { const t = stops[idx]; route = []; ax = t.x; ay = t.y; ang = t.face == null ? 180 : t.face; mode = 'idle'; render(); job(t); }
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
          mode = 'walk';
          if (d > .5) { const want = Math.atan2(dy, dx) * 180 / Math.PI + 90; ang += angDiff(ang, want) * Math.min(1, dt * 12); }
          if (d <= step || d < .01) { ax = p.x; ay = p.y; walkDist += d; route.shift(); if (!route.length) arrive(t); }
          else { ax += dx / d * step; ay += dy / d * step; walkDist += step; }
          render();
        }
      } else if (mode === 'walk') { mode = 'idle'; render(); }
      if (scrolling || finishing) requestAnimationFrame(tick); else running = false;
    }
    function onScroll() {
      const now = performance.now(), dtS = Math.max(16, now - lastScroll);
      vel = now - lastScroll > 300 ? 0 : vel * .6 + Math.min(4000, Math.abs(scrollY - lastY) / dtS * 1000) * .4; lastY = scrollY;
      lastScroll = now;
      if (pose === F.asleep) setPose(F.twitch, 500);                      // wakes up
      if (!running && !still.matches && !hidden && wide.matches) { running = true; last = now; requestAnimationFrame(tick); }
    }
    function idle() {
      clearTimeout(idleT);
      idleT = setTimeout(() => {
        if (!still.matches && !hidden && wide.matches && !route.length && !busy && pose == null && !document.hidden) setPose(F.twitch, 650);
        idle();
      }, 4500 + Math.random() * 4500);
    }
    function place() {                                                      // stand at the current stop with no walking
      measure();
      idx = still.matches ? stops.length - 1 : pick();
      const s = stops[idx]; if (!s) return;
      route = []; ax = s.x; ay = s.y; ang = s.face == null ? 180 : s.face; mode = 'idle'; setPose(null); render();
      if (still.matches) return;
      if (s.job === 'drop') { carry(s.prop); setTimeout(() => { const n = stops[idx]; if (n && n.sel === s.sel && !route.length) job(n); }, 1400); }
      else job(s);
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

    let rt = 0, lastW = innerWidth;
    const remeasure = () => { clearTimeout(rt); rt = setTimeout(() => {
      if (innerWidth !== lastW) { lastW = innerWidth; for (const k in rests) { rests[k].remove(); delete rests[k]; } }
      measure();
      const n = stops[idx]; if (!n) return;
      if (!route.length) { ax = n.x; ay = n.y; render(); } else { idx = -1; goTo(pick()); }
    }, 120); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', remeasure);
    if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);
    wide.addEventListener && wide.addEventListener('change', place);
    still.addEventListener && still.addEventListener('change', place);
    show(); place(); idle();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
