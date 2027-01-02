/* site-v2.js: small shared behaviour for every withfocus.io page.
   - the footer year ([data-year]) comes from the clock, so it never goes stale
   - the sticky header gets a hairline once the page scrolls
   - the status line (B-17, focus/docs/design/autopilot/status-line; B-54): reads
     api.withfocus.io/v1/status (CORS *), which follows Focus's own 5xx and AWS alarm alerts and
     a manual override from God mode: {state: ok|problem, since, note}. Two states: Normal (green)
     and Problem (amber). When /v1/status answers, its state decides, and its note (if any) is the
     first known issue on /status. When it doesn't answer, the old rule: Problem = healthz failed
     twice (3 s apart, 5 s timeout each) or an open issue in /status.json with severity "major".
     /status.json's known issues are listed either way. [data-status-problem] shows only in the
     Problem state.
     Elements: [data-status] (the line: a .st-dot and a [data-status-text]), and on /status the
     #st-head, #st-issues, #st-fixed, #st-checked and #st-again elements. */
(function () {
  var y = String(new Date().getFullYear());
  document.querySelectorAll('[data-year]').forEach(function (n) { n.textContent = y; });

  var nav = document.querySelector('.nav');
  if (nav) { var f = function () { nav.classList.toggle('scrolled', scrollY > 4); }; f(); addEventListener('scroll', f, { passive: true }); }

  var lines = document.querySelectorAll('[data-status]');
  var page = document.getElementById('st-head');
  if (!lines.length && !page) return;

  var STATUS = 'https://api.withfocus.io/v1/status', HEALTH = 'https://api.withfocus.io/healthz', ISSUES = '/status.json';
  /* Local testing only: ?status_api=, ?status_url= and ?status_json= point the checks elsewhere. Ignored on the live site. */
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    var q = new URLSearchParams(location.search);
    if (q.get('status_api')) STATUS = q.get('status_api');
    if (q.get('status_url')) HEALTH = q.get('status_url');
    if (q.get('status_json')) ISSUES = q.get('status_json');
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
  /* /v1/status: {api: true, ok, note, since}; unreachable or garbled → null, and the old checks decide. */
  function live() {
    return get(STATUS, 5000).then(function (j) {
      return j && (j.state === 'ok' || j.state === 'problem') ? { api: true, ok: j.state === 'ok', note: String(j.note || ''), since: j.since } : null;
    }, function () { return null; });
  }
  function state() {
    return live().then(function (l) { return l || health().then(function (ok) { return { api: false, ok: ok }; }); });
  }
  /* A missing or broken status file is ignored: the state goes by /v1/status (or healthz) alone. */
  function issues() {
    return get(ISSUES, 5000).then(function (j) { return j && Array.isArray(j.issues) ? j.issues.filter(function (i) { return i && i.title; }) : []; }, function () { return []; });
  }

  function clock(d) { return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([AP])M/i, function (_, a) { return ' ' + a.toLowerCase() + 'm'; }); }
  function when(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    return d.toDateString() === new Date().toDateString() ? clock(d) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  function paint(st, list) {
    var open = list.filter(function (i) { return i.state !== 'resolved'; });
    var major = open.some(function (i) { return i.severity === 'major'; });
    /* /v1/status decides when it answers (its override wins); status.json's majors count only without it. */
    var good = st.api ? st.ok : st.ok && !major;
    if (st.api && !st.ok && st.note) open = [{ title: st.note, since: st.since, severity: 'major' }].concat(open);
    var text = good ? NORMAL : PROBLEM;
    var minor = good ? open.length : 0;
    lines.forEach(function (n) {
      n.setAttribute('data-state', good ? 'ok' : 'bad');
      var t = n.querySelector('[data-status-text]');
      if (t) t.textContent = text + (minor && n.hasAttribute('data-status-count') ? ' · ' + minor + ' known issue' + (minor > 1 ? 's' : '') : '');
    });
    document.querySelectorAll('[data-status-problem]').forEach(function (n) { n.hidden = good; });
    if (!page) return;
    page.textContent = text;
    var ul = document.getElementById('st-issues'), fx = document.getElementById('st-fixed');
    var day = Date.now() - 864e5;
    var fixed = list.filter(function (i) { return i.state === 'resolved' && i.resolved && new Date(i.resolved).getTime() > day; });
    fill(ul, open, 'since', 'since', 'No known issues.');
    if (fx) { fx.hidden = !fixed.length; fill(fx.querySelector('ul'), fixed, 'resolved', 'fixed', ''); }
    var ck = document.getElementById('st-checked'); if (ck) ck.textContent = clock(new Date());
  }
  function fill(ul, list, key, word, empty) {
    if (!ul) return;
    ul.textContent = '';
    if (!list.length) { if (empty) { var e = document.createElement('li'); e.className = 'st-empty'; e.textContent = empty; ul.appendChild(e); } return; }
    list.forEach(function (i) {
      var li = document.createElement('li'), b = document.createElement('b'), w = when(i[key]);
      if (i.severity === 'major' && i.state !== 'resolved') li.className = 'major';
      b.textContent = i.title + (w ? ' · ' + word + ' ' + w : '');
      li.appendChild(b);
      if (i.state !== 'resolved') { var p = document.createElement('p'); p.textContent = i.workaround || 'Nothing to do on your side.'; li.appendChild(p); }
      ul.appendChild(li);
    });
  }

  function check() {
    if (busy) return; busy = true;
    Promise.all([state(), issues()]).then(function (r) { last = Date.now(); busy = false; paint(r[0], r[1]); });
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
