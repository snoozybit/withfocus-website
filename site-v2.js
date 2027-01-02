/* site-v2.js: small shared behaviour for every withfocus.io page.
   - the footer year ([data-year]) comes from the clock, so it never goes stale
   - the sticky header gets a hairline once the page scrolls
   - the status line (B-17, focus/docs/design/autopilot/status-line; B-54; B-108): reads
     api.withfocus.io/v1/status (CORS *, kept 60 s), which checks every withfocus.io host every
     5 minutes, follows Focus's own 5xx and AWS alarm alerts and a God mode override, and lists
     known issues (hosts known to be off, like Help while it's retired, and issues an admin adds):
     {state: ok|minor|problem, line, since, note, hosts, issues, fixed}. Three states: Normal
     (green), Minor ("1 known issue", amber dot) and Problem (amber). "All systems normal" shows
     only when the server says ok: never while a check fails or an issue is known. When
     /v1/status doesn't answer (5 s), healthz alone decides (failed twice, 3 s apart = Problem).
     [data-status-problem] shows only in the Problem state.
     Elements: [data-status] (the line: a .st-dot and a [data-status-text]), and on /status the
     #st-head, #st-issues, #st-fixed, #st-hosts, #st-checked and #st-again elements. */
(function () {
  var y = String(new Date().getFullYear());
  document.querySelectorAll('[data-year]').forEach(function (n) { n.textContent = y; });

  var nav = document.querySelector('.nav');
  if (nav) { var f = function () { nav.classList.toggle('scrolled', scrollY > 4); }; f(); addEventListener('scroll', f, { passive: true }); }

  var lines = document.querySelectorAll('[data-status]');
  var page = document.getElementById('st-head');
  if (!lines.length && !page) return;

  var STATUS = 'https://api.withfocus.io/v1/status', HEALTH = 'https://api.withfocus.io/healthz';
  /* Local testing only: ?status_api= and ?status_url= point the checks elsewhere. Ignored on the live site. */
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    var q = new URLSearchParams(location.search);
    if (q.get('status_api')) STATUS = q.get('status_api');
    if (q.get('status_url')) HEALTH = q.get('status_url');
  }
  var NORMAL = 'All systems normal', PROBLEM = "Something's wrong: we're on it";
  var last = 0, busy = false;

  function get(url, ms) {
    var c = 'AbortController' in window ? new AbortController() : null;
    var t = setTimeout(function () { if (c) c.abort(); }, ms);
    return fetch(url, { cache: 'no-store', signal: c ? c.signal : undefined })
      .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error(r.status); return r.json(); },
            function (e) { clearTimeout(t); throw e; });
  }
  function healthOnce() { return get(HEALTH, 5000).then(function (j) { return !!j && j.status === 'ok'; }, function () { return false; }); }
  function health() {
    return healthOnce().then(function (ok) {
      return ok ? true : new Promise(function (res) { setTimeout(function () { healthOnce().then(res); }, 3000); });
    });
  }
  /* /v1/status → {api: true, state, line, issues, fixed, hosts}; unreachable or garbled → null, and healthz decides. */
  function live() {
    return get(STATUS, 5000).then(function (j) {
      if (!j || ['ok', 'minor', 'problem'].indexOf(j.state) < 0) return null;
      var list = function (a) { return Array.isArray(a) ? a.filter(function (i) { return i && i.title; }) : []; };
      return { api: true, state: j.state, line: String(j.line || ''), issues: list(j.issues), fixed: list(j.fixed), hosts: Array.isArray(j.hosts) ? j.hosts : [] };
    }, function () { return null; });
  }
  function state() {
    return live().then(function (l) { return l || health().then(function (ok) { return { api: false, state: ok ? 'ok' : 'problem', issues: [], fixed: [], hosts: [] }; }); });
  }

  function clock(d) { return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([AP])M/i, function (_, a) { return ' ' + a.toLowerCase() + 'm'; }); }
  function when(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    return d.toDateString() === new Date().toDateString() ? clock(d) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  function paint(st) {
    var open = st.issues;
    /* Only the server's ok is "All systems normal"; minor says how many issues are known. */
    var text = st.state === 'ok' ? NORMAL : st.state === 'problem' ? PROBLEM :
      (st.line || (open.length + ' known issue' + (open.length === 1 ? '' : 's')));
    var flag = st.state === 'ok' ? 'ok' : st.state === 'minor' ? 'minor' : 'bad';
    lines.forEach(function (n) {
      n.setAttribute('data-state', flag);
      var t = n.querySelector('[data-status-text]');
      if (t) t.textContent = text;
    });
    document.querySelectorAll('[data-status-problem]').forEach(function (n) { n.hidden = flag !== 'bad'; });
    if (!page) return;
    page.textContent = text;
    var ul = document.getElementById('st-issues'), fx = document.getElementById('st-fixed'), hs = document.getElementById('st-hosts');
    fill(ul, open, 'since', 'since', flag === 'bad' && !open.length ? "We're looking into it." : 'No known issues.');
    if (fx) { fx.hidden = !st.fixed.length; fill(fx.querySelector('ul'), st.fixed, 'fixed', 'fixed', ''); }
    if (hs) {
      hs.hidden = !st.hosts.length;
      var hl = hs.querySelector('ul'); hl.textContent = '';
      st.hosts.forEach(function (h) {
        var li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('p');
        li.className = h.known_off ? 'off' : (!h.checked_at || h.ok) ? 'up' : 'major';
        b.textContent = h.host;
        var d = new Date(h.checked_at);
        p.textContent = (h.known_off ? 'Off for now' : !h.checked_at ? 'Not checked yet' : h.ok ? 'Answering' : 'Not answering') + (h.checked_at && !isNaN(d) ? ' · checked ' + clock(d) : '');
        li.appendChild(b); li.appendChild(p); hl.appendChild(li);
      });
    }
    var ck = document.getElementById('st-checked'); if (ck) ck.textContent = clock(new Date());
  }
  function fill(ul, list, key, word, empty) {
    if (!ul) return;
    ul.textContent = '';
    if (!list.length) { if (empty) { var e = document.createElement('li'); e.className = 'st-empty'; e.textContent = empty; ul.appendChild(e); } return; }
    list.forEach(function (i) {
      var li = document.createElement('li'), b = document.createElement('b'), w = when(i[key]);
      if (i.severity === 'major' && !i.fixed) li.className = 'major';
      b.textContent = i.title + (w ? ' · ' + word + ' ' + w : '');
      li.appendChild(b);
      if (!i.fixed) { var p = document.createElement('p'); p.textContent = i.workaround || 'Nothing to do on your side.'; li.appendChild(p); }
      ul.appendChild(li);
    });
  }

  function check() {
    if (busy) return; busy = true;
    state().then(function (st) { last = Date.now(); busy = false; paint(st); });
  }
  check();
  setInterval(function () { if (!document.hidden) check(); }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - last > 60000) check(); });
  var again = document.getElementById('st-again');
  if (again) again.addEventListener('click', function () {
    lines.forEach(function (n) { n.removeAttribute('data-state'); var t = n.querySelector('[data-status-text]'); if (t) t.textContent = 'Checking status…'; });
    page.textContent = 'Checking status…';
    check();
  });
})();
