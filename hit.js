/* Visit counter: one beacon per page load to api.withfocus.io/v1/hit (no cookies; the server keeps only daily counts).
   Skipped with Do Not Track and on localhost. */
(function () {
  try {
    if (window.__focusHit) return;
    window.__focusHit = true;
    if (navigator.doNotTrack === '1') return;
    var h = location.hostname;
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' || /\.localhost$/.test(h)) return;
    var url = 'https://api.withfocus.io/v1/hit';
    // A page can name itself (404.html: data-path="/404", whatever URL was asked for).
    var me = document.currentScript;
    var path = (me && me.getAttribute('data-path')) || location.pathname;
    var data = { path: path, referrer: document.referrer };
    var utm = /[?&]utm_source=([^&#]*)/.exec(location.search);
    if (utm) data.utm_source = decodeURIComponent(utm[1].replace(/\+/g, ' '));
    // A string body goes as text/plain: no CORS preflight.
    if (navigator.sendBeacon && navigator.sendBeacon(url, JSON.stringify(data))) return;
    var q = 'path=' + encodeURIComponent(data.path) + '&referrer=' + encodeURIComponent(data.referrer);
    if (data.utm_source) q += '&utm_source=' + encodeURIComponent(data.utm_source);
    new Image().src = url + '?' + q;
  } catch (e) {}
})();
