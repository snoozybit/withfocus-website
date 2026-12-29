#!/usr/bin/env python3
"""Builds the site's legal pages from the drafts in the Focus repo, so the legal text lives in one place.

  Source (edit these):  focus/docs/legal/terms-beta.md, privacy.md, subprocessors.md, consent-notice.md
  Output (don't edit):  terms.html, privacy.html, subprocessors.html, and the consent notice inside
                        index.html between <!-- legal:consent --> and <!-- /legal:consent -->

  Usage: python3 tools/legal-build.py [path to focus/docs/legal]
  After the drafts change (for example after the CA's review), run it again and commit the result.
  It stops with an error if any [bracketed placeholder] would be published.
"""
import html, os, re, sys

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else '/Users/lit/withfocus/focus/docs/legal'
EFFECTIVE = '29 December 2026'
COMPANY = 'Lalit Nankani Software Solution (OPC) Private Limited (CIN U62011RJ2023OPC090036)'

def fix(md):
    md = md.replace('[date Lit approves]', EFFECTIVE)
    md = re.sub(r' ?Registered office: \[[^\]]*\]\.', '', md)       # not known yet: left out, not a placeholder
    return md

def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    t = re.sub(r'`(.+?)`', r'<code>\1</code>', t)
    t = re.sub(r'\b([\w.+-]+@withfocus\.io)\b', r'<a class="link" href="mailto:\1">\1</a>', t)
    t = re.sub(r'\bwithfocus\.io/(subprocessors|privacy|terms)\b', r'<a class="link" href="/\1">withfocus.io/\1</a>', t)
    t = t.replace('Privacy Policy and Terms', '<a class="link" href="/privacy">Privacy Policy</a> and <a class="link" href="/terms">Terms</a>')
    return t

def render(md):
    out, para, lst, tbl = [], [], [], []
    def flush():
        if para: out.append('<p>' + inline(' '.join(para)) + '</p>'); para.clear()
        if lst: out.append('<ul>' + ''.join('<li>' + inline(i) + '</li>' for i in lst) + '</ul>'); lst.clear()
        if tbl:
            rows = [[c.strip() for c in r.strip().strip('|').split('|')] for r in tbl if not re.match(r'^\|[\s|:-]+\|$', r.strip())]
            head, body = rows[0], rows[1:]
            out.append('<div class="tbl"><table><thead><tr>' + ''.join('<th>' + inline(c) + '</th>' for c in head) + '</tr></thead><tbody>'
                       + ''.join('<tr>' + ''.join('<td>' + inline(c) + '</td>' for c in r) + '</tr>' for r in body) + '</tbody></table></div>')
            tbl.clear()
    for line in md.splitlines():
        s = line.rstrip()
        if s.startswith('|'): para and flush(); tbl.append(s); continue
        elif tbl: flush()
        if not s.strip(): flush(); continue
        m = re.match(r'^(#{1,3}) (.*)', s)
        if m: flush(); n = len(m.group(1)); out.append(f'<h{n + 1}>{inline(m.group(2))}</h{n + 1}>'); continue
        if s.startswith('- '): para and flush(); lst.append(s[2:]); continue
        if lst: flush()
        para.append(s.strip())
    flush()
    return '\n'.join(out)

def check(name, text):
    visible = re.sub(r'<[^>]+>', '', re.sub(r'<(style|script)\b.*?</\1>', '', text, flags=re.S))
    left = re.findall(r'\[[^\]]*\]', visible)
    if left: sys.exit(f'{name}: placeholders left: {left}')

PAGE = open(os.path.join(SITE, 'tools', 'legal-page.html')).read()
pages = [('terms', 'terms-beta.md', 'Terms', 'The terms for using Focus during the private beta.'),
         ('privacy', 'privacy.md', 'Privacy Policy', 'What Focus collects, why, who processes it, how long it is kept, and your rights.'),
         ('subprocessors', 'subprocessors.md', 'Sub-processors', 'The companies that process data for Focus, what for and where.')]
for slug, src, title, desc in pages:
    md = fix(open(os.path.join(SRC, src)).read())
    first, rest = md.split('\n', 1)
    h1 = first.lstrip('# ').strip()
    meta = ''
    m = re.match(r'\s*(Version: .*)\n', rest)
    if m: meta = m.group(1).replace(' · ', ' · '); rest = rest[m.end():]
    body = render(rest)
    page = (PAGE.replace('{{title}}', html.escape(title)).replace('{{desc}}', html.escape(desc)).replace('{{slug}}', slug)
            .replace('{{h1}}', inline(h1)).replace('{{meta}}', inline(meta)).replace('{{body}}', body).replace('{{company}}', COMPANY))
    check(slug, page)
    open(os.path.join(SITE, slug + '.html'), 'w').write(page)
    print('wrote', slug + '.html')

# The consent notice shown beside the sign-up checkbox: only the notice itself (after the --- line), not its notes.
md = fix(open(os.path.join(SRC, 'consent-notice.md')).read()).split('\n---\n', 1)[1]
md = '\n'.join(l for l in md.splitlines() if not l.strip().startswith('[ I agree ]'))
notice = render(md.replace('**Before you start: what Focus does with your data**', ''))
notice += '\n<p><a class="link" href="/privacy">Privacy Policy</a> · <a class="link" href="/terms">Terms</a></p>'
check('consent', notice)
p = os.path.join(SITE, 'index.html'); s = open(p).read()
a, b = '<!-- legal:consent -->', '<!-- /legal:consent -->'
if a not in s: sys.exit('index.html has no consent markers')
s = s[:s.index(a) + len(a)] + '\n' + notice + '\n' + s[s.index(b):]
open(p, 'w').write(s)
print('updated the consent notice in index.html')
