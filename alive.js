/* alive.js: small moments that make the page feel alive. Plain JS, no dependencies.
   1. Live approvals inbox: example items slide in and agents clear them; one item stays "Needs you".
   2. Try it yourself: a demo passkey approval (nothing is sent) with a small burst of green dots.
   3. One dot leads the way: a thin line on the right with the focus dot, linking the sections as you scroll.
   4. A chat that types itself, then hands the work to an agent.
   5. A passkey ring that fills as you scroll through the security section.
   6. The queue ticket on the sign-up card fills in, and Peep waves (no queue number: there is none to show).
   Animations run only while on screen. With prefers-reduced-motion, everything shows in its final state. */
(() => {
  'use strict';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const seen = (el, cb, threshold = .3) => {                       // cb(true|false) as el enters or leaves the screen
    if (!el) return;
    if (!('IntersectionObserver' in window)) return cb(true);
    new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { threshold }).observe(el);
  };
  const svg = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;

  /* 1 + 2: the hero inbox */
  const app = $('#app'), queue = $('.queue'), needs = $('#needs');
  if (app && queue && needs) {
    const POOL = [
      { who: 'Inbox agent · Slack', icon: 'i-chat', b: 'Where is the release checklist?', p: "Replied in the thread with the team's checklist.", done: 'Handled' },
      { who: 'Platform agent · PR 420', icon: 'i-pr', b: 'Fix a typo in the setup docs', p: 'Minor change, made directly. Tests pass.', done: 'Handled by Autopilot' },
      { who: 'Platform agent · Slack', icon: 'i-chat', b: 'Strict null checks as the standard?', p: "Answered from the team's shared skill.", done: 'Handled' },
      { who: 'Payments agent · PR 412', icon: 'i-pr', b: 'Use the shared retry helper', p: 'Minor change, made directly: 3 call sites now use retry.Do. Tests pass.', done: 'Handled by Autopilot' },
      { who: 'Web app agent · Gmail', icon: 'i-mail', b: 'Docs still show the old sign-in', p: 'Updated the docs for the new sign-in flow.', done: 'Handled' },
    ];
    let pi = 0, onScreen = false, paused = false, timer = 0;
    const make = it => {
      const el = document.createElement('div'); el.className = 'item enter';
      el.innerHTML = `<span class="who">${svg(it.icon)}${it.who}</span><b>${it.b}</b><p>${it.p}</p><span class="chip work"><i></i>Working</span>`;
      el._done = it.done; return el;
    };
    const finish = el => {
      const c = el.querySelector('.chip'); if (!c) return;
      c.className = 'chip ok pop'; c.innerHTML = svg('i-check') + el._done;
    };
    const step = () => {
      const items = [...queue.querySelectorAll('.item:not(.focus)')];
      const last = items[items.length - 1]; if (!last) return;
      last.classList.add('leave');
      setTimeout(() => {
        const before = items.slice(0, -1).map(e => [e, e.getBoundingClientRect()]);
        last.remove();
        const el = make(POOL[pi++ % POOL.length]); needs.after(el);
        before.forEach(([e, r]) => {
          const n = e.getBoundingClientRect(), dx = r.left - n.left, dy = r.top - n.top;
          if (dx || dy) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' });
        });
        setTimeout(() => finish(el), 1800);
      }, 320);
    };
    const loop = () => {
      clearTimeout(timer);
      if (still || !onScreen || paused || document.hidden) return;
      timer = setTimeout(() => { if (onScreen && !paused && !document.hidden) step(); loop(); }, 5600);
    };
    seen(app, v => { onScreen = v; loop(); }, .25);
    document.addEventListener('visibilitychange', loop);

    // the demo passkey
    const btn = $('#try-approve'), pk = $('#pk'), tap = $('#pk-tap'), cancel = $('#pk-x'), chip = $('#needs-chip'), burstBox = $('#burst');
    chip.setAttribute('aria-live', 'polite');
    const label = btn.innerHTML;                                        // "Approve with Face ID" on the phone
    let resetT = 0, busy = false;
    const open = () => { paused = true; loop(); pk.hidden = false; pk.classList.remove('go', 'is-done'); busy = false; tap.focus({ preventScroll: true }); };
    const close = back => { pk.hidden = true; paused = false; loop(); if (back) btn.focus({ preventScroll: true }); };
    const burst = () => {
      if (still || !burstBox) return;
      const a = app.getBoundingClientRect(), r = needs.getBoundingClientRect(), cx = r.left - a.left + r.width / 2, cy = r.top - a.top + r.height / 2;
      for (let i = 0; i < 18; i++) {
        const d = document.createElement('i'), ang = Math.random() * Math.PI * 2, dist = 40 + Math.random() * 70, s = .6 + Math.random() * .8;
        burstBox.appendChild(d);
        d.animate([{ transform: `translate(${cx}px,${cy}px) scale(${s})`, opacity: 1 },
          { transform: `translate(${cx + Math.cos(ang) * dist}px,${cy + Math.sin(ang) * dist}px) scale(${s * .6})`, opacity: 0 }],
          { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.2,1)' }).onfinish = () => d.remove();
      }
    };
    const approved = () => {
      chip.className = 'chip demo'; chip.innerHTML = svg('i-check') + '<span>Approved (demo, nothing sent)</span>';
      btn.disabled = true; btn.innerHTML = 'Approved <small>demo</small>';
      burst();
      clearTimeout(resetT);
      resetT = setTimeout(() => {
        chip.className = 'chip wait'; chip.innerHTML = '<i></i><span>Waiting for your OK</span>';
        btn.disabled = false; btn.innerHTML = label;
      }, 8000);
    };
    btn.addEventListener('click', open);
    cancel.addEventListener('click', () => close(true));
    pk.addEventListener('keydown', e => { if (e.key === 'Escape') close(true); });
    tap.addEventListener('click', async () => {
      if (busy) return; busy = true;
      pk.classList.add('go'); await sleep(still ? 0 : 720);
      pk.classList.add('is-done'); await sleep(still ? 300 : 650);
      close(false); approved(); btn.focus({ preventScroll: true });
    });
  }

  /* 3: one dot leads the way */
  const secs = ['#how', '#proof', '#security', '#faq', '#get-started'].map(s => $(s)).filter(Boolean);
  if (secs.length) {
    const th = document.createElement('div'); th.className = 'thread'; th.setAttribute('aria-hidden', 'true');
    th.innerHTML = '<span class="fill"></span>' + secs.map(() => '<span class="tick"></span>').join('') + '<span class="dot"></span>';
    document.body.appendChild(th);
    const fill = $('.fill', th), dot = $('.dot', th), ticks = [...th.querySelectorAll('.tick')];
    let at = [], H = 0, doc = 1, raf = 0;
    const measure = () => {
      H = th.clientHeight; doc = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      at = secs.map(s => clamp((s.getBoundingClientRect().top + scrollY - innerHeight * .45) / doc, 0, 1));
      ticks.forEach((t, i) => { t.style.transform = `translateY(${(at[i] * H).toFixed(1)}px)`; });
      draw();
    };
    const draw = () => {
      raf = 0;
      const p = clamp(scrollY / doc, 0, 1);
      th.classList.toggle('on', scrollY > 60);
      dot.style.transform = `translateY(${(p * H).toFixed(1)}px)`;
      fill.style.transform = `scaleY(${p.toFixed(4)})`;
      ticks.forEach((t, i) => t.classList.toggle('on', p >= at[i] - .001));
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(draw); }, { passive: true });
    let mt = 0; const re = () => { clearTimeout(mt); mt = setTimeout(measure, 150); };
    addEventListener('resize', re);
    if ('ResizeObserver' in window) new ResizeObserver(re).observe(document.body);
    measure();
  }

  /* 4: the chat that types itself */
  const chat = $('#chat');
  if (chat && !still) {
    const body = $('.chat-body', chat), msgs = [...chat.querySelectorAll('.msg')], dots = $('.dots', chat), hand = $('.handoff', chat);
    body.style.minHeight = body.offsetHeight + 'px';                    // keep the final height so nothing jumps
    const texts = msgs.map(m => {
      const t = $('.t', m), full = t.textContent, sr = document.createElement('span');
      sr.className = 'sr-only'; sr.textContent = full; m.appendChild(sr);
      t.setAttribute('aria-hidden', 'true'); t.textContent = ''; return [t, full];
    });
    chat.classList.add('js');
    const type = async ([t, full], ms) => { for (let i = 1; i <= full.length; i++) { t.textContent = full.slice(0, i); await sleep(ms); } };
    let started = false;
    seen(chat, async v => {
      if (!v || started) return; started = true;
      msgs[0].classList.add('show'); await type(texts[0], 26);
      await sleep(350); dots.classList.add('show'); await sleep(950); dots.classList.remove('show');
      msgs[1].classList.add('show'); await type(texts[1], 16);
      await sleep(350); hand.classList.add('show');
      await sleep(2000); hand.classList.add('ready');
    }, .45);
  }

  /* 5: the passkey ring */
  const sec = $('#security'), ring = $('#pkr');
  if (sec && ring && !still) {
    let on = false, raf = 0;
    const draw = () => {
      raf = 0;
      const r = sec.getBoundingClientRect(), p = clamp((innerHeight - r.top) / (innerHeight * .8), 0, 1);
      ring.style.setProperty('--off', (1 - p).toFixed(4));
      ring.classList.toggle('is-done', p >= 1);
    };
    draw();
    seen(sec, v => { on = v; if (v) draw(); }, 0);
    addEventListener('scroll', () => { if (on && !raf) raf = requestAnimationFrame(draw); }, { passive: true });
  }

  /* 6: the queue ticket, and Peep waves */
  const qt = $('#qt');
  if (qt && !still) {
    qt.classList.add('js');
    const ds = [...qt.querySelectorAll('.qt-dots i')];
    let done = false;
    seen(qt, async v => {
      if (!v || done) return; done = true;
      for (const d of ds) { await sleep(260); d.classList.add('on'); }
      await sleep(200); qt.classList.add('is-done');
      document.dispatchEvent(new CustomEvent('focus:pip-wave'));
    }, .6);
  }
})();
