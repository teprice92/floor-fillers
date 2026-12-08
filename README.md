# Floor Fillers

A music-video picker for dance nights. Choose a themed set, spin the reel, and the music video plays right in the app. Queue up requests and keep the night going hands-free.

Live at https://teprice92.github.io/floor-fillers/ once GitHub Pages is on (Settings → Pages → Deploy from a branch → `main` / root). Add it to your home screen to use it like an app.

## How a night works

1. **Link phones**: on the phone or browser hooked to the TV, tap **📡 Link phones → Start a party**. Everyone else scans the QR code or opens the invite link, adds themselves (name, emoji, color), and picks their songs from their own phone. The TV phone plays the videos; the others are remotes.
2. **Build your list**: in **🎵 Songs**, tap **＋** on a song to put it on your list (5 songs each by default; change it in **👯 Crew**). **🎲 Fill my list** tops it up with random songs from the chosen set.
3. **Take turns spinning**: the Spin tab shows whose turn it is. The spinner spins the game-show wheel, every phone watches the same spin, and the song it lands on plays on the TV. Then the turn passes on. Choose **Spinner's songs** (the wheel holds only the spinner's list) or **Everyone's songs** (every remaining song, colored by who picked it). Tap anyone in the turn order to make them the next spinner, or **🔀 Shuffle turns** in Crew.
4. **Keep it going**: with **🔁 Keep it going** on, when a video ends the next song plays by itself: anything in **⏭ Up next** first, then the next person's spin.
5. **🔥 the bangers**: anyone can tap 🔥 on any phone while a song plays. Whoever's picks get the most 🔥 is **DJ of the night**, and History keeps all-time top songs and DJs.
6. **End the night** (⚙️ Settings): saves it to History on every phone, then starts the next night with the same crew and lists, the same crew with fresh lists, or a new crew.

No crew? The wheel spins a **house mix** from a themed set: Sing-Along Anthems, 2000s Pop Princesses, Boy Bands & Girl Groups, 2010s Bangers, TikTok Era, Divas, Disco Fever, Pop-Punk Screamers, Club Bangers, Latin Heat, Hip-Hop & R&B Throwbacks, Line Dances, Country Hoedown, 80s / 90s / 2000s Nights, Throwback Classics, Slow Jams & Cooldown, Holiday Party, Our Favorites, and Everything.

## Looks

Four themes (Neon nightclub, Disco gold, Bubblegum pop, Rooftop party) with sweeping spotlights, a light-up dance floor, a game-show wheel with chasing bulbs, wheel sounds, and confetti. **Moving lights** and **Wheel sounds** can be turned off in Settings.

## Linking phones

Updates travel through a free public MQTT relay, encrypted with the party code, so only phones with the code can read them. Each phone shares the people it added and their lists, its 🔥 taps, and its saved video links, so a link pasted on any phone works on the TV. The YouTube key never leaves the phone it's on.

## Videos

Each song needs its YouTube video once, and then the app remembers it:

- **Paste a link**: when a song has no video yet, paste its YouTube link (or use 🔗 Change video). **🔎 Find on YouTube** opens the search so you can copy it.
- **Or add a free YouTube API key** in Settings, and the app finds the official video by itself (and tries the next result if a video's owner blocks it from playing in other apps). The free allowance is about 100 searches a day; **🔎 Find videos for everyone's lists** fetches them all ahead of time. The key stays on that device and is never included in backups.
- **Fallback**: **▶ Open in YouTube** plays the song in the YouTube app (for example on the Xbox), and **✔ We played it** logs it.

## Playing on the TV

- **Xbox**: open the site in Microsoft Edge, tap **📺 TV**, and start the party there. The video fills most of the screen, with the turn order and wheel beside it, and the wheel takes over the screen while it spins.
- **Chromecast**: on Android, Chrome's ⋮ menu → Cast… sends the tab to the TV.
- A laptop plugged into the TV works too. Space bar spins.

## Songs

About 450 well-known songs, leaning pop, tagged by year, sing-along, and style. The list was entered by hand from knowledge (there's no song database this app can reach), so it isn't every song. Add your own in **Songs → Add a song**, star favorites, and make your own sets (**Your sets**, then **⋯ → Add to** on a song).

## Your data

Everything is saved in the browser on that device. **Settings → Backup** downloads your video links, added songs, sets, favorites, and past nights, and **Restore** merges a backup into another device.
