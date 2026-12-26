"""Stamps the same top bar, dock and footer into every page of the live site, so the site moves like one app.
usage: python3 shell.py PAGES_DIR        A page says what it wants in one comment near the top of <body>:
  <!--shell dock=home-->  top=fan (the default), show or desk; dock=home|channels|vr|social|tickets, or at=compete with no dock; title='Studio' beside the logo; home=/studio; logo=m for the small M     then <!--top--><!--/top--> <!--dock--><!--/dock--> <!--foot--><!--/foot--> hold the stamped parts"""
import re, sys, os
I = {
  'home': "<path d='M4 10.6 12 4l8 6.600V20h-5.200v-5.500H9.200V20H4z'/>".replace('.600', '.6').replace('5.200', '5.2').replace('5.500', '5.5').replace('9.200', '9.2'),
  'chan': "<circle cx='12' cy='12' r='2.6'/><path d='M7.800 16.200a6 6 0 0 1 0-8.400M16.200 7.800a6 6 0 0 1 0 8.400M5 19a9.900 9.900 0 0 1 0-14M19 5a9.900 9.900 0 0 1 0 14'/>".replace('7.800', '7.8').replace('16.200', '16.2').replace('8.400', '8.4').replace('9.900', '9.9'),
  'soc': "<circle cx='9' cy='8.3' r='3.3'/><path d='M2.7 19.7a6.3 6.3 0 0 1 12.6 0M15.6 5.2a3.3 3.3 0 0 1 0 6.2M17.6 14a6.3 6.3 0 0 1 3.7 5.7'/>",
  'tix': "<path d='M3.500 7h17v3.200a1.900 1.900 0 0 0 0 3.600V17h-17v-3.200a1.900 1.900 0 0 0 0-3.600zM14.500 7.500v2M14.500 11v2M14.500 14.500v2'/>".replace('3.500', '3.5').replace('3.200', '3.2').replace('1.900', '1.9').replace('3.600', '3.6').replace('14.500', '14.5').replace('7.500', '7.5'),
  'bell': "<path d='M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4'/>",
}
svg = lambda k: f"<svg class='i' viewBox='0 0 24 24' aria-hidden='true'>{I[k]}</svg>"
LOGO = "<img src='/assets/manifest-gold.png' width='69' height='30' alt='Manifest'>"
LOGO_M = "<img src='/assets/manifest-m.png' width='25' height='40' alt='Manifest'>"   # logo=m, on Social
NAV = [('shows', '/#shows', 'Shows'), ('channels', '/channels', 'Channels'), ('vr', '/vr', 'VR rooms'), ('compete', '/compete', 'Competitions'), ('social', '/friends', 'Social'), ('tickets', '/app', 'Tickets'), ('demo', '/demo', 'How it works')]   # How it works only where there's room (10-shell.css)
DOCK = [('home', '/', 'Home', 'home'), ('channels', '/channels', 'Channels', 'chan'), ('vr', '/vr', 'VR', None), ('social', '/friends', 'Social', 'soc'), ('tickets', '/app', 'Tickets', 'tix')]
def top(o):
    at = o.get('at', o.get('dock', '')); cur = lambda k: " aria-current='page'" if k == at else ''; label = f"<b>{o['title']}</b>" if o.get('title') else ''; kind = o.get('top', 'fan')
    brand = f"<header class='top'>\n  <a class='brand' href='{o.get('home', '/')}'>{LOGO_M if o.get('logo') == 'm' else LOGO}{label}</a>"
    nav = "\n  <nav aria-label='Site'>" + ''.join(f"<a{' class=' + chr(39) + 'hw' + chr(39) if k == 'demo' else ''} href='{h}'{cur(k)}>{t}</a>" for k, h, t in NAV) + "</nav>"
    if kind == 'desk':   # the control room and the Studio: they have their own menu
        return f"{brand}\n  <a class='go' href='/guide'>Guide</a>\n  <button type='button' class='go hidden' id='logout'>Log out</button>\n</header>"
    if kind == 'show':   # a show's own page: how many are watching, Social over the video, and the door to its VR room (ids used by watch.js)
        return f"{brand}{nav}\n  <b class='title' id='topTitle'></b>\n  <span class='pill count hidden' id='topCount'>{svg('soc')}0</span>\n  <a class='ico frb' href='/friends' aria-label='Manifest Social'>{svg('soc')}</a>\n  <a class='ico vrd' id='vrBtn' href='/vr' aria-label='Watch from a VR room'><i aria-hidden='true'>VR</i></a>\n</header>"
    # everyone else. shell.js swaps "Start a channel" for LIVE and the show's name while something is on, or for your own Studio
    return f"{brand}{nav}\n  <a class='go' href='/start'>Start a channel</a>\n  <a class='ico' href='/#follow' aria-label='Get alerts'>{svg('bell')}</a>\n</header>"
def dock(o):
    out = []
    for k, h, t, ic in DOCK:
        c = " aria-current='page'" if k == o['dock'] else ''
        if ic is None: out.append(f"<a class='vrd' href='{h}'{c}><i aria-hidden='true'>VR</i><span>Walk into the VR rooms</span></a>")
        else: out.append(f"<a{' class=' + chr(39) + 'frd' + chr(39) if k == 'social' else ''} href='{h}'{c}>{svg(ic)}{t}</a>")
    return "<nav class='dock' aria-label='Manifest'>" + ''.join(out) + "</nav>"
FOOT = [('Watch', [('/demo', 'See how it works'), ('/#shows', 'Shows'), ('/app', 'Tickets'), ('/channels', 'Channels'), ('/vr', 'VR rooms'), ('/friends', 'Manifest Social')]),
        ('Perform', [('/start', 'Start a channel'), ('/compete', 'Competitions'), ('/artists', 'For artists'), ('/creators', 'For creators'), ('/earn', 'How you get paid'), ('/guide', 'Streaming guide')]),
        ('Venues', [('/book', 'Book a stream'), ('https://manifesttexas.com', 'Shows in person')]),
        ('Help', [('/how-to-buy', 'How tickets work'), ('/how-to-buy#ask', 'Ask us'), ('/terms', 'Terms'), ('/privacy', 'Privacy'), ('/takedown', 'Take down a photo'), ('/delete-account', 'Delete my data')])]
def foot(o):
    cols = ''.join(f"<div><h2>{h}</h2>" + ''.join(f"<a href='{u}'>{t}</a>" for u, t in L) + "</div>" for h, L in FOOT)
    return f"<footer class='foot'><div class='wrap'><nav aria-label='More'>{cols}</nav><p>{LOGO}<span>© 2026 Manifest</span></p></div></footer>"
def opts(s):
    m = re.search(r"<!--shell ([^>]*)-->", s)
    return {k: (a or b) for k, a, b in re.findall(r"(\w+)=(?:'([^']*)'|(\S+))", m.group(1))} if m else None
def stamp(s, tag, html): return re.sub(rf"<!--{tag}-->.*?<!--/{tag}-->", lambda m: f"<!--{tag}-->{html}<!--/{tag}-->", s, flags=re.S)
if __name__ == '__main__':
    for f in sorted(os.listdir(sys.argv[1])):
        p = os.path.join(sys.argv[1], f)
        if not f.endswith('.html'): continue
        s = s0 = open(p).read(); o = opts(s)
        if not o: continue
        s = stamp(s, 'top', top(o)); s = stamp(s, 'foot', foot(o))
        s = stamp(s, 'dock', (dock(o) if o.get('dock') else '') + "\n<script type='module' src='/assets/shell.js'></script>")
        if s != s0: open(p, 'w').write(s)
        print(f, o, '' if s != s0 else '(same)')
