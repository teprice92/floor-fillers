# Floor Fillers

A music-video picker for dance nights, a sister app to Pour Decisions. Static site hosted on GitHub Pages from `main`, no build step. Everything is saved in the browser's localStorage.

## Layout

- `index.html` is the markup, `style.css` the look (themes are CSS variables on `html[data-theme]`; the background stage is pure CSS plus a sparkle canvas, no images), `app.js` the app. Keep the service-worker registration outside the `<!--ARTIFACT-START-->` / `<!--ARTIFACT-END-->` markers.
- `songs.js` is the built-in song list: `[title, artist, year, flags]`. Flags: `s` sing-along, `slow`, `diva`, `bg` (boy band / girl group), `pp` (pop-punk), `rock`, `disco`, `dance`, `latin`, `hh` (hip-hop / R&B), `country`, `line` (line dance), `tt` (old song revived on TikTok), `xmas`.
- `SETS` in `app.js` defines the themed sets as filters over those flags and years.
- `sw.js` is the offline cache: pages network-first, everything else stale-while-revalidate. **Bump `VERSION` in `sw.js` whenever `index.html`, `style.css`, `app.js` or `songs.js` changes, and add any new file to `SHELL`.**

## Song list rules

- The list comes from knowledge, not a database (none is reachable from cloud sessions; YouTube isn't either). Only add well-known, already released songs you're sure of: correct title, main artist, and the single's release year. Leave out anything announced or uncertain. Say so in summaries.
- Don't put YouTube video IDs in `songs.js` from memory. Videos are found on the device (API key search) or pasted by the user.
- Song identity is `songKey(title, artist)`: `catKey` of the title plus `catKey` of the artist before any "feat.". Changing a title or main artist orphans saved video links and history for that song.
- The app's copy must not call the list complete.

## Saved state

- `S` (localStorage `ff.state`) must stay backward compatible: default every field in `loadState`. `S.vids[key]` may be a bare video-ID string (old) or `{id, alts, src}`; read it through `vidOf`.
- The YouTube API key lives in localStorage `ff.ytKey`, outside `S`, so it's never backed up. Keep it that way. Daily search count is `ff.ytUse`.
- Tonight is `S.night` (`order`, `turn`, `perPerson`, `mode`, `set`, `played`, `queue`, `now`, `spin`, `paused`, `out`); past nights are `S.archive`. Version 1 saves stored `queue` and `now` as bare song keys; `loadState` converts them.
- The crew is `S.crew`, outside the night. Each person has `dev`, the phone that owns them. Only the owning phone edits a person and their `songs`.
- 🔥 taps are per phone (`S.fires[playedId]`), other phones' in `S.peerFires[deviceId]`; read totals through `fireTotal`.

## Live sync

MQTT relay, code = relay + key, AES-GCM, same scheme as Pour Decisions. `<topic>/state` is the shared night (highest version wins). `<topic>/dev/<deviceId>` is each phone's own data (its people and lists, fires, video links, added songs, whether it plays videos), so concurrent list edits never collide. A spin is shared as `night.spin` (slices, landing index, turns) so every phone plays the same animation; only the phone that spun sets `now` when it lands. Only the lead screen (lowest device id among phones playing videos) advances when a video ends. Anything new that belongs to the shared night goes on `S.night`; per-phone things go in the dev message or stay local. To test, run a local relay (`aedes` + `websocket-stream` over ws) and set localStorage `ff.syncRelay` to `ws://localhost:<port>` and `ff.mqttSrc` to a local `mqtt.min.js`.

## Checks before pushing

Serve with `python3 -m http.server 8765` and check with Playwright at 390px wide: no page errors, no horizontal scroll, two linked phones (guest joins by `#join=CODE`, adds themselves and songs, the TV sees their list, a guest spin animates and plays on the TV, 🔥 from both phones add up, ending the night on one archives it on both), spin plays a song, paste link saves and plays, Up next plays before a spin, end night saves to History, TV mode at 1280×720, and offline reload after caching. YouTube is blocked from cloud sessions, so stub `iframe_api` and `googleapis.com` with `context.route` to test playback, auto-advance, and the blocked-video fallback. Kill the server with `pkill -f "[h]ttp.server 8765"` in its own command.

Commits go to `main` and end with the session's attribution lines.
