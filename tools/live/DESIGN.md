# The new Manifest Live: how it looks, moves and talks

Look at the finished home page first: `/home/claude/manifesttexas/livesite/pages/home.html` + `home.js` (open it on the server below). It is the reference
for everything here. When this file and the home page disagree, the home page wins.

## The idea
**You walk in.** The home page opens inside the venue, in black and gold, with the next show's name on the big screen. The lobby (every ordinary
page) is black stone, thin gold lines and small confident type; color comes from the pictures: flyers, faces, rooms. The Greek-key **ring is a
door**: it only appears around something you can walk into (VR, someone live, a ticket). The Greek-key **band** belongs to the venue's screen and to
tickets. Neither is wallpaper.

## Where you work
- Working copy (git worktree, branch `evolve`): `/home/claude/manifesttexas/`. Front end in `wt/livesite/`. Never touch `/home/claude/manifesttexas` directly.
- Shared CSS: `/home/claude/manifesttexas/tools/live/css/00-base.css`, `10-shell.css`, `20-parts.css` belong to the lead: don't edit them; ask for a change in your report
  if you truly need one. Your own CSS goes in the file you were given (`css/NN-name.css`) or, for a page nobody else shares, in that page's `<style>`.
  `python3 /home/claude/manifesttexas/tools/live/css/mk.py` builds `wt/livesite/app.css` from all of them (never edit app.css by hand).
- When you replace an old rule, delete it from your page or file; if it lives in `00-base.css`, list it in your report so the lead removes it.
- Top bar, dock and footer are stamped by `python3 /home/claude/manifesttexas/tools/live/shell.py /home/claude/manifesttexas/livesite/pages`. A page asks for them with
  `<!--shell dock=channels-->` (or `at=compete` when no dock item is current; `title='Studio'` puts a word beside the logo) and holds the places
  `<!--top--><!--/top-->`, `<!--dock--><!--/dock-->`, `<!--foot--><!--/foot-->`. Never hand-write a header, dock or footer. Edit nothing between the marks.
- Server for the working copy: use your own port, in `/home/claude/soc`:
  `(TX=/home/claude/manifesttexas PAGES=/home/claude/manifesttexas/livesite STRIPE_SECRET_KEY=sk_test_x PORT=NNNN nohup node server2.mjs > /tmp/srv_NNNN.log 2>&1 & echo $! > /tmp/srv_NNNN.pid)`,
  then `node seed_social.mjs http://127.0.0.1:NNNN > /tmp/seed_NNNN.json`.
- One screen: `BASE=http://127.0.0.1:NNNN python3 /home/claude/manifesttexas/tools/live/peek.py 390x844 out.jpg /path 3 "optional js"` (`FULL=1` whole page, `REAL=1` the real
  shows and channels). Long pages into columns: `python3 /home/claude/manifesttexas/tools/live/sheet.py out.jpg 1500 in.jpg`. Look at every picture you take.

## Tokens (in 00-base.css)
Black `--bg #000`. Warm stone for what's raised: `--panel --panel2 --panel3`. Hairlines `--line` (quiet) `--line2` (fields, outlines). Text `--chrome`
(ivory), `--steel` (second), `--muted` (small print; never smaller than 12.5px). Gold `--gold --gold2 --gold3`. Red `--live` means LIVE, nothing else.
Corners are square: `--r` 2px, pictures 0. Page edge `--edge` (20px phone, 32px computer). `--top` and `--dock` are the bars' heights. `--ease`.

## Type
- Manifest Serif (`--display`) for names and titles, Archivo (`--body`) for everything else. Nothing else, ever.
- Page title (`.pt h1`): capitals, 34px phone, 56px computer. One per page, on the left. Section title (`.sech h2`): engraved capitals, 22 / 30px, wide tracking.
- Names of things (a show, an artist, a room, a row in a list): the serif in ordinary case, 21 to 28px, exactly as typed by its owner.
- Text 15 to 16px, line height 1.55, at most 60 characters wide. Labels and buttons in ordinary sentence case. Money and numbers that matter: the serif.
- Gone: small tracked capitals above headlines (`.kick`), centered blocks of text, middle dots between facts (use commas or a new line), arrows after links,
  one gold word in a white sentence.

## Layout
- Everything starts on the left edge. The only centered thing on the site is the venue's screen on the home and competition pages.
- No boxes to hold things. A list is rows between hairlines (`.lrows`). A gallery is pictures with words under them. A box (`.card`) is only for a form, a
  pop-up or a control in the studio. Never a box in a box.
- Pictures run to the screen's edge on a phone. Rows that slide use `.slide`.
- One gold button per screen: the next thing to do. Everything else is an outline (`.btn`) or a plain gold link. Main buttons are 52px tall on phones.
- Space: 52px between sections on a phone, 92px on a computer; 16px from a title to what it names. No dead gaps, no stretched empty boxes.
- Nothing ever overlaps the dock, the top bar or another control, at any width from 340 to 1920, or sideways (844x390). Every tap target is 44px or more.

## Motion
Only answers to what someone did: a press, a sheet coming up, a page changing. No fade-and-slide on scroll. Pages glide into each other (view transitions:
the bar and the dock stay still, and a flyer marked `view-transition-name: art` travels from a card to its page). Everything respects
`prefers-reduced-motion`. No strobing, ever.

## Words
Plain, short, true, in the reader's terms. A button says what happens, and keeps its name all the way through. No emoji, no hype, no "seamless". Never promise
something the product doesn't do. An error says what to do next. An empty place says what will be there and gives the one useful action.
Use one word for one thing (see the list at the end).

## Time
Always the viewer's own time, from `time.js`, with the show's home time beside it only when it differs.

## Speed
Every page must be usable on a slow phone: no new libraries, no new fonts, pictures as WebP at the size they're shown, `loading='lazy'` below the first screen,
width and height set so nothing jumps.

## What must keep working
All ids, data attributes, form names, addresses, storage keys and API calls other scripts use. Before you change markup, grep every `*.js` for each id and class
you touch. The Mix-Off sign-up (`/compete/SLUG`) is live with real DJs: its form, fields and confirmation must work exactly as now, or better.

## The server
A copy of the live server's code is in `/home/claude/manifesttexas/tools/live/srv/` (its own small git repo; the first commit is what's live). `server2.mjs` runs it. Fix server
bugs there, only where your task says so. The server publishes from the private repo `ManifestTexas/manifest`, branch `live-site` (push there, then make a production deployment of that commit from git on the Vercel project `manifest-texas-live`; a push alone deploys nothing). Still: change as few files as possible,
put new things in new small files, and don't touch a file over 20 KB unless the fix can't live anywhere else. Every change keeps working with data already
saved and with an older page still open on someone's phone. List each changed file and why in your report. No new environment settings.

## When you're done
1. Test your flows for real with Playwright at 390x844, 360x640, 844x390 and 1280x800: no page errors, no sideways scroll, nothing overlapping, every
   button does what it says. Look at the pictures with fresh eyes and fix what a picky art director would send back.
2. `git -C /home/claude/manifesttexas status --short` should show only your files. Don't commit.
3. Add your notes to `wt/livesite/README.md` only by listing them in your report (the lead writes them in).
4. Report, under 700 words: what changed, by file; what you tested and saw; what you could not test or left undone; anything the lead must do
   (old rules to delete from 00-base.css, shared changes you need, server files changed). Plus the paths of 2 to 6 pictures worth looking at.

## Going out together (Dec 24, 2026)
The idea: a door list. Who's going leads, the flyer sets the color of its own page, your ticket has your name on it before you have it, and your friends are a
plus by your name. Real people only: no made-up faces or numbers on a show, and no count under ten. Gold ring round a face: it opens something. Thin gold ring: a friend.

## Shell variants (shell.py)
`<!--shell dock=channels-->` fan pages. `<!--shell top=show at=shows-->` a show's own page: how many are watching (`#topCount`), Social (`.frb`), the room (`#vrBtn`), `#topTitle`.
`<!--shell top=desk title='Studio' home=/studio-->` the Studio and the control room: Guide and Log out (`#logout`), no site links. `dock=none` stamps the dock with nothing lit; leave `dock` out for no
dock at all. shell.js (stamped with the dock marks, so keep those marks even without a dock) puts a red LIVE tag with the show's name in the bar of every page while something is on.
Unread counts are gold. Words: section 4a of `/home/claude/manifesttexas/tools/live/audit/design.md` is the list of what things are called.
Room pictures for galleries: `/assets/img/room/NAME.webp` (tall, 4:5, 800x1000) for cyber, canyon, crystal, neon, skyline, club, temple, sun, bass, vinyl, studio, under, judges. They land in the next few minutes.
