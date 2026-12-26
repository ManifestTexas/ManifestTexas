"""Fills in what a page's <head> is missing, and touches nothing else. Run it last, over every page of the live site and the three guides:
  python3 head.py            writes (the working copy, /home/claude/manifesttexas; another folder: python3 head.py /path)
  python3 head.py --dry      only says what it would add
Everything goes into one block, <!--head-->...<!--/head-->, right after the viewport line. A second run replaces the block with the same words, so it
is safe to run again after a page changes. To undo it, delete the block. What a page already says for itself (a canonical, a share picture) is left alone.

  color-scheme   dark scrollbars and form parts before the stylesheet is in (it does not shorten a white first screen in Chrome: measured)
  canonical      the one address of a page, without ?via=... and the like. Shows, artists, competitions and clips get theirs from the address bar
  share data     whatever is missing, from the page's own <title> and description
  Organization   on the home page, for search engines"""
import re, sys, os, json
ROOT = next((a for a in sys.argv[1:] if not a.startswith('-')), '/home/claude/manifesttexas'); DRY = '--dry' in sys.argv
SITE = 'https://manifesttexaslive.com'; PIC = 'https://manifesttexas.com/assets/img/'
# the address of each page. HERE: from the address bar (one file answers for many addresses: every show, or /friends and /p/... and /u/...). ARTIST: /dj/name and /artist/name are the same page. Pages that search engines are told to skip
# (robots noindex: admin, backstage, judge...) get no canonical and no share data
HERE, ARTIST = "location.pathname", "'/artist/'+(location.pathname.split('/')[2]||'').toLowerCase()"
AT = {'home': '/', 'watch': HERE, 'compete': HERE, 'clip': HERE, 'dj': ARTIST, 'friends': HERE, 'studio': '/start',   # /studio itself is kept out of search (vercel.json); /start is the same page
      'artists': '/artists', 'creators': '/creators', 'live-guide': '/guide', **{k: '/' + k for k in ('app', 'book', 'channels', 'delete-account', 'demo', 'earn', 'how-to-buy', 'pass', 'privacy', 'sample', 'speed', 'terms', 'vr')}}
ORG = {'@context': 'https://schema.org', '@graph': [
    {'@type': 'Organization', '@id': SITE + '/#org', 'name': 'Manifest', 'url': SITE + '/', 'logo': PIC + 'manifest-app-512.png', 'sameAs': ['https://manifesttexas.com/', 'https://www.instagram.com/manifesttexas']},
    {'@type': 'WebSite', '@id': SITE + '/#site', 'name': 'Manifest Live', 'alternateName': 'Manifest', 'url': SITE + '/', 'publisher': {'@id': SITE + '/#org'}}]}
BLOCK = re.compile(r'<!--head-->.*?<!--/head-->\n', re.S)

def meta(h, key):   # what a <meta name|property=key> says, or None
    m = re.search(r"<meta\b[^>]*\b(?:name|property)=[\"']?" + re.escape(key) + r"[\"'\s>][^>]*>?", h, re.I); c = m and re.search(r"content=(?:\"([^\"]*)\"|'([^']*)')", m.group(0))
    return (c.group(1) if c.group(1) is not None else c.group(2)) if c else None
q = lambda s: s.replace("'", '&#39;')   # already-escaped words from the page, inside single quotes

def block(name, h):
    out, hidden, at = [], 'noindex' in (meta(h, 'robots') or ''), AT.get(name)
    if meta(h, 'color-scheme') is None: out.append("<meta name='color-scheme' content='dark'>")
    if 'apple-touch-icon' not in h: out.append(f"<link rel='apple-touch-icon' sizes='180x180' href='{PIC}manifest-app-180.png'>")
    if not re.search(r"rel=[\"']?icon", h): out.append("<link rel='icon' href='/assets/favicon-gold.svg' type='image/svg+xml'>")
    if hidden or not at: return out
    moving = not at.startswith('/')
    if not re.search(r"<link\b[^>]*rel=[\"']?canonical", h, re.I):
        out.append(f"<script>(p=>{{const l=document.createElement('link');l.rel='canonical';l.href='{SITE}'+p.replace(/\\/+$/,'');document.head.append(l)}})({at})</script>" if moving else f"<link rel='canonical' href='{SITE}{at}'>")
    title = (re.search(r'<title>(.*?)</title>', h, re.S) or [0, 'Manifest Live'])[1].strip(); say = lambda k, v, a='property': meta(h, k) is None and v and out.append(f"<meta {a}='{k}' content='{q(v)}'>")
    say('og:type', 'website'); say('og:site_name', 'Manifest Live'); say('og:title', title); say('og:description', meta(h, 'description'))
    if not moving: say('og:url', SITE + at)   # one file answers for every show, so there it would name the wrong page
    if meta(h, 'og:image') is None: out.extend(f"<meta property='og:image{k}' content='{v}'>" for k, v in (('', PIC + 'share/live-v4.jpg'), (':width', 1200), (':height', 630), (':alt', 'Manifest Live')))
    say('twitter:card', 'summary_large_image', 'name')
    if name == 'home' and '"Organization"' not in h: out.append("<script type='application/ld+json'>" + json.dumps(ORG, separators=(',', ':')) + '</script>')
    return out

if __name__ == '__main__':
    P = f'{ROOT}/livesite/pages'; files = [f'{P}/{f}' for f in sorted(os.listdir(P)) if f.endswith('.html')] + [f'{ROOT}/{n}.html' for n in ('artists', 'creators', 'live-guide')]; new = same = 0
    for f in files:
        s0 = open(f, encoding='utf-8', newline='').read(); s = BLOCK.sub('', s0); name = os.path.basename(f)[:-5]; end = s.find('</head>')
        m = re.search(r"<meta\b[^>]*name=[\"']?viewport[^>]*>\n?", s[:end], re.I) or re.search(r"<meta\b[^>]*charset[^>]*>\n?", s[:end], re.I)
        if end < 0 or not m: print(f'{name:16} has no head I can read, left alone'); continue
        L = block(name, s[:end]); gap = '' if m.group(0).endswith('\n') else '\n'
        t = s[:m.end()] + gap + '<!--head-->' + '\n'.join(L) + '<!--/head-->\n' + s[m.end():] if L else s
        if t == s0: same += 1
        else: new += 1; DRY or open(f, 'w', encoding='utf-8', newline='').write(t)
        print(f"{name:16} {'same   ' if t == s0 else 'would  ' if DRY else 'written'} " + ', '.join(re.sub(r"^<(?:meta (?:name|property)='([^']+)'.*|link rel='(\w+)'.*|script type.*(Organization).*|script>.*)$", lambda x: x[1] or x[2] or x[3] or 'canonical (from the address)', l, flags=re.S) for l in L))
    print(f"{new} {'to write' if DRY else 'written'}, {same} already right")
