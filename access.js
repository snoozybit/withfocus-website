/* Sign-up and "Open Focus" for withfocus.io.
   - New visitors: work email → interest recorded (POST /v1/beta/waitlist) → the Focus web sign-in confirms the email
     with a code → "You're in" (queued).
   - Registered people: "Open Focus" → the web app. With MAC_APP on (B-41: a signed download is served), also the Mac app
     (focus://) when it's there, and Download for Mac.
   The site can't see the Focus session (it lives on api.withfocus.io), so it keeps its own small note in localStorage:
   focus.access = {state: 'queued' | 'ready', email}. The Focus app can also send people back with #in=queued or #in=ready
   (see focus/docs/design/signup-queue.md); both set the note. No cookies. */
(function () {
  var APP = 'https://api.withfocus.io/';
  var JOIN = 'https://api.withfocus.io/v1/beta/waitlist';
  var ANSWER = 'https://api.withfocus.io/v1/waitlist/answers';
  /* B-84: the submit's 24 h answer token, kept in this page only. The three
     optional questions show while it's there; each chip saves on tap. */
  var askToken = '';
  var MAC_SCHEME = 'focus://home';
  var MAC_DOWNLOAD = 'https://api.withfocus.io/download/mac';   /* not served yet: see signup-queue.md. sweep: skip while MAC_APP is off */
  /* B-88: off until B-41 serves a signed Mac download. Off, the chooser offers only the browser on every platform,
     and nothing links to MAC_DOWNLOAD or the focus:// scheme. */
  var MAC_APP = false;
  /* Round 50: with one choice there's no chooser. Off, "Open Focus" is a plain same-tab link to the web app. */
  var KEY = 'focus.access', MAC_KEY = 'focus.macApp';

  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  var isMac = /Macintosh|Mac OS X/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1);
  function signInURL(email) { return APP + (email ? '?email=' + encodeURIComponent(email) : ''); }

  /* A return from the Focus app: #in=queued or #in=ready (optionally &email=). */
  function fromHash() {
    var m = /(?:^#|&)in=(queued|ready)\b/.exec(location.hash || '');
    if (!m) return false;
    var em = /(?:^#|&)email=([^&]+)/.exec(location.hash);
    var cur = read();
    write({ state: m[1], email: em ? decodeURIComponent(em[1]) : cur.email || '' });
    try { history.replaceState(null, '', location.pathname + location.search + (document.getElementById('access') ? '#get-started' : '')); } catch (e) {}
    return true;
  }
  fromHash();

  /* ── the Open Focus chooser ── */
  /* The chooser (MAC_APP on): the site's light card, --ink text, 1px line; a ring only for keyboard focus. */
  var css = '.of-dlg{margin:auto;border:0;padding:0;border-radius:20px;background:var(--surface,#fff);color:var(--ink,#141C17);width:min(380px,calc(100vw - 32px));box-shadow:0 0 0 1px var(--line,#E5E1D7),var(--shadow-lg,0 40px 80px -40px rgba(20,28,23,.35));font:400 15px/1.5 Figtree,system-ui,sans-serif}' +
    '.of-dlg::backdrop{background:rgba(20,28,23,.32);backdrop-filter:blur(2px)}' +
    '.of-in{display:grid;gap:14px;padding:22px}' +
    '.of-hd{display:flex;align-items:center;justify-content:space-between;gap:12px}.of-hd b{font:560 19px Fraunces,Georgia,serif;letter-spacing:0}' +
    '.of-x{background:none;border:0;color:var(--mute,#5F6A62);cursor:pointer;font-size:22px;line-height:1;padding:4px 8px;border-radius:8px}.of-x:hover{color:var(--ink,#141C17)}' +
    '.of-list{display:grid;gap:8px}' +
    '.of-opt{display:grid;grid-template-columns:28px 1fr;gap:2px 12px;align-items:center;text-align:left;width:100%;padding:12px 14px;border-radius:14px;border:0;cursor:pointer;background:var(--surface,#fff);box-shadow:inset 0 0 0 1px var(--line,#E5E1D7);color:inherit;font:inherit;text-decoration:none;outline:none}' +
    '.of-opt:hover{background:var(--bg,#F7F5F0)}.of-opt:focus-visible{outline:2px solid var(--green,#3D7154);outline-offset:2px}' +
    '.of-opt svg{grid-row:span 2;width:22px;height:22px;color:var(--green,#3D7154)}.of-opt b{font-weight:600}.of-opt small{font-size:13px;color:var(--mute,#5F6A62)}' +
    '.of-opt.first{background:var(--green-tint,#E8F0EA);box-shadow:inset 0 0 0 1px var(--green-tint-2,#D7E6DB)}.of-opt.first:hover{background:var(--green-tint-2,#D7E6DB)}' +
    '.of-note{font-size:14px;color:var(--ink-2,#3E4A42);margin:0}.of-note a{color:var(--green,#3D7154)}';
  var dlg = null, note = null;
  function icon(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  function build() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    dlg = document.createElement('dialog'); dlg.className = 'of-dlg'; dlg.setAttribute('aria-labelledby', 'of-title');
    var mac = '<button type="button" class="of-opt" data-of="mac">' + icon('<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>') + '<b>Open in the Mac app</b><small>Focus for Mac</small></button>';
    var web = '<a class="of-opt" data-of="web" href="' + APP + '" target="_blank" rel="noopener">' + icon('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.6 3.5 5.4 3.5 8.5s-1.1 5.9-3.5 8.5c-2.4-2.6-3.5-5.4-3.5-8.5S9.6 6.1 12 3.5z"/>') + '<b>' + (MAC_APP ? 'Open in your browser' : 'Open Focus in your browser') + '</b><small>api.withfocus.io</small></a>';
    var dl = '<a class="of-opt" data-of="dl" href="' + MAC_DOWNLOAD + '">' + icon('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>') + '<b>Download for Mac</b><small>macOS 13 or later</small></a>';
    dlg.innerHTML = '<div class="of-in"><div class="of-hd"><b id="of-title">Open Focus</b><button type="button" class="of-x" aria-label="Close">×</button></div>' +
      '<div class="of-list">' + (!MAC_APP ? web : isMac ? mac + web + dl : web + dl) + '</div><p class="of-note" role="status" hidden></p></div>';
    document.body.appendChild(dlg);
    note = dlg.querySelector('.of-note');
    dlg.querySelector('.of-x').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    var macBtn = dlg.querySelector('[data-of="mac"]');
    if (macBtn) macBtn.addEventListener('click', tryMac);
    dlg.querySelector('[data-of="web"]').addEventListener('click', function () { setTimeout(function () { dlg.close(); }, 50); });
  }
  function order() {   /* the likeliest way in goes first */
    var list = dlg.querySelector('.of-list'), mac = list.querySelector('[data-of="mac"]'), web = list.querySelector('[data-of="web"]');
    var first = mac && localStorage.getItem(MAC_KEY) !== '0' ? mac : web;
    list.querySelectorAll('.of-opt').forEach(function (o) { o.classList.remove('first'); });
    first.classList.add('first'); list.insertBefore(first, list.firstChild);
  }
  /* Try the app's URL scheme. If the page loses focus soon after, the app took it; otherwise it's probably not installed. */
  function tryMac() {
    var left = false, done = false;
    function gone() { left = true; }
    addEventListener('blur', gone, { once: true });
    document.addEventListener('visibilitychange', gone, { once: true });
    note.hidden = false; note.textContent = 'Opening the Mac app…';
    location.href = MAC_SCHEME;
    setTimeout(function () {
      if (done) return; done = true;
      removeEventListener('blur', gone); document.removeEventListener('visibilitychange', gone);
      if (left) { try { localStorage.setItem(MAC_KEY, '1'); } catch (e) {} note.hidden = true; dlg.close(); return; }
      try { localStorage.setItem(MAC_KEY, '0'); } catch (e) {}
      if (!MAC_APP) { note.textContent = 'Open Focus in your browser.'; order(); return; }
      note.innerHTML = "It didn't open, so the Mac app may not be installed yet. <a href=\"" + MAC_DOWNLOAD + '">Download for Mac</a> or open Focus in your browser.';
      order();
    }, 2200);
  }
  function openFocus(e) {
    if (e) e.preventDefault();
    if (!dlg) build();
    note.hidden = true; order();
    if (dlg.showModal) dlg.showModal(); else location.href = APP;
    var f = dlg.querySelector('.of-opt.first'); if (f) f.focus();
  }
  /* Off: no handler, so the link's own href (the web app, same tab) does it. */
  document.addEventListener('click', function (e) { var t = MAC_APP && e.target.closest('[data-open-focus]'); if (t) openFocus(e); });

  /* ── the calls to action: "Get started" for new visitors, "Open Focus" once registered ── */
  function paint() {
    var s = read().state;
    document.querySelectorAll('[data-access-cta]').forEach(function (a) {
      if (!a.dataset.label) a.dataset.label = a.textContent;
      if (!a.dataset.href) a.dataset.href = a.getAttribute('href') || '';
      if (s === 'ready') { a.textContent = 'Open Focus'; a.setAttribute('data-open-focus', ''); a.removeAttribute('aria-label'); if (!MAC_APP) a.setAttribute('href', APP); }
      else { a.textContent = a.dataset.label; a.removeAttribute('data-open-focus'); a.setAttribute('href', a.dataset.href); }
    });
    document.querySelectorAll('[data-access-quiet]').forEach(function (a) { a.hidden = s === 'ready'; });
    var card = document.getElementById('access');
    if (card) show(s === 'ready' ? 'ready' : s === 'queued' ? 'queued' : 'new');
  }

  /* ── the sign-up card (home page only) ── */
  var card = document.getElementById('access');
  function show(view) {
    if (!card) return;
    card.dataset.state = view;
    var em = read().email || '';
    card.querySelectorAll('[data-email]').forEach(function (n) { n.textContent = em || 'you'; });
    card.querySelectorAll('[data-view]').forEach(function (n) { n.hidden = n.getAttribute('data-view') !== view; });
    var fin = document.getElementById('su-finish'); if (fin) fin.href = signInURL(em);
    var go = document.getElementById('su-continue'); if (go) go.href = signInURL(em);
    var ask = document.getElementById('su-ask');
    if (ask) ask.hidden = !(askToken && (view === 'confirm' || view === 'queued'));
    /* Round 43: the "what you'll see" preview only repeats itself once
       they've signed up, so it goes after submit. */
    var qt = document.getElementById('qt');
    if (qt) qt.hidden = view !== 'new';
  }
  if (card) {
    var form = document.getElementById('su'), input = document.getElementById('su-email'), btn = document.getElementById('su-btn');
    var help = document.getElementById('su-help'), fail = document.getElementById('su-fail'), HELP = help.textContent;
    form.noValidate = true;
    function valid(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
    function clearInvalid() { input.removeAttribute('aria-invalid'); help.className = 'hint'; help.textContent = HELP; }
    input.addEventListener('input', function () { if (input.getAttribute('aria-invalid')) clearInvalid(); });
    /* Sign-up needs the Terms and Privacy box ticked (the box is also required for a no-JS post). */
    var agree = document.getElementById('su-agree'), agreeL = document.getElementById('su-agree-l');
    if (agree) agree.addEventListener('change', function () { if (agree.checked) { agreeL.classList.remove('bad'); agree.removeAttribute('aria-invalid'); if (help.className === 'err' && !input.getAttribute('aria-invalid')) { help.className = 'hint'; help.textContent = HELP; } } });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); fail.hidden = true;
      var v = input.value.trim();
      if (!valid(v)) { input.setAttribute('aria-invalid', 'true'); help.className = 'err'; help.textContent = "That doesn't look like an email address."; input.focus(); return; }
      clearInvalid();
      if (agree && !agree.checked) { agreeL.classList.add('bad'); agree.setAttribute('aria-invalid', 'true'); help.className = 'err'; help.textContent = 'Tick the box to agree to the Terms and Privacy Policy.'; agree.focus(); return; }
      btn.disabled = true; btn.innerHTML = 'Getting started<span class="pull" aria-hidden="true"><i></i><i></i><i></i></span>';
      var body = { email: v, agree: agree ? agree.value : undefined, _gotcha: form.elements._gotcha.value };
      fetch(JOIN, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) { var er = new Error(d.error || ''); er.status = r.status; throw er; } return d; }); })
        .then(function (d) {
          askToken = (d && typeof d.answer_token === 'string') ? d.answer_token : '';
          write({ state: 'new', email: v });
          btn.disabled = false; btn.textContent = 'Get started';
          show('confirm'); var c = document.getElementById('su-continue'); if (c) c.focus();
        })
        .catch(function (err) {
          btn.disabled = false; btn.textContent = 'Get started'; fail.hidden = false;
          fail.textContent = err && err.status === 400 ? 'Enter a valid email address.'
            : err && err.status === 429 ? 'Too many tries from here. Try again in an hour.'
            : "That didn't go through. Try again in a minute.";
        });
    });
    /* Off to the Focus sign-in (new tab): from here on, this page shows "You're in". */
    document.getElementById('su-continue').addEventListener('click', function () {
      var cur = read(); write({ state: 'queued', email: cur.email || '' });
      setTimeout(function () { show('queued'); var q = card.querySelector('[data-view="queued"]'); if (q) q.focus(); }, 60);
    });
    document.getElementById('su-reset').addEventListener('click', function () { askToken = ''; clear(); show('new'); input.value = ''; input.focus(); });
    /* A chip fills once the answer is saved, with "Saved" for 2 s. Single
       rows: another chip replaces it. The coding-agent row (data-multi) is a
       set: a tap adds or removes, and "None yet" clears the others. If it
       isn't saved, nothing changes. */
    var askEl = document.getElementById('su-ask');
    if (askEl) askEl.addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip || !askToken) return;
      var row = chip.closest('.ask-q'), note = row.querySelector('legend em');
      if (row.getAttribute('aria-busy') === 'true') return;
      var chips = Array.prototype.slice.call(row.querySelectorAll('.chip')), want;
      if (row.hasAttribute('data-multi')) {
        var on = chip.getAttribute('aria-pressed') !== 'true', v = chip.dataset.value;
        want = chips.filter(function (c) {
          if (c === chip) return on;
          if (!on || c.getAttribute('aria-pressed') !== 'true') return false;
          return v !== 'none' && c.dataset.value !== 'none';
        });
      } else {
        want = [chip];
      }
      var value = want.map(function (c) { return c.dataset.value; }).join(',');
      row.setAttribute('aria-busy', 'true'); chip.setAttribute('aria-busy', 'true');
      var done = function () { row.removeAttribute('aria-busy'); chip.removeAttribute('aria-busy'); };
      fetch(ANSWER, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ token: askToken, field: chip.dataset.field, value: value }) })
        .then(function (r) {
          done();
          if (!r.ok) return;
          chips.forEach(function (c) { c.setAttribute('aria-pressed', want.indexOf(c) >= 0 ? 'true' : 'false'); });
          if (note) { note.textContent = 'Saved'; note.classList.add('on'); clearTimeout(note._t); note._t = setTimeout(function () { note.classList.remove('on'); }, 2000); }
        })
        .catch(done);
    });
  }

  paint();
  addEventListener('storage', function (e) { if (e.key === KEY) paint(); });
  addEventListener('hashchange', function () { if (fromHash()) { paint(); var c = document.getElementById('get-started'); if (c) c.scrollIntoView(); } });
  window.FocusAccess = { open: openFocus, state: function () { return read().state || 'new'; } };
})();
