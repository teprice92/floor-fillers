# Floor Fillers

A music-video picker for dance nights, a sister app to Pour Decisions. Static site hosted on GitHub Pages from `main`, no build step. Everything is saved in the browser's localStorage.

## Layout

- `index.html` holds the HTML, CSS, and JS. The code between `<!--ARTIFACT-START-->` and `<!--ARTIFACT-END-->` is the app; keep the service-worker registration outside those markers.
- `songs.js` is the built-in song list: `[title, artist, year, flags]`. Flags: `s` sing-along, `slow`, `diva`, `bg` (boy band / girl group), `pp` (pop-punk), `rock`, `disco`, `dance`, `latin`, `hh` (hip-hop / R&B), `country`, `line` (line dance), `tt` (old song revived on TikTok), `xmas`.
- `SETS` in `index.html` defines the themed sets as filters over those flags and years.
- `sw.js` is the offline cache: pages network-first, everything else stale-while-revalidate. **Bump `VERSION` in `sw.js` whenever `index.html` or `songs.js` changes.**

## Song list rules

- The list comes from knowledge, not a database (none is reachable from cloud sessions; YouTube isn't either). Only add well-known, already released songs you're sure of: correct title, main artist, and the single's release year. Leave out anything announced or uncertain. Say so in summaries.
- Don't put YouTube video IDs in `songs.js` from memory. Videos are found on the device (API key search) or pasted by the user.
- Song identity is `songKey(title, artist)`: `catKey` of the title plus `catKey` of the artist before any "feat.". Changing a title or main artist orphans saved video links and history for that song.
- The app's copy must not call the list complete.

## Saved state

- `S` (localStorage `ff.state`) must stay backward compatible: default every field in `loadState`. `S.vids[key]` may be a bare video-ID string (old) or `{id, alts, src}`; read it through `vidOf`.
- The YouTube API key lives in localStorage `ff.ytKey`, outside `S`, so it's never backed up. Keep it that way. Daily search count is `ff.ytUse`.
- Tonight is `S.night` (`played`, `queue`, `now`); past nights are `S.archive`.

## Checks before pushing

Serve with `python3 -m http.server 8765` and check with Playwright at 390px wide: no page errors, no horizontal scroll, spin plays a song, paste link saves and plays, Up next plays before a spin, end night saves to History, TV mode at 1280×720, and offline reload after caching. YouTube is blocked from cloud sessions, so stub `iframe_api` and `googleapis.com` with `context.route` to test playback, auto-advance, and the blocked-video fallback. Kill the server with `pkill -f "[h]ttp.server 8765"` in its own command.

Commits go to `main` and end with the session's attribution lines.
