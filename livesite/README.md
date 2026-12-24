# livesite/: the front end of manifesttexaslive.com

manifesttexaslive.com serves everything under `/assets/` that it doesn't have itself from this folder (a rewrite in the live site's
vercel.json: `/assets/:path*` -> `https://manifesttexas.com/livesite/:path*`). So the live site's pages, scripts, stylesheet and
fonts are edited here and go live with a push to `main`, no live-site deploy needed.

- The live site's busiest pages ask for their own scripts and app.css with `?v=<hash>`, cached by phones for a year. After changing a
  file here, Claude reruns `lite_html.py` and redeploys those pages so phones fetch the new version (until then they keep the old one).
- Files without `?v=` (the ones a script imports, like common.js) are checked again on every visit, as before.
- `host2.js`, `session.js` and the VR files are never pinned, so edits to them reach everyone right away.
- `fonts/`: the two brand fonts (Archivo and Big Shoulders Display, latin, variable), so pages don't wait on Google's servers.
  Each comes as a small `-basic2` file (English letters, punctuation, ©, arrows used on the site), preloaded on every page, and a full
  `-latin` file that a phone only downloads when a page shows accented letters. The older `-basic` files stay for phones that still
  have an older page saved; they can go after a few weeks.
- `pages/`: every page of the live site (home, app, control room, studio, watch, artist, venue screen, creator cam, pass, practice,
  book, how-to-buy, sample, speed, terms, privacy, venue, sponsor, report, clip, delete-account). The live site's vercel.json points
  each route here. Loading placeholders use `class='empty ld'` (a soft shine, still on a weak signal).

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
  strip along the bottom says it's a demo and has the sign-in. What needs an account (a link, invites, alerts) opens "Make it yours". The last thing they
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
