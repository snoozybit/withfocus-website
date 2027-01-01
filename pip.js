/* pip.js: how Peep, the Focus ant, MOVES. Its look (sprite, poses, idle moments) is in pip-look.js.
   - Lives in a page-sized overlay with pointer-events:none, so it never blocks a click.
   - Moves only while the reader scrolls (and may finish its last few steps). It walks along the page margin and
     along element edges, never across text, with the walk cycle for its direction (up, down or sideways), so its
     face stays upright. Its soft contact shadow is painted in the Flow frames. At each stop it does a small thing that fits the section.
   - Every change between poses is soft: the new Flow frame crossfades in and lands with a small settle; to peek,
     Peep slides down behind the card's edge and rises back up before walking off. Only the walk cycle swaps frames.
   - Stopped, it plays a random cute moment every few seconds (blink and idle most often, never the same twice in
     a row) and curls up asleep after a long quiet spell.
   - Hidden below 760px. With prefers-reduced-motion it stands still by the sign-up card.
   - "Hide Peep" sits in the footer links and is remembered in localStorage (focus.pipHidden). No dependencies.
   - Other scripts can ask it to wave: document.dispatchEvent(new CustomEvent('focus:pip-wave')). */
(() => {
  'use strict';
  const L = window.FocusPipLook; if (!L) return;
  const KEY = 'focus.pipHidden', SZ = L.size, P = L.poses, [FX, FY] = L.feet;
  const wide = matchMedia('(min-width: 760px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const FADE = 220, SLEEP_FADE = 800, PEEK_MS = 340, PEEK = L.peekDepth || 12;   // soft changes between poses, in ms; how far Peep sinks to peek, px
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let hidden = false; try { hidden = localStorage.getItem(KEY) === '1'; } catch (e) {}

  // Stops, top to bottom. Peep's feet stand at fx/fy of the element (fy 0 = on its top edge), plus dx.
  // look: which way it faces there. pose: what it does on arrival. narrow: replaces the stop when there's no margin.
  const STOPS = [
    { sel: '#how .step', fx: .08, look: 1, pose: 'curious' },                            // the hero has its own still Peep on the phone
    { sel: '#proof .proof', fx: .08, look: 1, pose: 'hug', hold: 3000 },
    { sel: '#pkr', fx: 0, fy: .5, dx: -24, look: 1, pose: 'joy', narrow: { sel: '#pkr', fx: .92, fy: 0, dx: 0 } },
    { sel: '#faq .faq', fx: 0, dx: -21, look: 1, pose: 'sip', hold: 2600 },
    { sel: '#qt', fx: 0, fy: .5, dx: -24, look: 1, pose: 'wave', narrow: { sel: '#qt', fx: .9, fy: 0, dx: 0 } },   // waves at sign-up
  ];

  const css = `
.pip-layer{position:absolute;left:0;top:0;width:100%;overflow:hidden;pointer-events:none;z-index:15;transition:opacity .3s ease}
.pip{position:absolute;left:0;top:0;width:${SZ}px;height:${SZ}px;transform-origin:${FX}px ${FY}px;will-change:transform}
.pip-clip,.pip-in,.pip-sq,.pip-f{position:absolute;left:0;top:0;width:100%;height:100%}
.pip-clip.peeking{clip-path:inset(-80px -80px ${SZ - FY}px -80px)}
.pip-in{transition:transform ${PEEK_MS}ms cubic-bezier(.3,.7,.3,1)}
.pip-in,.pip-sq,.pip-f{transform-origin:${FX}px ${FY}px}
.pip-f{background:url(${L.src}) 0 0/${SZ * L.count}px ${SZ}px no-repeat;opacity:0}
@media (prefers-reduced-motion:reduce){.pip-in{transition:none}}
.pip-toggle{display:inline-flex;align-items:center;gap:5px;padding:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer}
.pip-toggle:hover{color:var(--ink,#1C2B1E)}
.pip-toggle:focus-visible{outline:2px solid #3D7154;outline-offset:3px;border-radius:4px}
.pip-toggle i{width:20px;height:20px;margin:-4px 0;background:url(${L.src}) ${-P.idle * 20}px 0/${20 * L.count}px 20px no-repeat}
@media (max-width:759px){.pip-layer,.pip-toggle{display:none!important}}`;

  function init() {
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    const layer = document.createElement('div'); layer.className = 'pip-layer'; layer.setAttribute('aria-hidden', 'true');
    const pip = document.createElement('div'); pip.className = 'pip';
    const clip = document.createElement('div'); clip.className = 'pip-clip';           // cuts Peep off at a card's edge when it peeks
    const inner = document.createElement('div'); inner.className = 'pip-in';           // slides down behind the edge and back up
    const sq = document.createElement('div'); sq.className = 'pip-sq';                 // the small settle when a pose lands
    const fr = [0, 1].map(() => { const d = document.createElement('div'); d.className = 'pip-f'; sq.appendChild(d); return d; });
    inner.appendChild(sq); clip.appendChild(inner); pip.appendChild(clip);
    let top = 0; fr[0].style.opacity = 1;
    layer.append(pip); document.body.appendChild(layer);
    const bezel = document.querySelector('.peep-bezel');               // one Peep per screen: step aside while the hero's still Peep shows
    if (bezel && 'IntersectionObserver' in window) new IntersectionObserver(es => { layer.style.opacity = es[0].isIntersecting ? 0 : 1; }).observe(bezel);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pip-toggle';
    const slot = document.querySelector('footer nav');                  // lives in the footer's links, never over content
    if (slot) slot.appendChild(btn);

    let stops = [], gutter = null, idx = -1, route = [], ax = 0, ay = 0;
    let dir = 'side', face = 1, walking = false, walkTime = 0, pose = 'idle', lift = 0, frame = -1, mirrored = false, frameDir = '', frameWalk = false, fadeMs = FADE, holdUntil = 0, walkStart = 0;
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
      if (walking) { const c = L.walk[dir]; f = c[Math.floor(walkTime * L.fps) % c.length]; mirror = dir === 'side' && face !== L.sideFaces; }
      else { f = P[pose] != null ? P[pose] : P.idle; mirror = face !== L.poseFaces; }
      if (f !== frame || mirror !== mirrored) {                          // each frame layer carries its own mirroring,
        const hard = walking && frameWalk && mirror === mirrored && dir === frameDir;        // so a turn crossfades instead of flipping;
        frame = f; frameWalk = walking; mirrored = mirror; frameDir = dir;               // inside the walk cycle frames simply follow each other
        if (hard) fr[top].style.backgroundPosition = `${-f * SZ}px 0`; else swap(f, walking ? 160 : fadeMs, mirror);
        if (!hard && !walking && pose !== 'asleep' && pose !== 'peek') settle();
        fadeMs = FADE;
      }
      pip.style.transform = `translate3d(${(ax - FX).toFixed(1)}px,${(ay - FY - lift).toFixed(1)}px,0)`;
    }
    function swap(f, ms, mirror) {                                         // crossfade the new frame in over the old one
      const pos = `${-f * SZ}px 0`, old = fr[top], nw = fr[1 - top], flip = mirror ? 'scaleX(-1)' : '';
      if (!ms || still.matches) { fr.forEach(d => d.getAnimations().forEach(a => a.cancel())); old.style.backgroundPosition = pos; old.style.transform = flip; old.style.opacity = 1; nw.style.opacity = 0; return; }
      fr.forEach(d => d.getAnimations().forEach(a => a.cancel()));
      old.style.opacity = 1; old.style.zIndex = 1; nw.style.zIndex = 2;
      nw.style.backgroundPosition = pos; nw.style.transform = flip; nw.style.opacity = 1;
      nw.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' }).onfinish = () => { if (fr[top] === nw) old.style.opacity = 0; };
      top = 1 - top;
    }
    function settle() {                                                    // a pose lands instead of appearing
      if (still.matches) return;
      sq.animate([{ transform: 'scale(.96)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
    function changePose(p, fade) {
      const prev = pose; if (p === prev) return;
      pose = p; fadeMs = fade || (prev === 'asleep' ? 420 : p === 'peek' ? PEEK_MS - 40 : FADE);
      if (prev === 'peek') {                                               // rises back up from behind the edge
        inner.style.transform = '';
        holdUntil = performance.now() + (still.matches ? 0 : PEEK_MS);
        setTimeout(() => { if (pose !== 'peek') clip.classList.remove('peeking'); }, still.matches ? 0 : PEEK_MS);
      }
      if (p === 'peek' && !still.matches) { clip.classList.add('peeking'); inner.style.transform = `translateY(${PEEK}px)`; }   // slides down behind it
      render();
    }
    function setPose(p, ms, then) {                                         // show a pose, for ms (then back to idle)
      clearTimeout(poseT); changePose(p);
      if (p === 'hop') hop();
      if (ms) poseT = setTimeout(() => { changePose('idle'); then && then(); }, ms);
    }
    function hop() {
      if (still.matches) return;
      const t0 = performance.now(), step = now => { const t = (now - t0) / 650; lift = t < 1 ? Math.sin(t * Math.PI) * 8 : 0; render(); if (t < 1) requestAnimationFrame(step); };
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
      sleepT = setTimeout(() => { if (!route.length && !walking) { clearTimeout(momentT); clearTimeout(poseT); changePose('asleep', SLEEP_FADE); } }, 25000);
    }
    function arrive(s) {
      walking = false; face = s.look || 1;
      setPose(s.pose || 'idle', s.hold || 2200, moments);
      dozeLater();
    }
    function plan(t) {
      clearTimeout(sleepT); clearTimeout(momentT); clearTimeout(poseT); changePose('idle');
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
      if (!scrolling && route.length) {                                    // stopped while Peep was out of view: it is simply there
        const vy = ay - scrollY;
        if (vy < -30 || vy > innerHeight + 30 || ax < -30 || ax > vw() + 30) { const t = stops[idx]; route = []; ax = t.x; ay = t.y; arrive(t); }
      }
      // after the reader stops, Peep may finish its last few steps, so it is never left in the middle of the margin
      const left = route.length ? remaining() : 0, finishing = !scrolling && since < 2200 && route.length > 0 && left < 800;
      if (now < holdUntil) { requestAnimationFrame(tick); return; }      // let Peep rise from a peek before it walks off
      if ((scrolling || finishing) && route.length) {
        const t = stops[idx], vh = innerHeight, sy = scrollY, edge = x => (x < vw() / 2 ? -40 : vw() + 40);
        if (ay - sy < -40 && t.y > ay) { if (gutter != null) { ax = gutter; ay = sy - 40; route = [{ x: gutter, y: t.y }, { x: t.x, y: t.y }]; } else route = [{ x: edge(t.x), y: t.y, jump: true }, { x: t.x, y: t.y }]; }
        else if (ay - sy > vh + 40 && t.y < ay) { if (gutter != null) { ax = gutter; ay = sy + vh + 40; route = [{ x: gutter, y: t.y }, { x: t.x, y: t.y }]; } else route = [{ x: edge(t.x), y: t.y, jump: true }, { x: t.x, y: t.y }]; }
        let p = route[0];
        if (p.jump) { ax = p.x; ay = p.y; route.shift(); p = route[0]; }
        if (p) {
          const rem = remaining(), dx = p.x - ax, dy = p.y - ay, d = Math.hypot(dx, dy);
          const ease = walking ? .35 + .65 * Math.min(1, (now - walkStart) / 280) : .35;   // eases into the walk
          const step = (scrolling ? clamp(Math.min(rem * 2, 90 + vel * 1.4), 60, 1100) : clamp(rem * 3, 170, 420)) * dt * ease;
          if (!walking) walkStart = now;
          walkTime += dt;
          walking = true;
          if (d > .5) { if (Math.abs(dy) > Math.abs(dx)) dir = dy < 0 ? 'up' : 'down'; else { dir = 'side'; if (Math.abs(dx) > 4) face = dx > 0 ? 1 : -1; } }   // turns only when it really heads the other way
          if (d <= step || d < .01) { ax = p.x; ay = p.y;  route.shift(); if (!route.length) arrive(t); }
          else { ax += dx / d * step; ay += dy / d * step;  }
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
      if (still.matches) { clearTimeout(momentT); clearTimeout(poseT); clearTimeout(sleepT); changePose('idle'); render(); return; }
      arrive(s);
    }
    function show() {
      layer.style.display = hidden ? 'none' : '';
      btn.innerHTML = '<i aria-hidden="true"></i>' + (hidden ? 'Show Peep' : 'Hide Peep');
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
