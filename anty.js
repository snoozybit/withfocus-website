/* anty.js: Anty, the Focus ant, small (about 30px), walking the page with the reader.
   On-model with focus/docs/drafts/antlight-characters.md (design A, flat 2D): sage body, dark outline,
   big low eyes with two highlights, mint smile, ball feet, amber lantern.
   - Lives in a page-sized overlay with pointer-events:none, so it never blocks a click.
   - Moves only while the reader scrolls. It walks along element edges and the page margin, never
     across text, and does a small job at each stop. Otherwise it idles quietly.
   - Hidden below 760px. With prefers-reduced-motion it sits still beside the sign-up card.
   - "Hide the ant" is remembered in localStorage (focus.antHidden). No dependencies. */
(() => {
  'use strict';
  const KEY = 'focus.antHidden';
  const W = 44, VB = [6, -6, 124, 100], S = W / VB[2], H = VB[3] * S;      // px size and viewBox
  const OX = (52 - VB[0]) * S, OY = (92 - VB[1]) * S;                        // anchor: between the feet
  const wide = matchMedia('(min-width: 760px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let hidden = false; try { hidden = localStorage.getItem(KEY) === '1'; } catch (e) {}

  // Stops, top to bottom: where Anty stands (top edge of an element) and the job it does there.
  const STOPS = [
    { sel: '.stage .app', fx: .07, job: 'drop', to: '.item.focus', prop: 'card' },   // carries a card into the inbox
    { sel: '#autopilot', fx: .1, job: 'stamp' },                                     // stamps a check on the corner
    { sel: '#discover', fx: .1, job: 'dot', prop: 'dot' },                           // carries a dot
    { sel: '#sec-h', fx: 0, fy: 1, dx: -44, job: 'lamp', narrow: { sel: '#security', fx: .04, fy: 0, dx: 0 } },                           // holds the lamp up beside the security heading
    { sel: '#faq .faq', fx: 0, dx: -28, job: 'look' },
    { sel: '#get-started .cta-box', fx: .06, job: 'sit' },                           // sits by the sign-up card
  ];

  const css = `
.anty-layer{position:absolute;left:0;top:0;width:100%;overflow:hidden;pointer-events:none;z-index:15}
.anty-ant{position:absolute;left:0;top:0;width:${W}px;height:${H.toFixed(1)}px;transform-origin:${OX.toFixed(1)}px ${OY.toFixed(1)}px;will-change:transform}
.anty-ant svg{display:block;width:100%;height:100%;overflow:visible}
.anty-ant .a-leg{transform-box:view-box}
.anty-ant.walk .a-l1,.anty-ant.walk .a-l3{animation:a-step .52s ease-in-out infinite}
.anty-ant.walk .a-l2{animation:a-step .52s ease-in-out -.26s infinite}
.anty-ant.walk .a-bob{animation:a-walkbob .26s ease-in-out infinite}
.anty-ant .a-bob{animation:a-breathe 3.4s ease-in-out infinite}
.anty-ant .a-ant{transform-box:fill-box;transform-origin:50% 100%}
.anty-ant.twitch .a-antl{animation:a-twitch .7s ease-in-out}
.anty-ant.twitch .a-antr{animation:a-twitch .7s ease-in-out .12s}
.anty-ant .a-lids{transform-box:fill-box;transform-origin:50% 0;transform:scaleY(0)}
.anty-ant.blink .a-lids{animation:a-blink .32s ease-in-out}
.anty-ant .a-pupils{transition:transform .5s ease}
.anty-ant.look .a-pupils{transform:translate(-2.2px,1.6px)}
.anty-ant.lookd .a-pupils{transform:translate(1px,2.4px)}
.anty-ant .a-card,.anty-ant .a-dot,.anty-ant .a-lamp{opacity:0;transition:opacity .25s ease}
.anty-ant.p-card .a-card,.anty-ant.p-dot .a-dot,.anty-ant.p-lamp .a-lamp{opacity:1}
.anty-ant.p-lamp .a-glow{animation:a-glow 3.2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.anty-ant.sit .a-legs{transform:translateY(7px) scaleY(.5);transform-box:view-box;transform-origin:52px 72px}
.anty-ant.sit .a-body{transform:translateY(9px)}
.anty-ant .a-legs,.anty-ant .a-body{transition:transform .4s ease}
.anty-ant.hop .a-bob{animation:a-hop .5s ease-out}
.anty-ant.climb .a-shadow{opacity:0}
@keyframes a-step{0%,100%{transform:rotate(17deg)}50%{transform:rotate(-17deg)}}
@keyframes a-walkbob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes a-breathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.2px)}}
@keyframes a-twitch{0%,100%{transform:rotate(0)}35%{transform:rotate(-10deg)}70%{transform:rotate(6deg)}}
@keyframes a-blink{0%,100%{transform:scaleY(0)}50%{transform:scaleY(1)}}
@keyframes a-glow{0%,100%{opacity:.85;transform:scale(1)}50%{opacity:1;transform:scale(1.08)}}
@keyframes a-hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-9px)}70%{transform:translateY(1px)}}
.anty-fly{position:absolute;left:0;top:0;pointer-events:none}
.anty-fly.card{width:9px;height:7px;border-radius:1.5px;background:#fff;box-shadow:0 0 0 .8px #1C2B1E}
.anty-fly.dot,.anty-rest{width:5px;height:5px;border-radius:50%;background:#3D7154;box-shadow:0 0 0 .8px #1C2B1E}
.anty-rest{position:absolute;pointer-events:none}
.anty-ping{animation:anty-ping 1.2s ease-out}
@keyframes anty-ping{0%{outline:0 solid rgba(61,113,84,.35)}30%{outline:5px solid rgba(61,113,84,.22)}100%{outline:10px solid rgba(61,113,84,0)}}
.anty-stamp{position:absolute;left:-9px;top:-9px;box-shadow:0 0 0 3px var(--bg,#F7F5F0);width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#3D7154;color:#fff;pointer-events:none;animation:anty-stamp .45s cubic-bezier(.3,1.6,.5,1)}
.anty-stamp svg{width:13px;height:13px}
@keyframes anty-stamp{0%{transform:scale(1.8);opacity:0}100%{transform:scale(1);opacity:1}}
.anty-toggle{position:fixed;left:14px;bottom:14px;z-index:41;display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:0 10px;border:0;border-radius:999px;background:rgba(255,255,255,.82);box-shadow:inset 0 0 0 1px rgba(28,43,30,.12);font:500 12px/1 inherit;color:#5B665E;cursor:pointer;opacity:.6;transition:opacity .2s ease;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.anty-toggle:hover,.anty-toggle:focus-visible{opacity:1}
.anty-toggle:focus-visible{outline:2px solid #3D7154;outline-offset:2px}
.anty-toggle svg{width:14px;height:14px}
@media (max-width:759px){.anty-layer,.anty-toggle{display:none!important}}
@media (prefers-reduced-motion:reduce){.anty-ant *,.anty-ant{animation:none!important;transition:none!important}}`;

  const O = '#1C2B1E', G = '#6FA585', D = '#4F8A69';
  const leg = (n, x1, y1, x2, y2) => `<g class="a-leg a-l${n}" style="transform-origin:${x1}px ${y1}px">` +
    `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${O}" stroke-width="7" fill="none"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${G}" stroke-width="3.6" fill="none"/>` +
    `<ellipse cx="${x2 + (x2 > x1 ? 1 : x2 < x1 ? -1 : 0)}" cy="${y2 + 2}" rx="5.2" ry="3.4" fill="${G}" stroke="${O}" stroke-width="2"/></g>`;
  const antenna = (cls, d, cx, cy) => `<g class="a-ant ${cls}"><path d="${d}" fill="none" stroke="${O}" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="${G}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4.6" fill="${G}" stroke="${O}" stroke-width="2"/></g>`;
  const SVG = `<svg viewBox="${VB.join(' ')}" aria-hidden="true" focusable="false"><defs>
<clipPath id="antyA"><circle cx="30" cy="58" r="19"/></clipPath><clipPath id="antyT"><circle cx="52" cy="66" r="9.5"/></clipPath><clipPath id="antyH"><circle cx="74" cy="44" r="22"/></clipPath></defs>
<ellipse class="a-shadow" cx="52" cy="92" rx="38" ry="3.6" fill="${O}" opacity=".13"/>
<g class="a-bob"><g class="a-legs" stroke-linecap="round">${leg(1, 47, 70, 36, 86)}${leg(2, 52, 72, 52, 88)}${leg(3, 57, 70, 68, 86)}</g>
<g class="a-body">
<circle cx="30" cy="58" r="19" fill="${G}"/><g clip-path="url(#antyA)"><circle cx="35" cy="66" r="19" fill="${D}"/><circle cx="28" cy="55" r="18" fill="${G}"/></g><circle cx="30" cy="58" r="19" fill="none" stroke="${O}" stroke-width="2"/>
<circle cx="52" cy="66" r="9.5" fill="${G}"/><g clip-path="url(#antyT)"><circle cx="55" cy="70" r="9.5" fill="${D}"/><circle cx="51" cy="64.5" r="9" fill="${G}"/></g><circle cx="52" cy="66" r="9.5" fill="none" stroke="${O}" stroke-width="2"/>
${antenna('a-antl', 'M66 24 Q62 14 60 8', 60, 7)}${antenna('a-antr', 'M80 23 Q82 13 85 7', 85.5, 6)}
<circle cx="74" cy="44" r="22" fill="${G}"/><g clip-path="url(#antyH)"><circle cx="80" cy="54" r="22" fill="${D}"/><circle cx="72" cy="40" r="21" fill="${G}"/></g><circle cx="74" cy="44" r="22" fill="none" stroke="${O}" stroke-width="2"/>
<g stroke="${O}" stroke-width="2"><ellipse cx="73" cy="47" rx="6.4" ry="8" fill="#F0F4EF"/><ellipse cx="87" cy="47" rx="6.4" ry="8" fill="#F0F4EF"/></g>
<g class="a-pupils"><circle cx="74.2" cy="48.4" r="4.6" fill="${O}"/><circle cx="88.2" cy="48.4" r="4.6" fill="${O}"/><circle cx="72.8" cy="46.4" r="1.6" fill="#F0F4EF"/><circle cx="86.8" cy="46.4" r="1.6" fill="#F0F4EF"/><circle cx="75.8" cy="50.6" r=".8" fill="#F0F4EF"/><circle cx="89.8" cy="50.6" r=".8" fill="#F0F4EF"/></g>
<g class="a-lids" fill="${G}" stroke="${O}" stroke-width="2"><ellipse cx="73" cy="47" rx="6.4" ry="8"/><ellipse cx="87" cy="47" rx="6.4" ry="8"/></g>
<path d="M80 59 q2.6 2.2 5.2 0" fill="none" stroke="#BFEBD2" stroke-width="2" stroke-linecap="round"/>
<g class="a-card"><rect x="90" y="57" width="24" height="17" rx="3" fill="#fff" stroke="${O}" stroke-width="2"/><path d="M95 63h13" stroke="#3D7154" stroke-width="2.4" stroke-linecap="round"/><path d="M95 68h8" stroke="#C9D3CC" stroke-width="2.4" stroke-linecap="round"/></g>
<g class="a-dot"><circle cx="100" cy="64" r="7" fill="#3D7154" stroke="${O}" stroke-width="2"/><circle cx="98" cy="62" r="1.8" fill="#BFEBD2"/></g>
<g class="a-lamp"><path d="M57 69 L97 67 L106 37" fill="none" stroke="${O}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M57 69 L97 67 L106 37" fill="none" stroke="${G}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
<g class="a-glow"><circle cx="106" cy="27" r="20" fill="#FFC47A" opacity=".18"/><circle cx="106" cy="27" r="13" fill="#FFC47A" opacity=".24"/></g>
<path d="M102 17 q4 -6 8 0" fill="none" stroke="${O}" stroke-width="1.8"/><rect x="100.5" y="17" width="11" height="3.6" rx="1.6" fill="#D8DDD6" stroke="${O}" stroke-width="1.6"/>
<rect x="101.5" y="20.5" width="9" height="11" rx="4" fill="#F6B75E" stroke="${O}" stroke-width="1.6"/><ellipse cx="106" cy="26" rx="2.2" ry="3.2" fill="#FFE2B0"/><rect x="100.5" y="31" width="11" height="3.4" rx="1.6" fill="#D8DDD6" stroke="${O}" stroke-width="1.6"/></g>
</g></g></svg>`;
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="15" cy="10" r="5" fill="#6FA585" stroke="#1C2B1E" stroke-width="1.5"/><circle cx="8" cy="14" r="4" fill="#6FA585" stroke="#1C2B1E" stroke-width="1.5"/></svg>';

  function init() {
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
    const layer = document.createElement('div'); layer.className = 'anty-layer'; layer.setAttribute('aria-hidden', 'true');
    const ant = document.createElement('div'); ant.className = 'anty-ant'; ant.innerHTML = SVG;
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
    function setProp(p) { ant.classList.remove('p-card', 'p-dot', 'p-lamp'); if (p) ant.classList.add('p-' + p); }
    function render() {
      const o = mode === 'up' ? ' rotate(90deg) scaleX(-1)' : mode === 'down' ? ' rotate(90deg)' : face < 0 ? ' scaleX(-1)' : '';
      ant.style.transform = `translate3d(${(ax - OX).toFixed(1)}px,${(ay - OY).toFixed(1)}px,0)${o}`;
      ant.classList.toggle('climb', mode !== 'h');
    }
    function plan(t) {
      ant.classList.remove('sit', 'lookd'); setProp(t.prop || null);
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
      if (s.job === 'lamp') { setProp('lamp'); return; }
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
        const isDot = s.job === 'dot', from = [ax + face * (isDot ? 48 : 50) * S, ay - (isDot ? 28 : 26) * S];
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
