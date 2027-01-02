# livesite/: the front end of manifesttexaslive.com

manifesttexaslive.com serves everything under `/assets/` that it doesn't have itself from this folder (a rewrite in the live site's
vercel.json: `/assets/:path*` -> `https://manifesttexas.com/livesite/:path*`). So the live site's pages, scripts, stylesheet and
fonts are edited here and go live with a push to `main`, no live-site deploy needed.

- The live site's busiest pages ask for their own scripts and app.css with `?v=<hash>`, cached by phones for a year. After changing a
  file here, Claude reruns `lite_html.py` and redeploys those pages so phones fetch the new version (until then they keep the old one).
- Files without `?v=` (the ones a script imports, like common.js) are checked again on every visit, as before.
- `host2.js`, `session.js` and the VR files are never pinned, so edits to them reach everyone right away.
- `fonts/`: the brand fonts (Manifest Serif and Archivo; Big Shoulders Display is only for signs inside the VR venue), so pages don't wait on Google's servers.
  Each comes as a small `-basic2` file (English letters, punctuation, ©, arrows used on the site), preloaded on every page, and a full
  `-latin` file that a phone only downloads when a page shows accented letters. The older `-basic` files stay for phones that still
  have an older page saved; they can go after a few weeks.
- `pages/`: every page of the live site (home, app, control room, studio, watch, artist, venue screen, creator cam, pass, practice,
  book, how-to-buy, sample, speed, terms, privacy, venue, sponsor, report, clip, delete-account). The live site's vercel.json points
  each route here. Loading placeholders use `class='empty ld'` (a soft shine, still on a weak signal).

## The look and the shared pieces (Dec 24, 2026)

The site opens like a door: the gold Greek-key ring opens onto the VR club, with the next show's name on its big screen. Everything after that is quiet:
black, hairlines, one gold button on a screen, small type. Color comes from flyers, faces and rooms. Red only ever means live. The rules, with sizes and
words, are in `tools/live/DESIGN.md`; read it before changing a page.

- **Stylesheets are built, never edited here.** The parts are in `tools/live/css/` and `python3 tools/live/css/mk.py` writes `app.css` (every page), `show.css`
  (a show, clips, embed, pass, venue screen) and `desk.css` (control room, Studio, venue, sponsor, backstage). Rules in `35-studio.css` start with `.stu`.
- **The bar, the dock and the footer are stamped** into each page between `<!--top-->`, `<!--dock-->` and `<!--foot-->` by `tools/live/shell.py`, from the page's own
  mark (`<!--shell dock=channels-->`; variants are at the end of DESIGN.md). Change them there, stamp, and every page has it. `shell.js` puts LIVE and the show's
  name in the bar while something is on, makes a tapped flyer travel to its page, and remembers where a door was tapped so `/vr` opens as a circle from there.
- **Time** is always `time.js`: the reader's own time first, US Central beside it only when the clocks differ, and the zone spelled out in anything that's shared.
  `node tools/live/showtime.test.mjs` checks it. The server says it the same way (`lib/when.js` there).
- **Head tags** (canonical, share data) come from `tools/live/head.py`, run last. Then `lite_html.py` pins the versions.
- **Pictures:** `img/room/NAME.webp` are the VR rooms, filmed with the gold sign on the screen (`tools/live/film/`). `club-v1`, `club-w1` and `judges-v1`, `judges-w1`
  have an empty screen; `bigscreen.js` puts words on it. The loop behind the home page is `assets/media/room-club-*.mp4`, and only plays on a good connection.
- **Sheets** (`modal()` in `common.js`) hold the keyboard's focus, close on Back and Escape, and give focus back. `sheets.js` has `menu`, `ask`, `askDelete` and `photo` for
  the control room and the Studio; change screens from a menu with `goTo()`, not `location.hash`.
- **Tickets** look the same everywhere: `.tk2` (its markup is at the top of `31-fans.css`), drawn by `ticket.js` on a show and `appshell.js` on /app.
- **A show's page** is three files: `watch.js` (before you have a ticket), `ticket.js` (you're in, doors open), `showroom.js` (the live room).
- **Competitions:** a DJ's own key (`#k=` on /compete/SLUG) shows where they stand and lets them fix what they sent. A new mix only replaces the old one once it's all here.
  `/compete?all=1` lists closed ones too. On the server `lib/entries.js` wraps `lib/lesson.js`.
- **Opening a ticket somewhere else** is `findticket.js`, one sheet for a show's page, /app and the VR door. A free ticket opens with the email it was got
  with. One that cost money takes the 6-digit code we email, or the last 4 digits of the card that paid, or nothing more for someone signed in to
  Manifest Social with that email. The server decides (`lib/tickets.js`); a paid ticket is emailed as well (`lib/letter.js`), and that email's link
  is `/watch/SLUG#ticket=`. Never hand out a paid ticket for an email alone.
- **Who's going** (Dec 24, 2026) is `list.js`: the faces under a show's name, the list itself, your name on it, and bringing your people. Everyone who comes with your
  own link (`/watch/SLUG?by=CODE`) is a plus by your name, and three turn the ticket gold (`.tk2.gold`). The server is `lib/list.js` and `api/list.js` (the rules
  about who sees whom are at the top of the first one). It shows on a show's page, the ticket, /app, Home (`data-go`), Social's Tonight, and in the control room as
  `listdesk.js` (what fans see, who brought the most, taking a name off). On the phone: `mtl:by:SLUG` is whose link they came with, `mtl:gl:SLUG` is 1 on the list, 2 off.
- **The flyer is the page**: `mood.js` finds the strongest color in a flyer, and `--md`, `--mm`, `--mf` carry it. On a phone the ticket form is a sheet over the page
  (`.bf`, `html.tkopen`) with the ticket drawn first and the name going on it as it's typed; on a computer it's part of the page.
- **The picture to share** is `storycard.js`, a 1080x1920 drawing made on the phone from the flyer, the ticket and the key bands. Nothing is uploaded.
- `whoami.js` fills in the name and email a phone has used before. `mtl:chans`, `mtl:shows` keep the last lists so pages open at once.
- `/artists`, `/creators` and `/guide` are `artists.html`, `creators.html` and `live-guide.html` in the repo's root. On manifesttexas.com they send people to the live site.
  `guide.pdf` is printed from `/guide?all` (`tools/live/mk_guide_pdf.py`), and `offline.html` is generated by `tools/live/mk_offline.py`.
- `sw.js`: raise the number in `V` when the look or the offline page changes, so phones drop their saved copies.

## Manifest Social (Dec 2026)

Photos, stories, pages, chats and shows, on `/friends`, `/u/HANDLE` and `/p/POST`, and as a panel over the rest of the site.

- `friends.js`: the shell (bars, routes, sheets), sign-in, chats, Tonight, Edit page. `mount(el)` is the page, `panel(o)` the same over another
  page: the whole screen on a phone, under the video on a watch page, down the side on a computer. `row(el)` puts the stories row on the home page.
- `social.js`: Home, posts, comments, a person's page, Explore, activity, approving. `make.js`: crop, looks, words, tags, who sees it.
  `stories.js`: watching stories. Each loads when it's needed. A photo is cropped, shrunk and saved on the phone, so its location never leaves it.
- `flag.js`: the Report button on every show and channel page, no account needed. Copyright asks for a name, an email and what the work is.
  `flags.js` is the card on the control room's Shows page where Manifest decides. The server side is `api/flag.js`: three different people in a week pause
  tickets, tips, replay sales and new memberships until Manifest looks (`heldCheck` in the server's `lib/dj.js`), and three strikes suspend a channel.
  The rules people see are in `pages/terms.html`, `#content` and `#strikes`. Keep the three saying the same thing.
- `demo.js`: what people see before they sign up. The first time someone opens Social they land in the real app with six made-up people in it: stories,
  likes, comments, chats, following, making a post. `P()` in `friends.js` sends every call to `demo.js` while it's on, so nothing reaches the server. A
  line at the top says it's a demo, with three things to try, and Join is beside the tabs. What needs an account (a link, invites, alerts) opens "Make it yours". The last thing they
  made with their own photo waits on the phone (`mtl:keep`) and is offered back right after they sign up. `/friends#demo` always opens it, signed in or not;
  `/friends#join` goes straight to the sign-in; a phone that has had an account (`mtl:met`) gets the sign-in first. The shows and channels in it are real
  and say so. Its photos are in `img/social/`: avatars from the avatar maker, taken in the venue. A new call on the server needs an answer in `demo.js` too,
  or it opens "Make it yours".
- `around.js` is on every page: the button in the header, the home page's row (or open photos, signed out), **Post** and the Crowd tab's photos on
  a show, **Post it** on a clip. `panel({ first: { a, ... } })` does something as soon as it's open and they're signed in (making a post also works in the demo).
- Who sees what is decided on the server (`lib/social.js`, `lib/me.js`): friends, or everyone if the page is open. Explore, the home page and a
  show's page only get posts that the control room said yes to (`/friends#approve`, also linked from the People tab).
- Reports: two hide a photo until someone looks at it in the control room (Shows, Safety). **Intimate, shared without an OK** hides it with one,
  emails the control room right away, and once it's removed the same file can't go up again and its copies go. That one has a legal limit of
  48 hours (the Take It Down Act), and `/takedown` tells people how to ask.
- Photos live in the site's Redis, with a limit (`SOCIAL_MAX_MB`, 120 MB unless it's set). The People tab shows how full it is. When it's full,
  new photos stop and the control room gets an email; everything else keeps working. More room means moving them to file storage.

## The VR venue: hands, bins and a page that never zooms (Dec 28, 2026)

- **`vrlive/vr-fit.js`** (a plain script, first thing in `pages/vr.html` and in `vrdate/index.html`): the venue never zooms as a page. Safari's pinch, two
  fingers anywhere and a double tap are stopped, a box you type in can't make Safari jump in, and the page goes back to the top after the keyboard.
  If the page is zoomed anyway, the whole body is laid over the part of the screen that's visible and shrunk by the same amount, so the stick and
  the Action button are never under the address bar. A photo in the booth (`.yb-rs img`) zooms in its own frame instead: pinch, double tap, drag.
- **A hand closes round what it holds.** `arm()` in `vr-1.js` puts the palm against the thing (`gripAt`, `handSize`) and tells the people's shader
  where it is (`gripSet` -> `P.g` -> `gripU()` -> `uGc`, `uGa`, `uGk` in `REAL_VS`). The shader bends both rows of knuckles by what fits that
  thickness, keeps the thumb out of the bend and moves anything still inside out to the surface. The numbers were measured on the hands themselves
  (12 to 47 mm). Things thinner than 20 mm (a lime wedge) are pinched as before. A drink carried in the left hand, a neighbour's cup and the
  bartenders' bottles, tins, glasses and taps all go through it; `fixed()` in `vr-backbar.js` uses the same point (`MV.gripAt`).
- **Glasses in the booth** (`vr-avatar.js`, `vr-figure.js`): a lens has one smooth curve and a soft reflection, so one lens can't go grey while the
  other stays dark; a thin frame far from the camera doesn't sparkle.
- **Trash cans** are built by `cans()` in `vr-life.js`: a steel bin, a liner, cups in it and on the floor, TRASH lit on four sides (`sTrash`).
- **Too close to the camera**: anyone within 0.8 m of it fades out (`nearK()` in `vr-1.js`, and `vFade` in `REAL_VS` for the far crowd), and people
  who can step aside keep 0.5 m from you (`crowdPush` in `vr-life.js`).
- **The hand fan** is held up in front of you and fanned (`V.inHand` in `vr-1.js`), not carried flat at the hip.

## Motion flyers in the VR venue (Jan 2, 2027)

- Before a show starts, the venue's big screen plays the show's **motion flyer** beside the countdown (at the door too, before there's a ticket). It's in `vrlive/vr-4.js`:
  `MF` lists which shows have one (a pattern for the show's address, then the video), `motionFlyer()` loads and plays it, `waitScreen()` draws it. The screen's colors tint the
  room's lights, so the flyer does too. It stops for good once the show is live or over, and when nobody is looking.
- It always plays **without sound**, and the file has no audio track: these flyers often carry somebody else's song, and the venue sells tickets.
- To add one: a 4:5 mp4 without audio, 576x720, under about 4 MB, in `assets/media/motion-NAME.mp4` (the live site serves it at `/media/`), then a line in `MF`.
  A phone that saves data or asks for less motion gets the still flyer, and so does a show that isn't listed.

## A wide picture for a show's shared link (Jan 2, 2027)

- Facebook shows a tall flyer as a small cropped square beside the link. A show with a wide picture (1200x630) gets the big preview instead: the flyer whole and centered on its own colors.
- To give a show one: `python3 tools/live/flyer_card.py FLYER.jpg assets/img/share/NAME-v1.jpg "Live|in VR" "En vivo|en VR"` (it needs the site's fonts and the gold logo on the machine), then add `"<show slug>": "NAME-v1.jpg"` to `assets/img/share/wide.json` and publish. The server (`api/og.js`, `wideImg`) reads that list every five minutes: no server change.
- A picture that changes gets a new file name (`-v2`): Facebook keeps the old one otherwise.

