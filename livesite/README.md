# livesite/: the front end of manifesttexaslive.com

manifesttexaslive.com serves everything under `/assets/` that it doesn't have itself from this folder (a rewrite in the live site's
vercel.json: `/assets/:path*` -> `https://manifesttexas.com/livesite/:path*`). So the live site's pages, scripts, stylesheet and
fonts are edited here and go live with a push to `main`, no live-site deploy needed.

- The live site's busiest pages ask for their own scripts and app.css with `?v=<hash>`, cached by phones for a year. After changing a
  file here, Claude reruns `lite_html.py` and redeploys those pages so phones fetch the new version (until then they keep the old one).
- Files without `?v=` (the ones a script imports, like common.js) are checked again on every visit, as before.
- `host2.js`, `session.js` and the VR files are never pinned, so edits to them reach everyone right away.
- `fonts/`: the two brand fonts (Archivo and Big Shoulders Display, latin, variable), so pages don't wait on Google's servers.
