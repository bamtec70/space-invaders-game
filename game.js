/* Space Invaders arcade remake. Hand-drawn sprites, synthesized sound, no ROM data.
   Rules and timings follow public reverse-engineering notes; see NOTES.md for sources. */
(function () {
"use strict";
const W = 224, H = 256, HZ = 60;
const view = document.getElementById("game");
const vctx = view.getContext("2d");
const off = document.createElement("canvas"); off.width = W; off.height = H;
const ctx = off.getContext("2d");
const Q = new URLSearchParams(location.search);

/* ---------- hand-drawn sprites ---------- */
function spr(rows, ox, w) {
  w = w || rows[0].length + (ox || 0); ox = ox || 0;
  const h = rows.length, px = [];
  let minc = 99, maxc = -1;
  for (let y = 0; y < h; y++) {
    const line = new Array(w).fill(0);
    for (let x = 0; x < rows[y].length; x++) if (rows[y][x] === "#") { line[x + ox] = 1; minc = Math.min(minc, x + ox); maxc = Math.max(maxc, x + ox); }
    px.push(line);
  }
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.fillStyle = "#fff";
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y][x]) g.fillRect(x, y, 1, 1);
  return { w, h, px, minc, maxc, c };
}
const OCTO = [spr([
  "....####....", ".##########.", "############", "###..##..###", "############", "...##..##...", "..##.##.##..", "##........##"], 2, 16),
spr([
  "....####....", ".##########.", "############", "###..##..###", "############", "..###..###..", ".##..##..##.", "..##....##.."], 2, 16)];
const CRAB = [spr([
  "..#.....#..", "...#...#...", "..#######..", ".##.###.##.", "###########", "#.#######.#", "#.#.....#.#", "...##.##..."], 2, 16),
spr([
  "..#.....#..", "#..#...#..#", "#.#######.#", "###.###.###", "###########", ".#########.", "..#.....#..", ".#.......#."], 2, 16)];
const SQUID = [spr([
  "...##...", "..####..", ".######.", "##.##.##", "########", "..#..#..", ".#.##.#.", "#.#..#.#"], 4, 16),
spr([
  "...##...", "..####..", ".######.", "##.##.##", "########", ".#.##.#.", "#......#", ".#....#."], 4, 16)];
const ALIEN_EXP = spr([
  "....#...#....", ".#...#.#...#.", "..#.......#..", "...#.....#...", "##.........##", "...#.....#...", "..#..#.#..#..", ".#..#...#..#."], 1, 16);
const PLAYER = spr([
  "......#......", ".....###.....", ".....###.....", ".###########.", "#############", "#############", "#############", "#############"], 2, 16);
const PLAYER_EXP = [spr([
  "....#....#......", "..#...#......#..", "......##..#.....", "...#.####...#...", ".#..######......", "...########.#...", "..##########....", ".############..."]),
spr([
  "..#.........#...", "......#..#......", "...#..........#.", "......#.##......", "..#..#####..#...", "....########....", "#..##########...", "..#############."])];
const SAUCER = spr([
  ".....######.....", "...##########...", "..############..", ".##.##.##.##.##.", "################", "..###..##..###..", "...#........#...", "................"], 4, 24);
const SAUCER_EXP = spr([
  "..#....#.....#...#..#...", "#...#......#.....#....#.", "...#..#.##.#..#.#..#....", ".#...######.#######...#.", "...#..##.###.##..##.#...", "#....#.###..####.#....#.", "..#.#..#...#...#..#.#...", ".#...#....#.....#....#.."], 0, 24);
const PSHOT_EXP = spr(["#...#..#", "..#...#.", ".######.", "########", ".######.", "..#..#..", ".#...#.#", "#..#...."]);
const ASHOT_EXP = spr([".#..#.", "#.##..", ".####.", "######", ".####.", "#.##.#", "..#...", ".#..#."]);
const SHOTS = {
  rolling: [
    [".#.", ".#.", ".##", ".#.", ".#.", ".#.", ".#.", ".#."],
    [".#.", ".#.", ".#.", ".#.", ".##", ".#.", ".#.", ".#."],
    [".#.", ".#.", ".#.", ".#.", ".#.", "##.", ".#.", ".#."],
    [".#.", "##.", ".#.", ".#.", ".#.", ".#.", ".#.", ".#."]],
  plunger: [
    ["###", ".#.", ".#.", ".#.", ".#.", ".#.", ".#.", ".#."],
    [".#.", ".#.", "###", ".#.", ".#.", ".#.", ".#.", ".#."],
    [".#.", ".#.", ".#.", ".#.", "###", ".#.", ".#.", ".#."],
    [".#.", ".#.", ".#.", ".#.", ".#.", ".#.", "###", ".#."]],
  squiggly: [
    [".#.", "#..", ".#.", "..#", ".#.", "#..", ".#.", "..#"],
    ["#..", ".#.", "..#", ".#.", "#..", ".#.", "..#", ".#."],
    [".#.", "..#", ".#.", "#..", ".#.", "..#", ".#.", "#.."],
    ["..#", ".#.", "#..", ".#.", "..#", ".#.", "#..", ".#."]]
};
for (const k in SHOTS) SHOTS[k] = SHOTS[k].map(r => spr(r));
const SHIELD_ROWS = [
  "....##############....", "...################...", "..##################..", ".####################.",
  "######################", "######################", "######################", "######################",
  "######################", "######################", "######################", "######################",
  "#######........#######", "######..........######", "#####............#####", "#####............#####"];
function alienSprite(row, f) { return row >= 4 ? SQUID[f] : row >= 2 ? CRAB[f] : OCTO[f]; }
const ALIEN_POINTS = [10, 10, 20, 20, 30];

/* ---------- font ---------- */
const FONT = window.SIFONT || {};
const glyphs = {};
function glyph(ch) {
  if (glyphs[ch]) return glyphs[ch];
  const flip = ch === "\u028E"; // upside-down Y for the attract gag
  const rows = FONT[flip ? "Y" : ch] || FONT[" "];
  const c = document.createElement("canvas"); c.width = 8; c.height = 8;
  const g = c.getContext("2d"); g.fillStyle = "#fff";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (rows[y] & (0x80 >> x)) g.fillRect(x, flip ? 7 - y : y, 1, 1);
  glyphs[ch] = c; return c;
}
function text(s, x, y) { for (let i = 0; i < s.length; i++) if (s[i] !== " ") ctx.drawImage(glyph(s[i]), x + i * 8, y); }

/* ---------- erodible background: shields and the bottom line ---------- */
const bg = new Uint8Array(W * H);
const bgCanvas = document.createElement("canvas"); bgCanvas.width = W; bgCanvas.height = H;
const bgCtx = bgCanvas.getContext("2d");
const bgImg = bgCtx.createImageData(W, H);
let bgDirty = true;
function bgClear() { bg.fill(0); bgDirty = true; }
function bgAt(x, y) { return x >= 0 && x < W && y >= 0 && y < H ? bg[y * W + x] : 0; }
function bgOff(x, y) { if (x >= 0 && x < W && y >= 0 && y < H && bg[y * W + x]) { bg[y * W + x] = 0; bgDirty = true; return 1; } return 0; }
function drawShields() {
  for (let s = 0; s < 4; s++) {
    const sx = 32 + s * 45;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 22; x++) if (SHIELD_ROWS[y][x] === "#") bg[(192 + y) * W + sx + x] = 1;
  }
  bgDirty = true;
}
function drawBottomLine() { for (let x = 0; x < W; x++) bg[239 * W + x] = 1; bgDirty = true; }
function eraseMask(sp, x, y) { let n = 0; for (let r = 0; r < sp.h; r++) for (let c = 0; c < sp.w; c++) if (sp.px[r][c]) n += bgOff(x + c, y + r); return n; }
function eraseRect(x, y, w, h) { let n = 0; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) n += bgOff(x + c, y + r); return n; }
function maskHitsBg(sp, x, y) { for (let r = 0; r < sp.h; r++) for (let c = 0; c < sp.w; c++) if (sp.px[r][c] && bgAt(x + c, y + r)) return true; return false; }
function bgCount() { let n = 0; for (let i = 0; i < bg.length; i++) n += bg[i]; return n; }
function maskOverlap(a, ax, ay, b, bx, by) {
  const x0 = Math.max(ax, bx), x1 = Math.min(ax + a.w, bx + b.w), y0 = Math.max(ay, by), y1 = Math.min(ay + a.h, by + b.h);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (a.px[y - ay][x - ax] && b.px[y - by][x - bx]) return true;
  return false;
}

/* ---------- audio (Web Audio synthesis) ---------- */
let AC = null, master = null, noiseBuf = null, muted = false, ufoNode = null;
try { muted = localStorage.getItem("si_muted") === "1"; } catch (_) {}
function audio() {
  if (!AC) {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext; if (!Ctor) return;
      AC = new Ctor(); master = AC.createGain(); master.gain.value = muted ? 0 : 0.32; master.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (_) { AC = null; return; }
  }
  if (AC.state !== "running") { try { AC.resume().catch(() => {}); } catch (_) {} }
}
function sfxOK() { return AC && master && !demo && AC.state === "running"; }
function noise(t0, dur) { const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t0, Math.random()); s.stop(t0 + dur + 0.05); return s; }
const FLEET_HZ = [55.0, 51.9, 49.0, 46.2];
const SFX = {
  fleet(i) {
    if (!sfxOK()) return; const t = AC.currentTime;
    const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
    o.type = "square"; o2.type = "triangle";
    o.frequency.setValueAtTime(FLEET_HZ[i] * 1.06, t); o.frequency.exponentialRampToValueAtTime(FLEET_HZ[i], t + 0.05);
    o2.frequency.setValueAtTime(FLEET_HZ[i] * 2, t);
    f.type = "lowpass"; f.frequency.value = 520; f.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(t); o2.start(t); o.stop(t + 0.15); o2.stop(t + 0.15);
  },
  shot() {
    if (!sfxOK()) return; const t = AC.currentTime;
    const n = noise(t, 0.3), f = AC.createBiquadFilter(), g = AC.createGain(), o = AC.createOscillator(), og = AC.createGain();
    f.type = "bandpass"; f.Q.value = 3; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.28);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.type = "square"; o.frequency.setValueAtTime(1300, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.25);
    og.gain.setValueAtTime(0.06, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    n.connect(f); f.connect(g); g.connect(master); o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.27);
  },
  alienHit() {
    if (!sfxOK()) return; const t = AC.currentTime;
    const o = AC.createOscillator(), g = AC.createGain(), n = noise(t, 0.3), nf = AC.createBiquadFilter(), ng = AC.createGain();
    o.type = "square"; o.frequency.setValueAtTime(1100, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.28);
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    nf.type = "highpass"; nf.frequency.value = 1500; ng.gain.setValueAtTime(0.25, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(master); n.connect(nf); nf.connect(ng); ng.connect(master); o.start(t); o.stop(t + 0.32);
  },
  death() {
    if (!sfxOK()) return; const t = AC.currentTime;
    const n = noise(t, 1.2), f = AC.createBiquadFilter(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
    f.type = "lowpass"; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(90, t + 1.1);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
    lfo.type = "square"; lfo.frequency.value = 18; lg.gain.value = 0.35; lfo.connect(lg); lg.connect(g.gain);
    n.connect(f); f.connect(g); g.connect(master); lfo.start(t); lfo.stop(t + 1.2);
  },
  ufoStart() {
    if (!sfxOK() || ufoNode) return; const t = AC.currentTime;
    const o = AC.createOscillator(), lfo = AC.createOscillator(), lg = AC.createGain(), g = AC.createGain(), f = AC.createBiquadFilter();
    o.type = "sawtooth"; o.frequency.value = 620; lfo.type = "triangle"; lfo.frequency.value = 7.2; lg.gain.value = 210;
    lfo.connect(lg); lg.connect(o.frequency); f.type = "lowpass"; f.frequency.value = 1800;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
    o.connect(f); f.connect(g); g.connect(master); o.start(t); lfo.start(t);
    ufoNode = { o, lfo, g };
  },
  ufoStop() {
    if (!ufoNode || !AC) { ufoNode = null; return; } const t = AC.currentTime, u = ufoNode; ufoNode = null;
    try { u.g.gain.cancelScheduledValues(t); u.g.gain.setValueAtTime(u.g.gain.value, t); u.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); u.o.stop(t + 0.06); u.lfo.stop(t + 0.06); } catch (_) {}
  },
  ufoHit() {
    if (!sfxOK()) return; const t = AC.currentTime;
    const o = AC.createOscillator(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
    o.type = "square"; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(380, t + 1.5);
    lfo.type = "square"; lfo.frequency.value = 14; lg.gain.value = 260; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.07, t); g.gain.setValueAtTime(0.07, t + 1.3); g.gain.exponentialRampToValueAtTime(0.001, t + 1.55);
    o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 1.6); lfo.stop(t + 1.6);
  },
  extra() {
    if (!sfxOK()) return; const t = AC.currentTime;
    for (let i = 0; i < 9; i++) {
      const o = AC.createOscillator(), g = AC.createGain(), s = t + i * 0.11;
      o.type = "square"; o.frequency.value = 1180; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.08, s + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.07);
      o.connect(g); g.connect(master); o.start(s); o.stop(s + 0.08);
    }
  }
};

/* ---------- high scores (initials survive reload) ---------- */
const HS_KEY = "si_scores_v1";
let table = [];
try { table = JSON.parse(localStorage.getItem(HS_KEY)) || []; } catch (_) { table = []; }
if (!Array.isArray(table)) table = [];
table = table.filter(e => e && typeof e.s === "number" && typeof e.n === "string").slice(0, 5);
function hiScore() { return table.length ? table[0].s : 0; }
function qualifies(s) { return s > 0 && (table.length < 5 || s > table[table.length - 1].s); }
function saveScore(n, s) {
  table.push({ n, s }); table.sort((a, b) => b.s - a.s); table = table.slice(0, 5);
  try { localStorage.setItem(HS_KEY, JSON.stringify(table)); } catch (_) {}
}

/* ---------- tables from the public disassembly notes (see NOTES.md) ---------- */
const COL_FIRE = [1, 7, 1, 1, 1, 4, 11, 1, 6, 3, 1, 1, 11, 9, 2, 8, 2, 11, 4, 7, 10];
const SAUCER_SCORES = [100, 50, 50, 100, 150, 100, 100, 50, 300, 100, 100, 100, 50, 150, 100];
const RACK_START = [0x60, 0x50, 0x48, 0x48, 0x48, 0x40, 0x40, 0x40];
const FLEET_COUNT = [0x32, 0x2B, 0x24, 0x1C, 0x16, 0x11, 0x0D, 0x0A, 0x08, 0x07, 0x06, 0x05, 0x04, 0x03, 0x02, 0x01];
const FLEET_DELAY = [0x34, 0x2E, 0x27, 0x22, 0x1C, 0x18, 0x15, 0x13, 0x10, 0x0E, 0x0D, 0x0C, 0x0B, 0x09, 0x07, 0x05];
function reloadRateFor(score) { const h = Math.floor((score % 10000) / 100); return h <= 2 ? 0x30 : h <= 10 ? 0x10 : h <= 20 ? 0x0B : h <= 30 ? 0x08 : 0x07; }

/* ---------- game state ---------- */
let mode = "attract";          // attract | start | play | waveend | gameover | initials | scores
let demo = false, autoplay = Q.get("autoplay") === "1", invincible = false;
let frame = 0, score = 0, lives = 3, rackCnt = 0, wave = 1, awarded = false, invaded = false;
const alive = new Uint8Array(55), ax = new Int16Array(55), ayr = new Int16Array(55), af = new Uint8Array(55), drawn = new Uint8Array(55);
let refX = 24, refYr = 0x78, dx = 2, dy = 0, dir = 0, anim = 0, cur = -1, numAliens = 0;
const alienExp = { t: 0, x: 0, y: 0, idx: -1 };
const player = { x: 16, blowing: false, blowCnt: 0, blowDelay: 0, blowF: 0, hidden: 0 };
let playerOK = true, fireEnabled = false, fireDelay = 0x30;
const pshot = { st: 0, x: 0, yr: 0, t: 0, ex: 0, ey: 0 };
function newAShot(kind) { return { kind, active: false, x: 0, yr: 0, steps: 0, f: 0, blow: 0, ptr: kind === "squiggly" ? 6 : 0, skip: kind === "rolling", ex: 0, ey: 0 }; }
let rolling, plunger, squiggly, skipPlunger = false, shotDelta = -4, reloadRate = 0x30;
const saucer = { start: false, active: false, hit: false, x: 9, dx: 2, hitT: 0x20, scoreShown: 0, showExp: false };
let tillSaucer = 0x600, sauIdx = 0, shotCount = 0;
let fleetCnt = 0x40, fleetIdx = 0;
let waveEndT = 0, startT = 0, overT = 0, demoT = 0;
let fireHeld = false, fireTap = false, fireBounce = false, demoCmd = 0, demoPtr = 0;
const DEMO_MOVES = [1, 0, 1, 1, 2, 0, 2, 1, 0, 2, 2, 1];
let events = [];
function ev(type, data) { const e = Object.assign({ type, f: frame, wave, demo }, data || {}); events.push(e); if (events.length > 4000) events.splice(0, 1000); }

function resetWaveState() {
  alive.fill(1); drawn.fill(0); numAliens = 55;
  refX = 24; dx = 2; dy = 0; dir = 0; anim = 0; cur = -1;
  alienExp.t = 0; player.x = 16; player.blowing = false; player.hidden = 0;
  playerOK = true; fireEnabled = false; fireDelay = 0x30;
  pshot.st = 0; rolling = newAShot("rolling"); plunger = newAShot("plunger"); squiggly = newAShot("squiggly");
  skipPlunger = false; shotDelta = -4;
  Object.assign(saucer, { start: false, active: false, hit: false, x: 9, dx: 2, hitT: 0x20, scoreShown: 0, showExp: false });
  SFX.ufoStop();
  tillSaucer = 0x600; sauIdx = 0; shotCount = 0; fleetCnt = 0x40; fleetIdx = 0;
  bgClear(); drawShields(); drawBottomLine();
}
function beginWave(first) {
  if (first) { rackCnt = 0; refYr = 0x78; wave = 1; }
  else { rackCnt = (rackCnt & 7) + 1; refYr = RACK_START[rackCnt - 1]; wave++; }
  resetWaveState();
  ev("wave", { wave, refYr });
}
function startGame(isDemo) {
  startLatch = false; fireTap = false; fireBounce = true;
  demo = !!isDemo; score = isDemo ? score : 0; lives = 3; awarded = false; invaded = false; demoPtr = 0; demoCmd = 0;
  beginWave(true);
  if (demo) { mode = "play"; demoT = 0; }
  else { mode = "start"; startT = 0; ev("start"); }
}

/* ---------- aliens ---------- */
function moveRef() {
  refX += dx; refYr += dy; dy = 0; anim ^= 1;
  ev("step", { n: numAliens, refX, refYr });
}
function alienTick() {
  if (alienExp.t > 0) {
    alienExp.t--;
    if (alienExp.t === 0) { eraseMask(ALIEN_EXP, alienExp.x, alienExp.y); if (pshot.st === 5) removePlayerShot(); }
    return;
  }
  if (!playerOK || numAliens === 0) return;
  let i = cur, guard = 0;
  do { i++; if (i >= 55) { moveRef(); i = 0; } } while (!alive[i] && ++guard < 120);
  if (!alive[i]) return;
  cur = i;
  const row = Math.floor(i / 11), col = i % 11;
  const x = refX + col * 16, yr = refYr + row * 16;
  if (yr < 0x28 && !invaded) { invaded = true; ev("invaded", { yr }); killPlayer(); return; }
  ax[i] = x; ayr[i] = yr; af[i] = anim; drawn[i] = 1;
  eraseRect(x, 248 - yr - 8, 16, 16);   // aliens wipe the shields as they pass
  const sp = alienSprite(row, anim);
  if (dir === 0 && x + sp.maxc >= 213) { dir = 1; dx = -2; dy = -8; }
  else if (dir === 1 && x + sp.minc <= 9) { dir = 0; dx = numAliens === 1 ? 3 : 2; dy = -8; }
}
function countAliens() { let n = 0; for (let i = 0; i < 55; i++) n += alive[i]; numAliens = n; }
function lowestInColumn(col) { for (let r = 0; r < 5; r++) if (alive[r * 11 + col - 1]) return r * 11 + col - 1; return -1; }

/* ---------- player ---------- */
function killPlayer() {
  if (player.blowing) return;
  player.blowing = true; player.blowCnt = 12; player.blowDelay = 5; player.blowF = 0;
  playerOK = false; fireEnabled = false; fireDelay = 0x30;
  SFX.death(); ev("death", { lives, invaded });
}
function wantLeft() { return demo ? demoCmd === 2 : autoplay ? ai.move < 0 : input.L; }
function wantRight() { return demo ? demoCmd === 1 : autoplay ? ai.move > 0 : input.R; }
function playerTick() {
  if (player.blowing) {
    if (--player.blowDelay > 0) return;
    player.blowDelay = 5; player.blowF ^= 1;
    if (--player.blowCnt > 0) return;
    player.blowing = false;
    afterDeath();
    return;
  }
  if (player.hidden > 0) { if (--player.hidden === 0) playerOK = true; return; }
  if (!fireEnabled) { if (--fireDelay <= 0) fireEnabled = true; }
  if (wantRight()) { if (player.x < 185) player.x++; }
  else if (wantLeft()) { if (player.x > 16) player.x--; }
}
function afterDeath() {
  if (demo) { endDemo(); return; }
  lives--;
  rolling = newAShot("rolling"); plunger = Object.assign(newAShot("plunger"), { ptr: plunger.ptr }); squiggly = Object.assign(newAShot("squiggly"), { ptr: squiggly.ptr });
  if (invaded || lives <= 0) { if (invaded) lives = 0; gameOver(); return; }
  player.x = 16; player.hidden = 30; playerOK = false;
}

/* ---------- player shot ---------- */
function fireWanted() {
  if (demo) return true;
  if (autoplay) return ai.fire;
  const f = fireHeld || fireTap; fireTap = false; return f;
}
function removePlayerShot() {
  pshot.st = 0;
  sauIdx = (sauIdx + 1) % 15; shotCount = (shotCount + 1) & 0xFF;
  if (!saucer.active) { if (shotCount & 1) { saucer.x = 9; saucer.dx = 2; } else { saucer.x = 192; saucer.dx = -2; } }
}
function shotTop() { return 252 - pshot.yr; }
const PSHOT_SPR = spr(["#", "#", "#", "#"]);
function explodePlayerShot(cy) {
  pshot.st = 3; pshot.t = 0x10; pshot.ex = pshot.x - 3; pshot.ey = cy;
  eraseMask(PSHOT_EXP, pshot.ex, pshot.ey);
}
function playerShotTick() {
  const want = fireWanted();
  if (!want) fireBounce = false;
  if (pshot.st === 0) {
    if (want && (demo || autoplay || !fireBounce) && playerOK && !player.blowing && (mode === "play")) {
      fireBounce = true;
      pshot.st = 1; pshot.x = player.x + 8; pshot.yr = 0x28;
      if (demo) { demoCmd = DEMO_MOVES[demoPtr]; demoPtr = (demoPtr + 1) % DEMO_MOVES.length; }
      SFX.shot(); ev("fire", { x: pshot.x });
    }
    return;
  }
  if (pshot.st === 3) { if (--pshot.t <= 0) removePlayerShot(); return; }
  if (pshot.st !== 1) return;
  pshot.yr += 4;
  if (pshot.yr >= 0xD8) { explodePlayerShot(shotTop() - 2); ev("shotTop"); return; }
  const sy = shotTop();
  // aliens
  for (let i = 0; i < 55; i++) {
    if (!alive[i] || !drawn[i]) continue;
    const y = 248 - ayr[i];
    if (pshot.x < ax[i] || pshot.x >= ax[i] + 16 || sy + 4 <= y || sy >= y + 8) continue;
    const sp = alienSprite(Math.floor(i / 11), af[i]);
    if (!maskOverlap(PSHOT_SPR, pshot.x, sy, sp, ax[i], y)) continue;
    const row = Math.floor(i / 11);
    alive[i] = 0; countAliens();
    if (!demo) addScore(ALIEN_POINTS[row]);
    alienExp.t = 0x10; alienExp.x = ax[i]; alienExp.y = y; alienExp.idx = i;
    pshot.st = 5; SFX.alienHit();
    ev("alienHit", { i, row, col: i % 11, pts: ALIEN_POINTS[row], score });
    return;
  }
  // saucer
  if (saucer.active && !saucer.hit && maskOverlap(PSHOT_SPR, pshot.x, sy, SAUCER, saucer.x, 40)) {
    saucer.hit = true; saucer.hitT = 0x20; SFX.ufoStop(); SFX.ufoHit();
    ev("saucerHit", { shotN: shotCount + 1, idx: (sauIdx + 1) % 15 });
    removePlayerShot();
    return;
  }
  // alien shots
  for (const s of [rolling, plunger, squiggly]) {
    if (!s.active || s.blow) continue;
    if (maskOverlap(PSHOT_SPR, pshot.x, sy, SHOTS[s.kind][s.f], s.x, 248 - s.yr)) {
      blowAShot(s); explodePlayerShot(sy - 2); ev("shotVsShot", { kind: s.kind }); return;
    }
  }
  // shields
  if (maskHitsBg(PSHOT_SPR, pshot.x, sy)) { const before = bgCount(); explodePlayerShot(sy - 2); ev("shieldHit", { by: "player", erased: before - bgCount() }); }
}
function addScore(n) {
  score = (score + n) % 10000;
  if (!awarded && score >= 1500) { awarded = true; lives++; SFX.extra(); ev("extraLife", { score, lives }); }
}

/* ---------- alien shots ---------- */
function blowAShot(s) { s.blow = 4; s.ex = s.x - 1; s.ey = 248 - s.yr; eraseMask(ASHOT_EXP, s.ex, s.ey); }
function others(s) { return [rolling, plunger, squiggly].filter(o => o !== s); }
function alienShotTick(s) {
  if (s.active) {
    if (s.blow) { if (--s.blow === 0) resetAShot(s); return; }
    s.steps++; s.f = (s.f + 1) & 3; s.yr += shotDelta;
    const y = 248 - s.yr, sp = SHOTS[s.kind][s.f];
    if (s.yr < 0x15) { const b = bgCount(); blowAShot(s); const er = b - bgCount(); if (er) ev("lineHit", { erased: er }); return; }
    if (playerOK && !player.blowing && maskOverlap(sp, s.x, y, PLAYER, player.x, 216)) {
      blowAShot(s); if (!invincible) killPlayer(); ev("playerHit", { kind: s.kind, invincible }); return;
    }
    if (maskHitsBg(sp, s.x, y)) { const b = bgCount(); blowAShot(s); ev("shieldHit", { by: s.kind, erased: b - bgCount() }); return; }
    return;
  }
  if (s.kind === "rolling" && s.skip) { s.skip = false; return; }
  if (!fireEnabled || mode !== "play" || numAliens === 0) return;
  s.steps = 0;
  for (const o of others(s)) if (o.steps > 0 && reloadRate >= o.steps) return;
  let col;
  if (s.kind === "rolling") {
    const t = player.x + 8; col = t < refX ? 1 : Math.floor((t - refX) / 16) + 1; if (col > 11) col = 11;
  } else { col = COL_FIRE[s.ptr]; s.ptr++; }
  const i = lowestInColumn(col);
  if (i < 0) return;
  const row = Math.floor(i / 11);
  s.x = refX + (i % 11) * 16 + 7; s.yr = refYr + row * 16 - 10;
  s.active = true; s.steps = 1; s.f = 0; s.blow = 0;
  ev("alienFire", { kind: s.kind, col, x: s.x });
}
function resetAShot(s) {
  const ptr = s.ptr; Object.assign(s, newAShot(s.kind)); s.ptr = ptr;
  if (s.kind === "plunger" && numAliens === 1) skipPlunger = true;
}
function plungerTick() {
  if (skipPlunger) return;
  alienShotTick(plunger);
  if (plunger.ptr >= 16) plunger.ptr = 0;
}
function squigglyTick() { alienShotTick(squiggly); if (squiggly.ptr >= 21) squiggly.ptr = 6; }

/* ---------- saucer ---------- */
function resetSaucer() { Object.assign(saucer, { start: false, active: false, hit: false, x: 9, dx: 2, hitT: 0x20, scoreShown: 0, showExp: false }); }
function obj4Tick() {
  if (!saucer.start || squiggly.active || squiggly.steps) { squigglyTick(); return; }
  if (!saucer.active) {
    if (numAliens < 8) { squigglyTick(); return; }
    saucer.active = true; SFX.ufoStart(); ev("saucer", { x: saucer.x, dx: saucer.dx });
  }
  if (saucer.hit) {
    saucer.hitT--;
    if (saucer.hitT === 0x1F) saucer.showExp = true;
    if (saucer.hitT === 0x18) {
      saucer.showExp = false; const pts = SAUCER_SCORES[sauIdx]; saucer.scoreShown = pts;
      if (!demo) addScore(pts); ev("saucerScore", { pts, idx: sauIdx, shotCount, score });
    }
    if (saucer.hitT <= 0) resetSaucer();
    return;
  }
  saucer.x += saucer.dx;
  if (saucer.x < 8 || saucer.x >= 193) { SFX.ufoStop(); resetSaucer(); ev("saucerGone"); }
}
function timeToSaucer() {
  if (refYr >= 0x78) return;
  if (tillSaucer === 0) { tillSaucer = 0x600; saucer.start = true; }
  tillSaucer--;
}

/* ---------- fleet march sound ---------- */
function fleetTick() {
  if (!playerOK || numAliens === 0) return;
  if (--fleetCnt > 0) return;
  let k = 0; while (k < FLEET_COUNT.length - 1 && numAliens < FLEET_COUNT[k]) k++;
  fleetCnt = FLEET_DELAY[k];
  SFX.fleet(fleetIdx); ev("note", { i: fleetIdx, delay: fleetCnt, n: numAliens });
  fleetIdx = (fleetIdx + 1) & 3;
}

/* ---------- autoplay helper for testing (only when ?autoplay=1 or the test hook turns it on) ---------- */
const ai = { move: 0, fire: false };
function aiThink() {
  ai.move = 0; ai.fire = false;
  if (!playerOK || player.blowing) return;
  const pc = player.x + 8;
  let danger = null;
  for (const s of [rolling, plunger, squiggly]) {
    if (!s.active || s.blow) continue;
    const sx = s.x + 1;
    if (s.yr < 0x60 && s.yr > 0x18 && sx >= player.x - 3 && sx <= player.x + 18) { if (!danger || s.yr < danger.yr) danger = s; }
  }
  const blocked = x => { for (let y = 192; y < 208; y++) if (bgAt(x, y)) return true; return false; };
  const covered = blocked(pc - 5) && blocked(pc) && blocked(pc + 5);
  if (danger && !covered) {
    const sx = danger.x + 1;
    let d = pc <= sx ? -1 : 1;
    if (d < 0 && player.x <= 18) d = 1; if (d > 0 && player.x >= 183) d = -1;
    ai.move = d; return;
  }
  if (saucer.active && !saucer.hit && pshot.st === 0) {
    const lead = saucer.dx * ((0xD0 - 0x28) / 4) / 3;
    const tx = saucer.x + 12 + lead;
    if (Math.abs(tx - pc) <= 1) { ai.fire = true; return; }
  }
  let best = -1, bd = 1e9, bx = 0, minYr = 999;
  for (let i = 0; i < 55; i++) if (alive[i] && drawn[i]) minYr = Math.min(minYr, ayr[i]);
  for (let c = 1; c <= 11; c++) {
    const i = lowestInColumn(c); if (i < 0 || !drawn[i]) continue;
    const t = Math.max(0, (ayr[i] - 0x28 - 3) / 4);
    const sp = alienSprite(Math.floor(i / 11), 0);
    let x = ax[i], vd = dx, dr = dir;
    const steps = Math.floor((t + (numAliens - 1) / 2) / Math.max(1, numAliens));
    for (let k = 0; k < steps; k++) {
      x += vd;
      if (dr === 0 && x + sp.maxc >= 213) { dr = 1; vd = -2; } else if (dr === 1 && x + sp.minc <= 9) { dr = 0; vd = numAliens === 1 ? 3 : 2; }
    }
    let tx = x + (sp.minc + sp.maxc + 1) / 2;
    tx = Math.max(17, Math.min(192, tx));
    const d = Math.abs(tx - pc) + (ayr[i] - minYr) * 2 + (blocked(Math.round(tx)) ? 60 : 0);
    if (Math.abs(tx - pc) <= 3 && pshot.st === 0 && !blocked(pc)) ai.fire = true;
    if (d < bd) { bd = d; best = i; bx = tx; }
  }
  if (best < 0) return;
  if (bx > pc + 1) ai.move = 1; else if (bx < pc - 1) ai.move = -1;
  if (Math.abs(bx - pc) <= (numAliens < 4 ? 2 : 3) && pshot.st === 0) ai.fire = true;
}

/* ---------- mode flow ---------- */
function gameOver() {
  mode = "gameover"; overT = 0; SFX.ufoStop(); ev("gameover", { score, invaded });
}
function endDemo() { demo = false; SFX.ufoStop(); attractNext(); }
function playTick() {
  frame++;
  if (autoplay && !demo) aiThink();
  fleetTick();
  alienTick();
  playerTick();
  if (mode !== "play") return;
  playerShotTick();
  const ph = frame % 3;
  if (ph === 0) alienShotTick(rolling); else if (ph === 1) plungerTick(); else obj4Tick();
  timeToSaucer();
  countAliens();
  reloadRate = reloadRateFor(score);
  shotDelta = numAliens < 9 ? -5 : -4;
  if (numAliens === 0 && mode === "play") { mode = "waveend"; waveEndT = 0; SFX.ufoStop(); ev("waveClear", { wave }); }
  if (demo && ++demoT > 60 * 75) endDemo();
}

/* ---------- attract sequence (generator script) ---------- */
let atx = [], aspr = [], att = null, gag = true, attractShowPlayfield = false;
function* wait(n) { for (let i = 0; i < n; i++) yield; }
function* typeText(s, x, y) { const t = { s, x, y, n: 0 }; atx.push(t); for (let i = 0; i < s.length; i++) { t.n = i + 1; if (s[i] !== " ") yield* wait(7); } return t; }
function show(s, x, y) { const t = { s, x, y, n: s.length }; atx.push(t); return t; }
function* attractScript() {
  for (;;) {
    atx = []; aspr = []; attractShowPlayfield = false;
    yield* wait(60);
    const play = yield* typeText(gag ? "PLA\u028E" : "PLAY", 96, 64);
    yield* typeText("SPACE  INVADERS", 56, 88);
    yield* wait(60);
    show("*SCORE ADVANCE TABLE*", 24, 112);
    aspr.push({ sp: SAUCER, x: 56, y: 136 }, { sp: SQUID[0], x: 60, y: 152 }, { sp: CRAB[1], x: 60, y: 168 }, { sp: OCTO[0], x: 60, y: 184 });
    yield* typeText("=? MYSTERY", 80, 136);
    yield* typeText("=30 POINTS", 80, 152);
    yield* typeText("=20 POINTS", 80, 168);
    yield* typeText("=10 POINTS", 80, 184);
    yield* wait(120);
    if (gag) {
      // a small alien pulls away the upside-down Y and brings back a correct one
      const a = { sp: SQUID[0], x: 222, y: 64 }; aspr.push(a);
      while (a.x > 124) { a.x--; a.sp = SQUID[(a.x >> 2) & 1]; yield; }
      play.s = "PLA"; play.n = 3;
      const yy = { ch: "\u028E", x: 120, y: 64 }; const b = { sp: SQUID[0], x: 124, y: 64, carry: yy }; aspr[aspr.indexOf(a)] = b;
      while (b.x < 226) { b.x++; yy.x = b.x - 4; b.sp = SQUID[(b.x >> 2) & 1]; yield; }
      yield* wait(60);
      yy.ch = "Y";
      while (b.x > 124) { b.x--; yy.x = b.x - 4; b.sp = SQUID[(b.x >> 2) & 1]; yield; }
      yield* wait(60);
      aspr.splice(aspr.indexOf(b), 1); play.s = "PLAY"; play.n = 4;
    }
    yield* wait(120);
    // demo play
    atx = []; aspr = []; attractShowPlayfield = true;
    startGame(true);
    while (demo) yield;
    // insert coin screen, adapted to press or tap start
    mode = "attract"; atx = []; aspr = []; attractShowPlayfield = false;
    yield* wait(60);
    const ins = show(gag ? "INSERT CCOIN" : "INSERT  COIN", 64, 112);
    yield* typeText("<PUSH START>", 64, 136);
    yield* typeText("*PRESS ENTER OR SPACE", 24, 160);
    yield* typeText("*TAP START ON A PHONE", 24, 176);
    if (gag) {
      const a = { sp: SQUID[0], x: -16, y: 88 }; aspr.push(a);
      while (a.x < 116) { a.x++; a.sp = SQUID[(a.x >> 2) & 1]; yield; }
      const sh = { shot: 0, x: 123, y: 98 }; aspr.push(sh);
      while (sh.y + 8 < 112) { sh.y++; sh.shot = (sh.y >> 1) & 3; yield; }
      aspr.splice(aspr.indexOf(sh), 1);
      ins.s = "INSERT  COIN";
      const ex = { sp: ASHOT_EXP, x: 121, y: 110 }; aspr.push(ex);
      yield* wait(16);
      aspr.splice(aspr.indexOf(ex), 1);
      yield* wait(30);
      aspr.splice(aspr.indexOf(a), 1);
    }
    yield* wait(150);
    // high score table (house rule: initials are kept)
    atx = []; aspr = [];
    yield* scoreTableScreen(240);
    gag = !gag;
  }
}
function* scoreTableScreen(n) {
  atx = []; aspr = [];
  show("*HIGH SCORES*", 60, 72);
  const ord = ["1ST", "2ND", "3RD", "4TH", "5TH"];
  for (let i = 0; i < 5; i++) {
    const e = table[i];
    show(ord[i] + "  " + (e ? e.n.padEnd(3, " ") : "---") + "  " + (e ? String(e.s).padStart(4, "0") : "----"), 44, 104 + i * 16);
  }
  yield* wait(n);
}
function attractNext() { mode = "attract"; }
function toAttract() { mode = "attract"; demo = false; att = attractScript(); atx = []; aspr = []; attractShowPlayfield = false; }

/* ---------- initials entry ---------- */
const ent = { letters: [0, 0, 0], pos: 0, t: 0, rep: 0 };
const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ.";
function beginInitials() { mode = "initials"; ent.letters = [0, 0, 0]; ent.pos = 0; ent.t = 0; ent.rep = 0; fireBounce = true; }
function initialsTick() {
  ent.t++;
  const L = input.L, R = input.R;
  if (L || R) { if (ent.rep <= 0) { const a = ent.letters; a[ent.pos] = (a[ent.pos] + (R ? 1 : ALPHA.length - 1)) % ALPHA.length; ent.rep = ent.rep === 0 ? 14 : 7; } else ent.rep--; }
  else ent.rep = 0;
  const f = fireHeld || fireTap; fireTap = false;
  if (f && !fireBounce) { fireBounce = true; ent.pos++; if (ent.pos >= 3) finishInitials(); }
  if (!f) fireBounce = false;
}
function finishInitials() {
  const n = ent.letters.map(i => ALPHA[i]).join("");
  saveScore(n, score); ev("initials", { n, score });
  mode = "scores"; att = (function* () { yield* scoreTableScreen(300); toAttract(); })();
}
function typeInitial(ch) {
  const i = ALPHA.indexOf(ch); if (i < 0 || mode !== "initials") return;
  ent.letters[ent.pos] = i; ent.pos++; if (ent.pos >= 3) finishInitials();
}

/* ---------- main update ---------- */
function update() {
  if (mode === "attract") {
    if (startPressed()) { startGame(false); return; }
    if (att) att.next();
    if (demo) playTick();
    return;
  }
  if (mode === "play" && demo) {
    if (startPressed()) { demo = false; SFX.ufoStop(); startGame(false); return; }
    playTick(); if (att && !demo) att.next(); return;
  }
  if (mode === "start") { if (++startT >= 120) { mode = "play"; } frame++; return; }
  if (mode === "play") { playTick(); return; }
  if (mode === "waveend") {
    frame++;
    if (alienExp.t > 0) { alienExp.t--; if (alienExp.t === 0) { eraseMask(ALIEN_EXP, alienExp.x, alienExp.y); if (pshot.st === 5) removePlayerShot(); } }
    if (++waveEndT >= 0x30 + 16) { beginWave(false); mode = "play"; }
    return;
  }
  if (mode === "gameover") {
    frame++; overT++;
    if (overT >= 60 * 3) { if (qualifies(score)) beginInitials(); else toAttract(); }
    return;
  }
  if (mode === "initials") { initialsTick(); return; }
  if (mode === "scores") { if (att) att.next(); if (startPressed()) { startGame(false); } return; }
}

/* ---------- render ---------- */
function pad4(n) { return String(n).padStart(4, "0"); }
function render() {
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, W, H);
  text(" SCORE<1> HI-SCORE SCORE<2> ", 0, 8);
  const blink = mode === "start" && ((startT >> 2) & 1);
  if (!blink) text(pad4(score), 24, 24);
  text(pad4(Math.max(hiScore(), mode === "gameover" || mode === "initials" ? 0 : 0)), 96, 24);
  if (mode === "attract" && !demo) text("0000", 168, 24);
  text("CREDIT 00", 136, 240);
  const inField = mode === "play" || mode === "waveend" || mode === "gameover" || (mode === "start");
  if (inField && mode !== "start") {
    if (bgDirty) {
      const d = bgImg.data;
      for (let i = 0, j = 0; i < bg.length; i++, j += 4) { const v = bg[i] ? 255 : 0; d[j] = d[j + 1] = d[j + 2] = 255; d[j + 3] = v; }
      bgCtx.putImageData(bgImg, 0, 0); bgDirty = false;
    }
    ctx.drawImage(bgCanvas, 0, 0);
    for (let i = 0; i < 55; i++) if (alive[i] && drawn[i]) ctx.drawImage(alienSprite(Math.floor(i / 11), af[i]).c, ax[i], 248 - ayr[i]);
    if (alienExp.t > 0) ctx.drawImage(ALIEN_EXP.c, alienExp.x, alienExp.y);
    if (player.blowing) ctx.drawImage(PLAYER_EXP[player.blowF].c, player.x, 216);
    else if (!player.hidden && mode !== "gameover") ctx.drawImage(PLAYER.c, player.x, 216);
    if (pshot.st === 1) { ctx.fillStyle = "#fff"; ctx.fillRect(pshot.x, shotTop(), 1, 4); }
    else if (pshot.st === 3) ctx.drawImage(PSHOT_EXP.c, pshot.ex, pshot.ey);
    for (const s of [rolling, plunger, squiggly]) {
      if (!s || !s.active) continue;
      if (s.blow) ctx.drawImage(ASHOT_EXP.c, s.ex, s.ey); else ctx.drawImage(SHOTS[s.kind][s.f].c, s.x, 248 - s.yr);
    }
    if (saucer.active) {
      if (!saucer.hit) ctx.drawImage(SAUCER.c, saucer.x, 40);
      else if (saucer.showExp) ctx.drawImage(SAUCER_EXP.c, saucer.x, 40);
      else if (saucer.scoreShown) text(String(saucer.scoreShown).padStart(3, " "), saucer.x, 40);
    }
  }
  if (mode === "start") { text("PLAY PLAYER<1>", 56, 112); }
  if (inField || mode === "start") {
    text(String(Math.max(0, lives)), 8, 240);
    if (mode !== "start") for (let i = 0; i < Math.min(lives - 1, 6); i++) ctx.drawImage(PLAYER.c, 24 + i * 16, 240);
  }
  if (mode === "gameover") { const s = "GAME OVER"; text(s.slice(0, Math.min(s.length, Math.floor(overT / 7) + 1)), 72, 48); }
  if (mode === "attract" || mode === "scores") {
    for (const t of atx) text(t.s.slice(0, t.n), t.x, t.y);
    for (const a of aspr) {
      if (a.sp) ctx.drawImage(a.sp.c, a.x, a.y);
      if (a.shot !== undefined) ctx.drawImage(SHOTS.squiggly[a.shot].c, a.x, a.y);
      if (a.carry) ctx.drawImage(glyph(a.carry.ch), a.carry.x, a.carry.y);
    }
  }
  if (mode === "initials") {
    text("NEW HIGH SCORE", 56, 72);
    text("ENTER YOUR INITIALS", 36, 96);
    for (let i = 0; i < 3; i++) {
      const ch = i < ent.pos || i === ent.pos ? ALPHA[ent.letters[i]] : ".";
      text(ch, 96 + i * 16, 128);
      if (i === ent.pos && ((ent.t >> 4) & 1)) { ctx.fillStyle = "#fff"; ctx.fillRect(96 + i * 16, 138, 7, 1); }
    }
    text("LEFT/RIGHT: LETTER", 40, 168);
    text("FIRE: NEXT", 72, 184);
  }
  // colored cellophane overlay strips
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "#ff2a2a"; ctx.fillRect(0, 32, W, 32);
  ctx.fillStyle = "#24ff3a"; ctx.fillRect(0, 184, W, 56); ctx.fillRect(0, 240, 136, 16);
  ctx.globalCompositeOperation = "source-over";
  vctx.imageSmoothingEnabled = false;
  vctx.fillStyle = "#000"; vctx.fillRect(0, 0, view.width, view.height);
  vctx.drawImage(off, 0, 0, view.width, view.height);
}

/* ---------- input ---------- */
const input = { L: false, R: false };
let startLatch = false;
function startPressed() { const s = startLatch; startLatch = false; return s; }
addEventListener("keydown", e => {
  const k = e.key;
  if (k === "ArrowLeft" || k === "a" || k === "A") { if (mode === "initials" && (k === "a" || k === "A")) { typeInitial("A"); e.preventDefault(); return; } input.L = true; e.preventDefault(); }
  else if (k === "ArrowRight" || k === "d" || k === "D") { if (mode === "initials" && (k === "d" || k === "D")) { typeInitial("D"); e.preventDefault(); return; } input.R = true; e.preventDefault(); }
  else if (k === " " || k === "Spacebar") { if (!e.repeat) { fireTap = true; if (mode === "attract" || mode === "scores") startLatch = true; } fireHeld = true; e.preventDefault(); }
  else if (k === "Enter") { if (mode === "initials") { if (!e.repeat) { ent.pos++; if (ent.pos >= 3) finishInitials(); } } else startLatch = true; e.preventDefault(); }
  else if (k === "Backspace" && mode === "initials") { if (ent.pos > 0) ent.pos--; e.preventDefault(); }
  else if (k === "m" || k === "M") { if (mode === "initials") typeInitial("M"); else toggleMute(); }
  else if (mode === "initials" && /^[a-zA-Z.]$/.test(k)) typeInitial(k.toUpperCase());
});
addEventListener("keyup", e => {
  const k = e.key;
  if (k === "ArrowLeft" || k === "a" || k === "A") input.L = false;
  else if (k === "ArrowRight" || k === "d" || k === "D") input.R = false;
  else if (k === " " || k === "Spacebar") fireHeld = false;
});
addEventListener("blur", () => { input.L = input.R = fireHeld = false; });
function bindHold(el, on, offFn) {
  const down = e => { e.preventDefault(); el.classList.add("active"); audio(); on(); try { el.setPointerCapture(e.pointerId); } catch (_) {} };
  const up = e => { e.preventDefault(); el.classList.remove("active"); offFn(); };
  el.addEventListener("pointerdown", down); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", up);
  el.addEventListener("contextmenu", e => e.preventDefault());
}
document.querySelectorAll(".dpad-btn").forEach(b => {
  const d = b.dataset.dir;
  bindHold(b, () => { if (d === "L") input.L = true; else input.R = true; }, () => { if (d === "L") input.L = false; else input.R = false; });
});
bindHold(document.getElementById("btn-fire"), () => { fireTap = true; fireHeld = true; if (mode === "attract" || mode === "scores") startLatch = true; }, () => { fireHeld = false; });
bindHold(document.getElementById("btn-start"), () => { if (mode === "initials") { ent.pos++; if (ent.pos >= 3) finishInitials(); } else startLatch = true; }, () => {});
view.addEventListener("pointerdown", e => { audio(); if (mode === "attract" || mode === "scores") { startLatch = true; e.preventDefault(); } });

const muteBtn = document.getElementById("btn-mute");
function toggleMute() { muted = !muted; audio(); if (master) master.gain.value = muted ? 0 : 0.32; muteBtn.textContent = muted ? "SOUND OFF" : "SOUND ON"; try { localStorage.setItem("si_muted", muted ? "1" : "0"); } catch (_) {} }
muteBtn.addEventListener("click", e => { e.stopPropagation(); toggleMute(); });
muteBtn.textContent = muted ? "SOUND OFF" : "SOUND ON";
["pointerdown", "touchstart", "touchend", "click", "keydown"].forEach(t => addEventListener(t, () => audio(), { capture: true, passive: true }));
document.addEventListener("visibilitychange", () => {
  if (!AC) return;
  try { if (document.hidden) AC.suspend().catch(() => {}); else if (AC.state !== "running") AC.resume().catch(() => {}); } catch (_) {}
});
addEventListener("pageshow", () => { if (AC && AC.state !== "running") { try { AC.resume().catch(() => {}); } catch (_) {} } });

/* ---------- layout: fits portrait and landscape, redraws on rotation ---------- */
function fit() {
  const touch = matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
  document.body.classList.toggle("touch", touch);
  const land = matchMedia("(orientation: landscape)").matches;
  const vw = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
  const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  let aw = vw - 8, ah = vh - 44;
  if (touch) { if (land) aw = vw - 2 * 168; else ah = vh - 40 - 178; }
  const s = Math.max(0.5, Math.min(aw / W, ah / H));
  const cw = Math.floor(s * W), ch = Math.floor(s * H);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.style.width = cw + "px"; view.style.height = ch + "px";
  view.width = Math.round(cw * dpr); view.height = Math.round(ch * dpr);
  document.documentElement.style.setProperty("--cw", cw + "px");
  render();
}
addEventListener("resize", fit);
addEventListener("orientationchange", () => { fit(); setTimeout(fit, 350); });
if (window.visualViewport) visualViewport.addEventListener("resize", fit);

/* ---------- test hooks (read-mostly; nothing here runs unless called) ---------- */
window.__si = {
  get state() {
    return { mode, demo, score, hi: hiScore(), lives, wave, rackCnt, numAliens, refX, refYr, dir, dx, frame, playerX: player.x, playerOK, blowing: player.blowing,
      saucer: Object.assign({}, saucer), sauIdx, shotCount, tillSaucer, reloadRate, awarded, shotDelta, pshot: Object.assign({}, pshot),
      ashots: [rolling, plunger, squiggly].filter(Boolean).map(s => ({ kind: s.kind, active: s.active, x: s.x, yr: s.yr, blow: s.blow })), table: table.slice(), autoplay, invincible };
  },
  events: (since) => events.filter(e => e.f >= (since || 0)),
  allEvents: () => events.slice(),
  clearEvents: () => { events = []; },
  start: () => startGame(false),
  autoplay: v => { autoplay = !!v; },
  invincible: v => { invincible = !!v; },
  setLives: n => { lives = n; },
  setScore: n => { score = n; },
  keepAliens: list => { for (let i = 0; i < 55; i++) if (list.indexOf(i) < 0) alive[i] = 0; countAliens(); },
  alienInfo: () => { const a = []; for (let i = 0; i < 55; i++) if (alive[i]) a.push({ i, x: ax[i], yr: ayr[i], drawn: drawn[i] }); return a; },
  setPlayerX: x => { player.x = x; },
  spawnAlienShot: (kind, x, yr) => { const s = kind === "rolling" ? rolling : kind === "plunger" ? plunger : squiggly; Object.assign(s, { active: true, x, yr, steps: 1, f: 0, blow: 0 }); },
  firePlayerShot: () => { if (pshot.st === 0) { pshot.st = 1; pshot.x = player.x + 8; pshot.yr = 0x28; } },
  forceSaucer: () => { tillSaucer = 1; },
  shieldPixels: () => { let n = 0; for (let y = 192; y < 208; y++) for (let x = 0; x < W; x++) n += bg[y * W + x]; return n; },
  linePixels: () => { let n = 0; for (let x = 0; x < W; x++) n += bg[239 * W + x]; return n; },
  killAlien: i => { alive[i] = 0; countAliens(); },
  run: n => { for (let i = 0; i < n; i++) update(); render(); return frame; },
  pressStart: () => { startLatch = true; },
  pause: v => { hookPaused = !!v; },
  canvas: off
};

/* ---------- loop ---------- */
toAttract();
fit();
let last = performance.now(), acc = 0, hookPaused = false; const STEP = 1000 / HZ;
function loop(t) {
  acc += Math.min(250, t - last); last = t;
  if (hookPaused) acc = 0;
  while (acc >= STEP) { update(); acc -= STEP; }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
})();
