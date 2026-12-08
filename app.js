"use strict";
// Floor Fillers: a music-video wheel for dance nights.
// The crew each build a list of songs, take turns spinning the wheel, and the song it lands on plays.
// Phones can be linked (Live sync, below): each phone owns the people it added and their lists,
// and one phone (usually the TV) plays the videos.

// ================= helpers =================
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const catKey = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const songKey = (t, a) => catKey(t) + "|" + catKey(String(a || "").split(/ feat\.| ft\.| featuring /i)[0]);
const rnd = (n) => Math.floor(Math.random() * n);
const uid = () => Math.random().toString(36).slice(2, 10);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function toast(msg, ms = 2600) { document.querySelectorAll(".toast").forEach((t) => t.remove()); const d = document.createElement("div"); d.className = "toast"; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), ms); }
const devSetting = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

const EMOJI = ["💃", "🕺", "🪩", "🎤", "🦄", "🔥", "👑", "🌈", "🍒", "⚡", "🌟", "🎸", "🦋", "🐯", "👽", "🍑", "🥂", "😎", "🐙", "🍕", "🌮", "🐸", "🦩", "💅", "🧃", "🎧", "🍓", "👻"];
const COLORS = ["#ff2fb0", "#28e7ff", "#ffd23e", "#7dff6a", "#b56bff", "#ff7a3e", "#3e8bff", "#ff4d6d", "#2effc1", "#f9a8ff", "#c6ff3e", "#ffffff"];
const THEMES = [
  { id: "neon", name: "Neon nightclub", em: "🌃", sw: "linear-gradient(135deg,#12051f,#ff2fb0 55%,#28e7ff)" },
  { id: "disco", name: "Disco gold", em: "🪩", sw: "linear-gradient(135deg,#1a0d02,#ffb02e 55%,#ff5e3a)" },
  { id: "bubblegum", name: "Bubblegum pop", em: "🍬", sw: "linear-gradient(135deg,#ffd6ec,#ff3d9a 55%,#8b5cf6)" },
  { id: "rooftop", name: "Rooftop party", em: "🌆", sw: "linear-gradient(135deg,#030816,#4d8dff 55%,#c04dff)" },
];

// ================= state =================
const LS = "ff.state";
function newNight(prev) {
  return { id: "n" + Date.now().toString(36) + uid().slice(0, 3), started: Date.now(), order: prev ? prev.order : [], turn: 0, perPerson: prev ? prev.perPerson : 5,
    mode: prev ? prev.mode : "mine", set: prev ? prev.set : "sing", played: [], queue: [], now: null, spin: null, paused: false, out: [], keep: null };
}
function loadState() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(LS)) || {}; } catch { s = {}; }
  // every field gets a default, so saves from older versions keep working
  s.v = 2;
  s.deviceId = s.deviceId || uid() + uid();
  s.vids = s.vids && typeof s.vids === "object" ? s.vids : {};
  s.mine = Array.isArray(s.mine) ? s.mine : [];
  s.favs = s.favs && typeof s.favs === "object" ? s.favs : {};
  s.mySets = Array.isArray(s.mySets) ? s.mySets : [];
  s.archive = Array.isArray(s.archive) ? s.archive : [];
  s.crew = Array.isArray(s.crew) ? s.crew : [];
  s.theme = THEMES.some((t) => t.id === s.theme) ? s.theme : s.theme === "midnight" ? "rooftop" : "neon";
  if (typeof s.auto !== "boolean") s.auto = true;
  if (typeof s.singOnly !== "boolean") s.singOnly = false;
  if (typeof s.screen !== "boolean") s.screen = true;
  if (typeof s.motion !== "boolean") s.motion = true;
  if (typeof s.sfx !== "boolean") s.sfx = true;
  s.fires = s.fires && typeof s.fires === "object" ? s.fires : {};
  s.peerFires = s.peerFires && typeof s.peerFires === "object" ? s.peerFires : {};
  s.sync = s.sync && s.sync.code ? s.sync : null;
  const n = (s.night = s.night && typeof s.night === "object" ? s.night : newNight());
  const fresh = newNight();
  for (const k of Object.keys(fresh)) if (n[k] === undefined) n[k] = fresh[k];
  if (s.set && !s.night.setMigrated) { n.set = s.set; n.setMigrated = 1; }
  // version 1 kept song keys as plain strings
  n.queue = (Array.isArray(n.queue) ? n.queue : []).map((q) => (typeof q === "string" ? { k: q, pid: "" } : q)).filter((q) => q && q.k);
  n.played = (Array.isArray(n.played) ? n.played : []).filter((p) => p && p.k).map((p) => ({ id: p.id || uid(), k: p.k, pid: p.pid || "", at: p.at || Date.now(), fire: p.fire || 0 }));
  if (typeof n.now === "string") n.now = { id: uid(), k: n.now, pid: "" };
  if (n.now && !n.now.id) n.now.id = uid();
  if (!Array.isArray(n.order)) n.order = [];
  if (!Array.isArray(n.out)) n.out = [];
  s.archive.forEach((a) => { a.played = (a.played || []).map((p) => ({ id: p.id || uid(), k: p.k, pid: p.pid || "", at: p.at, fire: p.fire || 0 })); a.players = a.players || []; });
  return s;
}
let S = loadState();
function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch { toast("Couldn't save: storage is full"); } syncQueue(); }
const N = () => S.night;
const me = () => S.deviceId;

// ================= songs & sets =================
const TAGS = [["s", "🎤 Sing-along"], ["slow", "🕯️ Slow"], ["diva", "👑 Diva"], ["bg", "👯 Boy band / girl group"], ["pp", "🎸 Pop-punk"], ["rock", "🤘 Rock"], ["disco", "🪩 Disco / funk"], ["dance", "🔊 Club"], ["latin", "🌶️ Latin"], ["hh", "🧢 Hip-hop / R&B"], ["country", "🤠 Country"], ["line", "🕺 Line dance"], ["xmas", "🎄 Holiday"]];
let ALL = [], BYKEY = {};
function buildSongs() {
  ALL = []; BYKEY = {};
  const add = (t, a, y, f, mine) => { const k = songKey(t, a); if (BYKEY[k]) return; const o = { t, a, y: +y || 0, f: new Set(String(f || "").split(/\s+/).filter(Boolean)), k, mine: !!mine }; ALL.push(o); BYKEY[k] = o; };
  for (const m of S.mine) add(m.t, m.a, m.y, m.f, true);
  for (const [t, a, y, f] of SONGS) add(t, a, y, f, false);
  ALL.sort((x, y) => x.t.localeCompare(y.t, undefined, { sensitivity: "base" }));
}
const has = (s, f) => s.f.has(f);
const dec = (s, a, b) => s.y >= a && s.y <= b;
const SETS = [
  { id: "sing", em: "🎤", name: "Sing-Along Anthems", d: "Everybody knows the words", t: (s) => has(s, "s") && !has(s, "xmas") },
  { id: "princess", em: "💖", name: "2000s Pop Princesses", d: "Britney, Christina, Beyoncé and friends", t: (s) => has(s, "diva") && dec(s, 1998, 2012) && !has(s, "xmas") && !has(s, "slow") },
  { id: "bg", em: "👯", name: "Boy Bands & Girl Groups", d: "Choreography mandatory", t: (s) => has(s, "bg") },
  { id: "b10", em: "💥", name: "2010s Bangers", d: "Peak party playlist era", t: (s) => dec(s, 2010, 2019) && !has(s, "slow") && !has(s, "xmas") },
  { id: "tt", em: "📱", name: "TikTok Era", d: "2019 on, plus the old songs TikTok brought back", t: (s) => (s.y >= 2019 || has(s, "tt")) && !has(s, "xmas") },
  { id: "diva", em: "👑", name: "Divas", d: "Big voices, bigger notes", t: (s) => has(s, "diva") && !has(s, "xmas") },
  { id: "disco", em: "🪩", name: "Disco Fever", d: "Disco, funk and the songs that brought it back", t: (s) => has(s, "disco") },
  { id: "pp", em: "🎸", name: "Pop-Punk Screamers", d: "Scream every word", t: (s) => has(s, "pp") },
  { id: "club", em: "🔊", name: "Club Bangers", d: "Dance and EDM", t: (s) => has(s, "dance") && !has(s, "xmas") },
  { id: "latin", em: "🌶️", name: "Latin Heat", d: "Reggaeton, Latin pop and more", t: (s) => has(s, "latin") && !has(s, "xmas") },
  { id: "hh", em: "🧢", name: "Hip-Hop & R&B Throwbacks", d: "Before 2012", t: (s) => has(s, "hh") && s.y < 2012 },
  { id: "line", em: "🕺", name: "Line Dances", d: "Everyone on the floor", t: (s) => has(s, "line") },
  { id: "country", em: "🤠", name: "Country Hoedown", d: "Boots on", t: (s) => has(s, "country") },
  { id: "d80", em: "📼", name: "80s Night", d: "1980–1989", t: (s) => dec(s, 1980, 1989) },
  { id: "d90", em: "💾", name: "90s Night", d: "1990–1999", t: (s) => dec(s, 1990, 1999) && !has(s, "xmas") },
  { id: "d00", em: "💿", name: "2000s Night", d: "2000–2009", t: (s) => dec(s, 2000, 2009) },
  { id: "old", em: "🎙️", name: "Throwback Classics", d: "Before 1980", t: (s) => s.y > 0 && s.y < 1980 && !has(s, "xmas") },
  { id: "slow", em: "🕯️", name: "Slow Jams & Cooldown", d: "Catch your breath", t: (s) => has(s, "slow") && !has(s, "xmas") },
  { id: "xmas", em: "🎄", name: "Holiday Party", d: "Festive floor fillers", t: (s) => has(s, "xmas") },
  { id: "fav", em: "⭐", name: "Our Favorites", d: "Everything you've starred", t: (s) => !!S.favs[s.k] },
  { id: "all", em: "🎲", name: "Everything", d: "The whole list (no holiday songs)", t: (s) => !has(s, "xmas") },
];
function allSets() { return SETS.concat(S.mySets.map((m) => ({ id: m.id, em: m.em || "🗂", name: m.name, d: "Your set", mine: true, t: (s) => m.keys.includes(s.k) }))); }
function getSet(id) { return allSets().find((x) => x.id === id) || SETS[0]; }
function setSongs(id, singOnly) { const st = getSet(id); return ALL.filter((s) => st.t(s) && (!singOnly || has(s, "s"))); }
const sub = (s) => esc(s.a) + (s.y ? " · " + s.y : "");

// ================= crew & turns =================
const crew = () => S.crew.filter((p) => !N().out.includes(p.id));
const pById = (id) => S.crew.find((p) => p.id === id);
const mine = () => crew().filter((p) => p.dev === me());
const pname = (id) => (pById(id) || {}).name || "";
function order() {
  const c = crew(), o = N().order.filter((id) => c.some((p) => p.id === id));
  c.slice().sort((a, b) => a.joined - b.joined).forEach((p) => { if (!o.includes(p.id)) o.push(p.id); });
  return o;
}
function spinnerId() { const o = order(); return o.length ? o[((N().turn % o.length) + o.length) % o.length] : null; }
function playedBy(pid) { const c = {}; N().played.forEach((x) => { if (x.pid === pid) c[x.k] = (c[x.k] || 0) + 1; }); return c; }
function remaining(p) {
  const used = playedBy(p.id), out = [];
  for (const k of p.songs) { if (used[k]) used[k]--; else if (BYKEY[k]) out.push(k); }
  return out;
}
function addPlayer(name, em, color) {
  const p = { id: "p" + uid(), name: name.slice(0, 20), em, color, songs: [], dev: me(), joined: Date.now() };
  S.crew.push(p); S.target = p.id; save(); return p;
}
function avHTML(p, cls = "") { return `<span class="av ${cls}" style="--c:${esc(p ? p.color : "var(--acc)")}">${esc(p ? p.em : "🪩")}</span>`; }

// what the wheel holds right now
function wheelItems() {
  const n = N(), c = crew();
  const withSongs = c.filter((p) => remaining(p).length);
  let items = [];
  if (withSongs.length) {
    const sp = pById(spinnerId());
    const pool = n.mode === "mine" && sp && remaining(sp).length ? [sp] : withSongs;
    pool.forEach((p) => remaining(p).forEach((k) => items.push({ k, pid: p.id })));
  } else {
    const base = setSongs(n.set, S.singOnly), pl = new Set(n.played.map((p) => p.k));
    let fresh = base.filter((s) => !pl.has(s.k) && (!n.now || s.k !== n.now.k));
    if (!fresh.length) fresh = base;
    items = shuffle(fresh.slice()).slice(0, 24).map((s) => ({ k: s.k, pid: "" }));
  }
  if (items.length > 60) items = shuffle(items).slice(0, 60);
  return items;
}

// ================= video links =================
function vidOf(k) { const v = S.vids[k]; if (!v) return null; if (typeof v === "string") return { id: v, alts: [] }; return v; }
function parseYT(txt) {
  txt = String(txt || "").trim(); if (!txt) return null;
  if (/^[\w-]{11}$/.test(txt)) return txt;
  try {
    const u = new URL(txt.startsWith("http") ? txt : "https://" + txt);
    const h = u.hostname.replace(/^www\.|^m\.|^music\./, "");
    if (h === "youtu.be") return (u.pathname.slice(1).match(/^[\w-]{11}/) || [])[0] || null;
    if (h.endsWith("youtube.com") || h.endsWith("youtube-nocookie.com")) {
      const v = u.searchParams.get("v"); if (v && /^[\w-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(?:embed|shorts|live|v)\/([\w-]{11})/); if (m) return m[1];
    }
  } catch { /* not a URL */ }
  return null;
}
const ytKey = () => devSetting("ff.ytKey") || "";
const ytSearchUrl = (s) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(s.a + " " + s.t + " official video");
function useCount(add) { const d = new Date().toISOString().slice(0, 10); let u = {}; try { u = JSON.parse(localStorage.getItem("ff.ytUse")) || {}; } catch { u = {}; } if (u.d !== d) u = { d, n: 0 }; if (add) { u.n += add; localStorage.setItem("ff.ytUse", JSON.stringify(u)); } return u.n; }
async function ytSearch(s) {
  const key = ytKey(); if (!key) return null;
  const q = s.a.split(/ feat\.| ft\./i)[0] + " " + s.t + " official video";
  const u = "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=5&q=" + encodeURIComponent(q) + "&key=" + encodeURIComponent(key);
  useCount(1);
  const r = await fetch(u); const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error((j.error && j.error.message) || "YouTube said " + r.status);
  return (j.items || []).map((i) => i.id && i.id.videoId).filter(Boolean);
}
async function findVideo(s) {
  const ids = await ytSearch(s);
  if (!ids || !ids.length) return null;
  S.vids[s.k] = { id: ids[0], alts: ids.slice(1), src: "search" }; save(); return S.vids[s.k];
}

// ================= YouTube player =================
let YTP = null, ytReady = null, playerOk = false, curId = null, errTried = 0, tapTimer = null;
function loadYT() {
  if (ytReady) return ytReady;
  ytReady = new Promise((res) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev && prev(); res(true); };
    const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api";
    sc.onerror = () => { ytReady = null; res(false); }; document.head.appendChild(sc);
    setTimeout(() => res(!!(window.YT && YT.Player)), 12000);
  });
  return ytReady;
}
async function playId(id) {
  curId = id;
  $("#novid").classList.add("hidden");
  const ok = await loadYT();
  if (curId !== id) return;
  if (!ok || !window.YT || !YT.Player) { showNoVid("offline"); return; }
  $("#playerBox").classList.remove("hidden");
  if (!YTP) {
    YTP = new YT.Player("ytp", { videoId: id, playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
      events: { onReady: (e) => { playerOk = true; if (curId) e.target.loadVideoById(curId); }, onStateChange: onYTState, onError: onYTErr } });
  } else if (playerOk) YTP.loadVideoById(id);
  // a phone that didn't just get a tap may not be allowed to start sound: offer a button
  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => { try { const st = YTP && playerOk && YTP.getPlayerState(); if (st !== 1 && st !== 3 && st !== 0 && curId === id) $("#tapPlay").classList.remove("hidden"); } catch { /* player not ready */ } }, 3500);
}
function stopVideo() { curId = null; clearTimeout(tapTimer); try { YTP && playerOk && YTP.stopVideo(); } catch { /* */ } setPlaying(false); }
function setPlaying(on) { document.body.classList.toggle("playing", on); wake(on); }
function onYTState(e) {
  if (e.data === 1) { $("#tapPlay").classList.add("hidden"); setPlaying(true); if (N().paused && !Sync.applying) { N().paused = false; save(); renderPause(); } }
  if (e.data === 2) setPlaying(false);
  if (e.data === 0) { setPlaying(false); if (S.auto && isLeadScreen()) next(); }
}
function onYTErr(e) {
  const now = N().now; const s = now && BYKEY[now.k]; if (!s) return;
  const v = vidOf(s.k);
  // 101/150: the owner blocked playing it in other apps; 100: removed; 2: bad id
  if (v && v.alts && v.alts.length && errTried < 3) { errTried++; const id = v.alts.shift(); S.vids[s.k] = { id, alts: v.alts, src: v.src }; save(); toast("That video won't play here. Trying another…"); playId(id); return; }
  showNoVid(e.data === 101 || e.data === 150 ? "blocked" : "broken");
}
let wakeLock = null;
async function wake(on) { try { if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => (wakeLock = null)); } else if (!on && wakeLock && !document.body.classList.contains("tv")) { wakeLock.release(); wakeLock = null; } } catch { /* */ } }

// ================= night flow =================
// Only one phone advances the night when a video ends: the screen phone with the lowest device id.
function isLeadScreen() {
  if (!S.screen) return false;
  if (!S.sync) return true;
  const others = Object.entries(Peers).filter(([id, d]) => d.screen && Sync.peers.has(id)).map(([id]) => id);
  return others.every((id) => id > me());
}
function setNow(k, pid) {
  const n = N();
  n.now = { id: uid(), k, pid: pid || "" };
  n.played.push({ id: n.now.id, k, pid: pid || "", at: Date.now() });
  n.paused = false;
  save(); afterNowChange();
}
function next() {
  const n = N();
  if (n.queue.length) { const q = n.queue.shift(); setNow(q.k, q.pid); return; }
  spin();
}
let lastNowId = null;
// show the current song and, on a screen phone, play it
async function afterNowChange() {
  renderNow(); renderTonight(); renderTurn(); drawWheelSoon();
  const now = N().now; if (!now) { lastNowId = null; stopVideo(); return; }
  if (now.id === lastNowId) return;
  lastNowId = now.id; errTried = 0;
  if (!S.screen) { stopVideo(); return; }
  const s = BYKEY[now.k]; if (!s) { showNoVid("unknown"); return; }
  let v = vidOf(s.k);
  if (!v && ytKey()) {
    showNoVid("searching");
    try { v = await findVideo(s); } catch (err) { showNoVid("keyErr", err.message); return; }
    if (!N().now || N().now.id !== now.id) return;
  }
  if (v) playId(v.id); else { stopVideo(); showNoVid("none"); }
}
function showNoVid(kind, msg) {
  const now = N().now; const s = now && BYKEY[now.k];
  const box = $("#novid"); box.classList.remove("hidden");
  stopVideo(); $("#playerBox").classList.add("hidden"); $("#tapPlay").classList.add("hidden");
  if (!s) { box.innerHTML = "<b>That song isn't on this phone's list.</b>"; return; }
  const head = { searching: "🔎 Finding the video…", none: "No video saved for this song yet.", blocked: "This video's owner doesn't let it play inside other apps.", broken: "That video isn't available any more.", keyErr: "YouTube search didn't work: " + esc(msg || ""), offline: "Couldn't load the YouTube player. Check the connection." }[kind] || "";
  box.innerHTML = kind === "searching" ? `<b>${head}</b>` :
    `<b>${head}</b>
    <div class="small mut" style="margin:6px 0">Paste the song's YouTube link and the app remembers it (on every linked phone). Or play it straight from YouTube.</div>
    <div class="row"><input type="text" id="pasteLink" placeholder="Paste a YouTube link" class="grow"><button class="pri" data-act="pasteSave">Save &amp; play</button></div>
    <div class="row" style="margin-top:8px">
      <button data-act="findYT" data-k="${esc(s.k)}">🔎 Find on YouTube</button>
      ${ytKey() && kind !== "keyErr" ? '<button data-act="searchAgain">Search again</button>' : ""}
    </div>`;
}

// ================= the wheel =================
const W = { angle: 0, items: [], spinning: false, raf: 0, lastTick: -1, chase: 0, dirty: true };
const cv = $("#wheel"), ctx = cv.getContext("2d");
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let houseCols = [];
function themeCols() { houseCols = ["--w1", "--w2", "--w3", "--w4", "--w5", "--w6"].map(cssVar); }
function shade(hex, amt) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex); if (!m) return hex;
  const f = (h) => Math.max(0, Math.min(255, Math.round(parseInt(h, 16) + amt * 255)));
  return `rgb(${f(m[1])},${f(m[2])},${f(m[3])})`;
}
function fitText(t, max) {
  if (ctx.measureText(t).width <= max) return t;
  let s = t; while (s.length > 1 && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}
function drawWheel() {
  W.dirty = false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2), size = cv.clientWidth || 300;
  if (cv.width !== Math.round(size * dpr)) { cv.width = cv.height = Math.round(size * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size, size);
  const R = size / 2, rim = Math.max(12, R * 0.085), r = R - rim, items = W.items, n = items.length, seg = (Math.PI * 2) / Math.max(n, 1);
  // rim
  const g = ctx.createRadialGradient(R, R, r, R, R, R);
  g.addColorStop(0, cssVar("--rim2")); g.addColorStop(0.5, cssVar("--rim1")); g.addColorStop(1, cssVar("--rim2"));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(R, R, R - 1, 0, Math.PI * 2); ctx.fill();
  // slices
  if (!n) {
    ctx.fillStyle = cssVar("--rim1"); ctx.beginPath(); ctx.arc(R, R, r, 0, Math.PI * 2); ctx.fill();
  }
  const fs = Math.max(9, Math.min(17, seg * r * 0.42, r * 0.075));
  for (let i = 0; i < n; i++) {
    const it = items[i], p = it.pid && pById(it.pid);
    const base = p ? p.color : houseCols[i % houseCols.length] || "#888";
    const a0 = W.angle + i * seg - Math.PI / 2;
    const sg = ctx.createRadialGradient(R, R, r * 0.15, R, R, r);
    sg.addColorStop(0, shade(base, i % 2 ? -0.05 : 0.12)); sg.addColorStop(1, shade(base, i % 2 ? -0.22 : -0.08));
    ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(R, R); ctx.arc(R, R, r, a0, a0 + seg); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.stroke();
    // label: song title running out from the hub
    if (n <= 40) {
      const s = BYKEY[it.k]; if (!s) continue;
      ctx.save(); ctx.translate(R, R); ctx.rotate(a0 + seg / 2);
      ctx.font = `700 ${fs}px Outfit, system-ui, sans-serif`; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      const lum = luminance(base);
      ctx.fillStyle = lum > 0.62 ? "#1a0b2e" : "#fff"; ctx.shadowColor = lum > 0.62 ? "transparent" : "rgba(0,0,0,.55)"; ctx.shadowBlur = 3;
      const lbl = (p && n > 1 && N().mode === "all" ? p.em + " " : "") + s.t;
      ctx.fillText(fitText(lbl, r * 0.78 - r * 0.2), r - 10, 0);
      ctx.restore();
    }
  }
  // rim bulbs (they chase while spinning)
  const bulbs = Math.max(16, Math.round(R / 9) * 2);
  for (let i = 0; i < bulbs; i++) {
    const a = (i / bulbs) * Math.PI * 2, x = R + Math.cos(a) * (R - rim / 2), y = R + Math.sin(a) * (R - rim / 2);
    const on = W.spinning ? (i + W.chase) % 3 === 0 : (i + Math.floor(W.chase / 4)) % 2 === 0;
    ctx.beginPath(); ctx.arc(x, y, Math.max(2.5, rim * 0.22), 0, Math.PI * 2);
    ctx.fillStyle = on ? "#fff8d6" : "rgba(255,240,200,.25)";
    ctx.shadowColor = on ? cssVar("--gold") || "#ffd23e" : "transparent"; ctx.shadowBlur = on ? 10 : 0; ctx.fill();
  }
  ctx.shadowBlur = 0;
  // hub: a little mirror ball
  const hr = r * 0.17;
  const hg = ctx.createRadialGradient(R - hr * 0.35, R - hr * 0.35, hr * 0.1, R, R, hr);
  hg.addColorStop(0, "#ffffff"); hg.addColorStop(0.5, "#b9c2d6"); hg.addColorStop(1, "#4b5163");
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(R, R, hr, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(R, R, hr, 0, Math.PI * 2); ctx.clip(); ctx.strokeStyle = "rgba(30,30,50,.35)"; ctx.lineWidth = 1;
  for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(R - hr, R + k * hr / 3.5); ctx.lineTo(R + hr, R + k * hr / 3.5); ctx.stroke(); ctx.beginPath(); ctx.ellipse(R, R, Math.abs(k) * hr / 3.5, hr, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(R, R, hr, 0, Math.PI * 2); ctx.stroke();
  if (!n) { ctx.fillStyle = "#fff"; ctx.font = `700 ${Math.max(12, r * 0.08)}px Outfit, sans-serif`; ctx.textAlign = "center"; ctx.fillText("Add songs to spin", R, R + hr + 24); }
}
function luminance(hex) { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex); if (!m) return 0.5; const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16) / 255); return 0.299 * r + 0.587 * g + 0.114 * b; }
let drawQueued = false;
function drawWheelSoon() { if (W.spinning) return; W.items = wheelItems(); if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; drawWheel(); renderWheelNote(); }); }
// idle twinkle of the bulbs
setInterval(() => { if (W.spinning || document.hidden || !S.motion || !$("#tab-spin").offsetParent) return; W.chase++; drawWheel(); }, 450);
window.addEventListener("resize", () => drawWheelSoon());

// sounds: a short click per slice and a chime on landing (Web Audio, no files)
let AC = null;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { AC = null; } } if (AC && AC.state === "suspended") AC.resume(); return AC; }
function blip(freq, dur, type = "square", vol = 0.05) {
  if (!S.sfx) return; const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
}
function chime() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.25, "triangle", 0.08), i * 90)); }

// A spin is shared: the spinning phone sends the slices and where it lands, and every linked phone plays the same animation.
function spin() {
  if (W.spinning) return;
  const items = wheelItems();
  if (!items.length) { toast("Nothing to spin. Add songs in 🎵 Songs."); return; }
  audio();
  const idx = rnd(items.length), n = N();
  const ev = { id: uid(), by: me(), items: items.map((i) => [i.k, i.pid]), idx, turns: 5 + rnd(3), jit: Math.random() * 0.6 - 0.3, dur: 5200, spinner: spinnerId(), at: Date.now() };
  n.spin = ev; save();
  runSpin(ev, true);
}
let lastSpinId = null;
function runSpin(ev, mineSpin) {
  if (ev.id === lastSpinId) return; lastSpinId = ev.id;
  W.items = ev.items.map(([k, pid]) => ({ k, pid }));
  const n = W.items.length, seg = (Math.PI * 2) / n;
  const start = W.angle % (Math.PI * 2);
  let target = -(ev.idx + 0.5 + ev.jit) * seg; target = ((target - start) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const total = target + ev.turns * Math.PI * 2;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dur = reduce ? 600 : ev.dur;
  W.spinning = true; document.body.classList.add("spinning"); $("#spinBtn").disabled = true; $("#reveal").classList.add("hidden");
  if (document.body.classList.contains("tv")) requestAnimationFrame(() => drawWheel());
  const t0 = performance.now(), ease = (t) => 1 - Math.pow(1 - t, 4);
  const frame = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    W.angle = start + total * ease(t);
    W.chase++;
    const under = Math.floor((((-W.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) / seg);
    if (under !== W.lastTick) { W.lastTick = under; blip(900 + rnd(200), 0.03); const pt = $(".pointer"); pt.classList.remove("tick"); void pt.offsetWidth; pt.classList.add("tick"); }
    drawWheel();
    if (t < 1) { W.raf = requestAnimationFrame(frame); return; }
    landed(ev, mineSpin);
  };
  cancelAnimationFrame(W.raf); W.raf = requestAnimationFrame(frame);
}
function landed(ev, mineSpin) {
  const [k, pid] = ev.items[ev.idx];
  chime(); confetti(); if (navigator.vibrate) navigator.vibrate([30, 40, 60]);
  const s = BYKEY[k], p = pid && pById(pid);
  $("#rvPick").textContent = p ? `${p.em} ${p.name}'s pick` : "🪩 House pick";
  $("#rvTitle").textContent = s ? s.t : "?"; $("#rvArtist").textContent = s ? s.a : "";
  $("#reveal").classList.remove("hidden");
  setTimeout(() => {
    W.spinning = false; document.body.classList.remove("spinning"); $("#spinBtn").disabled = false;
    $("#reveal").classList.add("hidden"); drawWheelSoon();
  }, document.body.classList.contains("tv") ? 3200 : 2600);
  if (mineSpin) {
    // the turn passes to whoever's after the spinner
    const o = order(), n = N(); const at = o.indexOf(ev.spinner);
    if (at >= 0) n.turn = at + 1;
    setNow(k, pid);
  }
}

// confetti burst
const cf = $("#confetti"), cctx = cf.getContext("2d"); let bits = [], cfRaf = 0;
function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const dpr = Math.min(devicePixelRatio || 1, 2); cf.width = innerWidth * dpr; cf.height = innerHeight * dpr; cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const box = $(".wheelbox").getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 3;
  const cols = [cssVar("--acc"), cssVar("--acc2"), cssVar("--acc3"), "#ffd23e", "#fff"];
  for (let i = 0; i < 140; i++) { const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9; bits.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: 3 + Math.random() * 5, c: cols[rnd(cols.length)], rot: Math.random() * 6, vr: Math.random() * 0.4 - 0.2, life: 90 + rnd(60) }); }
  if (!cfRaf) cfRaf = requestAnimationFrame(cfStep);
}
function cfStep() {
  cctx.clearRect(0, 0, innerWidth, innerHeight);
  bits = bits.filter((b) => b.life-- > 0 && b.y < innerHeight + 20);
  for (const b of bits) { b.vy += 0.32; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.rot += b.vr; cctx.save(); cctx.translate(b.x, b.y); cctx.rotate(b.rot); cctx.globalAlpha = Math.min(1, b.life / 30); cctx.fillStyle = b.c; cctx.fillRect(-b.r, -b.r / 2, b.r * 2, b.r); cctx.restore(); }
  cfRaf = bits.length ? requestAnimationFrame(cfStep) : 0;
}

// sparkles drifting over the background
const sp = $("#sparkles"), sctx = sp.getContext("2d"); let motes = [];
function sparkleLoop() {
  if (S.motion && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const w = innerWidth, h = innerHeight;
    if (sp.width !== w || sp.height !== h) { sp.width = w; sp.height = h; motes = Array.from({ length: Math.round(w * h / 22000) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.8 + 0.4, v: Math.random() * 0.3 + 0.08, p: Math.random() * 6 })); }
    sctx.clearRect(0, 0, w, h);
    const fast = document.body.classList.contains("playing") ? 2.2 : 1;
    for (const m of motes) { m.y -= m.v * fast; m.p += 0.05; if (m.y < -5) { m.y = h + 5; m.x = Math.random() * w; } sctx.globalAlpha = 0.35 + Math.sin(m.p) * 0.35; sctx.fillStyle = "#fff"; sctx.beginPath(); sctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); sctx.fill(); }
  }
  setTimeout(() => requestAnimationFrame(sparkleLoop), 40);
}
function buildFloor() { $("#floor").innerHTML = Array.from({ length: 72 }, () => `<i style="animation-delay:-${(Math.random() * 2.4).toFixed(2)}s"></i>`).join(""); }

// ================= 🔥 votes =================
// Each phone keeps its own taps (S.fires) and shares them, so taps on two phones never overwrite each other.
function fireTotal(playId) {
  let t = S.fires[playId] || 0;
  for (const d of Object.values(S.peerFires)) t += (d && d[playId]) || 0;
  const p = N().played.find((x) => x.id === playId); if (p && p.fire) t += p.fire;
  return t;
}
function djBoard(played, fireOf) {
  const t = {};
  for (const p of played) { if (!p.pid) continue; const x = t[p.pid] || (t[p.pid] = { pid: p.pid, f: 0, n: 0 }); x.f += fireOf(p); x.n++; }
  return Object.values(t).sort((a, b) => b.f - a.f || b.n - a.n);
}

// ================= rendering =================
function renderTurn() {
  const o = order(), sid = spinnerId(), sp = pById(sid), n = N();
  $("#turnAv").outerHTML = `<div class="av big" id="turnAv" style="--c:${esc(sp ? sp.color : "var(--acc)")}">${esc(sp ? sp.em : "🪩")}</div>`;
  if (sp) {
    const left = remaining(sp).length;
    $("#turnEyebrow").textContent = "Up next to spin";
    $("#turnName").textContent = `${sp.name}'s turn`;
    if (!left && n.mode === "mine") $("#turnEyebrow").textContent = "Out of songs, so everyone's songs are in";
  } else { $("#turnEyebrow").textContent = "House mix · " + getSet(n.set).em + " " + getSet(n.set).name; $("#turnName").textContent = "Spin the wheel"; }
  $("#orderStrip").innerHTML = o.length ? o.map((id) => { const p = pById(id); return `<button data-act="makeSpinner" data-id="${esc(id)}" class="${id === sid ? "up" : ""}" title="Make ${esc(p.name)} the next spinner">${avHTML(p)}<span class="n">${esc(p.name)}</span><span class="left">${remaining(p).length} left</span></button>`; }).join("")
    : `<div class="small mut">No crew yet. Add people in 👯 Crew so everyone gets a turn, or just spin the house mix. <button class="sm" data-act="pickSet">Change set</button></div>`;
  $("#modeChips").classList.toggle("hidden", !o.length);
  document.querySelectorAll("#modeChips [data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === n.mode));
  $("#optAuto").checked = S.auto; $("#optSing").checked = S.singOnly;
  $("#optSing").closest("label").classList.toggle("hidden", crew().some((p) => remaining(p).length));
}
function renderWheelNote() {
  const n = N(), withSongs = crew().filter((p) => remaining(p).length);
  $("#wheelNote").textContent = withSongs.length ? `${W.items.length} song${W.items.length === 1 ? "" : "s"} on the wheel` : crew().length ? "Everyone's lists are empty, so the wheel holds the house mix. Add songs in 🎵 Songs." : `${getSet(n.set).em} ${getSet(n.set).name}`;
}
function renderNow() {
  const now = N().now, s = now && BYKEY[now.k];
  $("#nowEmpty").classList.toggle("hidden", !!now); $("#nowBox").classList.toggle("hidden", !now);
  if (!now) { setPlaying(false); return; }
  const p = now.pid && pById(now.pid);
  $("#nowPick").innerHTML = p ? `${esc(p.em)} ${esc(p.name)}'s pick` : "🪩 Now playing";
  $("#nowTitle").textContent = s ? s.t : "Unknown song";
  $("#nowSub").innerHTML = s ? sub(s) + (has(s, "s") ? " · 🎤 sing-along" : "") : "";
  $("#fireN").textContent = fireTotal(now.id);
  $("#remoteBox").classList.toggle("hidden", S.screen);
  $("#remoteBox").textContent = S.sync ? "📺 Playing on the screen phone" : "📺 Videos are off on this phone (turn them on in 📡 Link phones)";
  if (!S.screen) { $("#playerBox").classList.add("hidden"); $("#novid").classList.add("hidden"); }
  renderPause();
}
function renderPause() { const b = $("#pauseBtn"); b.classList.toggle("hidden", !S.sync); b.textContent = N().paused ? "▶ Resume" : "⏸ Pause"; }
function renderQueue() {
  const q = N().queue;
  $("#qCount").textContent = q.length ? `(${q.length})` : "";
  $("#queueEmpty").classList.toggle("hidden", q.length > 0);
  $("#queueList").innerHTML = q.map((x, i) => { const s = BYKEY[x.k]; if (!s) return ""; const p = x.pid && pById(x.pid);
    return `<li>${p ? avHTML(p, "sm") : ""}<div class="t"><b>${esc(s.t)}</b><span>${sub(s)}</span></div>
    <div class="acts"><button data-act="qPlay" data-i="${i}" title="Play now">▶</button>${i ? `<button class="notv" data-act="qUp" data-i="${i}" title="Move up">↑</button>` : ""}<button data-act="qDel" data-i="${i}" title="Remove">✕</button></div></li>`; }).join("");
}
function renderTonight() {
  const pl = N().played;
  $("#tonightCount").textContent = pl.length ? `(${pl.length})` : "";
  $("#tonightEmpty").classList.toggle("hidden", pl.length > 0);
  $("#tonightList").innerHTML = pl.slice().reverse().map((x) => { const s = BYKEY[x.k], p = x.pid && pById(x.pid), f = fireTotal(x.id); const t = new Date(x.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return `<li>${p ? avHTML(p, "sm") : '<span class="av sm">🪩</span>'}<div class="t"><b>${esc(s ? s.t : x.k)}</b><span>${s ? esc(s.a) : ""} · ${t}${p ? " · " + esc(p.name) : ""}</span></div>${f ? `<b>🔥${f}</b>` : ""}</li>`; }).join("");
  const board = djBoard(pl, (p) => fireTotal(p.id)).filter((x) => pById(x.pid));
  $("#djBoard").innerHTML = board.length && board.some((b) => b.f) ? `<div class="eyebrow" style="margin-bottom:6px">🎧 DJ of the night</div><div class="dj">${board.map((b, i) => { const p = pById(b.pid); return `<div>${avHTML(p, "sm")}<span>${i === 0 ? "👑 " : ""}${esc(p.name)} · 🔥${b.f}</span></div>`; }).join("")}</div>` : "";
}
function renderCrew() {
  const n = N(), o = order();
  $("#perN").textContent = n.perPerson;
  $("#npAv").textContent = S.npEm || "💃";
  $("#crewList").innerHTML = o.map((id) => {
    const p = pById(id), mineP = p.dev === me(), songs = p.songs.filter((k) => BYKEY[k]), used = playedBy(p.id), left = remaining(p).length;
    const pct = Math.min(100, Math.round((songs.length / Math.max(1, n.perPerson)) * 100));
    const owner = mineP ? "" : `<span class="tag">📱 ${Peers[p.dev] && Sync.peers.has(p.dev) ? "on their phone" : "on another phone"}</span>`;
    return `<div class="glass pcard" style="--c:${esc(p.color)}">
      <div class="phead">${mineP ? `<button class="avpick" data-act="editPlayer" data-id="${p.id}" style="padding:0;border:0;background:none">${avHTML(p, "big")}</button>` : avHTML(p, "big")}
        <div class="grow"><div class="pname">${esc(p.name)} ${owner}</div><div class="small mut">${songs.length}/${n.perPerson} songs · ${left} still to play</div></div>
        ${mineP ? `<button class="sm pri" data-act="addTo" data-id="${p.id}">＋ Songs</button>` : ""}
      </div>
      <div class="meter"><i style="width:${pct}%"></i></div>
      <ul class="list">${songs.map((k) => { const s = BYKEY[k], done = used[k] > 0 && (used[k]--, true); return `<li><div class="t"><b style="${done ? "text-decoration:line-through;opacity:.6" : ""}">${esc(s.t)}</b><span>${sub(s)}${done ? " · played" : ""}</span></div>${mineP ? `<div class="acts"><button data-act="rmSong" data-id="${p.id}" data-k="${esc(k)}" title="Take it off the list">✕</button></div>` : ""}</li>`; }).join("") || `<li class="small mut">${mineP ? "No songs yet. Tap ＋ Songs." : "No songs yet."}</li>`}</ul>
      <div class="row" style="margin-top:8px">${mineP ? `<button class="sm" data-act="fillFor" data-id="${p.id}">🎲 Fill the rest</button><button class="sm ghost" data-act="clearList" data-id="${p.id}">Clear list</button>` : ""}<span class="grow"></span><button class="sm ghost" data-act="rmPlayer" data-id="${p.id}">${mineP ? "Remove" : "Remove from tonight"}</button></div>
    </div>`;
  }).join("") || `<div class="glass small mut">No one's in the crew yet. Add yourself below${S.sync ? ", and the others can add themselves on their phones" : ""}.</div>`;
}
let shown = 150;
function songRow(s) {
  const tgt = pById(S.target), inList = tgt && tgt.songs.includes(s.k), v = vidOf(s.k);
  return `<li><div class="t"><b>${esc(s.t)}${has(s, "s") ? " 🎤" : ""}${S.favs[s.k] ? " ⭐" : ""}</b><span>${sub(s)}${v ? " · 🔗" : ""}${s.mine ? " · added by you" : ""}</span></div>
  <div class="acts">${tgt && tgt.dev === me() ? `<button data-act="toggleList" data-k="${esc(s.k)}" class="${inList ? "in-list" : ""}" title="${inList ? "On the list. Tap to remove" : "Add to " + esc(tgt.name) + "'s list"}">${inList ? "✓" : "＋"}</button>` : ""}<button data-act="play" data-k="${esc(s.k)}" title="Play now">▶</button><button data-act="more1" data-k="${esc(s.k)}" title="More">⋯</button></div></li>`;
}
function filteredSongs() {
  const q = catKey($("#q").value), fs = $("#fSet").value, sing = $("#fSing").checked, fav = $("#fFav").checked, st = fs ? getSet(fs) : null;
  return ALL.filter((s) => (!st || st.t(s)) && (!sing || has(s, "s")) && (!fav || S.favs[s.k]) && (!q || catKey(s.t + " " + s.a).includes(q)));
}
function renderSongs() {
  const my = mine();
  if (!my.some((p) => p.id === S.target)) S.target = my[0] ? my[0].id : null;
  $("#target").innerHTML = my.map((p) => `<option value="${p.id}">${esc(p.em)} ${esc(p.name)}'s list</option>`).join("") + `<option value="">— Just browsing —</option>`;
  $("#target").value = S.target || "";
  const tgt = pById(S.target);
  $("#targetCount").textContent = tgt ? `${tgt.songs.length}/${N().perPerson}` : "";
  if (!my.length) $("#targetCount").innerHTML = `<button class="sm" data-act="goCrew">Add yourself first</button>`;
  const sel = $("#fSet"), cur = sel.value;
  sel.innerHTML = `<option value="">All songs</option>` + allSets().filter((x) => x.id !== "all").map((x) => `<option value="${x.id}">${x.em} ${esc(x.name)}</option>`).join("");
  sel.value = allSets().some((x) => x.id === cur) ? cur : "";
  const list = filteredSongs();
  $("#songCount").textContent = `${list.length} song${list.length === 1 ? "" : "s"}. The built-in list is well-known songs entered by hand, so it isn't every song. Add your own at the bottom.`;
  $("#songList").innerHTML = list.slice(0, shown).map(songRow).join("") || `<li class="mut">No songs match.</li>`;
  $("#moreBtn").classList.toggle("hidden", list.length <= shown);
  if (!$("#nsTags").children.length) $("#nsTags").innerHTML = TAGS.map(([f, l]) => `<label class="chk"><input type="checkbox" value="${f}"> ${l}</label>`).join("");
  $("#mySetList").innerHTML = S.mySets.map((m) => `<li><div class="t"><b>${esc(m.em || "🗂")} ${esc(m.name)}</b><span>${m.keys.length} songs</span></div><div class="acts"><button data-act="useSet" data-id="${m.id}">Spin it</button><button data-act="delSet" data-id="${m.id}">✕</button></div></li>`).join("") || `<li class="mut small">No sets of your own yet.</li>`;
}
function renderHist() {
  const nights = S.archive.slice().reverse();
  const nameOf = (n, pid) => { const p = (n.players || []).find((x) => x.id === pid) || pById(pid); return p ? p : null; };
  $("#pastEmpty").classList.toggle("hidden", nights.length > 0);
  $("#pastList").innerHTML = nights.map((n) => {
    const d = new Date(n.started).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    const top = n.played.slice().sort((a, b) => (b.fire || 0) - (a.fire || 0))[0], ts = top && top.fire && BYKEY[top.k];
    const dj = djBoard(n.played, (p) => p.fire || 0)[0], djp = dj && dj.f && nameOf(n, dj.pid);
    return `<li style="display:block"><details><summary><b>${d}</b> <span class="mut small">· ${n.played.length} song${n.played.length === 1 ? "" : "s"}${ts ? ` · 🔥 ${esc(ts.t)}` : ""}${djp ? ` · 🎧 ${esc(djp.name)}` : ""}</span></summary>
     <ol class="small" style="margin:6px 0 0;padding-left:1.4em">${n.played.map((p) => { const s = BYKEY[p.k], who = p.pid && nameOf(n, p.pid); return `<li style="display:list-item;border:0;padding:2px 0">${esc(s ? s.t : p.k)}${s ? ` <span class="mut">– ${esc(s.a)}</span>` : ""}${who ? ` <span class="mut">(${esc(who.em)} ${esc(who.name)})</span>` : ""}${p.fire ? ` 🔥${p.fire}` : ""}</li>`; }).join("")}</ol>
     <button class="sm ghost" data-act="delNight" data-id="${n.id}" style="margin-top:6px">Delete this night</button></details></li>`;
  }).join("");
  const tally = {}, cur = N();
  const all = S.archive.map((n) => n.played.map((p) => ({ ...p, f: p.fire || 0 }))).concat([cur.played.map((p) => ({ ...p, f: fireTotal(p.id) }))]).flat();
  for (const p of all) { const t = tally[p.k] || (tally[p.k] = { k: p.k, n: 0, f: 0 }); t.n++; t.f += p.f; }
  const top = Object.values(tally).filter((t) => BYKEY[t.k]).sort((a, b) => b.f - a.f || b.n - a.n).slice(0, 10);
  $("#topEmpty").classList.toggle("hidden", top.length > 0);
  $("#topList").innerHTML = top.map((t, i) => { const s = BYKEY[t.k]; return `<li><span class="num">${i + 1}</span><div class="t"><b>${esc(s.t)}</b><span>${sub(s)}</span></div><span class="small mut">${t.n}× ${t.f ? "· 🔥" + t.f : ""}</span></li>`; }).join("");
  // DJs across nights, matched by name
  const djs = {};
  const people = (n) => (n.players || []).concat(S.crew);
  S.archive.concat([cur]).forEach((n) => n.played.forEach((p) => { if (!p.pid) return; const who = people(n).find((x) => x.id === p.pid); if (!who) return; const key = who.name.toLowerCase(); const d = djs[key] || (djs[key] = { name: who.name, em: who.em, color: who.color, f: 0, n: 0 }); d.n++; d.f += n === cur ? fireTotal(p.id) : p.fire || 0; }));
  const djl = Object.values(djs).sort((a, b) => b.f - a.f || b.n - a.n).slice(0, 10);
  $("#djAllEmpty").classList.toggle("hidden", djl.length > 0);
  $("#djAll").innerHTML = djl.map((d, i) => `<li><span class="num">${i + 1}</span>${avHTML(d, "sm")}<div class="t"><b>${esc(d.name)}</b><span>${d.n} pick${d.n === 1 ? "" : "s"} played</span></div><b>🔥${d.f}</b></li>`).join("");
}
function renderSettings() {
  $("#ytKey").value = ytKey();
  $("#themeGrid").innerHTML = THEMES.map((t) => `<button data-theme-id="${t.id}" class="${t.id === S.theme ? "on" : ""}"><div class="sw" style="background:${t.sw}">${t.em}</div><div class="nm">${t.name}</div></button>`).join("");
  $("#optMotion").checked = S.motion; $("#optSfx").checked = S.sfx;
  const nv = Object.keys(S.vids).length;
  $("#vidStats").textContent = `${nv} song${nv === 1 ? " has" : "s have"} a saved video.${ytKey() ? ` Searches used today: ${useCount(0)} of about 100.` : ""}`;
}
function renderTV() { $("#tvCode").textContent = S.sync ? `Join from your phone: 📡 Link phones → code ${S.sync.code}` : ""; }
function curTab() { return ["spin", "crew", "songs", "hist", "set"].find((t) => !$("#tab-" + t).classList.contains("hidden")); }
function renderAll() {
  renderTurn(); renderNow(); renderQueue(); renderTonight(); drawWheelSoon(); renderTV();
  const t = curTab();
  if (t === "crew") renderCrew(); if (t === "songs") renderSongs(); if (t === "hist") renderHist(); if (t === "set") renderSettings();
}
// a re-render while someone types would eat their input, so wait until they leave the field
let renderPending = false;
function renderWhenFree() {
  const a = document.activeElement;
  if (a && a.matches("input:not([type=checkbox]), textarea, select") && !a.closest(".modal")) {
    if (renderPending) return; renderPending = true;
    a.addEventListener("blur", () => { renderPending = false; renderAll(); }, { once: true });
    renderTurn(); renderNow(); renderQueue(); renderTonight(); drawWheelSoon();
    return;
  }
  renderAll();
}

// ================= sheets =================
function modal(html) {
  const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div class="box">${html}</div>`;
  m.addEventListener("click", (e) => { if (e.target === m || e.target.closest("[data-close]")) m.remove(); });
  document.body.appendChild(m); return m;
}
function pickSetModal() {
  const m = modal(`<div class="row"><h2 class="grow" style="margin:0">House mix set</h2><button class="sm" data-close>Done</button></div>
   <div class="small mut" style="margin:6px 0 10px">The wheel uses this set when nobody has songs left on their list.</div>
   <div class="sets">${allSets().map((x) => { const n = setSongs(x.id, S.singOnly).length; return `<button data-set="${x.id}" class="${x.id === N().set ? "cur" : ""}" ${n ? "" : "disabled"}><span class="em">${x.em}</span><b>${esc(x.name)}</b><span class="small mut">${n} songs · ${esc(x.d)}</span></button>`; }).join("")}</div>`);
  m.addEventListener("click", (e) => { const b = e.target.closest("[data-set]"); if (!b) return; N().set = b.dataset.set; save(); renderAll(); m.remove(); });
}
function playerModal(p, onDone) {
  const editing = !!p;
  let em = p ? p.em : S.npEm || EMOJI[rnd(EMOJI.length)], col = p ? p.color : COLORS[crew().length % COLORS.length];
  const m = modal(`<h2>${editing ? "Edit " + esc(p.name) : "Who's this? 💃"}</h2>
    ${editing ? "" : `<div class="small mut" style="margin-bottom:8px">Add yourself so you can build your own list from this phone.</div>`}
    <div class="row"><span id="pmAv">${avHTML({ em, color: col }, "big")}</span><input type="text" id="pmName" maxlength="20" placeholder="Your name" value="${esc(p ? p.name : "")}" class="grow" autocomplete="off"></div>
    <div class="small mut" style="margin:10px 0 4px">Pick an emoji</div><div class="emgrid">${EMOJI.map((x) => `<button data-em="${x}" class="${x === em ? "on" : ""}">${x}</button>`).join("")}</div>
    <div class="small mut" style="margin:10px 0 4px">And a color</div><div class="colgrid">${COLORS.map((c) => `<button data-col="${c}" style="--c:${c}" class="${c === col ? "on" : ""}"></button>`).join("")}</div>
    <div class="row" style="margin-top:14px"><button class="pri" data-pm="ok">${editing ? "Save" : "Let's dance"}</button><button data-close class="ghost">Cancel</button></div>`);
  const redraw = () => { m.querySelector("#pmAv").innerHTML = avHTML({ em, color: col }, "big"); m.querySelectorAll("[data-em]").forEach((b) => b.classList.toggle("on", b.dataset.em === em)); m.querySelectorAll("[data-col]").forEach((b) => b.classList.toggle("on", b.dataset.col === col)); };
  m.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.em) { em = b.dataset.em; redraw(); }
    if (b.dataset.col) { col = b.dataset.col; redraw(); }
    if (b.dataset.pm === "ok") {
      const name = m.querySelector("#pmName").value.trim(); if (!name) { toast("Add a name"); return; }
      if (editing) { p.name = name.slice(0, 20); p.em = em; p.color = col; save(); } else addPlayer(name, em, col);
      m.remove(); renderAll(); onDone && onDone();
    }
  });
  setTimeout(() => m.querySelector("#pmName").focus(), 50);
}
function videoModal(k) {
  const s = BYKEY[k]; if (!s) return; const v = vidOf(k);
  const m = modal(`<h2>🔗 Video for “${esc(s.t)}”</h2>
   <div class="small mut">${sub(s)}${v ? ` · saved video: <a href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener">youtu.be/${esc(v.id)}</a>` : " · no video saved yet"}</div>
   <input type="text" id="mLink" placeholder="Paste a YouTube link" style="margin-top:10px">
   <div class="row" style="margin-top:8px">
     <button class="pri" data-m="save">Save</button>
     <button data-act="findYT" data-k="${esc(k)}">🔎 Find on YouTube</button>
     ${ytKey() ? '<button data-m="search">Search with my key</button>' : ""}
     ${v ? '<button data-m="clear" class="ghost">Remove link</button>' : ""}
     <button data-close class="ghost">Cancel</button>
   </div><div class="small mut" id="mMsg" style="margin-top:6px"></div>`);
  m.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-m]"); if (!b) return;
    if (b.dataset.m === "save") { const id = parseYT(m.querySelector("#mLink").value); if (!id) { m.querySelector("#mMsg").textContent = "That doesn't look like a YouTube link."; return; } S.vids[k] = { id, alts: [], src: "paste" }; save(); m.remove(); toast("Saved"); afterVidChange(k); }
    if (b.dataset.m === "clear") { delete S.vids[k]; save(); m.remove(); afterVidChange(k); }
    if (b.dataset.m === "search") { m.querySelector("#mMsg").textContent = "Searching…"; try { const r = await findVideo(s); m.remove(); toast(r ? "Found a video" : "No video found that can play here"); afterVidChange(k); } catch (err) { m.querySelector("#mMsg").textContent = err.message; } }
  });
}
function afterVidChange(k) { const now = N().now; if (now && now.k === k && S.screen) { const v = vidOf(k); if (v) playId(v.id); else showNoVid("none"); } if (curTab() === "songs") renderSongs(); }
function moreModal(k) {
  const s = BYKEY[k]; if (!s) return;
  const m = modal(`<h2>${esc(s.t)}</h2><div class="small mut" style="margin-bottom:10px">${sub(s)}</div>
   <div class="row" style="flex-direction:column;align-items:stretch">
    <button data-m="next">⏭ Play next (skips the wheel)</button>
    <button data-m="fav">${S.favs[k] ? "☆ Unstar" : "⭐ Star as a favorite"}</button>
    <button data-m="vid">🔗 Set the YouTube video</button>
    ${S.mySets.map((x) => `<button data-m="toset" data-id="${x.id}">${x.keys.includes(k) ? "✓ In" : "🗂 Add to"} ${esc(x.em || "🗂")} ${esc(x.name)}</button>`).join("")}
    ${s.mine ? '<button data-m="del">🗑 Delete this song</button>' : ""}
    <button data-close class="ghost">Close</button></div>`);
  m.addEventListener("click", (e) => {
    const b = e.target.closest("[data-m]"); if (!b) return;
    const a = b.dataset.m;
    if (a === "next") { N().queue.push({ k, pid: "" }); save(); renderQueue(); m.remove(); toast("⏭ Up next: " + s.t); }
    if (a === "fav") { if (S.favs[k]) delete S.favs[k]; else S.favs[k] = 1; save(); m.remove(); renderSongs(); }
    if (a === "vid") { m.remove(); videoModal(k); }
    if (a === "toset") { const st = S.mySets.find((x) => x.id === b.dataset.id); if (!st) return; const i = st.keys.indexOf(k); if (i >= 0) st.keys.splice(i, 1); else st.keys.push(k); save(); m.remove(); toast(i >= 0 ? "Removed from " + st.name : "Added to " + st.name); renderSongs(); }
    if (a === "del") { S.mine = S.mine.filter((x) => songKey(x.t, x.a) !== k); save(); buildSongs(); m.remove(); renderAll(); }
  });
}
function endNightModal() {
  const n = N();
  const m = modal(`<h2>🏁 End the night?</h2><p class="mut">Saves tonight's ${n.played.length} song${n.played.length === 1 ? "" : "s"} to History and starts a new night${S.sync ? " on every linked phone" : ""}.</p>
    <div class="row" style="flex-direction:column;align-items:stretch">
      <button class="pri" data-keep="all">Same crew, same lists</button>
      <button data-keep="crew">Same crew, fresh lists</button>
      <button data-keep="none">New crew</button>
      <button data-close class="ghost">Not yet</button></div>`);
  m.addEventListener("click", (e) => { const b = e.target.closest("[data-keep]"); if (!b) return; m.remove(); endNight(b.dataset.keep); });
}
function archiveNight(n) {
  if (!n.played.length || S.archive.some((x) => x.id === n.id)) return;
  const ids = new Set(n.played.map((p) => p.pid).filter(Boolean));
  S.archive.push({ id: n.id, started: n.started, played: n.played.map((p) => ({ id: p.id, k: p.k, pid: p.pid, at: p.at, fire: fireTotal(p.id) })), players: S.crew.filter((p) => ids.has(p.id)).map(({ id, name, em, color }) => ({ id, name, em, color })) });
}
function applyKeep(keep) {
  // each phone clears the people it owns; other phones' people follow their own phone
  if (keep === "crew") mine().forEach((p) => (p.songs = []));
  if (keep === "none") S.crew = [];
}
function endNight(keep) {
  const old = N(); archiveNight(old);
  applyKeep(keep);
  S.night = newNight(old); S.night.keep = keep; if (keep === "none") S.night.order = [];
  S.fires = {}; S.peerFires = {}; stopVideo(); lastNowId = null; save(); renderAll(); toast("Night saved 🌙");
}

// ================= Live sync =================
// Phones share the night through a free public MQTT relay. The room code picks the relay (its last digit) and is the
// encryption key: every message is AES-GCM encrypted with it on a hashed topic, so the relay only sees noise.
//   <topic>/state        the shared night (turns, spins, what's playing, Up next). Highest version wins.
//   <topic>/dev/<id>     one per phone: the people it owns and their lists, its 🔥 taps, its video links and added
//                        songs, and whether it plays the videos. Each phone only writes its own, so nothing collides.
//   <topic>/here/<id>    presence.
const SYNC_RELAYS = ["wss://broker.hivemq.com:8884/mqtt", "wss://broker.emqx.io:8084/mqtt", "wss://test.mosquitto.org:8081/mqtt"];
const MQTT_SRC = "https://unpkg.com/mqtt@5.10.1/dist/mqtt.min.js";
const CODE_ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const Sync = { client: null, key: null, topic: null, v: 0, last: "", devLast: "", applying: false, peers: new Set(), status: "off", timer: null, joining: false };
const Peers = {}; // deviceId -> { screen }
const normCode = (t) => { const c = String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); return /^[A-Z2-9]{6}[1-3]$/.test(c) ? c : null; };
const relayFor = (code) => devSetting("pd.syncRelay") || devSetting("ff.syncRelay") || SYNC_RELAYS[+code.slice(-1) - 1];
const stateSnap = () => JSON.stringify(N());
function devSnap() {
  const songsUsed = new Set(mine().flatMap((p) => p.songs));
  return JSON.stringify({ players: S.crew.filter((p) => p.dev === me()), fires: S.fires, vids: S.vids, mine: S.mine.filter((m) => songsUsed.has(songKey(m.t, m.a)) || !m.from), screen: S.screen, night: N().id });
}
function loadMqtt() {
  if (window.mqtt) return Promise.resolve(window.mqtt);
  return new Promise((res, rej) => {
    const sc = document.createElement("script"); sc.src = devSetting("ff.mqttSrc") || devSetting("pd.mqttSrc") || MQTT_SRC;
    sc.onload = () => (window.mqtt ? res(window.mqtt) : rej(new Error("mqtt"))); sc.onerror = () => { sc.remove(); rej(new Error("offline")); };
    document.head.appendChild(sc);
  });
}
async function syncKeys(code) {
  const enc = new TextEncoder(), h = async (t) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(t)));
  const key = await crypto.subtle.importKey("raw", await h("floor-fillers key " + code), "AES-GCM", false, ["encrypt", "decrypt"]);
  const topic = "floorfillers/v1/" + [...(await h("floor-fillers room " + code))].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
  return { key, topic };
}
async function seal(obj) {
  let raw = new TextEncoder().encode(JSON.stringify(obj)), kind = 106;
  if (window.CompressionStream) { raw = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); kind = 122; }
  const plain = new Uint8Array(raw.length + 1); plain[0] = kind; plain.set(raw, 1);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, Sync.key, plain));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out;
}
async function unseal(buf) {
  const b = new Uint8Array(buf);
  let plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, Sync.key, b.slice(12)));
  const kind = plain[0]; plain = plain.slice(1);
  if (kind === 122) plain = new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return JSON.parse(new TextDecoder().decode(plain));
}
function syncDisconnect() {
  const c = Sync.client; Sync.client = null; Sync.peers = new Set(); Sync.status = "off";
  if (c) { try { if (c.connected) c.publish(`${Sync.topic}/here/${me()}`, new Uint8Array(0), { retain: true }); c.end(false); } catch { /* gone */ } }
}
async function syncConnect(code, timeout = 9000) {
  const mq = await loadMqtt(), { key, topic } = await syncKeys(code);
  syncDisconnect();
  Object.assign(Sync, { key, topic, peers: new Set([me()]), status: "connecting" }); syncUI();
  return new Promise((res, rej) => {
    const here = `${topic}/here/${me()}`;
    const client = mq.connect(relayFor(code), { clientId: `ff_${me().slice(0, 12)}_${uid()}`, clean: true, reconnectPeriod: 3000, connectTimeout: timeout, keepalive: 30, will: { topic: here, payload: new Uint8Array(0), retain: true, qos: 0 } });
    Sync.client = client; let first = true;
    const t = setTimeout(() => { if (first) { first = false; try { client.end(true); } catch { /* */ } if (Sync.client === client) Sync.client = null; rej(new Error("timeout")); } }, timeout);
    client.on("connect", () => {
      if (Sync.client !== client) return;
      client.subscribe([`${topic}/state`, `${topic}/here/+`, `${topic}/dev/+`], { qos: 1 });
      client.publish(here, "1", { retain: true });
      Sync.status = "on"; Sync.devLast = ""; syncUI();
      setTimeout(devPush, 1200);
      if (first) { first = false; clearTimeout(t); res(); } else setTimeout(syncPush, 1500);
    });
    client.on("message", (tp, msg) => { if (Sync.client === client) onSyncMessage(tp, msg); });
    client.on("offline", () => { if (Sync.client === client) { Sync.status = "reconnecting"; syncUI(); } });
    client.on("error", () => { /* mqtt.js keeps retrying */ });
  });
}
async function onSyncMessage(tp, msg) {
  if (tp.includes("/here/")) {
    const id = tp.split("/here/")[1];
    if (msg.length) Sync.peers.add(id); else Sync.peers.delete(id);
    Sync.peers.add(me()); syncUI(); if (curTab() === "crew") renderCrew(); return;
  }
  if (!msg.length) return;
  let obj; try { obj = await unseal(msg); } catch { return; } // not ours, or another code
  if (!obj) return;
  if (tp.includes("/dev/")) { const from = tp.split("/dev/")[1]; if (from !== me()) applyDev(from, obj); return; }
  if (!obj.night) return;
  if (obj.from === me()) { Sync.v = Math.max(Sync.v, obj.v); return; }
  if (obj.v < Sync.v || (obj.v === Sync.v && obj.from < me())) return;
  applyRemote(obj);
}
function applyDev(from, d) {
  Peers[from] = { screen: !!d.screen };
  // their people replace whatever this phone had for them
  if (Array.isArray(d.players)) {
    S.crew = S.crew.filter((p) => p.dev !== from).concat(d.players.filter((p) => p && p.id && p.dev === from).map((p) => ({ id: p.id, name: String(p.name || "?").slice(0, 20), em: p.em || "💃", color: p.color || "#ff2fb0", songs: Array.isArray(p.songs) ? p.songs.slice(0, 50) : [], dev: from, joined: p.joined || 0 })));
  }
  if (d.night === N().id && d.fires && typeof d.fires === "object") S.peerFires[from] = d.fires;
  let newVids = 0;
  if (d.vids && typeof d.vids === "object") for (const [k, v] of Object.entries(d.vids)) if (!S.vids[k] && v) { S.vids[k] = v; newVids++; }
  let newSongs = 0;
  if (Array.isArray(d.mine)) { const have = new Set(S.mine.map((m) => songKey(m.t, m.a))); for (const m of d.mine) if (m && m.t && m.a && !have.has(songKey(m.t, m.a)) && !BYKEY[songKey(m.t, m.a)]) { S.mine.push({ t: m.t, a: m.a, y: m.y, f: m.f, from }); newSongs++; } }
  if (newSongs) buildSongs();
  Sync.applying = true; try { localStorage.setItem(LS, JSON.stringify(S)); } catch { /* */ } Sync.applying = false;
  renderWhenFree();
  // a link pasted on another phone can unblock the song waiting here
  const now = N().now; if (newVids && now && S.screen && S.vids[now.k] && !curId) { lastNowId = null; afterNowChange(); }
}
function applyRemote(obj) {
  const old = N(), joining = Sync.joining;
  if (joining) { Sync.joining = false; if (old.id !== obj.night.id) archiveNight(old); }
  Sync.applying = true;
  S.night = obj.night;
  for (const k of Object.keys(newNight())) if (S.night[k] === undefined) S.night[k] = newNight()[k];
  Sync.v = obj.v; Sync.last = stateSnap();
  if (old.id !== S.night.id && !joining) {
    // another phone ended the night
    archiveNight(old); applyKeep(S.night.keep); S.fires = {}; S.peerFires = {};
    toast("Another phone ended the night. It's saved in History.");
    Sync.devLast = ""; setTimeout(devPush, 300);
  }
  try { localStorage.setItem(LS, JSON.stringify(S)); } catch { /* */ }
  Sync.applying = false;
  const n = N();
  if (n.spin && n.spin.id !== lastSpinId && n.spin.by !== me() && !joining && Math.abs(Date.now() - (n.spin.at || 0)) < 60000) runSpin(n.spin, false);
  else if (n.spin) lastSpinId = n.spin.id;
  if (S.screen && YTP && playerOk && n.now && lastNowId === n.now.id) { try { const st = YTP.getPlayerState(); if (n.paused && st === 1) YTP.pauseVideo(); if (!n.paused && st === 2) YTP.playVideo(); } catch { /* */ } }
  if (joining) { toast("Joined the party 🎉"); document.querySelectorAll(".modal").forEach((m) => m.remove()); if (!mine().length) setTimeout(() => playerModal(null, () => showTab("songs")), 300); }
  // the new song plays here once the wheel stops
  const go = () => { if (!W.spinning) afterNowChange(); else setTimeout(go, 400); };
  go();
  renderWhenFree();
}
function syncQueue() { if (!S.sync || Sync.applying) return; clearTimeout(Sync.timer); Sync.timer = setTimeout(syncPush, 200); }
async function syncPush() {
  if (!S.sync || !Sync.client || !Sync.client.connected) return;
  devPush();
  const snap = stateSnap(); if (snap === Sync.last) return;
  Sync.last = snap; Sync.v++;
  Sync.client.publish(`${Sync.topic}/state`, await seal({ v: Sync.v, from: me(), night: N() }), { retain: true, qos: 1 });
}
async function devPush() {
  if (!S.sync || !Sync.client || !Sync.client.connected) return;
  const snap = devSnap(); if (snap === Sync.devLast) return; Sync.devLast = snap;
  Sync.client.publish(`${Sync.topic}/dev/${me()}`, await seal(JSON.parse(snap)), { retain: true, qos: 1 });
}
async function syncStart() {
  const tries = relayFor("AAAAAA1") !== SYNC_RELAYS[0] ? [1] : [1, 2, 3];
  for (const relay of tries) {
    const code = Array.from({ length: 6 }, () => CODE_ABC[rnd(CODE_ABC.length)]).join("") + relay;
    try { Sync.v = 0; Sync.last = ""; Sync.joining = false; await syncConnect(code); S.sync = { code }; save(); await syncPush(); return code; } catch { /* next relay */ }
  }
  Sync.status = "off"; syncUI(); throw new Error("no relay");
}
async function syncJoin(raw) {
  const code = normCode(raw); if (!code) throw new Error("code");
  Sync.v = 0; Sync.last = stateSnap(); Sync.joining = true; // never push this phone's night over the shared one
  S.screen = false; // guests are remotes; the TV plays the videos
  await syncConnect(code);
  S.sync = { code }; save();
  setTimeout(() => { if (Sync.joining && S.sync && S.sync.code === code) { Sync.joining = false; toast("Connected, but no party was found for that code yet."); syncUI(); } }, 6000);
}
function syncLeave() { syncDisconnect(); S.sync = null; S.screen = true; save(); syncUI(); renderAll(); toast("This phone stopped linking. The night stays here."); }
function syncUI() {
  const b = $("#syncBtn"); const on = !!S.sync, n = Sync.peers.size;
  b.querySelector(".lbl").textContent = !on ? "Link phones" : Sync.status === "on" ? `${n} phone${n === 1 ? "" : "s"}` : "Reconnecting…";
  b.dataset.state = !on ? "off" : Sync.status !== "on" ? "wait" : n > 1 ? "linked" : "alone";
  renderTV();
  const sh = document.querySelector(".modal[data-kind=sync]"); if (sh && !sh.contains(document.activeElement)) renderSyncSheet(sh);
}
let QR_P = null;
function loadQr() { if (window.qrcode) return Promise.resolve(); if (QR_P) return QR_P; QR_P = new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"; sc.onload = res; sc.onerror = () => { QR_P = null; rej(); }; document.head.appendChild(sc); }); return QR_P; }
const inviteUrl = () => location.href.split("#")[0] + "#join=" + S.sync.code;
function renderSyncSheet(m) {
  const box = m.querySelector(".box");
  if (!S.sync) {
    box.innerHTML = `<div class="row"><h2 class="grow" style="margin:0">📡 Link phones</h2><button class="sm" data-close>Close</button></div>
      <p class="mut">Everyone joins from their own phone, adds themselves, and picks their own songs. Spins, turns and what's playing show up on every phone, and one phone (the TV) plays the videos.</p>
      <button class="pri wide" data-sy="start">🎉 Start a party</button>
      <div class="eyebrow" style="margin-top:14px">Or join one</div>
      <div class="row" style="margin-top:6px"><input type="text" id="syncCode" placeholder="Code, like K7M2QX1" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" class="grow"><button data-sy="join">Join</button></div>
      <div class="small mut" style="margin-top:10px">Updates travel through a free public relay, encrypted with the code, so only phones with the code can read them. Your YouTube key never leaves this phone.</div>`;
    return;
  }
  const n = Sync.peers.size, code = S.sync.code;
  box.innerHTML = `<div class="row"><h2 class="grow" style="margin:0">📡 Party code</h2><button class="sm" data-close>Close</button></div>
    <div class="code">${code.slice(0, 3)} ${code.slice(3)}</div>
    <div class="qr" id="qrBox"></div>
    <div class="mut center small">${Sync.status === "on" ? `Connected · ${n} phone${n === 1 ? "" : "s"} at the party` : Sync.status === "connecting" ? "Connecting…" : "Reconnecting… changes are saved here and sent when it's back."}</div>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="pri" data-sy="share">Send invite</button><button data-sy="copy">Copy code</button></div>
    <label class="chk" style="margin-top:14px;align-items:flex-start"><input type="checkbox" id="syScreen" ${S.screen ? "checked" : ""}><span><b>📺 This phone plays the videos</b><br><span class="small mut">Turn it on for the phone or browser hooked to the TV, and off on everyone else's.</span></span></label>
    <div class="row" style="margin-top:14px"><button class="ghost" data-sy="leave">Stop linking this phone</button></div>`;
  loadQr().then(() => { const q = qrcode(0, "M"); q.addData(inviteUrl()); q.make(); const el = m.querySelector("#qrBox"); if (el) el.innerHTML = q.createImgTag(5, 0); }).catch(() => { const el = m.querySelector("#qrBox"); if (el) el.remove(); });
}
function syncSheet() {
  const m = modal(""); m.dataset.kind = "sync"; renderSyncSheet(m);
  m.addEventListener("change", (e) => { if (e.target.id === "syScreen") { S.screen = e.target.checked; save(); lastNowId = null; afterNowChange(); toast(S.screen ? "📺 This phone plays the videos" : "This phone is a remote now"); } });
  m.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "syncCode") m.querySelector('[data-sy="join"]').click(); });
  m.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-sy]"); if (!b) return; const a = b.dataset.sy;
    if (a === "start") { b.disabled = true; b.textContent = "Connecting…"; try { await syncStart(); renderSyncSheet(m); toast("Party started. Send the code to everyone."); } catch { renderSyncSheet(m); toast("Couldn't reach a relay. Check the internet connection and try again."); } }
    if (a === "join") { const raw = m.querySelector("#syncCode").value; if (!normCode(raw)) { toast("The code is 7 letters and numbers, like K7M2QX1"); return; } b.disabled = true; b.textContent = "Joining…"; try { await syncJoin(raw); renderSyncSheet(m); } catch { Sync.joining = false; renderSyncSheet(m); toast("Couldn't connect. Check the code and the connection."); } }
    if (a === "share" || a === "copy") { const url = inviteUrl(); if (a === "share" && navigator.share) { try { await navigator.share({ title: "Join our dance night", text: `Join our Floor Fillers dance night and add your songs. Code ${S.sync.code}`, url }); } catch { /* cancelled */ } return; } try { await navigator.clipboard.writeText(a === "copy" ? S.sync.code : url); toast(a === "copy" ? "Code copied" : "Invite link copied"); } catch { toast("The code is " + S.sync.code); } }
    if (a === "leave") { syncLeave(); renderSyncSheet(m); }
  });
}
function syncResume() {
  if (!S.sync || Sync.client) return;
  Sync.v = 0; Sync.last = "";
  syncConnect(S.sync.code).then(() => setTimeout(syncPush, 1500)).catch(() => { Sync.status = "reconnecting"; syncUI(); });
}
window.addEventListener("online", syncResume);
setInterval(() => { if (S.sync && !Sync.client) syncResume(); }, 20000);

// ================= actions =================
function showTab(t) {
  for (const id of ["spin", "crew", "songs", "hist", "set"]) $("#tab-" + id).classList.toggle("hidden", id !== t);
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  renderAll(); window.scrollTo(0, 0);
}
function fillList(p, setId) {
  const n = N(), room = n.perPerson - p.songs.length; if (room <= 0) { toast(`${p.name}'s list is full`); return 0; }
  const taken = new Set(crew().flatMap((x) => x.songs));
  let pool = setSongs(setId || "all", false).filter((s) => !taken.has(s.k));
  if (!pool.length) pool = setSongs(setId || "all", false).filter((s) => !p.songs.includes(s.k));
  const add = shuffle(pool).slice(0, room).map((s) => s.k);
  p.songs.push(...add); save(); return add.length;
}
document.addEventListener("click", async (e) => {
  const tab = e.target.closest("nav [data-tab]"); if (tab) { showTab(tab.dataset.tab); return; }
  const th = e.target.closest("[data-theme-id]"); if (th) { S.theme = th.dataset.themeId; save(); applyTheme(); renderSettings(); return; }
  const md = e.target.closest("[data-mode]"); if (md && md.closest("#modeChips")) { N().mode = md.dataset.mode; save(); renderTurn(); drawWheelSoon(); return; }
  const b = e.target.closest("[data-act]"); if (!b) return;
  const k = b.dataset.k, i = +b.dataset.i, id = b.dataset.id, a = b.dataset.act, n = N();
  switch (a) {
    case "spin": spin(); break;
    case "pickSet": pickSetModal(); break;
    case "next": next(); break;
    case "pause": n.paused = !n.paused; save(); renderPause(); if (S.screen && YTP && playerOk) { try { n.paused ? YTP.pauseVideo() : YTP.playVideo(); } catch { /* */ } } break;
    case "tapPlay": try { YTP.playVideo(); } catch { /* */ } b.classList.add("hidden"); break;
    case "tv": document.body.classList.toggle("tv"); if (document.body.classList.contains("tv")) { showTab("spin"); document.documentElement.requestFullscreen?.().catch(() => {}); wake(true); } else if (document.fullscreenElement) document.exitFullscreen?.(); drawWheelSoon(); break;
    case "syncSheet": syncSheet(); break;
    case "endNight": if (!n.played.length && !n.queue.length) { toast("Nothing played yet tonight"); break; } endNightModal(); break;
    case "fire": { if (!n.now) break; S.fires[n.now.id] = (S.fires[n.now.id] || 0) + 1; save(); $("#fireN").textContent = fireTotal(n.now.id); renderTonight(); b.animate?.([{ transform: "scale(1.5) rotate(-10deg)" }, { transform: "scale(1)" }], { duration: 300 }); blip(1200, 0.08, "triangle", 0.05); break; }
    case "setVideo": n.now && videoModal(n.now.k); break;
    case "openYT": { const s = n.now && BYKEY[n.now.k]; if (!s) break; const v = vidOf(s.k); stopVideo(); window.open(v ? "https://www.youtube.com/watch?v=" + v.id : ytSearchUrl(s), "_blank", "noopener"); break; }
    case "findYT": { const s = BYKEY[k]; if (s) { if (n.now && n.now.k === k) stopVideo(); window.open(ytSearchUrl(s), "_blank", "noopener"); } break; }
    case "queueAgain": if (n.now) { n.queue.push({ k: n.now.k, pid: "" }); save(); renderQueue(); toast("Added to Up next"); } break;
    case "pasteSave": { const vid = parseYT($("#pasteLink").value); if (!vid) { toast("That doesn't look like a YouTube link"); break; } S.vids[n.now.k] = { id: vid, alts: [], src: "paste" }; save(); playId(vid); break; }
    case "searchAgain": lastNowId = null; afterNowChange(); break;
    case "clearQueue": n.queue = []; save(); renderQueue(); break;
    case "qPlay": { const q = n.queue.splice(i, 1)[0]; save(); renderQueue(); if (q) setNow(q.k, q.pid); break; }
    case "qUp": { const q = n.queue; [q[i - 1], q[i]] = [q[i], q[i - 1]]; save(); renderQueue(); break; }
    case "qDel": n.queue.splice(i, 1); save(); renderQueue(); break;
    case "makeSpinner": { const o = order(); n.turn = o.indexOf(id); save(); renderTurn(); drawWheelSoon(); break; }
    case "play": showTab("spin"); setNow(k, ""); break;
    case "toggleList": {
      const p = pById(S.target); if (!p || p.dev !== me()) break;
      const at = p.songs.indexOf(k);
      if (at >= 0) p.songs.splice(at, 1);
      else { if (p.songs.length >= n.perPerson) { toast(`${p.name}'s list is full (${n.perPerson}). Take one off, or raise the limit in 👯 Crew.`); break; } p.songs.push(k); }
      save(); b.classList.toggle("in-list", at < 0); b.textContent = at < 0 ? "✓" : "＋"; $("#targetCount").textContent = `${p.songs.length}/${n.perPerson}`;
      if (at < 0 && p.songs.length === n.perPerson) toast(`🎉 ${p.name}'s list is full!`);
      break;
    }
    case "fillList": { const p = pById(S.target); if (!p) { toast("Add yourself in 👯 Crew first"); break; } const got = fillList(p, $("#fSet").value); if (got) toast(`🎲 Added ${got} song${got === 1 ? "" : "s"} to ${p.name}'s list`); renderSongs(); break; }
    case "fillFor": { const p = pById(id); if (p) { const got = fillList(p, n.set); if (got) toast(`🎲 Added ${got} from ${getSet(n.set).name}`); renderCrew(); } break; }
    case "clearList": { const p = pById(id); if (p && confirm(`Clear ${p.name}'s list?`)) { p.songs = []; save(); renderCrew(); } break; }
    case "rmSong": { const p = pById(id); if (p) { const at = p.songs.indexOf(k); if (at >= 0) p.songs.splice(at, 1); save(); renderCrew(); } break; }
    case "addTo": S.target = id; showTab("songs"); break;
    case "goCrew": showTab("crew"); break;
    case "editPlayer": { const p = pById(id); if (p) playerModal(p); break; }
    case "rmPlayer": { const p = pById(id); if (!p || !confirm(p.dev === me() ? `Remove ${p.name} and their list?` : `Take ${p.name} out of tonight's turns?`)) break;
      if (p.dev === me()) S.crew = S.crew.filter((x) => x !== p); else if (!n.out.includes(p.id)) n.out.push(p.id);
      save(); renderAll(); break; }
    case "perUp": n.perPerson = Math.min(30, n.perPerson + 1); save(); renderCrew(); break;
    case "perDown": n.perPerson = Math.max(1, n.perPerson - 1); save(); renderCrew(); break;
    case "shuffleOrder": n.order = shuffle(order()); n.turn = 0; save(); renderAll(); toast("🔀 Turns shuffled"); break;
    case "cycleAv": S.npEm = EMOJI[(EMOJI.indexOf(S.npEm || "💃") + 1) % EMOJI.length]; b.textContent = S.npEm; break;
    case "addPlayer": { const name = $("#npName").value.trim(); if (!name) { toast("Add a name"); $("#npName").focus(); break; } addPlayer(name, S.npEm || "💃", COLORS[crew().length % COLORS.length]); $("#npName").value = ""; S.npEm = EMOJI[rnd(EMOJI.length)]; save(); renderAll(); toast(`${name} joined the crew 🎉`); break; }
    case "more1": moreModal(k); break;
    case "more": shown += 300; renderSongs(); break;
    case "addSong": {
      const t = $("#nsT").value.trim(), ar = $("#nsA").value.trim(), y = parseInt($("#nsY").value) || 0;
      if (!t || !ar) { toast("Add a title and an artist"); break; }
      const kk = songKey(t, ar); if (BYKEY[kk]) { toast("That song's already in the list"); break; }
      const f = [...document.querySelectorAll("#nsTags input:checked")].map((x) => x.value).join(" ");
      S.mine.push({ t, a: ar, y, f });
      const vid = parseYT($("#nsL").value); if (vid) S.vids[kk] = { id: vid, alts: [], src: "paste" };
      save(); buildSongs(); ["#nsT", "#nsA", "#nsY", "#nsL"].forEach((s) => ($(s).value = "")); renderSongs(); toast("Added " + t); break;
    }
    case "addSet": { const name = $("#nsetName").value.trim(); if (!name) { toast("Give the set a name"); break; } S.mySets.push({ id: "my" + Date.now().toString(36), name, em: $("#nsetEm").value.trim() || "🗂", keys: [] }); save(); $("#nsetName").value = ""; $("#nsetEm").value = ""; renderSongs(); toast("Set created. Add songs with ⋯"); break; }
    case "delSet": { const st = S.mySets.find((x) => x.id === id); if (!st || !confirm(`Delete the set “${st.name}”? The songs stay in the list.`)) break; S.mySets = S.mySets.filter((x) => x !== st); if (n.set === st.id) n.set = "sing"; save(); renderSongs(); break; }
    case "useSet": n.set = id; save(); showTab("spin"); toast("House mix: " + getSet(id).name); break;
    case "delNight": if (confirm("Delete this night from History?")) { S.archive = S.archive.filter((x) => x.id !== id); save(); renderHist(); } break;
    case "saveKey": { const v = $("#ytKey").value.trim(); if (v) localStorage.setItem("ff.ytKey", v); else localStorage.removeItem("ff.ytKey"); $("#keyMsg").textContent = v ? "Saved on this device" : "Key removed"; renderSettings(); break; }
    case "testKey": { const v = $("#ytKey").value.trim(); if (!v) { $("#keyMsg").textContent = "Paste a key first"; break; } localStorage.setItem("ff.ytKey", v); $("#keyMsg").textContent = "Testing…";
      try { const ids = await ytSearch(BYKEY[songKey("Mr. Brightside", "The Killers")] || ALL[0]); $("#keyMsg").textContent = ids && ids.length ? "✅ It works" : "Worked, but found nothing"; } catch (err) { $("#keyMsg").textContent = "❌ " + err.message; } renderSettings(); break; }
    case "prefetch": prefetch(); break;
    case "export": exportBackup(); break;
    case "import": $("#importFile").click(); break;
  }
});
let prefetching = false;
async function prefetch() {
  if (prefetching) return;
  if (!ytKey()) { $("#prefetchMsg").textContent = "Add an API key first."; return; }
  const keys = new Set(crew().flatMap((p) => p.songs)); if (!keys.size) setSongs(N().set, S.singOnly).forEach((s) => keys.add(s.k));
  const todo = [...keys].map((k) => BYKEY[k]).filter((s) => s && !vidOf(s.k));
  if (!todo.length) { $("#prefetchMsg").textContent = "Every song already has a video."; return; }
  const room = Math.max(0, 100 - useCount(0));
  if (!room) { $("#prefetchMsg").textContent = "Today's free searches are used up. Try tomorrow."; return; }
  const cnt = Math.min(todo.length, room);
  if (!confirm(`Find videos for ${cnt} song${cnt === 1 ? "" : "s"}? That uses ${cnt} of today's ~100 free searches.`)) return;
  prefetching = true; let got = 0;
  for (const s of todo.slice(0, room)) {
    $("#prefetchMsg").textContent = `Searching ${got + 1} of ${cnt}…`;
    try { if (await findVideo(s)) got++; } catch (err) { $("#prefetchMsg").textContent = "Stopped: " + err.message; prefetching = false; renderSettings(); return; }
  }
  prefetching = false; $("#prefetchMsg").textContent = `Found ${got} video${got === 1 ? "" : "s"}.`; renderSettings();
}
function exportBackup() {
  const data = { app: "floor-fillers", v: 2, at: new Date().toISOString(), vids: S.vids, mine: S.mine, favs: S.favs, mySets: S.mySets, archive: S.archive };
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  a.download = "floor-fillers-backup-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$("#importFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (d.app !== "floor-fillers") throw new Error("x");
    Object.assign(S.vids, d.vids || {}); Object.assign(S.favs, d.favs || {});
    const mk = new Set(S.mine.map((m) => songKey(m.t, m.a))); for (const m of d.mine || []) if (!mk.has(songKey(m.t, m.a))) S.mine.push(m);
    const ms = new Set(S.mySets.map((x) => x.id)); for (const x of d.mySets || []) if (!ms.has(x.id)) S.mySets.push(x);
    const an = new Set(S.archive.map((x) => x.id)); for (const x of d.archive || []) if (!an.has(x.id)) S.archive.push({ ...x, played: (x.played || []).map((p) => ({ id: p.id || uid(), k: p.k, pid: p.pid || "", at: p.at, fire: p.fire || 0 })), players: x.players || [] });
    S.archive.sort((a, b) => a.started - b.started);
    save(); buildSongs(); renderAll(); toast("Backup restored");
  } catch { toast("That isn't a Floor Fillers backup"); }
  e.target.value = "";
});
$("#optSing").addEventListener("change", (e) => { S.singOnly = e.target.checked; save(); drawWheelSoon(); });
$("#optAuto").addEventListener("change", (e) => { S.auto = e.target.checked; save(); });
$("#optMotion").addEventListener("change", (e) => { S.motion = e.target.checked; save(); applyTheme(); });
$("#optSfx").addEventListener("change", (e) => { S.sfx = e.target.checked; save(); });
$("#target").addEventListener("change", (e) => { S.target = e.target.value || null; save(); renderSongs(); });
let qT; $("#q").addEventListener("input", () => { clearTimeout(qT); qT = setTimeout(() => { shown = 150; renderSongs(); }, 120); });
["#fSet", "#fSing", "#fFav"].forEach((s) => $(s).addEventListener("change", () => { shown = 150; renderSongs(); }));
$("#npName").addEventListener("keydown", (e) => { if (e.key === "Enter") document.querySelector('[data-act="addPlayer"]').click(); });
document.addEventListener("keydown", (e) => { if (e.target.matches("input,textarea,select")) return; if (e.key === "Escape" && document.body.classList.contains("tv")) { document.body.classList.remove("tv"); drawWheelSoon(); } if (e.key === " " && curTab() === "spin") { e.preventDefault(); spin(); } });
function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
  document.body.classList.toggle("still", !S.motion);
  document.querySelector('meta[name="theme-color"]').content = cssVar("--bg") || "#12051f";
  themeCols(); drawWheelSoon();
}

// ================= start =================
buildSongs(); buildFloor(); applyTheme(); renderAll(); sparkleLoop();
lastNowId = N().now ? N().now.id : null; // a reload mid-song shows it again without blasting it
if (N().now && S.screen) { const v = vidOf(N().now.k); if (v) { $("#playerBox").classList.add("hidden"); $("#novid").classList.remove("hidden"); $("#novid").innerHTML = '<button class="pri" data-act="searchAgain">▶ Resume this song</button>'; } else showNoVid("none"); }
if (S.sync) syncResume();
// invite links: #join=CODE
(function () {
  const m = /join=([A-Za-z0-9]+)/.exec(location.hash); if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  const code = normCode(m[1]); if (!code) return;
  if (S.sync && S.sync.code === code) return;
  syncJoin(code).then(() => toast("Joining the party…")).catch(() => toast("Couldn't join. Check the connection and try the link again."));
})();
document.fonts && document.fonts.ready.then(() => drawWheelSoon());
