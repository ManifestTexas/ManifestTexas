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
