#!/usr/bin/env python3
"""Site link sweep (B-88): fail on any internal link that returns 404.

Reads every .html page in the repo (href and src) and the site's .js files
(quoted https://withfocus.io/... and https://api.withfocus.io/... URLs), and
requests each internal one against the live site (or --base). Skipped: the
API (/v1/, it's POST or needs a session), anchors, mailto/tel, templated
URLs, other hosts, and a JS line that says "sweep: skip" (a link behind a
flag that's off, e.g. MAC_APP).

Usage: python3 scripts/link-sweep.py [--base https://withfocus.io]
Exit 0 when every link answers, 1 when any is 404 (or unreachable).
"""
import argparse, glob, os, re, sys, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOSTS = {"withfocus.io", "www.withfocus.io", "api.withfocus.io"}
HREF = re.compile(r'''(?:href|src)\s*=\s*["']([^"'#][^"']*)["']''', re.I)
JSURL = re.compile(r'''["'](https://(?:api\.)?withfocus\.io/[^"'\s]*)["']''')


def links(base):
    found = {}
    for page in sorted(glob.glob(os.path.join(ROOT, "*.html")) + glob.glob(os.path.join(ROOT, "*", "*.html"))):
        rel = os.path.relpath(page, ROOT)
        if rel.startswith(("tools/", "node_modules/")):
            continue
        page_url = urllib.parse.urljoin(base + "/", rel)
        for m in HREF.finditer(open(page, encoding="utf-8").read()):
            found.setdefault(urllib.parse.urljoin(page_url, m.group(1)), rel)
    for js in sorted(glob.glob(os.path.join(ROOT, "*.js"))):
        rel = os.path.relpath(js, ROOT)
        for n, line in enumerate(open(js, encoding="utf-8"), 1):
            if "sweep: skip" in line:
                continue
            for m in JSURL.finditer(line):
                found.setdefault(m.group(1), "%s:%d" % (rel, n))
    out = {}
    for u, where in found.items():
        p = urllib.parse.urlparse(u)
        if p.scheme not in ("http", "https") or p.hostname not in HOSTS:
            continue
        if p.path.startswith("/v1/") or "{" in u or "$" in u or u.endswith(("=", "/#")):
            continue
        out[urllib.parse.urlunparse(p._replace(fragment=""))] = where
    return out


def status(u):
    for method in ("HEAD", "GET"):
        req = urllib.request.Request(u, method=method, headers={"User-Agent": "withfocus-link-sweep"})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status
        except urllib.error.HTTPError as e:
            if e.code in (405, 403) and method == "HEAD":
                continue
            return e.code
        except Exception as e:  # noqa: BLE001
            if method == "GET":
                return "unreachable (%s)" % e
    return "?"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://withfocus.io")
    a = ap.parse_args()
    base = a.base.rstrip("/")
    bad = []
    all_links = links(base)
    for u, where in sorted(all_links.items()):
        if base != "https://withfocus.io" and u.startswith("https://withfocus.io"):
            u = base + u[len("https://withfocus.io"):]
        st = status(u)
        if st == 404 or not isinstance(st, int):
            bad.append((u, st, where))
    print("link sweep: %d internal links, %d bad" % (len(all_links), len(bad)))
    for u, st, where in bad:
        print("  %s %s  (from %s)" % (st, u, where))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
