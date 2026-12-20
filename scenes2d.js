// 🐙 Boss / 💣 Bom / 🪢 Kéo co – cảnh 2D vẽ bằng canvas cho màn chiếu của cô (cùng kiểu race2d.js)
import { DEF, MAP, PATH, DIG_PT, pathAt, towerList, wallList, tStat, waveNo, waveAt, bossWave, WaveSim, underground } from './eco.js?v=11';
const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
const EMOC = new Map(); // bộ đệm emoji đã vẽ (xem Scene.emoji)
const FONT = '"Lilita One","Baloo 2",system-ui,sans-serif', FW = 400;
const PAL = ['#ff4d6d', '#14b8a6', '#ff9f1c', '#5b6cff', '#c04cfd', '#2fbf4a', '#ff6b35', '#1e90ff', '#e84393', '#00a6a6', '#f4c20d', '#8e5cff'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = k => 1 - (1 - clamp(k, 0, 1)) ** 3;
const easeInOut = k => (k = clamp(k, 0, 1), k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const byJoin = list => [...list].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
const colorsOf = list => { const m = {}; byJoin(list).forEach((p, i) => { m[p.id] = PAL[i % PAL.length]; }); return m; };

// ---------- hình vẽ bằng ChatGPT (art/*.webp, cắt từ tấm sprite – nguồn ở yumi-art/class-game) ----------
const ART_V = 2, ART = new Map();
export function art(name) {
  let im = ART.get(name);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = `art/${name}.webp?v=${ART_V}`; ART.set(name, im); im.decode().then(() => { im._ok = 1; }, () => { im._ok = 1; }); } // QA 20/12: giải mã trước (ngoài luồng chính) → hình mới hiện ra không làm khựng khung
  return im._ok && im.complete && im.naturalWidth ? im : null;
}
export const preloadArt = names => names.forEach(art);

// ---------- khung chung: vòng lặp, hạt, chữ bay, rung, chớp ----------
export class Scene {
  constructor(canvas, opt = {}) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.opt = opt;
    this.sfx = opt.sfx || (() => {}); this.now = opt.now || (() => Date.now());
    this.parts = []; this.texts = []; this.rings = [];
    this.shk = 0; this.shkA = 0; this.shkD = 1; this.flash = 0; this.flashC = '255,255,255';
    this.t = 0; this.last = performance.now(); this.sprites = new Map();
    this.init();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement);
    this.resize();
    const loop = now => {
      if (!this.cv.isConnected) { this.ro.disconnect(); return; }
      const rdt = Math.min(0.05, (now - this.last) / 1000), dt = rdt * (this.slowT > 0 ? 0.3 : 1); this.last = now; this.t += dt; // slowT = chuyển động chậm (đòn kết liễu)
      if (this.slowT > 0) this.slowT -= rdt;
      this.step(dt); this.stepFx(dt); this.frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  init() {}
  step() {}
  resize() {
    const w = this.cv.parentElement.clientWidth || 800, h = this.opt.fit ? Math.max(120, this.cv.parentElement.clientHeight || 240) // fit: điện thoại chia đôi – cảnh lấp đầy ô chứa
      : Math.round(clamp(innerHeight - (this.opt.reserve ?? 290), this.opt.minH ?? 340, this.opt.maxH ?? 620));
    if (w === this.w && h === this.h) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.w = w; this.h = h; this.dpr = dpr;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
  }
  stepFx(dt) {
    this.parts = this.parts.filter(p => {
      p.age += dt; if (p.age < 0) return true;
      if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.spin += dt * 6;
      return p.age < p.life;
    });
    if (this.parts.length > 1400) this.parts.splice(0, this.parts.length - 1400);
    this.texts = this.texts.filter(x => (x.age += dt) < x.life);
    this.rings = this.rings.filter(r => (r.age += dt) < r.life);
    this.shk = Math.max(0, this.shk - dt); this.flash = Math.max(0, this.flash - dt * 2.2);
  }
  frame() {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.save();
    if (this.shk > 0) { const a = this.shkA * (this.shk / this.shkD); g.translate(rnd(-a, a), rnd(-a, a)); }
    this.draw();
    this.drawRings(); this.drawParts(); this.drawTexts();
    this.over?.();
    g.restore();
    if (this.flash > 0) { g.fillStyle = `rgba(${this.flashC},${this.flash * 0.6})`; g.fillRect(0, 0, this.w, this.h); }
  }
  shake(a, d = 0.45) { const cur = this.shk > 0 ? this.shkA * (this.shk / this.shkD) : 0; if (a >= cur) { this.shkA = a; this.shk = d; this.shkD = d; } }
  burst(x, y, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.ang != null ? o.ang + rnd(-(o.spread ?? 0.6), o.spread ?? 0.6) : rnd(0, Math.PI * 2), v = rnd(o.v0 ?? 80, o.v1 ?? 260);
      this.parts.push({ x: x + rnd(-(o.jx || 0), o.jx || 0), y: y + rnd(-(o.jy || 0), o.jy || 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g ?? 300,
        life: rnd(o.l0 ?? 0.5, o.l1 ?? 1), age: -(o.delay || 0) - rnd(0, o.stagger || 0), r: rnd(o.r0 ?? 2, o.r1 ?? 5),
        c: Array.isArray(o.c) ? o.c[i % o.c.length] : o.c || '#fff', kind: o.kind || '', drag: o.drag || 0, grow: o.grow || 0, spin: rnd(0, 6) });
    }
  }
  ring(x, y, r1, c = '#fff', life = 0.6, w = 8) { this.rings.push({ x, y, r1, c, life, w, age: 0 }); }
  say(x, y, txt, c = '#fff', size = 40, o = {}) { this.texts.push({ x, y, txt, c, size, age: 0, life: o.life || 1.3, rise: o.rise ?? 60, stroke: o.stroke || 'rgba(0,0,0,.6)', star: o.star }); }
  drawRings() {
    const g = this.g;
    this.rings.forEach(r => { const k = r.age / r.life; g.globalAlpha = 1 - k; g.strokeStyle = r.c; g.lineWidth = r.w * (1 - k) + 1; g.beginPath(); g.arc(r.x, r.y, r.r1 * easeOut(k), 0, 7); g.stroke(); });
    g.globalAlpha = 1;
  }
  drawParts() {
    const g = this.g;
    this.parts.forEach(p => {
      if (p.age < 0) return;
      const k = p.age / p.life;
      g.globalAlpha = Math.max(0, p.kind === 'smoke' ? 0.55 * (1 - k) : 1 - k * k);
      g.fillStyle = p.c;
      if (p.kind === 'conf') { g.save(); g.translate(p.x, p.y); g.rotate(p.spin); g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); }
      else if (p.kind === 'streak') { g.strokeStyle = p.c; g.lineWidth = p.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); g.stroke(); }
      else if (p.kind === 'star') this.star(p.x, p.y, p.r * (1 - k * 0.5), p.spin);
      else { g.beginPath(); g.arc(p.x, p.y, Math.max(0.5, p.r * (1 + p.grow * k)), 0, 7); g.fill(); }
    });
    g.globalAlpha = 1;
  }
  drawTexts() {
    const g = this.g;
    this.texts.forEach(x => {
      const k = x.age / x.life, pop = k < 0.12 ? 0.5 + (k / 0.12) * 0.7 : k < 0.2 ? 1.2 - ((k - 0.12) / 0.08) * 0.2 : 1;
      const s = x.size * pop, y = x.y - easeOut(k) * x.rise;
      g.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      if (x.star) { g.fillStyle = x.star; this.star(x.x, y - s * 0.3, s * 1.25, 0, 12, 0.62); }
      // QA 20/12: chữ bay vẽ sẵn 1 lần (ở cỡ lớn nhất ×1.2) rồi drawImage co giãn – strokeText chữ + emoji mỗi khung làm King of the hill còn 20 fps trên máy chậm
      let c = x._spr; const T = g.getTransform(), dpr = Math.min(3, Math.max(1, Math.round(Math.hypot(T.a, T.b) * 4) / 4));
      if (!c || c._dpr !== dpr) {
        const S = x.size * 1.2, lw = Math.max(4, S * 0.16), font = `${FW} ${S}px ${FONT}`; c = document.createElement('canvas'); const q = c.getContext('2d'); q.font = font;
        const w = Math.ceil(q.measureText(x.txt).width + lw * 2 + 6), h = Math.ceil(S * 1.5 + lw * 2);
        c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr)); q.scale(dpr, dpr); q.font = font; q.textAlign = 'center'; q.textBaseline = 'middle';
        q.lineJoin = 'round'; q.lineWidth = lw; q.strokeStyle = x.stroke; q.strokeText(x.txt, w / 2, h / 2); q.fillStyle = x.c; q.fillText(x.txt, w / 2, h / 2);
        c._w = w; c._h = h; c._dpr = dpr; x._spr = c;
      }
      const f = s / (x.size * 1.2); g.drawImage(c, x.x - (c._w * f) / 2, y - (c._h * f) / 2, c._w * f, c._h * f);
    });
    g.globalAlpha = 1; g.textBaseline = 'alphabetic';
  }
  star(x, y, r, rot = 0, n = 5, inner = 0.45) {
    const g = this.g; g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n - Math.PI / 2, rr = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }
  // emoji vẽ sẵn ra canvas phụ (256px) để phóng to / tô màu khi trúng đòn
  sprite(e, tint) {
    const key = e + '|' + (tint || ''); let c = this.sprites.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 320;
    const x = c.getContext('2d');
    x.font = `256px ${EMOJI}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 160, 172);
    if (tint) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = tint; x.fillRect(0, 0, 320, 320); }
    this.sprites.set(key, c); return c;
  }
  drawSprite(e, x, y, size, o = {}) {
    const g = this.g, s = size * 1.25;
    g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.sx || o.sy) g.scale(o.sx || 1, o.sy || 1);
    g.globalAlpha = o.alpha ?? 1;
    g.drawImage(this.sprite(e), -s / 2, -s / 2, s, s);
    if (o.tint && o.tintA > 0) { g.globalAlpha = (o.alpha ?? 1) * clamp(o.tintA, 0, 1); g.drawImage(this.sprite(e, o.tint), -s / 2, -s / 2, s, s); }
    g.restore();
  }
  // vẽ hình art: (x,y) = điểm neo (mặc định giữa-đáy), cao h (hoặc o.scale theo pixel gốc)
  pic(name, x, y, h, o = {}) {
    const im = art(name); if (!im) return false;
    const g = this.g, sc = o.scale ?? h / im.naturalHeight, w = im.naturalWidth * sc, hh = im.naturalHeight * sc, ax = o.ax ?? 0.5, ay = o.ay ?? 1;
    g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.flip) g.scale(-1, 1); if (o.sx || o.sy) g.scale(o.sx || 1, o.sy || 1);
    g.globalAlpha = (o.alpha ?? 1) * g.globalAlpha; if (o.filter) g.filter = o.filter;
    if (o.crop) { g.beginPath(); g.rect(-w * ax - 2, -hh * ay + o.crop[0] * hh, w + 4, (o.crop[1] - o.crop[0]) * hh); g.clip(); }
    if (o.clip) { g.beginPath(); o.clip.forEach(([cx, cy, rx, ry]) => { g.moveTo((cx - ax + rx) * w, (cy - ay) * hh); g.ellipse((cx - ax) * w, (cy - ay) * hh, rx * w, ry * hh, 0, 0, 7); }); g.clip(); }
    g.drawImage(im, -w * ax, -hh * ay, w, hh);
    if (o.tint && o.tintA > 0) { g.filter = 'none'; g.globalAlpha = (o.alpha ?? 1) * clamp(o.tintA, 0, 1); g.drawImage(this.tinted(name, o.tint), -w * ax, -hh * ay, w, hh); }
    g.restore(); return true;
  }
  picScale(name, h) { const im = art(name); return im ? h / im.naturalHeight : 0; }
  tinted(name, c) {
    const key = name + '#' + c; let cv = this.sprites.get(key);
    if (cv) return cv;
    const im = art(name); cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const x = cv.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = c; x.fillRect(0, 0, cv.width, cv.height);
    this.sprites.set(key, cv); return cv;
  }
  // nền phủ kín: điểm fy (0–1 theo chiều cao ảnh) nằm ở dòng sy của màn
  cover(name, fy = 0.5, sy = this.h / 2) {
    const im = art(name); if (!im) return null;
    const s = Math.max(this.w / im.naturalWidth, this.h / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
    const oy = clamp(sy - fy * h, this.h - h, 0), ox = (this.w - w) / 2;
    this.g.drawImage(im, ox, oy, w, h);
    return { s, ox, oy, y: f => oy + f * h, x: f => ox + f * w };
  }
  emoji(e, x, y, size) { // QA 20/12: emoji vẽ sẵn 1 lần theo cỡ (làm tròn 4px) rồi drawImage – fillText emoji mỗi khung (cỡ đổi liên tục) rất nặng trên máy yếu
    size = Math.max(6, size); const g = this.g, T = g.getTransform(), dpr = Math.min(3, Math.max(1, Math.round(Math.hypot(T.a, T.b) * 4) / 4)), s = Math.ceil(size / 4) * 4, k = e + '|' + s + '|' + Math.round(dpr * 4);
    let c = EMOC.get(k);
    if (!c) {
      const p = Math.ceil(s * 1.5); c = document.createElement('canvas'); c.width = c.height = Math.max(1, Math.ceil(p * dpr));
      const q = c.getContext('2d'); q.scale(dpr, dpr); q.font = `${s}px ${EMOJI}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(e, p / 2, p / 2);
      if (EMOC.size > 400) EMOC.clear(); EMOC.set(k, c);
    }
    const d = size * 1.5; g.font = `${size}px ${EMOJI}`; g.textAlign = 'center'; g.drawImage(c, x - d / 2, y - d / 2, d, d);
  }
  rr(x, y, w, h, r) { const g = this.g; r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  label(x, y, txt, o = {}) {
    const g = this.g, fs = o.size || 16; g.font = `${FW} ${fs}px ${FONT}`;
    let t = txt; const maxW = o.maxW || 999;
    while (g.measureText(t).width > maxW && t.length > 2) t = t.slice(0, -2) + '…';
    const w = g.measureText(t).width + fs * 0.9, h = fs * 1.45;
    g.fillStyle = o.bg || 'rgba(255,255,255,.92)'; this.rr(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
    if (o.border) { g.lineWidth = 3; g.strokeStyle = o.border; g.stroke(); }
    g.fillStyle = o.c || '#2b1a10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + fs * 0.05); g.textBaseline = 'alphabetic';
  }
  avatar(x, y, r, p, ring, o = {}) {
    const g = this.g;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + r * 1.05, r * 0.9, r * 0.22, 0, 0, 7); g.fill();
    g.globalAlpha = p.online === false ? 0.45 : 1;
    g.fillStyle = o.bg || '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.lineWidth = Math.max(3, r * 0.14); g.strokeStyle = ring; g.stroke();
    this.drawSprite(p.avatar || '🙂', x, y + r * 0.03, r * 1.25, { tint: o.tint, tintA: o.tintA });
    g.globalAlpha = 1;
  }
  fireworks(cols, n = 6, y0 = 0.15, y1 = 0.5) {
    for (let b = 0; b < n; b++) {
      const x = rnd(this.w * 0.12, this.w * 0.88), y = rnd(this.h * y0, this.h * y1), c = cols[b % cols.length];
      this.burst(x, y, 40, { v0: 120, v1: 240, g: 110, l0: 1, l1: 1.4, r0: 2.5, r1: 3.5, c, delay: b * 0.25, drag: 0.6 });
      this.ring(x, y, 60, c, 0.5, 4);
    }
  }
  confetti(cols, n = 120) {
    for (let i = 0; i < n; i++) this.parts.push({ x: rnd(0, this.w), y: -10, vx: rnd(-50, 50), vy: rnd(50, 170), g: 50, life: 3.2, age: -rnd(0, 1.2), r: rnd(4, 7), c: cols[i % cols.length], kind: 'conf', spin: rnd(0, 6) });
  }
}

// =================== 🐙 BOSS: đấu trường dưới biển, mỗi em là 1 hiệp sĩ tung skill vào boss ===================
// 4 hiệp sĩ (art kn0–kn3 đứng, kn0a–kn3a tấn công); em thứ 5 trở đi dùng lại hình nhưng đổi màu (hue-rotate)
const KN = [
  { id: 'kn0', sk: 1, c: '#7dd3fc', c2: '#e0f2fe' }, // khiên xanh → giáo băng
  { id: 'kn1', sk: 0, c: '#ff8c1a', c2: '#ffe08a' }, // lửa → cầu lửa
  { id: 'kn2', sk: 3, c: '#4ade80', c2: '#dcfce7' }, // pháp sư lá → vầng sáng xanh
  { id: 'kn3', sk: 2, c: '#facc15', c2: '#fef9c3' }, // sét → cầu sét
];
const knightOf = i => ({ ...KN[i % 4], hue: Math.floor(i / 4) * 115 });
export class BossFight extends Scene {
  init() {
    this.boss = null; this.dying = null; this.next = null; this.banner = null; this.victory = false; this.n = 3;
    this.prev = null; this.shots = []; this.fx = []; this.hpT = 0; this.hpShow = 0; this.hpLag = 0; this.max = 1; this.lagWait = 0;
    this.st = new Map(); this.list = []; this.fwT = 0;
    this.bubbles = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(2, 6), v: rnd(0.03, 0.08), w: rnd(0, 6) }));
    preloadArt(['bg-boss', 'boss0', 'boss1', 'boss2', 'trophy', ...KN.flatMap(k => [k.id, k.id + 'a']), 'boom', ...[0, 1, 2, 3].flatMap(i => ['sk' + i, 'hit' + i])]);
  }
  geo() {
    const W = this.w, H = this.h, floor = H * 0.86, kh = clamp(H * 0.37, 100, 240), bh = Math.min(H * 0.64, W * 0.33);
    return { W, H, floor, kh, bh, bx: W * 0.74, by: floor - bh * 0.5 };
  }
  ks(id) { let s = this.st.get(id); if (!s) this.st.set(id, s = { atk: 0, hurt: 0, hop: 0 }); return s; }
  heroPos(i, n) {
    const G = this.geo(), two = n > 4, half = Math.ceil(n / 2);
    const back = two ? i < half : i % 2 === 1, inRow = two ? (i < half ? half : n - half) : n, j = two ? (i < half ? i : i - half) : i;
    const x0 = G.W * 0.04, x1 = G.W * 0.56, step = Math.min(G.kh * 0.95, (x1 - x0) / Math.max(1, inRow));
    return { x: x0 + step * (j + 0.5) + (two && back ? step * 0.45 : 0), y: G.floor - (back ? G.kh * (two ? 0.2 : 0.07) : 0), s: back ? (two ? 0.84 : 0.93) : 1, back };
  }
  // info = bossInfo(game, list) + { e, name }
  update(info, list) {
    if (!info) return;
    this.list = byJoin(list); this.max = info.max;
    const pending = this.shots.reduce((s, x) => s + x.d, 0);
    if (!this.boss && !this.dying && !this.next) {
      this.n = info.n;
      if (info.done) this.victory = true; // hết boss: chỉ còn cúp
      else {
        this.boss = { e: info.e, name: info.name, lvl: info.lvl, enter: 0, hit: 0, laugh: 0, lunge: 0, landed: false };
        this.banner = { t: 0, a: `BOSS ${info.lvl + 1}/${info.n}`, b: info.name };
        this.hpShow = this.hpLag = info.hp;
      }
    } else if (this.boss && info.lvl !== this.boss.lvl) { // đòn kết liễu: ai vừa tăng điểm
      const hit = (this.prev && list.find(p => p.score > (this.prev[p.id]?.[0] ?? p.score))) || (this.lastHit && this.t - this.lastHit.t < 4 ? this.lastHit.p : null);
      this.kill(info, hit);
    }
    if (this.next && !this.next.done) this.next.info = info;
    this.hpT = info.hp;
    // C3: đòn gồng – kết quả (choáng / đập) chỉ chạy hiệu ứng 1 lần
    this.ch = info.ch; this.chGot = info.got || 0;
    const C = info.ch;
    if (!this.chInit) { this.chInit = true; this.chSeen = C?.st === 'done' ? C.at : null; } // mở trang giữa chừng: không chạy lại hiệu ứng cũ
    if (C?.st === 'done' && this.chSeen !== C.at) {
      this.chSeen = C.at;
      if (this.boss) {
        const G = this.geo();
        if (C.ok) { this.stunT = this.t; this.boss.hit = 1; this.flash = 0.7; this.flashC = '255,240,150'; this.shake(14, 0.5);
          this.burst(G.bx, G.by - G.bh * 0.3, 40, { kind: 'star', c: ['#ffe066', '#fff', '#ffb020'], v0: 120, v1: 360, g: 200, r0: 5, r1: 10 });
          this.say(G.bx, G.by - G.bh * 0.55, 'STUNNED!', '#ffe066', clamp(G.W * 0.06, 40, 80), { life: 1.8, stroke: '#7a2e00', star: 'rgba(255,170,30,.9)' });
          this.say(G.bx, G.by - G.bh * 0.2, `−${C.amt}`, '#fff', clamp(G.W * 0.045, 30, 60), { life: 1.6, stroke: '#7a1020' }); this.sfx('jackpot');
        } else { this.boss.lunge = 1; this.boss.laugh = 1; this.flash = 0.8; this.flashC = '255,60,60'; this.shake(30, 0.8);
          this.burst(G.W * 0.3, G.floor, 50, { ang: -Math.PI / 2, spread: 1.5, v0: 100, v1: 300, g: 300, kind: 'smoke', c: 'rgba(230,200,160,.75)', r0: 10, r1: 20, grow: 1.4, drag: 1.5, jx: G.W * 0.25 });
          this.say(G.W * 0.32, G.H * 0.38, 'SMASH!', '#ff6b6b', clamp(G.W * 0.07, 46, 90), { life: 1.6, stroke: '#3b0a0a' });
          this.say(G.bx, G.by - G.bh * 0.42, `+${C.amt}`, '#86efac', clamp(G.W * 0.045, 30, 60), { life: 1.6, stroke: '#14532d' }); this.sfx('boom'); }
      }
    }
    if (this.prev && this.boss) list.forEach(p => {
      const [s0, w0] = this.prev[p.id] || [p.score, p.wrong];
      if (p.score > s0) this.fire(p, p.score - s0);
      if (p.wrong > w0) this.strike(p, p.wrong - w0);
    });
    this.prev = Object.fromEntries(list.map(p => [p.id, [p.score, p.wrong]]));
    if (!this.shots.length) this.hpShow = this.boss ? info.hp : this.hpShow;
    else this.hpShow = Math.min(this.max, info.hp + pending);
  }
  kill(info, hitter) {
    const G = this.geo();
    this.slowT = 1.3; // C3: quay chậm đòn kết liễu + tên em đánh trúng
    if (hitter) this.say(G.W / 2, G.H * 0.62, `⚔ FINAL BLOW: ${hitter.name}`, '#fff', clamp(G.W * 0.045, 28, 56), { life: 2.6, rise: 14, stroke: '#3b0a6b', star: 'rgba(124,58,237,.9)' });
    this.dying = { ...this.boss, t: 0 }; this.boss = null; this.shots = []; this.banner = null;
    this.flash = 1; this.flashC = '255,255,255'; this.shake(26, 1);
    this.burst(G.bx, G.by, 160, { v0: 140, v1: 620, g: 160, l0: 0.7, l1: 1.6, r0: 3, r1: 9, c: ['#fff6a8', '#ffb347', '#ff6b35', '#ffffff', '#7dd3fc'], drag: 0.8 });
    this.burst(G.bx, G.by, 34, { v0: 40, v1: 160, g: -30, l0: 1.2, l1: 2.2, r0: 16, r1: 30, c: 'rgba(210,230,255,.75)', kind: 'smoke', grow: 1.6, drag: 1 });
    for (let k = 0; k < 6; k++) this.fx.push({ name: ['boom', 'hit1', 'hit2', 'hit3'][k % 4], x: G.bx + rnd(-G.bh * 0.35, G.bh * 0.35), y: G.by + rnd(-G.bh * 0.3, G.bh * 0.3), t: -k * 0.12, life: 0.55, size: G.bh * rnd(0.45, 0.8) });
    this.ring(G.bx, G.by, G.bh * 1.2, '#fff', 0.7, 16);
    this.say(G.W / 2, G.H * 0.42, 'DEFEATED!', '#ffd36b', clamp(G.W * 0.08, 50, 96), { life: 1.9, rise: 26, stroke: '#7a2e00', star: 'rgba(255,90,40,.9)' });
    this.sfx('jackpot');
    this.next = info.done ? { done: true, at: 1.5 } : { info, at: 1.7 };
    this.hpShow = 0; this.hpLag = 0;
  }
  fire(p, d) {
    const G = this.geo(), i = Math.max(0, this.list.findIndex(x => x.id === p.id)), pos = this.heroPos(i, this.list.length), k = knightOf(i), h = G.kh * pos.s;
    const crit = d > 10;
    this.ks(p.id).atk = 1; this.lastHit = { p, t: this.t };
    this.shots.push({ x0: pos.x + h * 0.5, y0: pos.y - h * 0.48, x1: G.bx + rnd(-G.bh * 0.18, G.bh * 0.05), y1: G.by + rnd(-G.bh * 0.15, G.bh * 0.15),
      t: -0.14, dur: crit ? 0.5 : 0.42, d, crit, k, arc: rnd(0.04, 0.12), x: pos.x, y: pos.y - h * 0.5, a: 0 });
    if (crit) { this.say(pos.x, pos.y - h * 1.15, 'CRIT!', '#ffd36b', clamp(G.kh * 0.28, 26, 46), { stroke: '#9a3412', life: 1 }); this.sfx('magic'); }
  }
  strike(p, dw) {
    const G = this.geo(), i = Math.max(0, this.list.findIndex(x => x.id === p.id)), pos = this.heroPos(i, this.list.length), h = G.kh * pos.s;
    if (this.boss) { this.boss.lunge = 1; this.boss.laugh = 1; }
    this.ks(p.id).hurt = 1;
    this.fx.push({ claw: true, x: pos.x, y: pos.y - h * 0.55, t: -0.15, life: 0.5, size: h * 0.9 });
    this.burst(pos.x, pos.y - h * 0.5, 14, { v0: 60, v1: 200, g: 300, l0: 0.3, l1: 0.6, r0: 2, r1: 4, c: ['#fff', '#fca5a5'], kind: 'streak', delay: 0.15 });
    this.say(pos.x, pos.y - h * 1.1, 'MISS', '#fecaca', clamp(G.kh * 0.2, 20, 34), { stroke: '#7f1d1d', life: 1.1 });
    this.burst(G.bx, G.by + G.bh * 0.25, 30, { ang: -Math.PI / 2, spread: 1.1, v0: 60, v1: 190, g: -50, l0: 0.9, l1: 1.4, r0: 3, r1: 7, c: ['#86efac', '#4ade80', '#bbf7d0'], kind: 'star', jx: G.bh * 0.35 });
    this.say(G.bx + rnd(-G.bh * 0.25, G.bh * 0.25), G.by - G.bh * 0.42, `+${dw * 5}`, '#86efac', clamp(G.kh * 0.24, 26, 40), { stroke: '#14532d', star: 'rgba(34,197,94,.85)' });
    this.sfx('lose');
  }
  step(dt) {
    const G = this.geo();
    this.bubbles.forEach(b => { b.y -= b.v * dt; if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); } });
    this.st.forEach(s => { s.atk = Math.max(0, s.atk - dt * 2.2); s.hurt = Math.max(0, s.hurt - dt * 1.6); s.hop = (s.hop + dt) % 10; });
    const b = this.boss;
    if (b) {
      b.enter = Math.min(1, b.enter + dt / 0.75); b.hit = Math.max(0, b.hit - dt * 4); b.laugh = Math.max(0, b.laugh - dt * 1.3); b.lunge = Math.max(0, b.lunge - dt * 2.2);
      if (b.enter >= 1 && !b.landed) { b.landed = true; this.shake(16, 0.5); this.burst(G.bx, G.floor, 30, { ang: -Math.PI / 2, spread: 1.4, v0: 80, v1: 240, g: 200, l0: 0.6, l1: 1.1, r0: 8, r1: 16, c: 'rgba(230,210,170,.7)', kind: 'smoke', grow: 1.2, drag: 2, jx: G.bh * 0.3 }); }
    }
    if (this.dying) { this.dying.t += dt; if (this.dying.t > 1.3) this.dying = null; }
    if (this.next) {
      this.next.at -= dt;
      if (this.next.at <= 0) {
        const nx = this.next; this.next = null;
        if (nx.done) { this.victory = true; this.fwT = 0; this.confetti(['#ffd36b', '#ff4d6d', '#14b8a6', '#5b6cff', '#fff'], 160); this.say(G.W / 2, G.H * 0.4, 'VICTORY!', '#ffd36b', clamp(G.W * 0.1, 60, 120), { life: 3.2, rise: 10, stroke: '#7a2e00', star: 'rgba(255,140,30,.9)' }); }
        else {
          const i = nx.info;
          this.boss = { e: i.e, name: i.name, lvl: i.lvl, enter: 0, hit: 0, laugh: 0, lunge: 0, landed: false };
          this.banner = { t: 0, a: `BOSS ${i.lvl + 1}/${i.n}`, b: i.name };
          this.hpShow = this.hpLag = i.hp; this.max = i.max; this.prev = null;
          this.sfx('start');
        }
      }
    }
    if (this.victory) { this.fwT -= dt; if (this.fwT <= 0) { this.fwT = 1.1; this.fireworks(['#ffd36b', '#ff4d6d', '#14b8a6', '#c04cfd', '#fff'], 3, 0.12, 0.45); } }
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 2.2) this.banner = null; }
    this.fx = this.fx.filter(f => (f.t += dt) < f.life);
    // skill bay tới boss
    this.shots = this.shots.filter(s => {
      s.t += dt; if (s.t < 0) return true;
      const k = Math.min(1, s.t / s.dur), x = lerp(s.x0, s.x1, k), y = lerp(s.y0, s.y1, k) - Math.sin(k * Math.PI) * G.H * s.arc;
      s.a = Math.atan2(y - s.y, x - s.x); s.x = x; s.y = y;
      const n = Math.random() < dt * 90 ? 2 : 0;
      for (let q = 0; q < n; q++) this.parts.push({ x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: rnd(-40, 10), vy: rnd(-30, 30), g: 0, life: 0.4, age: 0, r: s.crit ? rnd(4, 8) : rnd(3, 5), c: Math.random() < 0.5 ? s.k.c : s.k.c2, kind: '', spin: 0, grow: -0.7 });
      if (k < 1) return true;
      this.impact(s); return false;
    });
    if (!this.shots.length && this.boss) this.hpShow = this.hpT;
    if (this.hpLag > this.hpShow) { this.lagWait -= dt; if (this.lagWait <= 0) this.hpLag = Math.max(this.hpShow, this.hpLag - this.max * dt * 0.6); }
    else { this.hpLag = this.hpShow; this.lagWait = 0.35; }
  }
  impact(s) {
    const G = this.geo();
    if (this.boss) this.boss.hit = 1;
    this.fx.push({ name: s.k.sk ? 'hit' + s.k.sk : 'boom', x: s.x, y: s.y, t: 0, life: s.crit ? 0.55 : 0.42, size: G.bh * (s.crit ? 0.8 : 0.48), rot: rnd(-0.4, 0.4) });
    this.burst(s.x, s.y, s.crit ? 50 : 26, { v0: 100, v1: s.crit ? 480 : 300, g: 200, l0: 0.35, l1: 0.8, r0: 2, r1: s.crit ? 7 : 5, c: [s.k.c, '#ffffff', s.k.c2], kind: 'streak', drag: 1.5 });
    this.burst(s.x, s.y, s.crit ? 10 : 5, { v0: 40, v1: 160, g: 0, l0: 0.5, l1: 0.8, r0: 5, r1: 10, c: s.k.c2, kind: 'star', drag: 2 });
    this.ring(s.x, s.y, s.crit ? 130 : 70, s.crit ? '#ffd36b' : s.k.c, 0.45, s.crit ? 12 : 7);
    this.shake(s.crit ? 18 : 8, s.crit ? 0.5 : 0.25);
    if (s.crit) { this.flash = 0.45; this.flashC = '255,230,120'; }
    this.say(s.x + rnd(-20, 20), s.y - G.bh * 0.2, `−${s.d}`, s.crit ? '#ffd36b' : '#fff', s.crit ? clamp(G.W * 0.06, 46, 76) : clamp(G.W * 0.04, 30, 50), { stroke: s.crit ? '#9a3412' : '#7f1d1d', star: s.crit ? 'rgba(255,90,40,.9)' : null });
    this.sfx(s.crit ? 'boom' : 'hit');
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, floor } = G, t = this.t;
    if (!this.cover('bg-boss', 0.8, floor + H * 0.04)) {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a78b8'); gr.addColorStop(0.6, '#0c4479'); gr.addColorStop(1, '#c8a46a');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    // tối viền cho nổi nhân vật
    let gr = g.createRadialGradient(W / 2, H * 0.55, H * 0.3, W / 2, H * 0.55, W * 0.75);
    gr.addColorStop(0, 'rgba(0,20,60,0)'); gr.addColorStop(1, 'rgba(0,15,45,.45)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.5;
    this.bubbles.forEach(b => { g.beginPath(); g.arc(b.x * W + Math.sin(t * 2 + b.w) * 6, b.y * H, b.r, 0, 7); g.stroke(); });
    this.drawBoss(G);
    // hiệp sĩ: hàng sau vẽ trước
    const n = this.list.length;
    this.list.map((p, i) => ({ p, i, pos: this.heroPos(i, n) })).sort((a, b) => a.pos.y - b.pos.y).forEach(o => this.drawKnight(o, G));
    // skill đang bay
    this.shots.forEach(s => {
      if (s.t < 0) return;
      const h = G.kh * (s.crit ? 0.55 : 0.36);
      g.save(); g.globalCompositeOperation = 'lighter';
      gr = g.createRadialGradient(s.x, s.y, 1, s.x, s.y, h * 0.9); gr.addColorStop(0, s.k.c2); gr.addColorStop(0.4, s.k.c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.55; g.fillStyle = gr; g.beginPath(); g.arc(s.x, s.y, h * 0.9, 0, 7); g.fill(); g.restore();
      this.pic('sk' + s.k.sk, s.x, s.y, h, { ax: 0.62, ay: 0.5, rot: s.a });
    });
    // hiệu ứng nổ / vuốt boss
    this.fx.forEach(f => {
      if (f.t < 0) return;
      const k = f.t / f.life;
      if (f.claw) return this.claw(f, k);
      const sc = 0.5 + easeOut(k / 0.4) * 0.7, a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      this.pic(f.name, f.x, f.y, f.size * sc, { ax: 0.5, ay: 0.5, alpha: a, rot: f.rot || 0 });
    });
    this.hpBar(G);
  }
  drawBoss(G) {
    const g = this.g, t = this.t, B = this.boss || this.dying, { W, H, floor } = G;
    if (B) {
      const dy = this.dying && !this.boss ? this.dying : null;
      const e = B.enter ?? 1, drop = e < 1 ? (1 - easeOut(e)) * -H : 0;
      const bob = Math.sin(t * 2) * G.bh * 0.015, breathe = 1 + Math.sin(t * 2.4) * 0.025;
      let x = G.bx - Math.sin((B.lunge || 0) * Math.PI) * W * 0.07, y = floor + bob + drop, rot = Math.sin(t * 1.2) * 0.025, alpha = 1, sz = G.bh;
      if (B.hit > 0) { x += B.hit * G.bh * 0.06 + rnd(-1, 1) * G.bh * 0.02 * B.hit; rot += 0.06 * B.hit; }
      if (B.laugh > 0) { y -= Math.abs(Math.sin(B.laugh * Math.PI * 3)) * G.bh * 0.04; }
      if (dy) { const k = dy.t / 1.3; rot = Math.sin(k * 30) * 0.15 * (1 - k); sz *= 1 - k * 0.35; alpha = 1 - k * k; y += k * G.bh * 0.2; }
      // bóng + hào quang đỏ
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(G.bx, floor + 4, G.bh * 0.42 * Math.max(0, Math.min(1, e)), G.bh * 0.07, 0, 0, 7); g.fill();
      const gr = g.createRadialGradient(x, y - sz * 0.5, sz * 0.15, x, y - sz * 0.5, sz * 0.75);
      gr.addColorStop(0, `rgba(255,60,90,${0.3 * alpha})`); gr.addColorStop(1, 'rgba(255,60,90,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y - sz * 0.5, sz * 0.75, 0, 7); g.fill();
      const ok = this.pic('boss' + Math.min(2, B.lvl || 0), x, y, sz, { rot, sx: 2 - breathe, sy: breathe, alpha, tint: '#ffffff', tintA: B.hit * 0.8 + (dy ? 0.4 + dy.t * 0.5 : 0) });
      if (!ok) this.drawSprite(B.e, x, y - sz * 0.5, sz * 0.8, { rot, alpha, tint: '#ffffff', tintA: B.hit * 0.85 });
      if (B.laugh > 0.25 && !dy) this.label(x - sz * 0.3, y - sz * 1.02, 'HA HA!', { size: clamp(G.bh * 0.07, 14, 24), bg: '#fff', c: '#b91c1c' });
    }
    if (this.victory && !this.dying) {
      const bob = Math.sin(t * 3) * 8, gr = g.createRadialGradient(G.bx, G.by, 10, G.bx, G.by, G.bh * 0.8);
      gr.addColorStop(0, 'rgba(255,230,120,.6)'); gr.addColorStop(1, 'rgba(255,230,120,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(G.bx, G.by, G.bh * 0.8, 0, 7); g.fill();
      if (!this.pic('trophy', G.bx, G.by + G.bh * 0.3 + bob, G.bh * 0.7, { rot: Math.sin(t * 2) * 0.06 })) this.drawSprite('🏆', G.bx, G.by + bob, G.bh * 0.6);
    }
  }
  drawKnight({ p, i, pos }, G) {
    const g = this.g, t = this.t, s = this.ks(p.id), k = knightOf(i), h = G.kh * pos.s;
    const sc = this.picScale(k.id, h);
    let x = pos.x, y = pos.y;
    const atk = s.atk > 0, hurt = s.hurt;
    if (atk) x += Math.sin(Math.min(1, (1 - s.atk) * 1.6) * Math.PI) * h * 0.28;
    if (hurt > 0) x -= Math.sin(hurt * Math.PI) * h * 0.18;
    if (this.victory) y -= Math.abs(Math.sin(t * 6 + i)) * h * 0.18;
    g.globalAlpha = p.online === false ? 0.45 : 1;
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(pos.x, pos.y + 2, h * 0.32, h * 0.06, 0, 0, 7); g.fill();
    if (atk) { // vệt sáng màu hệ khi lao tới
      const gr = g.createRadialGradient(x + h * 0.3, y - h * 0.45, 2, x + h * 0.3, y - h * 0.45, h * 0.6);
      gr.addColorStop(0, k.c + 'aa'); gr.addColorStop(1, k.c + '00'); g.fillStyle = gr; g.beginPath(); g.arc(x + h * 0.3, y - h * 0.45, h * 0.6, 0, 7); g.fill();
    }
    const o = { scale: sc || undefined, filter: k.hue ? `hue-rotate(${k.hue}deg)` : undefined, tint: '#ff4040', tintA: hurt * 0.6, sy: atk ? 1 : 1 + Math.sin(t * 3 + i) * 0.015 };
    const ok = sc && this.pic(atk ? k.id + 'a' : k.id, x + (atk ? h * 0.06 : 0), y, h, o);
    if (!ok) this.avatar(x, y - h * 0.4, h * 0.3, p, k.c);
    if (hurt > 0.3) for (let q = 0; q < 3; q++) this.emoji('⭐', x + Math.cos(t * 6 + q * 2.1) * h * 0.22, y - h * 1.02 + Math.sin(t * 6 + q * 2.1) * h * 0.05, h * 0.12);
    // biển tên: con vật + tên + sát thương
    const fs = clamp(h * 0.12, 12, 19);
    this.label(pos.x, pos.y + fs * 1.05, `${p.avatar} ${p.name}`, { size: fs, maxW: Math.max(70, h * 0.95), border: k.c });
    this.label(pos.x, pos.y + fs * 2.55, `⚔️ ${p.score}`, { size: fs * 0.85, bg: 'rgba(20,10,40,.8)', c: '#ffe28a' });
    g.globalAlpha = 1;
  }
  claw(f, k) {
    const g = this.g, a = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5, L = f.size, p = Math.min(1, k / 0.35);
    g.save(); g.translate(f.x, f.y); g.rotate(-0.7); g.lineCap = 'round';
    for (let q = -1; q <= 1; q++) {
      g.globalAlpha = a; g.strokeStyle = '#fff'; g.lineWidth = L * 0.06;
      g.beginPath(); g.moveTo(-L * 0.5, q * L * 0.2); g.quadraticCurveTo(0, q * L * 0.2 + L * 0.12, -L * 0.5 + L * p, q * L * 0.2); g.stroke();
      g.strokeStyle = '#ef4444'; g.lineWidth = L * 0.025; g.stroke();
    }
    g.restore(); g.globalAlpha = 1;
  }
  hpBar(G) {
    const g = this.g, { W } = G, bh = clamp(G.H * 0.06, 24, 36), x = W * 0.22, w = W * 0.56, y = clamp(G.H * 0.085, 32, 50);
    const name = this.victory ? 'All bosses defeated!' : this.boss ? `${this.boss.name}  ·  BOSS ${this.boss.lvl + 1}/${this.n}` : '…';
    g.font = `${FW} ${clamp(bh * 0.72, 17, 26)}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 6; g.strokeStyle = 'rgba(20,0,30,.75)'; g.strokeText(name, W / 2, y - 9); g.fillStyle = '#ffe28a'; g.fillText(name, W / 2, y - 9);
    const hp = this.victory ? 0 : this.hpShow, k = clamp(hp / (this.max || 1), 0, 1), kl = clamp(this.hpLag / (this.max || 1), 0, 1);
    g.fillStyle = 'rgba(20,8,35,.85)'; this.rr(x - 4, y - 4, w + 8, bh + 8, (bh + 8) / 2); g.fill();
    g.save(); this.rr(x, y, w, bh, bh / 2); g.clip();
    g.fillStyle = '#3b1d4a'; g.fillRect(x, y, w, bh);
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w * kl, bh);
    const gr = g.createLinearGradient(0, y, 0, y + bh);
    const [c1, c2] = k > 0.5 ? ['#ff5d73', '#d61f45'] : k > 0.25 ? ['#ff9f43', '#e8590c'] : ['#ffd43b', '#f08c00'];
    gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillRect(x, y, w * k, bh);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y + 3, w * k, bh * 0.22);
    g.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 1; i < 10; i++) g.fillRect(x + (w * i) / 10 - 1, y, 2, bh);
    g.restore();
    g.lineWidth = 3; g.strokeStyle = '#ffd36b'; this.rr(x, y, w, bh, bh / 2); g.stroke();
    g.font = `${FW} ${bh * 0.62}px ${FONT}`; g.textBaseline = 'middle';
    const txt = `${Math.max(0, Math.round(hp))} / ${this.max}`;
    g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(txt, W / 2, y + bh / 2 + 1); g.fillStyle = '#fff'; g.fillText(txt, W / 2, y + bh / 2 + 1);
    g.textBaseline = 'alphabetic';
    // chân dung boss
    const r = bh * 1.15, cx = x - r * 0.55, cy = y + bh / 2;
    g.fillStyle = '#2b1340'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, r - 3, 0, 7); g.clip();
    const B = this.boss || this.dying;
    if (this.victory) { if (!this.pic('trophy', cx, cy + r * 0.75, r * 1.6)) this.emoji('🏆', cx, cy, r * 1.2); }
    else if (B && !this.pic('boss' + Math.min(2, B.lvl || 0), cx, cy + r * 0.95, r * 1.9)) this.emoji(B.e, cx, cy, r * 1.3);
    g.restore();
    g.lineWidth = 4; g.strokeStyle = '#ffd36b'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
  }
  over() {
    this.chargeUi();
    const b = this.banner; if (!b) return;
    const g = this.g, W = this.w, H = this.h, k = b.t / 2.2, a = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
    const y = H * 0.45, bh = clamp(H * 0.22, 90, 150), slide = (1 - easeOut(Math.min(1, b.t / 0.35))) * W;
    g.globalAlpha = a * 0.85; g.fillStyle = '#1a0b2e'; g.fillRect(0, y - bh / 2, W, bh);
    g.globalAlpha = a;
    g.fillStyle = '#e0364f';
    for (let x = -60 + ((b.t * 160) % 60); x < W + 60; x += 60) { g.beginPath(); g.moveTo(x, y - bh / 2); g.lineTo(x + 30, y - bh / 2); g.lineTo(x + 18, y - bh / 2 + 10); g.lineTo(x - 12, y - bh / 2 + 10); g.fill(); g.beginPath(); g.moveTo(x, y + bh / 2); g.lineTo(x + 30, y + bh / 2); g.lineTo(x + 18, y + bh / 2 - 10); g.lineTo(x - 12, y + bh / 2 - 10); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = `${FW} ${bh * 0.42}px ${FONT}`; g.lineWidth = 8; g.strokeStyle = '#7a1020'; g.strokeText('⚠ ' + b.a, W / 2 + slide, y - bh * 0.13); g.fillStyle = '#ffd36b'; g.fillText('⚠ ' + b.a, W / 2 + slide, y - bh * 0.13);
    g.font = `${FW} ${bh * 0.24}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(b.b, W / 2 - slide, y + bh * 0.25);
    g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
  }
}

// C3: boss đang gồng (bảng đỏ + thanh tiến độ + đồng hồ, boss phát sáng đỏ) / đang choáng (sao quay trên đầu)
BossFight.prototype.chargeUi = function () {
  const g = this.g, W = this.w, H = this.h, G = this.geo(), C = this.ch;
  if (this.boss && this.stunT != null && this.t - this.stunT < 3) {
    for (let k = 0; k < 5; k++) { const a = this.t * 4 + (k * Math.PI * 2) / 5; g.fillStyle = '#ffe066'; g.strokeStyle = '#7a2e00'; g.lineWidth = 2; this.star(G.bx + Math.cos(a) * G.bh * 0.32, G.by - G.bh * 0.5 + Math.sin(a) * G.bh * 0.07, G.bh * 0.05, a); g.stroke(); }
  }
  if (!this.boss || C?.st !== 'on') return;
  const now = this.now(), left = Math.max(0, C.until - now), pulse = 0.5 + 0.5 * Math.sin(this.t * 8);
  g.save(); g.globalCompositeOperation = 'lighter';
  const gl = g.createRadialGradient(G.bx, G.by, G.bh * 0.1, G.bx, G.by, G.bh * 0.75); gl.addColorStop(0, `rgba(255,40,40,${0.25 + pulse * 0.25})`); gl.addColorStop(1, 'rgba(255,40,40,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(G.bx, G.by, G.bh * 0.75, 0, 7); g.fill(); g.restore();
  const pw = clamp(W * 0.5, 320, 620), ph = clamp(H * 0.2, 80, 120), px = W / 2 - pw / 2, py = H * 0.2;
  g.fillStyle = 'rgba(60,8,12,.9)'; this.rr(px, py, pw, ph, 18); g.fill(); g.lineWidth = 4; g.strokeStyle = `rgba(255,${80 + pulse * 120},80,1)`; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${FW} ${ph * 0.26}px ${FONT}`; g.fillStyle = '#ffd36b';
  g.fillText('⚠ BOSS IS CHARGING! ⚠', W / 2, py + ph * 0.24);
  g.font = `${FW} ${ph * 0.19}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(`Answer right together to block: ${Math.min(this.chGot, C.need)}/${C.need}`, W / 2, py + ph * 0.52);
  const bw = pw * 0.8, bx = W / 2 - bw / 2, by = py + ph * 0.72, bhh = ph * 0.14;
  g.fillStyle = 'rgba(255,255,255,.18)'; this.rr(bx, by, bw, bhh, bhh / 2); g.fill();
  g.fillStyle = '#4ade80'; this.rr(bx, by, Math.max(bhh, bw * Math.min(1, this.chGot / C.need)), bhh, bhh / 2); g.fill();
  g.fillStyle = '#f87171'; g.fillRect(bx, by + bhh + 4, bw * (left / 20000), 3);
  g.textBaseline = 'alphabetic';
};

// =================== 💣 BOM: tiệc đêm, các em ngồi vòng tròn, bom bay qua lại ===================
export class BombParty extends Scene {
  init() {
    this.list = []; this.cols = {}; this.B = null; this.key = ''; this.prev = null;
    this.bomb = { x: 0, y: 0, fx: 0, fy: 0, k: 1, from: null, rot: 0, drop: 0 };
    this.soot = new Map(); this.hold = new Map(); this.result = null; this.blast = null; this.winT = 0;
    preloadArt(['bomb', 'ghost', 'boom', 'crown', ...ANIMALS.map((_, i) => 'an-' + i)]); this.trail = null; this.lastH = null;
    this.stars = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random() * 0.4, p: rnd(0, 6) }));
  }
  geo() { const W = this.w, H = this.h; return { W, H, cx: W / 2, cy: H * 0.6, rx: Math.min(W * 0.38, H * 0.95), ry: H * 0.27, ar: clamp(H * 0.065, 22, 40) }; }
  seat(i, n) { // chia đều theo chiều dài vòng elip (chia theo góc thì 2 đầu bị chen chúc)
    const G = this.geo(), key = `${n}|${G.rx | 0}|${G.ry | 0}`;
    if (this.seatK !== key) {
      const M = 720, pts = [], cum = [0];
      for (let k = 0; k <= M; k++) { const a = -Math.PI / 2 + (k * 2 * Math.PI) / M; pts.push([Math.cos(a), Math.sin(a)]); if (k) cum.push(cum[k - 1] + Math.hypot((pts[k][0] - pts[k - 1][0]) * G.rx, (pts[k][1] - pts[k - 1][1]) * G.ry)); }
      const tot = cum[M]; let k = 0; this.seatA = Array.from({ length: Math.max(1, n) }, (_, j) => { const L = (j * tot) / Math.max(1, n); while (k < M && cum[k + 1] < L) k++; return pts[k]; }); this.seatK = key;
    }
    const a = this.seatA[i] || [0, -1]; return { x: G.cx + a[0] * G.rx, y: G.cy + a[1] * G.ry };
  }
  holderSpot() {
    const G = this.geo(), i = this.list.findIndex(p => p.id === this.B?.holder);
    if (i < 0) return { x: G.cx, y: G.cy };
    const s = this.seat(i, this.list.length);
    return { x: lerp(s.x, G.cx, 0.36), y: lerp(s.y, G.cy, 0.36) };
  }
  update(list, B, result) {
    this.list = byJoin(list); this.cols = colorsOf(list); this.B = B || null;
    const G = this.geo();
    if (result?.kind === 'bomb' && !this.result) {
      this.result = result;
      const i = this.list.findIndex(p => p.id === result.win);
      if (i >= 0) { const s = this.seat(i, this.list.length); this.winT = 0; this.say(this.w / 2, this.h * 0.3, 'LAST ONE STANDING!', '#ffd36b', clamp(this.w * 0.055, 34, 70), { life: 4, rise: 8, stroke: '#7a2e00', star: 'rgba(255,140,30,.85)' }); this.confetti(['#ffd36b', '#ff4d6d', '#c084fc', '#fff'], 150); this.fireworks(['#ffd36b', '#fff', '#ff4d6d'], 4); this.ring(s.x, s.y, 120, '#ffd36b', 0.8, 10); }
    }
    if (this.prev) list.forEach(p => {
      const d = p.score - (this.prev[p.id] ?? p.score), i = this.list.findIndex(x => x.id === p.id);
      if (d > 0 && i >= 0) { const s = this.seat(i, this.list.length); this.say(s.x, s.y - G.ar * 1.3, '+' + d, '#ffd36b', 30, { stroke: '#7a4a00' }); }
    });
    this.prev = Object.fromEntries(list.map(p => [p.id, p.score]));
    const key = B ? B.n + B.state : '';
    if (key === this.key) return;
    const prev = this.key; this.key = key;
    if (B?.state === 'live') {
      const b = this.bomb;
      if (!prev || prev.endsWith('boom')) { b.fx = G.cx; b.fy = -60; b.drop = 1; if (prev) this.sfx('start'); }
      else { b.fx = b.x; b.fy = b.y; b.drop = 0; this.sfx('swap'); const T = this.holderSpot(), a = this.list.find(p => p.id === this.lastH), z = this.list.find(p => p.id === B.holder); if (a && z && a.id !== z.id) this.trail = { x0: b.x, y0: b.y, x1: T.x, y1: T.y, t: this.t, txt: `${a.name} ➜ ${z.name}` }; }
      b.k = 0;
    } else if (B?.state === 'boom' && prev) this.explode(B.victim);
    if (B?.state === 'live') this.lastH = B.holder;
  }
  explode(victim) {
    const b = this.bomb, x = b.x, y = b.y;
    this.flash = 1; this.flashC = '255,240,200'; this.shake(26, 0.9);
    this.ring(x, y, this.h * 0.7, '#fff', 0.6, 18); this.ring(x, y, this.h * 0.45, '#ffb347', 0.8, 10);
    this.burst(x, y, 120, { v0: 160, v1: 620, g: 260, l0: 0.5, l1: 1.2, r0: 3, r1: 9, c: ['#fff6a8', '#ffb347', '#ff6b35', '#e0364f'], drag: 1.2 });
    this.burst(x, y, 40, { v0: 200, v1: 520, g: 600, l0: 0.8, l1: 1.4, r0: 3, r1: 6, c: ['#2b2b2b', '#4b4b4b'], kind: 'conf' });
    this.burst(x, y, 34, { v0: 30, v1: 160, g: -40, l0: 1.4, l1: 2.4, r0: 16, r1: 30, c: ['rgba(90,90,100,.8)', 'rgba(140,140,150,.7)'], kind: 'smoke', grow: 1.6, drag: 1.2 });
    this.blast = { x, y, t: 0 };
    this.say(this.w / 2, this.h * 0.62, 'BOOM!', '#ffe14d', clamp(this.w * 0.09, 64, 120), { life: 1.6, rise: 20, stroke: '#b91c1c', star: '#ff6b35' });
    if (victim) { this.soot.set(victim, 2.2); const i = this.list.findIndex(p => p.id === victim); if (i >= 0) { const s = this.seat(i, this.list.length); this.say(s.x, s.y - 50, 'OUT! −50', '#ff4d6d', 40, { life: 2.4, stroke: '#fff' }); } }
    this.sfx('boom');
  }
  step(dt) {
    const b = this.bomb, live = this.B?.state === 'live';
    this.soot.forEach((v, k) => { v -= dt; v > 0 ? this.soot.set(k, v) : this.soot.delete(k); });
    if (!live) return;
    const T = this.holderSpot();
    b.k = Math.min(1, b.k + dt / (b.drop ? 0.8 : 0.55));
    const e = easeOut(b.k);
    b.x = lerp(b.fx, T.x, e);
    b.y = lerp(b.fy, T.y, e) - (b.drop ? 0 : Math.sin(b.k * Math.PI) * this.h * 0.22);
    b.rot += dt * (b.k < 1 ? 14 : 0);
    if (b.k >= 1) b.rot = Math.atan2(Math.sin(b.rot), Math.cos(b.rot)) * 0.85; // đứng thẳng lại sau khi bay
    const left = this.B.explodeAt - this.now(), hot = left < 5000;
    const fx = b.x + this.br() * 0.8, fy = b.y - this.br() * (art('bomb') ? 1.75 : 1.25);
    if (Math.random() < dt * (hot ? 90 : 35)) this.parts.push({ x: fx, y: fy, vx: rnd(-90, 90), vy: rnd(-160, -40), g: 300, life: rnd(0.25, 0.5), age: 0, r: rnd(1.5, 3), c: Math.random() < 0.5 ? '#fff6a8' : '#ff9f1c', kind: 'streak', spin: 0, grow: 0 });
    if (Math.random() < dt * 6) this.parts.push({ x: fx, y: fy, vx: rnd(-10, 10), vy: rnd(-40, -20), g: -10, life: 1.2, age: 0, r: rnd(4, 7), c: 'rgba(120,120,130,.6)', kind: 'smoke', spin: 0, grow: 1.2 });
  }
  br() { return clamp(this.h * 0.065, 24, 46); }
  draw() {
    const g = this.g, G = this.geo(), { W, H, cx, cy } = G, t = this.t;
    // nền đêm tiệc + sao + dây đèn
    let gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#2a1450'); gr.addColorStop(0.6, '#4a1f6e'); gr.addColorStop(1, '#2b1238');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    this.stars.forEach(s => { g.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 1.5 + s.p)); g.fillStyle = '#fff'; g.fillRect(s.x * W, s.y * H, 2, 2); });
    g.globalAlpha = 1;
    const lights = ['#ff4d6d', '#ffd36b', '#4ade80', '#60a5fa', '#c084fc'];
    for (let row = 0; row < 2; row++) {
      const y0 = H * (0.05 + row * 0.07), sag = H * 0.06;
      g.strokeStyle = 'rgba(30,10,40,.8)'; g.lineWidth = 2; g.beginPath();
      for (let x = 0; x <= W; x += 10) { const y = y0 + Math.sin((x / W) * Math.PI * (row + 1.5)) ** 2 * sag; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      for (let i = 0; i < 16; i++) {
        const x = ((i + 0.5 + row * 0.5) / 16) * W, y = y0 + Math.sin((x / W) * Math.PI * (row + 1.5)) ** 2 * sag + 7, on = Math.sin(t * 3 + i * 1.7 + row) > -0.3;
        const c = lights[(i + row) % lights.length];
        if (on) { gr = g.createRadialGradient(x, y, 1, x, y, 16); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 16, 0, 7); g.fill(); }
        g.fillStyle = on ? c : 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(x, y, 4.5, 6, 0, 0, 7); g.fill();
      }
    }
    // sàn gỗ + thảm tròn
    gr = g.createLinearGradient(0, H * 0.3, 0, H); gr.addColorStop(0, '#6b3a1f'); gr.addColorStop(1, '#3d1f0e');
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy + H * 0.04, G.rx * 1.35, G.ry * 1.45, 0, 0, 7); g.fill();
    ['#f97316', '#fbbf24', '#ef4444', '#fbbf24'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy + H * 0.02, G.rx * (0.75 - i * 0.17), G.ry * (0.75 - i * 0.17), 0, 0, 7); g.fill(); });
    // đèn rọi người cầm bom
    const live = this.B?.state === 'live', hi = this.list.findIndex(p => p.id === this.B?.holder);
    if (live && hi >= 0) {
      const s = this.seat(hi, this.list.length), a = 0.22 + 0.08 * Math.sin(t * 6);
      g.fillStyle = `rgba(255,240,150,${a})`; g.beginPath(); g.moveTo(s.x - 20, 0); g.lineTo(s.x + 20, 0); g.lineTo(s.x + G.ar * 2.2, s.y + G.ar); g.lineTo(s.x - G.ar * 2.2, s.y + G.ar); g.fill();
    }
    // các em (vẽ từ trên xuống để người phía trước đè lên)
    const n = this.list.length;
    const order = this.list.map((p, i) => ({ p, i, s: this.seat(i, n) })).sort((a, b) => a.s.y - b.s.y);
    if (this.blast) { const k = (this.blast.t += 1 / 60) / 0.7; if (k > 1) this.blast = null; else this.pic('boom', this.blast.x, this.blast.y, this.h * (0.3 + 0.5 * easeOut(k)), { ay: 0.5, alpha: k < 0.6 ? 1 : (1 - k) / 0.4, rot: k * 0.3 }); }
    const behind = order.filter(o => o.s.y < this.bomb.y), front = order.filter(o => o.s.y >= this.bomb.y);
    const tr = this.trail, tk = tr ? (this.t - tr.t) / 1.4 : 1;
    if (tr && tk < 1) {
      g.save(); g.globalAlpha = 1 - tk; g.setLineDash([8, 8]); g.lineDashOffset = -this.t * 60; g.strokeStyle = '#ffe28a'; g.lineWidth = 4; g.lineCap = 'round';
      const mx = (tr.x0 + tr.x1) / 2, my = Math.min(tr.y0, tr.y1) - this.h * 0.22; g.beginPath(); g.moveTo(tr.x0, tr.y0); g.quadraticCurveTo(mx, my, tr.x1, tr.y1); g.stroke(); g.restore();
      g.globalAlpha = 1 - tk * tk; this.label(mx, (Math.min(tr.y0, tr.y1) + my) / 2, '💣 ' + tr.txt, { size: clamp(this.h * 0.038, 14, 24), bg: 'rgba(40,10,60,.85)', c: '#ffe28a', border: '#ff9f1c', maxW: W * 0.5 }); g.globalAlpha = 1;
    } else this.trail = null;
    behind.forEach(o => this.seatDraw(o, G));
    this.bombDraw(G);
    front.forEach(o => this.seatDraw(o, G));
    // bảng nhỏ: số lần chuyền + còn sống / đã nổ (tranh con vật)
    const fs = clamp(H * 0.04, 14, 24), alive = this.list.filter(p => !(p.booms > 0)), dead = this.list.length - alive.length;
    if (this.B) this.label(fs * 4.2, fs * 3.3, `💣 Pass #${this.B.n || 1}`, { size: fs, bg: 'rgba(40,10,60,.85)', c: '#ffe28a', border: '#ff9f1c' });
    this.label(W - fs * 5.6, fs * 3.3, `🙂 ${alive.length} in` + (dead ? `  ·  👻 ${dead} out` : ''), { size: fs, bg: 'rgba(40,10,60,.85)', c: '#fff', border: '#c084fc' });
    // 5 giây cuối: viền đỏ đập như tim
    if (this.B?.state === 'live' && this.B.explodeAt - this.now() < 5000) { const a = 0.35 * Math.abs(Math.sin(t * 7)), vg = g.createRadialGradient(cx, H / 2, Math.min(W, H) * 0.35, cx, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(255,0,0,0)'); vg.addColorStop(1, `rgba(255,0,0,${a})`); g.fillStyle = vg; g.fillRect(0, 0, W, H); }
  }
  seatDraw({ p, s }, G) {
    const g = this.g, t = this.t, holding = this.B?.state === 'live' && this.B.holder === p.id, soot = this.soot.get(p.id) || 0;
    const r = G.ar * (holding ? 1.12 : 1), dead = p.booms > 0, win = this.result?.win === p.id;
    if (dead && soot <= 0) { // 👻 đã bị nổ: thành ma bay lơ lửng
      const fy = s.y - r * 0.2 + Math.sin(t * 2.5 + s.x) * r * 0.25;
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(s.x, s.y + r * 0.95, r * 0.9, r * 0.25, 0, 0, 7); g.fill();
      if (!this.pic('ghost', s.x, fy + r * 1.1, r * 2.2, { alpha: 0.82, rot: Math.sin(t * 2 + s.x) * 0.08 })) this.emoji('👻', s.x, fy, r * 1.8);
      const gi = ANIMALS.indexOf(p.avatar); (gi >= 0 && this.pic('an-' + gi, s.x + r * 0.8, fy - r * 0.35, r * 0.9, { alpha: 0.85 })) || this.emoji(p.avatar, s.x + r * 0.75, fy - r * 0.75, r * 0.7);
      this.label(s.x, s.y + r * 1.55, '👻 ' + p.name, { size: clamp(r * 0.48, 12, 18), maxW: G.W * 0.16, bg: 'rgba(255,255,255,.55)', c: '#4b3b6b' });
      this.label(s.x, s.y + r * 2.3, `🪙 ${p.score}`, { size: clamp(r * 0.4, 11, 15), bg: 'rgba(30,10,50,.5)', c: '#d8c8f0' });
      return;
    }
    if (win) { const gr = g.createRadialGradient(s.x, s.y, r * 0.5, s.x, s.y, r * 2.6); gr.addColorStop(0, 'rgba(255,220,100,.7)'); gr.addColorStop(1, 'rgba(255,220,100,0)'); g.fillStyle = gr; g.beginPath(); g.arc(s.x, s.y, r * 2.6, 0, 7); g.fill(); }
    g.fillStyle = this.cols[p.id]; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(s.x, s.y + r * 0.95, r * 1.35, r * 0.45, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    const jx = holding ? Math.sin(t * 40) * 3 : 0, ai = ANIMALS.indexOf(p.avatar), sz = r * (this.list.length <= 8 ? 3 : this.list.length <= 14 ? 2.4 : 2.1), dance = holding || soot > 0 ? 0 : Math.abs(Math.sin(t * 4.2 + s.x * 0.05)) * r * 0.2, top = s.y + r * 0.95 - sz - dance;
    if (!(ai >= 0 && this.pic('an-' + ai, s.x + jx, s.y + r * 0.95 - dance, sz, { flip: s.x > G.cx, rot: holding ? Math.sin(t * 30) * 0.07 : Math.sin(t * 4.2 + s.x) * 0.05, tint: '#1f1f1f', tintA: soot > 0 ? Math.min(0.7, soot / 2) : 0 })))
      this.avatar(s.x + jx, s.y, r, p, holding ? '#ff4d6d' : this.cols[p.id], { tint: '#1f1f1f', tintA: soot > 0 ? Math.min(0.7, soot / 2) : 0 });
    if (win && !this.pic('crown', s.x, top + r * 0.35 + Math.sin(t * 4) * 4, r * 1.1, { rot: Math.sin(t * 3) * 0.1 })) this.emoji('👑', s.x, top, r);
    if (holding) { this.emoji('💦', s.x + r * 0.95, top + r * 0.5 + Math.sin(t * 8) * 3, r * 0.55); this.emoji('❗', s.x - r * 0.8, top + r * 0.2 - Math.abs(Math.sin(t * 6)) * 6, r * 0.6); }
    if (soot > 0) { this.emoji('💫', s.x + Math.cos(t * 5) * r * 0.7, s.y - r * 1.05, r * 0.5); if (Math.random() < 0.15) this.parts.push({ x: s.x + rnd(-r / 2, r / 2), y: s.y - r * 0.8, vx: rnd(-8, 8), vy: -30, g: -10, life: 1.2, age: 0, r: 5, c: 'rgba(80,80,80,.6)', kind: 'smoke', spin: 0, grow: 1.4 }); }
    this.label(s.x, s.y + r * 1.55, p.name, { size: clamp(r * 0.48, 12, 18), maxW: G.W * 0.16, border: this.cols[p.id] });
    this.label(s.x, s.y + r * 2.3, `🪙 ${p.score}` + (p.booms ? `  💥${p.booms}` : ''), { size: clamp(r * 0.4, 11, 15), bg: 'rgba(30,10,50,.75)', c: '#ffe28a' });
  }
  bombDraw(G) {
    const B = this.B; if (B?.state !== 'live') return;
    const g = this.g, b = this.bomb, t = this.t, left = B.explodeAt - this.now(), hot = left < 5000;
    let r = this.br(); if (hot) r *= 1 + Math.abs(Math.sin(t * (left < 2000 ? 22 : 12))) * 0.14;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(b.x, b.y + r * 1.15, r * 0.9, r * 0.25, 0, 0, 7); g.fill();
    if (hot) { const gr = g.createRadialGradient(b.x, b.y, r * 0.5, b.x, b.y, r * 2.4); gr.addColorStop(0, 'rgba(255,60,60,.55)'); gr.addColorStop(1, 'rgba(255,60,60,0)'); g.fillStyle = gr; g.beginPath(); g.arc(b.x, b.y, r * 2.4, 0, 7); g.fill(); }
    if (this.pic('bomb', b.x, b.y, r * 3, { ax: 0.45, ay: 0.63, rot: b.rot + Math.sin(t * 3) * 0.08, tint: '#ff2020', tintA: hot ? 0.25 + 0.25 * Math.abs(Math.sin(t * 10)) : 0 })) return;
    g.save(); g.translate(b.x, b.y); g.rotate(b.rot + Math.sin(t * 3) * 0.08);
    // dây cháy
    g.strokeStyle = '#c9a26b'; g.lineWidth = r * 0.12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(r * 0.45, -r * 0.8); g.quadraticCurveTo(r * 0.85, -r * 1.25, r * 0.75, -r * 1.25); g.stroke();
    // nắp
    g.fillStyle = '#555'; g.save(); g.rotate(0.6); this.rr(-r * 0.22, -r * 1.12, r * 0.44, r * 0.3, 4); g.fill(); g.restore();
    // thân bom
    const gr = g.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    gr.addColorStop(0, hot ? '#7a2a2a' : '#5b5b6b'); gr.addColorStop(0.5, hot ? '#3a0d0d' : '#23232c'); gr.addColorStop(1, '#0a0a0e');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-r * 0.38, -r * 0.4, r * 0.22, r * 0.13, -0.7, 0, 7); g.fill();
    g.restore();
    // tia lửa đầu dây
    const fx = b.x + r * 0.75, fy = b.y - r * 1.25, fr = r * (0.3 + 0.12 * Math.sin(t * 30));
    const sg = g.createRadialGradient(fx, fy, 1, fx, fy, fr * 2); sg.addColorStop(0, '#fff'); sg.addColorStop(0.4, '#ffd36b'); sg.addColorStop(1, 'rgba(255,120,0,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(fx, fy, fr * 2, 0, 7); g.fill();
  }
}

// =================== 🪢 KÉO CO: sân trường, 2 đội nhân vật ChatGPT (art tr*/tb*) nắm dây kéo ===================
// điểm nắm tay trong hình đang kéo (tỉ lệ theo hình) → dây thừng đi qua đúng chỗ này
// hình kéo co có dây trong tay (ChatGPT 16/12): neo = mép nắm tay trước, ở tâm dây; th = độ dày dây / chiều cao hình
const GRIP = { tr0: [0.7431, 0.638], tr1: [0.8102, 0.6307], tb0: [0.2325, 0.6189], tb1: [0.2009, 0.6024] }, ROPE_TH = 0.065;
export class TugWar extends Scene {
  init() {
    this.list = []; this.T = null; this.pos = 0; this.posT = 0; this.prevS = null; this.pull = [0, 0]; this.won = null; this.wonT = 0;
    this.teams = [{ c: '#e0364f', d: '#9f1239', n: 'Red team', e: '🔴', k: 'tr' }, { c: '#3563e9', d: '#1e3a8a', n: 'Blue team', e: '🔵', k: 'tb' }];
    preloadArt(['bg-tug', ...['tr', 'tb'].flatMap(k => [0, 1].flatMap(i => [k + i, k + 'w' + i, k + 'l' + i]))]);
  }
  geo() {
    const W = this.w, H = this.h, floor = H * 0.84;
    const m = Math.max(1, ...[0, 1].map(k => this.list.filter(p => p.team === k).length));
    const h = Math.min(clamp(H * 0.5, 130, 320), (W * 0.4) / (m * 0.62 + 0.45));
    return { W, H, floor, h, ropeY: floor - h * 0.39, Z: W * 0.17, sp: h * 0.62, gap: W * 0.06 + h * 0.12 };
  }
  update(list, T, result) {
    this.list = byJoin(list); this.T = T; this.posT = T.pos;
    const G = this.geo();
    if (this.prevS) [0, 1].forEach(k => {
      const d = T.s[k] - this.prevS[k];
      if (d > 0) {
        this.pull[k] = 1; this.sfx('hit');
        const x = G.W / 2 + this.off() + (k ? 1 : -1) * (G.gap + G.sp * 0.5);
        this.say(x, G.ropeY - G.h * 0.75, `+${d}`, '#fff', clamp(G.h * 0.22, 28, 52), { stroke: this.teams[k].d, star: this.teams[k].c });
        this.burst(x + (k ? 1 : -1) * G.h * 0.3, G.floor, 16, { ang: k ? -0.3 : Math.PI + 0.3, spread: 0.7, v0: 50, v1: 160, g: -20, l0: 0.6, l1: 1.1, r0: 8, r1: 15, c: 'rgba(200,170,120,.75)', kind: 'smoke', grow: 1.3, drag: 2, jx: G.h * 0.4 });
      }
    });
    this.prevS = [...T.s];
    const w = result && (result.team === 0 || result.team === 1) ? result.team : null;
    if (w !== null && this.won === null) {
      this.won = w; this.wonT = 0;
      this.confetti([this.teams[w].c, '#fff', '#ffd36b'], 170); this.fireworks([this.teams[w].c, '#ffd36b', '#fff'], 5);
      this.burst(G.W / 2, G.floor, 70, { ang: -Math.PI / 2, spread: 1.2, v0: 140, v1: 420, g: 800, l0: 0.7, l1: 1.3, r0: 4, r1: 10, c: ['#6b4423', '#7a5230', '#5a3a1c'] });
      this.say(G.W / 2, G.H * 0.3, `${this.teams[w].n} wins!`, '#fff', clamp(G.W * 0.08, 48, 100), { life: 3.6, rise: 10, stroke: this.teams[w].d, star: this.teams[w].c });
    }
  }
  off() { return -this.pos * this.geo().Z; }
  step(dt) {
    this.pos += (this.posT - this.pos) * Math.min(1, dt * 3);
    this.pull = this.pull.map(v => Math.max(0, v - dt * 2.2));
    if (this.won !== null) this.wonT += dt;
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, ropeY, Z, floor } = G, t = this.t, off = this.off();
    if (!this.cover('bg-tug', 0.8, floor + H * 0.06)) {
      let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#6ec3ff'); gr.addColorStop(0.5, '#d9f2ff'); gr.addColorStop(0.51, '#6cc04f'); gr.addColorStop(1, '#3f8f2f');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    // vạch sân: vùng thắng 2 bên + vạch giữa
    const top = floor - G.h * 0.28;
    g.fillStyle = 'rgba(224,54,79,.16)'; g.fillRect(0, top, W / 2 - Z, H - top);
    g.fillStyle = 'rgba(53,99,233,.16)'; g.fillRect(W / 2 + Z, top, W / 2 - Z, H - top);
    g.setLineDash([14, 10]); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.9)';
    [W / 2 - Z, W / 2 + Z].forEach(x => { g.beginPath(); g.moveTo(x, top); g.lineTo(x, H); g.stroke(); });
    g.setLineDash([]);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(W / 2 - 3, top, 6, H - top);
    // vũng bùn giữa sân
    const my = floor + G.h * 0.05;
    g.fillStyle = '#5c3a1d'; g.beginPath(); g.ellipse(W / 2, my, W * 0.075, G.h * 0.09, 0, 0, 7); g.fill();
    g.fillStyle = '#7a5230'; g.beginPath(); g.ellipse(W / 2 - 4, my - 3, W * 0.058, G.h * 0.06, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(W / 2 + Math.sin(t + i * 2) * W * 0.03, my + (i - 1) * G.h * 0.025, 7, 3, 0, 0, 7); g.fill(); }
    // dây phía sau, các bạn cầm đoạn dây vẽ sẵn trong hình (người xa giữa vẽ trước)
    this.rope(G, off);
    this.flag(G, off);
    [0, 1].forEach(k => {
      const mem = this.list.filter(p => p.team === k);
      mem.map((p, i) => ({ p, i })).reverse().forEach(({ p, i }) => this.person(p, k, i, G, off));
    });
    // 2 đội (người xa giữa vẽ trước)
    [0, 1].forEach(k => {
      const mem = this.list.filter(p => p.team === k);
      mem.map((p, i) => ({ p, i })).reverse().forEach(({ p, i }) => this.person(p, k, i, G, off));
    });
    this.boards(G);
  }
  rope(G, off) {
    const g = this.g, { W, ropeY } = G, t = this.t;
    const sag = this.won === null ? 0 : G.h * 0.05, th = G.h * ROPE_TH;
    const path = () => { g.beginPath(); g.moveTo(-30, ropeY); g.quadraticCurveTo(W / 2 + off, ropeY + sag * 2, W + 30, ropeY); };
    const yAt = x => { const u = clamp((x + 30) / (W + 60), 0, 1); return ropeY + 2 * u * (1 - u) * sag * 2; };
    g.lineCap = 'butt';
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = th; g.save(); g.translate(0, th * 0.5); path(); g.stroke(); g.restore();
    g.strokeStyle = '#1c0b08'; g.lineWidth = th; path(); g.stroke();
    g.strokeStyle = '#a8653a'; g.lineWidth = th * 0.74; path(); g.stroke();
    g.strokeStyle = '#efb978'; g.lineWidth = th * 0.5; g.save(); g.translate(0, -th * 0.08); path(); g.stroke(); g.restore();
    g.strokeStyle = 'rgba(250,230,179,.9)'; g.lineWidth = th * 0.12; g.save(); g.translate(0, -th * 0.2); path(); g.stroke(); g.restore();
    // vân xoắn (bện) như dây trong hình
    const step = th * 0.95, n = Math.ceil((W + 60) / step), sh = ((off % step) + step) % step, hh = th * 0.37;
    g.lineCap = 'round'; g.strokeStyle = '#3a1a0c'; g.lineWidth = Math.max(1.2, th * 0.11); g.beginPath();
    for (let k = -1; k <= n; k++) { const x = k * step + sh - 30, y = yAt(x); g.moveTo(x - hh * 0.55, y + hh); g.quadraticCurveTo(x + hh * 0.1, y + hh * 0.1, x + hh * 0.55, y - hh); }
    g.stroke();
  }
  flag(G, off) {
    const g = this.g, t = this.t, rw = clamp(G.h * 0.068, 8, 19), sag = this.won === null ? 0 : G.h * 0.04;
    const fx = G.W / 2 + off, fy = G.ropeY + 4 + sag / 2, fh = G.h * 0.32;
    g.strokeStyle = '#5b3a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy + fh); g.stroke();
    g.fillStyle = '#ff2d55'; g.beginPath(); g.moveTo(fx, fy + 4);
    for (let k = 0; k <= 8; k++) g.lineTo(fx + k * fh * 0.08, fy + 4 + Math.sin(t * 7 + k * 0.8) * 3);
    g.lineTo(fx + fh * 0.62, fy + fh * 0.4 + Math.sin(t * 7 + 7) * 3); g.lineTo(fx, fy + fh * 0.42); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = '#4a2c10'; g.lineWidth = 2; g.beginPath(); g.arc(fx, fy, rw * 0.75, 0, 7); g.fill(); g.stroke();
  }
  person(p, k, i, G, off) {
    const g = this.g, t = this.t, tm = this.teams[k], dir = k ? 1 : -1, name = tm.k + (i % 2);
    const win = this.won === k, lose = this.won === 1 - k, h = G.h;
    let x = G.W / 2 + off + dir * (G.gap + i * G.sp);
    g.globalAlpha = p.online === false ? 0.45 : 1;
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + dir * h * 0.08, G.floor + 2, h * 0.3, h * 0.06, 0, 0, 7); g.fill();
    if (win) {
      const jump = Math.abs(Math.sin(this.wonT * 6 + i * 1.3)) * h * 0.22;
      this.pic(tm.k + 'w' + (i % 2), x + dir * h * 0.12, G.floor - jump, h * 0.98, { flip: false });
    } else if (lose) {
      const k2 = Math.min(1, this.wonT * 1.6), sx = x - dir * k2 * G.W * 0.05;
      this.pic(tm.k + 'l' + (i % 2), sx + dir * h * 0.1, G.floor + h * 0.04, h * 0.8, { rot: Math.sin(this.wonT * 3 + i) * 0.04 * (1 - k2) });
      if (k2 < 1 && Math.random() < 0.3) this.parts.push({ x: sx, y: G.floor, vx: rnd(-60, 60), vy: rnd(-200, -80), g: 600, life: 0.6, age: 0, r: rnd(3, 6), c: '#6b4423', kind: '', spin: 0, grow: 0 });
    } else {
      const f = GRIP[name] || [0.5, 0.5], jerk = this.pull[k] * h * 0.07, wob = 0;
      const ok = this.pic(name, x + dir * jerk, G.ropeY + wob, h, { ax: f[0], ay: f[1], rot: dir * 0.012 * this.pull[k] });
      if (!ok) this.avatar(x + dir * h * 0.2, G.ropeY - h * 0.2, h * 0.18, p, tm.c);
      if (this.pull[k] > 0.4) this.emoji('💦', x + dir * h * 0.55, G.ropeY - h * 0.42, h * 0.14);
    }
    // biển tên: con vật + tên
    const fs = clamp(h * 0.085, 12, 20), ly = G.floor + fs * 1.1;
    this.label(x + dir * h * 0.15, ly, `${p.avatar} ${p.name}`, { size: fs, maxW: Math.max(70, G.sp * 1.05), bg: tm.c, c: '#fff', border: '#fff' });
    g.globalAlpha = 1;
  }
  boards(G) {
    const g = this.g, { W, H } = G, T = this.T || { s: [0, 0], n: [0, 0] };
    [0, 1].forEach(k => {
      const tm = this.teams[k], bw = clamp(W * 0.22, 160, 290), bh = clamp(H * 0.1, 42, 62), x = k ? W - bw - 16 : 16, y = 14;
      g.fillStyle = tm.d; this.rr(x, y + 5, bw, bh, 18); g.fill();
      const gr = g.createLinearGradient(0, y, 0, y + bh); gr.addColorStop(0, tm.c); gr.addColorStop(1, tm.d);
      g.fillStyle = gr; this.rr(x, y, bw, bh, 18); g.fill();
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; this.rr(x, y, bw, bh, 18); g.stroke();
      g.fillStyle = '#fff'; g.font = `${FW} ${bh * 0.36}px ${FONT}`; g.textAlign = k ? 'right' : 'left'; g.textBaseline = 'middle';
      g.fillText(`${tm.e} ${tm.n}`, k ? x + bw - 14 : x + 14, y + bh / 2);
      g.font = `${FW} ${bh * 0.62}px ${FONT}`; g.textAlign = k ? 'left' : 'right';
      g.lineWidth = 5; g.strokeStyle = tm.d; g.strokeText(String(T.s[k]), k ? x + 14 : x + bw - 14, y + bh / 2 + 2);
      g.fillText(String(T.s[k]), k ? x + 14 : x + bw - 14, y + bh / 2 + 2);
      g.textBaseline = 'alphabetic';
    });
    const vs = clamp(H * 0.065, 24, 40), vy = clamp(H * 0.1, 40, 62);
    g.font = `${FW} ${vs}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#7a2e00'; g.strokeText('VS', W / 2, vy); g.fillStyle = '#ffd36b'; g.fillText('VS', W / 2, vy);
  }
}

// =================== 🌋 DUNG NHAM: cả lớp xây 1 tháp (4 khối / tầng), dung nham dâng dần ===================
const LK = 4;
export class LavaTower extends Scene {
  init() {
    this.blocks = []; this.prev = null; this.lava = null; this.lavaT = -8; this.tower = 0; this.cam = 0; this.res = null; this.ppl = []; this.cols = {};
    this.bubT = 0; this.warnT = 0;
    preloadArt(['bg-lava', 'blk0', 'blk1', 'blk2', 'blk3', 'blk-gold', 'blk-hot', 'lava-flag', 'lava-mon']);
  }
  geo() {
    const W = this.w, H = this.h, bs = clamp(H / 10.5, 26, 62);
    return { W, H, bs, x0: W / 2 - (LK * bs) / 2, gy: H * 0.93 };
  }
  sy(row, G) { return G.gy - (row - this.cam) * G.bs; }
  update(list, info, result) {
    this.ppl = byJoin(list); this.cols = colorsOf(list);
    const idx = {}; this.ppl.forEach((p, i) => { idx[p.id] = i; });
    if (!this.prev) {
      const rem = this.ppl.map(p => ({ p, n: p.score }));
      while (rem.some(r => r.n > 0)) rem.forEach(r => { if (r.n > 0) { r.n--; this.blocks.push({ id: r.p.id, av: r.p.avatar, k: idx[r.p.id] % 4, t: -9, landed: true }); } });
    } else {
      let d0 = 0;
      list.forEach(p => {
        const d = p.score - (this.prev[p.id] || 0);
        for (let i = 0; i < d; i++) { this.blocks.push({ id: p.id, av: p.avatar, k: idx[p.id] % 4, t: this.t + (d0++) * 0.12, landed: false }); }
      });
      if (d0) this.sfx('pop');
    }
    this.prev = Object.fromEntries(list.map(p => [p.id, p.score]));
    const jumped = info.w != null && this.lw != null && info.w > this.lw; if (info.w != null) this.lw = info.w;
    if (this.lava !== null && jumped && !result) { // C: câu sai → dung nham trồi, bắn tung + tháp rung
      const G = this.geo(), ly = this.sy(info.lava / LK, G); this.hitT = this.t; this.shake(6, 0.4);
      this.burst(G.W / 2, Math.min(G.H, ly), 26, { ang: -Math.PI / 2, spread: 1.1, v0: 160, v1: 380, g: 520, c: ['#ffd23f', '#ff8c1a', '#e8380d'], r0: 3, r1: 7 });
      this.say(G.W * 0.82, Math.min(G.H * 0.85, ly - G.bs), '🌋 ⬆', '#ffd0a0', clamp(G.bs * 0.6, 16, 34)); }
    this.lavaT = info.lava; if (this.lava === null) this.lava = info.lava;
    if (result && result.kind === 'lava' && !this.res) {
      this.res = result; this.resT = this.t;
      const G = this.geo();
      if (result.win) { this.confetti(['#ffd36b', '#fff', '#ff9f1c', '#14b8a6'], 170); this.fireworks(['#ffd36b', '#fff', '#60a5fa'], 6); this.say(G.W / 2, G.H * 0.3, 'SAFE!', '#fff', clamp(G.W * 0.09, 50, 110), { life: 3.6, rise: 10, stroke: '#7a2e00', star: '#ffb703' }); }
      else { this.lavaT = Math.max(this.lavaT, this.blocks.length + LK * 2); this.shake(16, 1.2); this.flash = 0.9; this.flashC = '255,120,30'; this.say(G.W / 2, G.H * 0.3, 'MELTED!', '#fff', clamp(G.W * 0.09, 50, 110), { life: 3.6, rise: 10, stroke: '#7a0000', star: '#ff4d1a' }); }
    }
  }
  step(dt) {
    this.lava += (this.lavaT - (this.lava ?? 0)) * Math.min(1, dt * 2);
    const G = this.geo(), top = Math.ceil(this.blocks.length / LK), vis = (G.gy - G.H * 0.18) / G.bs;
    const want = top + 1.5 - vis;
    this.cam += (Math.max(0, want) - this.cam) * Math.min(1, dt * 2.5);
    // khối rơi xuống: chạm thì tung bụi
    this.blocks.forEach((b, i) => {
      if (b.landed || this.t < b.t + 0.32) return;
      b.landed = true;
      const r = Math.floor(i / LK), c = i % LK, x = G.x0 + (c + 0.5) * G.bs, y = this.sy(r, G);
      this.burst(x, y, 8, { ang: -Math.PI / 2, spread: 1.3, v0: 40, v1: 120, g: 200, l0: 0.3, l1: 0.6, r0: 3, r1: 6, c: 'rgba(230,200,170,.8)', kind: 'smoke', grow: 1, jx: G.bs * 0.4 });
    });
    // bọt + tàn lửa
    this.bubT -= dt;
    const ly = this.sy(this.lava / LK, G);
    if (this.bubT <= 0 && ly < G.H + 20) {
      this.bubT = 0.08;
      this.parts.push({ x: rnd(0, G.W), y: ly + rnd(2, 20), vx: rnd(-15, 15), vy: rnd(-90, -40), g: -20, life: rnd(0.8, 1.6), age: 0, r: rnd(1.5, 3.5), c: Math.random() < 0.5 ? '#ffd166' : '#ff7b00', kind: '', spin: 0, grow: 0 });
    }
    const gap = this.blocks.length - this.lava;
    this.warn = !this.res && gap < LK * 1.5;
    if (this.warn) { this.warnT -= dt; if (this.warnT <= 0) { this.warnT = 1; this.sfx('tick'); } }
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, bs, x0, gy } = G, t = this.t;
    // nền hang núi lửa (trôi chậm theo camera)
    const im = art('bg-lava');
    if (im) {
      const sc = Math.max(W / im.naturalWidth, H / im.naturalHeight) * 1.15, w = im.naturalWidth * sc, h = im.naturalHeight * sc;
      const oy = clamp(H - h + this.cam * bs * 0.18, H - h, 0);
      g.drawImage(im, (W - w) / 2, oy, w, h);
    } else { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b0b0b'); gr.addColorStop(1, '#7a1d0a'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    // nền đá dưới tháp
    const fy = this.sy(0, G);
    if (fy < H + 10) {
      g.fillStyle = '#3b2230'; g.fillRect(0, fy, W, H - fy + 10);
      g.fillStyle = '#5a3443'; g.fillRect(0, fy, W, 6);
      g.fillStyle = '#2a1520'; this.rr(x0 - bs * 0.3, fy, LK * bs + bs * 0.6, bs * 0.5, 6); g.fill();
    }
    // thước đo chiều cao (mỗi 5 tầng)
    g.font = `${FW} ${clamp(bs * 0.3, 11, 16)}px ${FONT}`; g.textAlign = 'right';
    for (let r = Math.max(0, Math.floor(this.cam / 5) * 5); r < this.cam + 14; r += 5) {
      const y = this.sy(r, G); if (y < 20 || y > H) continue;
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0 - bs * 1.4, y - 1, bs * 0.6, 2);
      g.fillStyle = 'rgba(255,240,220,.8)'; g.fillText(String(r * LK), x0 - bs * 1.5, y + 5);
    }
    // tháp (C: lắc lư – càng cao càng lắc, dung nham trồi thì rung mạnh)
    const n = this.blocks.length, rows = Math.max(1, Math.ceil(n / LK)), hk = this.t - (this.hitT ?? -9), hard = hk < 1.2 ? 1 - hk / 1.2 : 0;
    const sway = Math.sin(t * 1.6) * Math.min(bs * 0.45, rows * bs * 0.02) + Math.sin(hk * 20) * hard * bs * 0.5, bend = r => sway * (r / rows) ** 2;
    this.blocks.forEach((b, i) => {
      const r = Math.floor(i / LK), c = i % LK, yb = this.sy(r, G);
      if (yb < -bs || yb - bs > H) return;
      const k = clamp((this.t - b.t) / 0.32, 0, 1); if (k <= 0 && !b.landed) return;
      const y = yb - bs - (1 - easeOut(k)) * H * 0.6, x = x0 + c * bs + bend(r);
      const hot = this.lava > i - LK && this.lava > 0 && !(this.res && this.res.win);
      const name = hot ? 'blk-hot' : (i + 1) % 25 === 0 ? 'blk-gold' : 'blk' + b.k;
      if (!this.pic(name, x + bs / 2, y + bs, bs * 1.02, { ax: 0.5, ay: 1 })) { g.fillStyle = PAL[b.k]; this.rr(x + 1, y + 1, bs - 2, bs - 2, 6); g.fill(); }
      if (i >= n - LK * 6 || bs > 40) { g.globalAlpha = 0.95; this.emoji(b.av, x + bs / 2, y + bs * 0.55, bs * 0.42); g.globalAlpha = 1; }
    });
    // các bạn đứng trên đỉnh tháp
    const topRow = Math.ceil(n / LK), ty = this.sy(topRow, G), lose = this.res && !this.res.win;
    if (!lose) {
      const m = this.ppl.length, sp = Math.min(bs * 0.95, (LK * bs + bs * 2) / Math.max(1, m)), cx = W / 2;
      this.ppl.forEach((p, i) => {
        const x = cx + bend(rows) + (i - (m - 1) / 2) * sp, jump = Math.abs(Math.sin(t * 5 + i * 1.3)) * bs * (this.res ? 0.5 : 0.12);
        this.avatar(x, ty - bs * 0.42 - jump, bs * 0.36, p, this.cols[p.id]);
        if (this.warn && i % 2 === 0) this.emoji('💦', x + bs * 0.35, ty - bs * 0.8 - jump, bs * 0.25);
      });
      if (this.res?.win) this.pic('lava-flag', x0 + LK * bs + bs * 0.2 + bend(rows), ty, bs * 1.6, { ax: 0.15, ay: 1, rot: Math.sin(t * 3) * 0.05 });
    }
    // dung nham
    const ly = this.sy(this.lava / LK, G);
    if (ly < H + 30) {
      const gl = g.createLinearGradient(0, ly - bs * 2.5, 0, ly); gl.addColorStop(0, 'rgba(255,120,20,0)'); gl.addColorStop(1, 'rgba(255,120,20,.45)');
      g.fillStyle = gl; g.fillRect(0, ly - bs * 2.5, W, bs * 2.5);
      const wave = () => { g.beginPath(); g.moveTo(0, H + 10); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, ly + Math.sin(x * 0.02 + t * 2.4) * 6 + Math.sin(x * 0.051 - t * 1.7) * 4); g.lineTo(W, H + 10); g.closePath(); };
      const gr = g.createLinearGradient(0, ly, 0, Math.min(H, ly + bs * 4)); gr.addColorStop(0, '#ffd23f'); gr.addColorStop(0.15, '#ff8c1a'); gr.addColorStop(0.6, '#e8380d'); gr.addColorStop(1, '#8a1405');
      g.fillStyle = gr; wave(); g.fill();
      g.strokeStyle = 'rgba(255,245,180,.9)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, ly + Math.sin(x * 0.02 + t * 2.4) * 6 + Math.sin(x * 0.051 - t * 1.7) * 4); g.stroke();
      // quái dung nham nhô lên 2 bên
      [[0.12, 0], [0.88, 1.7]].forEach(([fx, ph]) => this.pic('lava-mon', W * fx, ly + bs * 0.35 + Math.sin(t * 2 + ph) * bs * 0.15, bs * 1.3, { ax: 0.5, ay: 1, flip: fx > 0.5 }));
    }
    // C: thước an toàn – mũi tên từ mặt dung nham lên đỉnh tháp, "còn N tầng"
    if (!this.res && n) { const safe = Math.max(0, (n - this.lava) / LK), ax = x0 + LK * bs + bs * 1.6, y1 = Math.max(H * 0.08, ty), y2 = Math.min(H - 6, ly), col = safe < 1.5 ? '#ff3b30' : safe < 4 ? '#ffcc00' : '#34d399';
      if (y2 - y1 > 14) { g.strokeStyle = col; g.lineWidth = 4; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(ax, y1 + 8); g.lineTo(ax, y2 - 8); g.stroke(); g.setLineDash([]);
        g.fillStyle = col; [[y1, 1], [y2, -1]].forEach(([yy, d]) => { g.beginPath(); g.moveTo(ax, yy); g.lineTo(ax - 8, yy + d * 12); g.lineTo(ax + 8, yy + d * 12); g.fill(); });
        this.label(ax + bs * 0.2, (y1 + y2) / 2, `${safe < 1.5 ? '😱' : safe < 4 ? '😬' : '😎'} ${Math.floor(safe)} rows`, { size: clamp(bs * 0.36, 12, 20), bg: 'rgba(20,10,30,.85)', c: col, border: col }); } }
    // bảng chỉ số
    const fs = clamp(H * 0.05, 18, 30);
    this.label(fs * 4.2, fs * 1.2, `🧱 Tower ${n}`, { size: fs, bg: 'rgba(20,10,30,.8)', c: '#ffe28a', border: '#ffb703' });
    this.label(W - fs * 4.2, fs * 1.2, `🌋 Lava ${Math.max(0, Math.floor(this.lava))}`, { size: fs, bg: 'rgba(60,10,0,.85)', c: '#ffd0a0', border: '#ff5a1f' });
  }
  over() {
    if (!this.warn) return;
    const g = this.g, W = this.w, H = this.h, a = 0.35 + 0.25 * Math.sin(this.t * 8);
    const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(255,40,0,${a})`);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    this.label(W / 2, H * 0.12, '⚠️ DANGER! Answer fast!', { size: clamp(H * 0.055, 18, 32), bg: 'rgba(200,20,0,.9)', c: '#fff', border: '#ffd23f' });
  }
}


// vị trí trong ảnh nền (đo trên ảnh ChatGPT)
const KING_AT = [0.528, 0.185], KING_PTS = 3, FISH_IDS = ['boot', 'can', 'duck', 'minnow', 'clown', 'puffer', 'tuna', 'octo', 'sword', 'shark', 'chest', 'gold'];
const LAKE = { fy: 0.42, pier: 0.412, water: 0.475 }, LAND_SH = 10000;
// =================== 👑 VUA CỦA NGỌN ĐỒI: vua ngồi ngai trên đỉnh, các bạn dưới chân đồi ném skill lên ===================
export class KingHill extends Scene {
  // vua = con vật ngồi trên ngai, đám đông thách đấu đứng trên đồi (nhảy lên khi tung chiêu); mất ngôi: vua cũ lăn xuống đồi, vua mới nhảy lên ngai
  init() {
    this.ppl = []; this.cols = {}; this.K = null; this.shots = []; this.crown = null; this.hurt = 0; this.payT = 0; this.res = null; this.atk = {}; this.fall = null; this.jump = null; this.warn = 0;
    preloadArt(['bg-hill', 'crown', 'sk0', 'sk1', 'sk2', 'sk3', 'hit0', 'hit1', 'hit2', 'hit3', 'trophy', 'medal1', 'medal2', 'medal3', ...ANIMALS.map((_, i) => 'an-' + i)]);
  }
  geo() {
    const W = this.w, H = this.h, im = art('bg-hill'), iw = im ? im.naturalWidth : 1536, ih = im ? im.naturalHeight : 1024;
    const s = Math.max(W / iw, H / ih), w = iw * s, ox = (W - w) / 2, kr = clamp(Math.min(H * 0.085, w * 0.05), 26, 64);
    return { W, H, kr, kx: ox + KING_AT[0] * w, ky: KING_AT[1] * ih * s };
  }
  spots(G) {
    const others = this.ppl.filter(p => p.id !== this.K?.id), m = others.length, rows = m > 9 ? 2 : 1, per = Math.ceil(m / rows) || 1;
    const sp = Math.min(G.W * 0.8 / per, G.H * 0.22), sz = clamp(sp * 0.95, 26, G.H * 0.19), out = {};
    others.forEach((p, i) => {
      const row = rows === 2 && i % 2 ? 1 : 0, j = rows === 2 ? Math.floor(i / 2) : i, n = rows === 2 ? (row ? Math.floor(m / 2) : Math.ceil(m / 2)) : m, k = n > 1 ? j / (n - 1) : 0.5;
      const x = G.W / 2 + (j - (n - 1) / 2) * sp, y = G.H * (row ? 0.83 : 0.97) - Math.sin(k * Math.PI) * G.H * 0.04;
      out[p.id] = { x, y, sz: sz * (row ? 0.85 : 1), i, row };
    });
    return out;
  }
  update(list, K, result) {
    this.ppl = byJoin(list); this.cols = colorsOf(list);
    const G = this.geo(), old = this.K;
    if (K && old && K.id !== old.id) {
      const S = this.spots(G), from = S[K.id] || { x: G.W / 2, y: G.H * 0.9, sz: G.kr * 1.6 }, op = this.ppl.find(x => x.id === old.id);
      if (op) this.fall = { p: op, t: this.t, x: G.kx, y: G.ky + G.kr * 1.1 };
      this.jump = { t: this.t, x0: from.x, y0: from.y };
      this.crown = { t: this.t };
      this.shake(14, 0.6); this.flash = 0.6; this.flashC = '255,215,80';
      this.burst(G.kx, G.ky, 50, { c: ['#ffd23f', '#fff', '#ff9f1c'], v0: 120, v1: 380, g: 260, kind: 'star', r0: 4, r1: 8 });
      const p = this.ppl.find(x => x.id === K.id); if (p) this.say(G.W / 2, G.H * 0.2, `👑 ${p.name}`, '#fff', clamp(G.W * 0.06, 30, 64), { life: 2.4, rise: 20, stroke: '#7a4b00', star: '#ffb703' });
      this.sfx('jackpot');
    } else if (K && old && K.id === old.id) {
      if (K.hits > (old.hits || 0)) {
        const S = this.spots(G), n = K.hits - (old.hits || 0);
        for (let j = 0; j < Math.min(n, 4); j++) {
          const id = S[K.by] ? K.by : Object.keys(S)[Math.floor(rnd(0, Object.keys(S).length))], s = S[id];
          if (s) { this.shots.push({ x0: s.x, y0: s.y - s.sz * 0.7, k: s.i % 4, t: this.t + 0.18 + j * 0.12 }); this.atk[id] = this.t + j * 0.12; }
        }
        if (K.hp === 1 && old.hp > 1 && K.max > 1) { this.warn = this.t; this.say(G.kx, G.ky - G.kr * 2.4, 'LAST HEART!', '#ff4d6d', clamp(G.W * 0.035, 20, 40), { life: 1.8, stroke: '#fff', rise: 10 }); }
      }
      if (K.heals > (old.heals || 0) || K.hp > old.hp) { this.burst(G.kx, G.ky, 18, { c: ['#5eead4', '#fff', '#86efac'], v0: 40, v1: 140, g: -80, l0: 0.6, l1: 1.1, kind: 'star' }); this.say(G.kx + G.kr * 1.6, G.ky - G.kr, '+❤️', '#86efac', 26); }
    } else if (K && !old) { this.flash = 0.5; this.flashC = '255,215,80'; this.burst(G.kx, G.ky, 40, { c: ['#ffd23f', '#fff'], v0: 100, v1: 300, kind: 'star' }); }
    this.K = K ? { ...K } : null;
    if (result && result.kind === 'king' && !this.res) {
      this.res = result; this.confetti(['#ffd36b', '#fff', '#ff9f1c', '#c04cfd'], 160); this.fireworks(['#ffd36b', '#fff', '#c04cfd'], 6);
      this.say(G.W / 2, G.H * 0.3, 'LONG LIVE THE KING!', '#fff', clamp(G.W * 0.06, 34, 80), { life: 4, rise: 10, stroke: '#7a4b00', star: '#ffb703' });
    }
  }
  step(dt) {
    const G = this.geo();
    this.shots = this.shots.filter(s => {
      if (this.t - s.t < 0.38) return true;
      this.burst(G.kx, G.ky, 16, { c: ['#fff', '#ffd23f', PAL[s.k]], v0: 80, v1: 260, g: 200 }); this.ring(G.kx, G.ky, G.kr * 1.8, '#fff', 0.4, 6);
      this.say(G.kx - G.kr * 1.5, G.ky - G.kr * 0.6, '−❤️', '#ff4d6d', clamp(G.kr * 0.6, 18, 32), { life: 0.9, stroke: '#fff', rise: 30 });
      this.hurt = 0.35; this.shake(6, 0.25); this.sfx('hit');
      return false;
    });
    this.hurt = Math.max(0, this.hurt - dt);
    if (this.fall && this.t - this.fall.t > 1.6) this.fall = null;
    if (this.jump && this.t - this.jump.t > 0.75) this.jump = null;
    if (this.K && !this.res) { this.payT += dt; if (this.payT >= 1) { this.payT = 0; this.say(G.kx + G.kr * 1.4, G.ky - G.kr * 0.4, `+${KING_PTS}`, '#ffe28a', 22, { life: 0.9, rise: 40 }); } }
  }
  beast(p, x, y, h, o = {}) { const ai = ANIMALS.indexOf(p.avatar); return (ai >= 0 && this.pic('an-' + ai, x, y, h, o)) || this.drawSprite(p.avatar || '🙂', x, y - h * 0.45, h * 0.75, { rot: o.rot, tint: o.tint, tintA: o.tintA }); }
  draw() {
    const g = this.g, G = this.geo(), { W, H, kr, kx, ky } = G, t = this.t;
    if (!this.cover('bg-hill', 0, 0)) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#7dd3fc'); gr.addColorStop(1, '#4ade80'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    const K = this.K, low = K && K.hp === 1 && K.max > 1;
    // ánh sáng quanh ngai (đỏ nhấp nháy khi vua còn 1 tim)
    const glow = g.createRadialGradient(kx, ky, kr * 0.5, kx, ky, kr * 3), ga = 0.45 + 0.15 * Math.sin(t * (low ? 9 : 3));
    glow.addColorStop(0, low ? `rgba(255,70,70,${ga})` : `rgba(255,220,120,${ga})`); glow.addColorStop(1, 'rgba(255,220,120,0)');
    g.fillStyle = glow; g.fillRect(kx - kr * 3, ky - kr * 3, kr * 6, kr * 6);
    // đám đông thách đấu (hàng sau vẽ trước)
    const S = this.spots(G), jumpId = this.jump ? K?.id : null;
    this.ppl.filter(p => S[p.id] && p.id !== this.fall?.p.id).sort((a, b) => S[a.id].y - S[b.id].y).forEach(p => {
      const s = S[p.id], a = this.t - (this.atk[p.id] ?? -9), hop = a >= 0 && a < 0.4 ? Math.sin((a / 0.4) * Math.PI) * s.sz * 0.35 : 0, bob = Math.abs(Math.sin(t * 3 + s.i)) * s.sz * 0.04;
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(s.x, s.y - 2, s.sz * 0.36, s.sz * 0.08, 0, 0, 7); g.fill();
      this.beast(p, s.x, s.y - hop - bob, s.sz, { rot: hop ? -0.15 : Math.sin(t * 2 + s.i) * 0.04 });
      if (s.sz > 34) this.label(s.x, s.y - s.sz * 1.02 - hop, p.name, { size: clamp(s.sz * 0.2, 10, 15), maxW: s.sz * 1.4, border: this.cols[p.id] });
    });
    // skill bay lên
    this.shots.forEach(s => { const k = clamp((this.t - s.t) / 0.38, 0, 1); if (this.t < s.t) return; const x = lerp(s.x0, kx, k), y = lerp(s.y0, ky, k) - Math.sin(k * Math.PI) * H * 0.12; if (!this.pic('sk' + s.k, x, y, kr * 0.9, { ax: 0.5, ay: 0.5, rot: k * 8 })) this.emoji('⚔️', x, y, kr * 0.7); });
    // vua cũ lăn xuống đồi
    if (this.fall) { const f = this.fall, k = (this.t - f.t) / 1.6, x = f.x + k * W * 0.32, y = f.y - Math.sin(Math.min(1, k * 3) * Math.PI) * kr * 1.2 + Math.max(0, k - 0.33) ** 1.6 * H * 1.4; this.beast(f.p, x, y, kr * 1.9, { rot: k * 14, alpha: 1 - Math.max(0, k - 0.7) / 0.3 }); if (k < 0.5) this.emoji('😵', x + kr * 0.6, y - kr * 1.9, kr * 0.6); }
    // vua trên ngai (vua mới nhảy từ chỗ đứng lên)
    const kp = K && this.ppl.find(p => p.id === K.id);
    if (kp) {
      const bob = Math.sin(t * 2) * kr * 0.05, jk = this.jump ? clamp((this.t - this.jump.t) / 0.7, 0, 1) : 1;
      const bx = jk < 1 ? lerp(this.jump.x0, kx, easeOut(jk)) : kx, by = jk < 1 ? lerp(this.jump.y0, ky + kr * 1.05, easeOut(jk)) - Math.sin(jk * Math.PI) * H * 0.3 : ky + kr * 1.05 + bob, kh = kr * 2.15;
      this.beast(kp, bx, by, kh, { tint: '#ff3030', tintA: this.hurt * 2, rot: jk < 1 ? jk * Math.PI * 2 : Math.sin(t * 1.5) * 0.03 });
      if (low) this.emoji('💦', bx + kr * 0.8, by - kh * 0.85 + Math.sin(t * 8) * 3, kr * 0.5);
      // vương miện: bay vòng lên trời rồi đáp xuống đầu vua mới
      const ck = this.crown ? clamp((this.t - this.crown.t) / 0.9, 0, 1) : 1, cy = by - kh * 0.82 - (ck < 1 ? Math.sin(ck * Math.PI) * H * 0.35 : 0);
      this.pic('crown', bx, cy, kr * 1.0, { rot: ck < 1 ? ck * 14 : Math.sin(t * 2.5) * 0.06 }) || this.emoji('👑', bx, cy - kr * 0.5, kr);
      this.label(kx, ky + kr * 1.55, kp.name, { size: clamp(kr * 0.42, 14, 26), bg: 'rgba(60,30,0,.85)', c: '#ffe28a', border: '#ffb703', maxW: kr * 5 });
      // thanh máu: tim to trên nền tối
      const hs = clamp(kr * 0.5, 16, 30) * (K.max > 8 ? 0.82 : 1), n = K.max, w = n * hs * 1.08, hy = ky + kr * 2.45;
      g.fillStyle = low ? `rgba(120,0,0,${0.7 + 0.2 * Math.sin(t * 9)})` : 'rgba(40,20,0,.72)'; this.rr(kx - w / 2 - hs * 0.4, hy - hs * 0.62, w + hs * 0.8, hs * 1.24, hs * 0.62); g.fill();
      for (let i = 0; i < n; i++) this.emoji(i < K.hp ? '❤️' : '🤍', kx - w / 2 + (i + 0.5) * hs * 1.08, hy + 1, hs * (i === K.hp - 1 && low ? 1 + 0.15 * Math.sin(t * 12) : 1));
    } else {
      const fs = clamp(H * 0.05, 18, 34);
      this.label(kx, ky + kr, '👑 Empty throne! Answer right!', { size: fs, bg: 'rgba(60,30,0,.85)', c: '#ffe28a', border: '#ffb703' });
    }
    // bảng: thời gian làm vua + top 3 điểm (tranh con vật + huy chương)
    const fs = clamp(H * 0.042, 15, 26);
    if (K) this.label(fs * 5, fs * 1.2, `👑 ${Math.floor((this.now() - K.since) / 1000)}s on the throne`, { size: fs, bg: 'rgba(40,20,0,.8)', c: '#ffe28a', border: '#ffb703' });
    const top = [...this.ppl].sort((a, b) => b.score - a.score).slice(0, 3), lh = fs * 1.75, pw = fs * 9.5, px = W - pw - fs * 0.6, py = fs * 0.5;
    if (top.length) { g.fillStyle = 'rgba(255,255,255,.9)'; this.rr(px, py, pw, lh * top.length + fs * 0.4, fs * 0.6); g.fill(); }
    top.forEach((p, i) => {
      const y = py + fs * 0.2 + lh * (i + 0.5);
      this.pic('medal' + (i + 1), px + fs * 0.95, y + lh * 0.38, lh * 0.78) || this.emoji(['🥇', '🥈', '🥉'][i], px + fs * 0.95, y, lh * 0.6);
      this.beast(p, px + fs * 2.4, y + lh * 0.42, lh * 0.85);
      g.font = `${FW} ${fs * 0.82}px ${FONT}`; g.fillStyle = '#2b1a10'; g.textAlign = 'left'; g.textBaseline = 'middle'; let nm = p.name; while (g.measureText(nm).width > pw - fs * 6.2 && nm.length > 2) nm = nm.slice(0, -2) + '…'; g.fillText(nm, px + fs * 3.3, y + 1);
      g.textAlign = 'right'; g.fillStyle = '#b45309'; g.fillText(String(p.score), px + pw - fs * 0.5, y + 1); g.textBaseline = 'alphabetic';
    });
  }
}

// =================== 🎣 CÂU CÁ: cả lớp ngồi trên cầu gỗ, cá nhảy lên khi bắt được ===================
export class FishLake extends Scene {
  init() {
    this.ppl = []; this.cols = {}; this.seen = null; this.jumps = []; this.F = null;
    const kinds = ['minnow', 'clown', 'puffer', 'tuna', 'octo', 'minnow', 'clown', 'sword'];
    this.swim = kinds.map(id => ({ id, x: rnd(0, 1), y: rnd(0.15, 0.9), v: rnd(0.025, 0.07) * (Math.random() < 0.5 ? -1 : 1), s: rnd(0.8, 1.3), ph: rnd(0, 6) }));
    preloadArt(['bg-lake', ...FISH_IDS.map(i => 'fish-' + i)]);
  }
  geo() {
    const W = this.w, H = this.h, im = art('bg-lake'), iw = im ? im.naturalWidth : 1536, ih = im ? im.naturalHeight : 1024;
    const s = Math.max(W / iw, H / ih), h = ih * s, oy = clamp(H * 0.3 - LAKE.fy * h, H - h, 0);
    const n = Math.max(1, this.ppl.length), sp = Math.min(W * 0.88 / n, H * 0.22), r = clamp(sp * 0.34, 12, H * 0.06);
    return { W, H, sp, r, oy, bh: h, py: oy + LAKE.pier * h, wy: oy + LAKE.water * h };
  }
  seat(i, G) { const n = this.ppl.length; return { x: n > 1 ? G.W * 0.06 + (i / (n - 1)) * G.W * 0.8 : G.W * 0.45, y: G.py - G.r * 0.95 }; }
  hookY(i, G) { return G.wy + (G.H - G.wy) * (0.3 + (i % 3) * 0.12) + Math.sin(this.t * 2 + i) * 4; }
  update(list, F) {
    this.ppl = byJoin(list); this.cols = colorsOf(list); this.F = F;
    const G = this.geo();
    if (!this.seen) { this.seen = {}; list.forEach(p => { this.seen[p.id] = p.fishc?.t || 0; }); return; }
    this.ppl.forEach((p, i) => {
      const c = p.fishc; if (!c || c.t === this.seen[p.id]) return; this.seen[p.id] = c.t;
      const s = this.seat(i, G), big = c.lb >= 60 || c.id === 'gold', hx = s.x + G.r * 1.7;
      this.jumps.push({ pid: p.id, id: c.id, lb: c.lb, x: hx, y0: this.hookY(i, G), y1: s.y - G.r * 1.6, t: this.t, big, wy: G.wy, splash: false });
      if (big || ['gold', 'shark', 'sword', 'chest'].includes(c.id)) this.spot = { p, i, id: c.id, lb: c.lb, t: this.t + 0.5 }; // C: spotlight cá hiếm
      const dn = (p.fdex || '').split(',').filter(Boolean).length; if (dn > (this.dex?.[p.id] || 0) && dn > 1) this.say(s.x, s.y - G.r * 2.4, `📖 ${dn}/12`, '#86efac', clamp(G.r * 0.7, 13, 26), { life: 1.6 });
      (this.dex ||= {})[p.id] = dn;
      if (big) { this.flash = 0.6; this.flashC = '255,230,120'; this.sfx('jackpot'); } else this.sfx('pop');
    });
  }
  step(dt) {
    this.swim.forEach(f => { f.x += f.v * dt; if (f.x < -0.12) f.x = 1.12; if (f.x > 1.12) f.x = -0.12; });
    this.jumps = this.jumps.filter(j => {
      const k = (this.t - j.t) / 2;
      if (!j.splash && k > 0.18) { j.splash = true; this.burst(j.x, j.wy, 16, { ang: -Math.PI / 2, spread: 0.8, v0: 120, v1: 300, g: 600, c: ['#e0f7ff', '#9be7ff', '#fff'], r0: 2, r1: 5 }); this.ring(j.x, j.wy, 40, '#e0f7ff', 0.5, 4); if (j.big) this.fireworks(['#ffd36b', '#fff', '#60a5fa'], 3, 0.1, 0.3); }
      return k < 1;
    });
  }
  jumpY(j) {
    const r = this.geo().r, k = (this.t - j.t) / 2, a = clamp(k / 0.35, 0, 1);
    return { k, a, y: k < 0.35 ? lerp(j.y0, j.y1, easeOut(a)) : j.y1 + Math.sin((k - 0.35) * 8) * 3, h: r * (j.big ? 3.4 : 2.4) };
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, r, py, wy } = G, t = this.t;
    if (!this.cover('bg-lake', LAKE.fy, H * 0.3)) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#bae6fd'); gr.addColorStop(0.4, '#38bdf8'); gr.addColorStop(1, '#0c4a6e'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    // cá bơi dưới nước
    const fh = clamp((H - wy) * 0.13, 18, 60);
    this.swim.forEach(f => { const x = f.x * W, y = wy + (H - wy) * f.y + Math.sin(t * 1.5 + f.ph) * 6; g.globalAlpha = 0.6; this.pic('fish-' + f.id, x, y, fh * f.s, { ax: 0.5, ay: 0.5, flip: f.v > 0, rot: Math.sin(t * 2 + f.ph) * 0.06 }); });
    g.globalAlpha = 1;
    // người câu trên cầu: cần câu, dây thả xuống nước, lưỡi câu (đang kéo cá thì dây nối tới con cá)
    const jy = {}; this.jumps.forEach(j => { jy[j.pid] = this.jumpY(j).y - this.jumpY(j).h * 0.45; });
    this.ppl.forEach((p, i) => {
      const s = this.seat(i, G), tipX = s.x + r * 1.7, tipY = s.y - r * 1.5, hy = jy[p.id] ?? this.hookY(i, G);
      g.strokeStyle = '#5b3a1a'; g.lineWidth = Math.max(2, r * 0.13); g.lineCap = 'round'; g.beginPath(); g.moveTo(s.x + r * 0.4, s.y + r * 0.5); g.lineTo(tipX, tipY); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(tipX, tipY); g.lineTo(tipX, hy); g.stroke();
      g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(tipX, wy + 2 + Math.sin(t * 3 + i) * 2, Math.max(3, r * 0.17), 0, 7); g.fill();
      g.strokeStyle = '#d1d5db'; g.lineWidth = 2; g.beginPath(); g.arc(tipX - 4, hy, 4, 0, Math.PI); g.stroke();
      this.avatar(s.x, s.y, r, p, this.cols[p.id]);
      if (r > 16) this.label(s.x + r * 0.6, py + r * 0.9, `${p.name} ${p.score}`, { size: clamp(r * 0.5, 10, 15), maxW: G.sp * 0.95 });
    });
    // cá bị kéo lên
    this.jumps.forEach(j => {
      const { k, a, y, h } = this.jumpY(j);
      g.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 1;
      if (j.big) { const gl = g.createRadialGradient(j.x, y, 0, j.x, y, h * 1.2); gl.addColorStop(0, 'rgba(255,230,120,.75)'); gl.addColorStop(1, 'rgba(255,230,120,0)'); g.fillStyle = gl; g.fillRect(j.x - h * 1.2, y - h * 1.2, h * 2.4, h * 2.4); }
      this.pic('fish-' + j.id, j.x, y, h, { ax: 0.5, ay: 0.5, rot: k < 0.35 ? -1.2 * (1 - a) + 0.3 : Math.sin(this.t * 12) * 0.12 }) || this.emoji('🐟', j.x, y, h);
      if (k > 0.25) this.label(j.x, y - h * 0.75, j.lb ? `${j.lb} lb` : '0 lb 😅', { size: clamp(r * (j.big ? 0.85 : 0.62), 12, 30), bg: j.big ? '#ffd23f' : 'rgba(255,255,255,.95)' });
      g.globalAlpha = 1;
    });
    // bảng xếp hạng
    const fs = clamp(H * 0.036, 13, 21);
    [...this.ppl].sort((a, b) => b.score - a.score).slice(0, 5).forEach((p, i) => this.label(W - fs * 5.6, H - fs * (1.3 + (4 - i) * 1.6), `${i + 1}. ${p.avatar} ${p.name} ${p.score} lb`, { size: fs, maxW: fs * 10.5, bg: i ? 'rgba(255,255,255,.9)' : '#ffe28a' }));
  }
  over() {
    const g = this.g, W = this.w, H = this.h;
    // 📖 ai sưu tầm nhiều loài nhất (góc trái trên)
    const dx = this.ppl.map(p => [p, (p.fdex || '').split(',').filter(Boolean).length]).sort((a, b) => b[1] - a[1])[0];
    if (dx && dx[1] > 1) { const fs = clamp(H * 0.034, 12, 19); this.label(fs * 7.5, fs * 1.4, `📖 Fish book: ${dx[0].name} ${dx[1]}/12`, { size: fs, maxW: fs * 14, bg: 'rgba(255,255,255,.92)', border: '#0e7490' }); }
    const S = this.spot, sk = S ? this.t - S.t : -1;
    if (S && sk > 2.8) this.spot = null;
    else if (S && sk >= 0) { // tối màn, rọi đèn vào người câu, cá to giữa màn
      const G = this.geo(), st = this.seat(S.i, G), a = sk < 0.25 ? sk / 0.25 : sk > 2.4 ? 1 - (sk - 2.4) / 0.4 : 1, R = G.r * 2.6, cx = W / 2, cy = H * 0.45, fh = H * (S.id === 'gold' ? 0.42 : 0.36);
      g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(5,10,30,.72)'; g.beginPath(); g.rect(0, 0, W, H); g.arc(st.x, st.y, R, 0, 7, true); g.fill('evenodd');
      g.strokeStyle = 'rgba(255,240,170,.9)'; g.lineWidth = 4; g.beginPath(); g.arc(st.x, st.y, R, 0, 7); g.stroke();
      g.save(); g.translate(cx, cy); g.rotate(this.t * 0.6); g.fillStyle = S.id === 'gold' ? 'rgba(255,214,80,.35)' : 'rgba(170,220,255,.28)';
      for (let k = 0; k < 12; k++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(H * 0.6, -H * 0.06); g.lineTo(H * 0.6, H * 0.06); g.fill(); } g.restore();
      const u = easeOut(clamp(sk / 0.45, 0, 1));
      this.pic('fish-' + S.id, cx, cy, fh * (0.4 + 0.6 * u), { ax: 0.5, ay: 0.5, rot: Math.sin(this.t * 5) * 0.08 });
      const NM = { gold: '🌟 GOLDEN FISH', shark: '🦈 SHARK', sword: '⚔️ SWORDFISH', chest: '💰 TREASURE CHEST' }[S.id] || '🐟 BIG FISH';
      this.label(cx, cy - fh * 0.62, `${NM}!`, { size: clamp(H * 0.075, 22, 44), bg: S.id === 'gold' ? '#ffd23f' : '#a855f7', c: S.id === 'gold' ? '#5b3400' : '#fff', border: '#fff' });
      this.label(cx, cy + fh * 0.62, `${S.p.avatar} ${S.p.name} · ${S.lb} lb`, { size: clamp(H * 0.055, 16, 32), bg: 'rgba(255,255,255,.95)', border: this.cols[S.p.id] });
      g.restore();
      if (!S.fx) { S.fx = 1; this.sfx('magic'); this.fireworks(S.id === 'gold' ? ['#ffd60a', '#fff', '#ffb703'] : ['#c084fc', '#fff', '#60a5fa'], S.id === 'gold' ? 8 : 4, 0.1, 0.35); }
    }
    if (!(this.F && this.now() < (this.F.until || 0))) return;
    const left = Math.ceil((this.F.until - this.now()) / 1000), a = 0.25 + 0.15 * Math.sin(this.t * 6);
    const gr = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H); gr.addColorStop(0, 'rgba(255,215,0,0)'); gr.addColorStop(1, `rgba(255,200,0,${a})`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    this.label(W / 2, H * 0.1, `🌟 FISH FRENZY ×2 · ${left}s`, { size: clamp(H * 0.06, 20, 36), bg: 'rgba(255,170,0,.95)', c: '#fff', border: '#fff' });
    if (Math.random() < 0.3) this.burst(rnd(0, W), rnd(H * 0.2, H * 0.8), 1, { kind: 'star', c: '#ffe066', v0: 10, v1: 40, g: 0, r0: 4, r1: 7 });
  }
}

// =================== 🗺️ CHIẾM ĐẤT: bản đồ ô vuông, mỗi bạn 1 màu ===================
export class LandMap extends Scene {
  // mỗi em = 1 "nước": các ô liền nhau tô kín + viền biên giới, con vật đứng ở thủ đô cạnh nhà (lớn dần theo diện tích), người dẫn đầu đội vương miện
  init() {
    this.ppl = []; this.cols = {}; this.L = null; this.prev = null; this.pops = []; this.hops = []; this.flags = []; this.hit = {}; this.cap = {}; this.full = false; this.lead = null;
    preloadArt(['bg-land', 'df-house', 'lava-flag', 'crown', ...ANIMALS.map((_, i) => 'an-' + i)]);
  }
  geo() {
    const W = this.w, H = this.h, L = this.L || { cw: 10, ch: 6 }, sm = W < 560, mw = sm ? W * 0.76 : Math.min(W * 0.74, W - 220), cs = Math.min(mw / L.cw, (H * 0.9) / L.ch);
    return { W, H, cs, sm, x0: (mw - cs * L.cw) / 2 + W * 0.02, y0: (H - cs * L.ch) / 2 };
  }
  nb(i) { const L = this.L, x = i % L.cw, y = Math.floor(i / L.cw), r = []; if (x > 0) r.push(i - 1); if (x < L.cw - 1) r.push(i + 1); if (y > 0) r.push(i - L.cw); if (y < L.ch - 1) r.push(i + L.cw); return r; }
  cen(i, G) { return { x: G.x0 + ((i % this.L.cw) + 0.5) * G.cs, y: G.y0 + (Math.floor(i / this.L.cw) + 0.5) * G.cs }; }
  // vùng lớn nhất của mỗi em → thủ đô = ô gần tâm vùng nhất
  capitals(C) {
    const seen = new Set(), best = {};
    Object.keys(C).forEach(k => {
      const i = +k; if (seen.has(i)) return; const o = C[k].o, comp = [], st = [i]; seen.add(i);
      while (st.length) { const j = st.pop(); comp.push(j); this.nb(j).forEach(n => { if (!seen.has(n) && C[n]?.o === o) { seen.add(n); st.push(n); } }); }
      if (!best[o] || comp.length > best[o].length) best[o] = comp;
    });
    const cw = this.L.cw, out = {};
    Object.entries(best).forEach(([o, comp]) => {
      const mx = comp.reduce((s, i) => s + (i % cw), 0) / comp.length, my = comp.reduce((s, i) => s + Math.floor(i / cw), 0) / comp.length;
      out[o] = comp.reduce((b, i) => { const d = (i % cw - mx) ** 2 + (Math.floor(i / cw) - my) ** 2; return d < b.d ? { i, d } : b; }, { i: comp[0], d: 1e9 }).i;
    });
    return out;
  }
  counts(C) { const n = {}; Object.values(C).forEach(c => { n[c.o] = (n[c.o] || 0) + 1; }); return n; }
  update(list, L, now) {
    this.ppl = byJoin(list); this.cols = colorsOf(list); this.L = L; if (!L) return;
    const C = {}; Object.entries(L.c || {}).forEach(([k, v]) => { if (v && v.o) C[k] = v; });
    const G = this.geo(), N = L.cw * L.ch, cnt = this.counts(C);
    if (this.prev) {
      const P = this.prev;
      Object.entries(C).forEach(([i, c]) => {
        const o = P[i]; if (o && o.o === c.o && o.t === c.t) return;
        const { x, y } = this.cen(+i, G), steal = o && o.o !== c.o, p = this.ppl.find(q => q.id === c.o);
        this.pops.push({ i: +i, t: this.t });
        if (steal) {
          // con vật của người cướp nhảy từ ô gần nhất của mình sang
          const mine = Object.keys(P).filter(k => P[k]?.o === c.o).map(Number), from = mine.length ? mine.reduce((b, k) => { const d = Math.abs(k % L.cw - (+i % L.cw)) + Math.abs(Math.floor(k / L.cw) - Math.floor(+i / L.cw)); return d < b.d ? { k, d } : b; }, { k: mine[0], d: 1e9 }).k : null;
          const f = from != null ? this.cen(from, G) : { x, y: y + G.cs * 2 };
          this.hops.push({ p, x0: f.x, y0: f.y, x1: x, y1: y, t: this.t });
          this.hit[i] = { t: this.t + 0.5, c: this.cols[o.o] || '#888' };
          const v = this.ppl.find(q => q.id === o.o);
          setTimeout(() => {
            this.burst(x, y, 24, { c: [this.cols[c.o] || '#fff', '#fff', '#ffd23f'], v0: 80, v1: 280, g: 200, kind: 'star' }); this.ring(x, y, G.cs * 1.6, '#ff3b3b', 0.5, 7); this.shake(6, 0.25); this.sfx('robbed');
            if (p) this.say(x, y - G.cs * 0.6, `⚔️ ${p.name}` + (v ? ` › ${v.name}` : ''), '#fff', clamp(G.cs * 0.42, 14, 26), { life: 1.6, stroke: '#7f1d1d' });
          }, 480);
        } else {
          this.flags.push({ i: +i, t: this.t });
          this.burst(x, y, 10, { c: [this.cols[c.o] || '#fff', '#fff'], v0: 60, v1: 160, g: 200 }); this.ring(x, y, G.cs, '#fff', 0.5, 4); this.sfx('pop');
        }
      });
      const free = N - Object.keys(C).length;
      if (free <= 0 && !this.full && N) { this.full = true; this.say(G.x0 + G.cs * L.cw / 2, G.H * 0.45, 'MAP FULL! Steal land ⚔️', '#fff', clamp(G.W * 0.05, 22, 56), { life: 2.6, rise: 10, stroke: '#7f1d1d', star: 'rgba(255,80,80,.85)' }); this.sfx('magic'); }
      const top = [...this.ppl].sort((a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0))[0];
      if (top && (cnt[top.id] || 0) >= 3 && this.lead && top.id !== this.lead && (cnt[top.id] || 0) > (cnt[this.lead] || 0)) {
        const ci = this.capitals(C)[top.id], q = ci != null ? this.cen(ci, G) : { x: G.W / 2, y: G.H / 2 };
        this.say(q.x, q.y - G.cs * 1.1, `👑 ${top.name} leads!`, '#ffe28a', clamp(G.cs * 0.5, 16, 34), { life: 2.2, stroke: '#7a4b00' }); this.ring(q.x, q.y, G.cs * 2.2, '#ffd23f', 0.8, 8); this.sfx('jackpot');
      }
      if (top && (cnt[top.id] || 0) > 0 && (!this.lead || (cnt[top.id] || 0) > (cnt[this.lead] || 0))) this.lead = top.id;
    } else { const top = [...this.ppl].sort((a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0))[0]; this.lead = top && cnt[top.id] ? top.id : null; this.full = N > 0 && Object.keys(C).length >= N; }
    this.prev = Object.fromEntries(Object.entries(C).map(([i, c]) => [i, { o: c.o, t: c.t }]));
  }
  step() { this.pops = this.pops.filter(p => this.t - p.t < 0.5); this.hops = this.hops.filter(h => this.t - h.t < 0.62); this.flags = this.flags.filter(f => this.t - f.t < 1.6); }
  draw() {
    const g = this.g, G = this.geo(), { W, H, cs, x0, y0 } = G, L = this.L, now = this.now(), t = this.t;
    if (!this.cover('bg-land', 0.5, H / 2)) { g.fillStyle = '#9fd36b'; g.fillRect(0, 0, W, H); }
    if (!L) return;
    const C = {}; Object.entries(L.c || {}).forEach(([k, v]) => { if (v && v.o) C[k] = v; });
    const N = L.cw * L.ch, pop = {}; this.pops.forEach(p => { pop[p.i] = (this.t - p.t) / 0.5; });
    const cnt = this.counts(C), caps = this.capitals(C), shade = (c, a) => { const n = parseInt((c || '#888888').slice(1), 16), f = 1 - a / 100; return `rgb(${((n >> 16) & 255) * f | 0},${((n >> 8) & 255) * f | 0},${(n & 255) * f | 0})`; };
    g.fillStyle = 'rgba(255,255,255,.16)'; this.rr(x0 - 8, y0 - 8, cs * L.cw + 16, cs * L.ch + 16, 14); g.fill();
    // ô trống: khung nét đứt, nhìn xuyên thấy bản đồ
    g.setLineDash([cs * 0.12, cs * 0.08]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.7)';
    for (let i = 0; i < N; i++) if (!C[i]) { const cx = x0 + (i % L.cw) * cs, cy = y0 + Math.floor(i / L.cw) * cs, m = cs * 0.07; g.fillStyle = 'rgba(255,255,255,.22)'; this.rr(cx + m, cy + m, cs - m * 2, cs - m * 2, cs * 0.16); g.fill(); g.stroke(); }
    g.setLineDash([]);
    // đất có chủ: tô kín ô → các ô liền nhau thành 1 vùng, thêm luống ruộng
    Object.entries(C).forEach(([k, c]) => {
      const i = +k, cx = x0 + (i % L.cw) * cs, cy = y0 + Math.floor(i / L.cw) * cs, col = this.cols[c.o] || '#888', k2 = pop[i] != null ? Math.sin(pop[i] * Math.PI) : 0;
      g.fillStyle = col; g.globalAlpha = 0.86; g.fillRect(cx, cy, cs, cs); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = Math.max(1, cs * 0.04); g.lineCap = 'round';
      for (let r = 1; r <= 3; r++) { const yy = cy + (r * cs) / 4; g.beginPath(); g.moveTo(cx + cs * 0.18, yy); g.lineTo(cx + cs * 0.82, yy); g.stroke(); }
      if (k2 > 0) { g.fillStyle = `rgba(255,255,255,${k2 * 0.7})`; g.fillRect(cx, cy, cs, cs); }
      const h = this.hit[k]; if (h) { const a = this.t - h.t; if (a > 1.2) delete this.hit[k]; else if (a < 0) { g.fillStyle = h.c; g.fillRect(cx, cy, cs, cs); } else { g.fillStyle = `rgba(255,40,40,${0.55 * (1 - a / 1.2) * (0.6 + 0.4 * Math.sin(this.t * 30))})`; g.fillRect(cx, cy, cs, cs); } }
    });
    // biên giới: chỉ vẽ cạnh giáp ô của người khác / ô trống / mép bản đồ
    g.lineCap = 'round'; g.lineWidth = Math.max(2.5, cs * 0.085);
    Object.entries(C).forEach(([k, c]) => {
      const i = +k, x = i % L.cw, y = Math.floor(i / L.cw), cx = x0 + x * cs, cy = y0 + y * cs, o = c.o, diff = j => C[j]?.o !== o;
      g.strokeStyle = shade(this.cols[o] || '#888', 38); g.beginPath();
      if (y === 0 || diff(i - L.cw)) { g.moveTo(cx, cy); g.lineTo(cx + cs, cy); }
      if (y === L.ch - 1 || diff(i + L.cw)) { g.moveTo(cx, cy + cs); g.lineTo(cx + cs, cy + cs); }
      if (x === 0 || diff(i - 1)) { g.moveTo(cx, cy); g.lineTo(cx, cy + cs); }
      if (x === L.cw - 1 || diff(i + 1)) { g.moveTo(cx + cs, cy); g.lineTo(cx + cs, cy + cs); }
      g.stroke();
    });
    // khiên 10 s: bong bóng + vòng đếm ngược
    Object.entries(C).forEach(([k, c]) => {
      const left = LAND_SH - (now - (c.t || 0)); if (left <= 0) return;
      const { x, y } = this.cen(+k, G), r = cs * 0.4, gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.7, 'rgba(160,210,255,.18)'); gr.addColorStop(1, 'rgba(120,190,255,.45)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(2, cs * 0.06); g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + (left / LAND_SH) * Math.PI * 2); g.stroke();
      if (cs > 26 && caps[c.o] !== +k) this.emoji('🛡️', x, y, cs * 0.32);
    });
    // cờ cắm xuống ô mới
    this.flags.forEach(f => { const k = (this.t - f.t) / 0.35, { x, y } = this.cen(f.i, G), drop = k < 1 ? (1 - easeOut(k)) * cs * 0.9 : 0, a = this.t - f.t > 1.1 ? 1 - (this.t - f.t - 1.1) / 0.5 : 1; this.pic('lava-flag', x + cs * 0.08, y + cs * 0.32 - drop, cs * 0.72, { alpha: a, rot: k < 1 ? 0 : Math.sin((this.t - f.t) * 10) * 0.08 * a }); });
    // thủ đô: nhà + con vật (đi dần tới thủ đô mới), người dẫn đầu có vương miện
    const lead = this.lead && cnt[this.lead] ? this.lead : null, hopping = new Set(this.hops.map(h => h.p?.id));
    const list = this.ppl.filter(p => caps[p.id] != null).map(p => { const c = this.cen(caps[p.id], G), q = this.cap[p.id] || (this.cap[p.id] = { ...c }); q.x = lerp(q.x, c.x, 0.08); q.y = lerp(q.y, c.y, 0.08); return { p, q }; }).sort((a, b) => a.q.y - b.q.y);
    list.forEach(({ p, q }) => {
      const n = cnt[p.id] || 0, s = Math.min(1.5, 0.8 + n * 0.035), ai = ANIMALS.indexOf(p.avatar), bob = Math.abs(Math.sin(t * 3 + q.x)) * cs * 0.05;
      this.pic('df-house', q.x + cs * 0.22, q.y + cs * 0.36, cs * 0.62 * s);
      if (!hopping.has(p.id)) (ai >= 0 && this.pic('an-' + ai, q.x - cs * 0.16, q.y + cs * 0.42 - bob, cs * 0.82 * s)) || this.drawSprite(p.avatar || '🙂', q.x - cs * 0.16, q.y + cs * 0.05 - bob, cs * 0.6 * s);
      if (p.id === lead) this.pic('crown', q.x - cs * 0.16, q.y + cs * 0.42 - bob - cs * 0.78 * s, cs * 0.42 * s, { rot: Math.sin(t * 2.5) * 0.1 });
      if (cs > 34 && !G.sm) this.label(q.x, q.y + cs * 0.62, p.name, { size: clamp(cs * 0.24, 11, 16), maxW: cs * 2, bg: 'rgba(255,255,255,.92)', border: this.cols[p.id] });
    });
    // nhảy sang ô cướp được
    this.hops.forEach(h => { const k = clamp((this.t - h.t) / 0.5, 0, 1), x = lerp(h.x0, h.x1, k), y = lerp(h.y0, h.y1, k) - Math.sin(k * Math.PI) * cs * 1.3, ai = ANIMALS.indexOf(h.p?.avatar); if (h.p) (ai >= 0 && this.pic('an-' + ai, x, y + cs * 0.4, cs * 0.9, { rot: (k - 0.5) * 0.6 })) || this.drawSprite(h.p.avatar || '🙂', x, y, cs * 0.7); });
    // bảng diện tích: tranh con vật + thanh dài theo số ô
    const fs = clamp(H * (G.sm ? 0.05 : 0.036), 11, 21), px = x0 + cs * L.cw + (G.sm ? 6 : 16), pw = W - px - (G.sm ? 4 : 12), taken = Object.keys(C).length;
    const top = [...this.ppl].filter(p => cnt[p.id]).sort((a, b) => cnt[b.id] - cnt[a.id]).slice(0, G.sm ? 6 : 8), mx = top.length ? cnt[top[0].id] : 1, lh = fs * (G.sm ? 1.75 : 2.1);
    const ph = fs * 2.6 + lh * Math.max(1, top.length) + fs * 0.4, py = clamp(y0, 6, H - ph - 6);
    g.fillStyle = 'rgba(20,40,20,.8)'; this.rr(px, py, pw, ph, fs * 0.7); g.fill();
    g.font = `${FW} ${fs}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(`🚩 ${taken}/${N}`, px + fs * 0.6, py + fs * 1.05);
    if (taken >= N && N && !G.sm) { g.textAlign = 'right'; g.fillStyle = `rgba(255,${120 + 80 * Math.sin(t * 5) | 0},120,1)`; g.fillText('⚔️ Steal!', px + pw - fs * 0.6, py + fs * 1.05); g.textAlign = 'left'; }
    const bx = px + fs * 0.6, bw = pw - fs * 1.2; g.fillStyle = 'rgba(255,255,255,.2)'; this.rr(bx, py + fs * 1.85, bw, fs * 0.42, fs * 0.21); g.fill(); g.fillStyle = taken >= N ? '#ff6b6b' : '#86efac'; this.rr(bx, py + fs * 1.85, Math.max(fs * 0.42, bw * taken / Math.max(1, N)), fs * 0.42, fs * 0.21); g.fill();
    top.forEach((p, k) => {
      const y = py + fs * 2.6 + lh * (k + 0.5), ai = ANIMALS.indexOf(p.avatar), ix = px + fs * 1.2;
      (ai >= 0 && this.pic('an-' + ai, ix, y + lh * 0.42, lh * 0.9)) || this.emoji(p.avatar, ix, y, lh * 0.7);
      if (p.id === lead) this.pic('crown', ix, y - lh * 0.28, lh * 0.45);
      const tx = px + fs * 2.3, tw = pw - fs * 2.9, n = cnt[p.id];
      if (G.sm) { g.fillStyle = this.cols[p.id]; this.rr(tx, y - lh * 0.3, tw * (n / mx), lh * 0.6, lh * 0.3); g.fill(); g.font = `${FW} ${fs}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(String(n), tx + 4, y + 1); return; }
      g.font = `${FW} ${fs * 0.82}px ${FONT}`; g.textAlign = 'left'; g.fillStyle = '#fff'; let nm = p.name; while (g.measureText(nm).width > tw - fs * 2 && nm.length > 2) nm = nm.slice(0, -2) + '…'; g.fillText(nm, tx, y - lh * 0.18);
      g.fillStyle = 'rgba(255,255,255,.18)'; this.rr(tx, y + lh * 0.08, tw, lh * 0.26, lh * 0.13); g.fill();
      g.fillStyle = this.cols[p.id]; this.rr(tx, y + lh * 0.08, Math.max(lh * 0.26, tw * (n / mx)), lh * 0.26, lh * 0.13); g.fill();
      g.textAlign = 'right'; g.fillStyle = '#ffe28a'; g.font = `${FW} ${fs * 0.9}px ${FONT}`; g.fillText(String(n), px + pw - fs * 0.6, y - lh * 0.18);
    });
    if (!top.length) { g.font = `${FW} ${fs * 0.8}px ${FONT}`; g.fillStyle = '#d9f99d'; g.textAlign = 'left'; g.fillText(G.sm ? '…' : 'Answer to get land!', px + fs * 0.6, py + fs * 2.6 + lh * 0.5); }
    g.textBaseline = 'alphabetic';
  }
}

// =================== 🏆 KẾT QUẢ: sân khấu trao giải, bục 1-2-3, đèn quét, huy chương ===================
export const artUrl = n => `art/${n}.webp?v=${ART_V}`;
export class AwardShow extends Scene {
  // opt.reveal (vừa chơi xong, juice A5): trống dồn → hạng 3 → hạng 2 → hạng 1 (chớp + rung + pháo hoa), điểm chạy từ 0
  init() {
    this.top = []; this.t0 = 0; this.cfT = this.opt.reveal ? 5 : 0.6; this.fired = new Set();
    this.at = this.opt.reveal ? [4.7, 3.5, 2.5] : [1.2, 1, 0.8]; // lúc nhân vật hạng 1/2/3 rơi xuống bục
    preloadArt(['bg-stage', 'crown', 'medal1', 'medal2', 'medal3', 'trophy']);
    if (this.opt.reveal) this.sfx('drum');
  }
  update(list) {
    const ids = list.slice(0, 3).map(p => p.id + ':' + p.score).join('|');
    if (ids === this.sig) return;
    const first = !this.sig; this.sig = ids; this.top = list.slice(0, 3);
    if (first || !this.opt.reveal) this.t0 = this.t; // màn lật hạng chỉ chạy 1 lần, điểm đổi sau đó (thưởng +20%) không chạy lại
  }
  step(dt) {
    this.cfT -= dt;
    if (this.cfT <= 0) { this.cfT = 2.6; this.confetti(['#ffd36b', '#ff4d6d', '#14b8a6', '#c084fc', '#fff'], 70); if (this.t - this.t0 < 10) this.fireworks(['#ffd36b', '#fff', '#ff4d6d', '#60a5fa'], 2, 0.1, 0.35); }
    if (!this.opt.reveal) return;
    const k0 = this.t - this.t0;
    [2, 1, 0].forEach(r => {
      if (this.fired.has(r) || k0 < this.at[r] + 0.35 || !this.top[r]) return;
      this.fired.add(r);
      const bw = clamp(this.w * 0.17, 110, 220), x = [this.w / 2, this.w / 2 - bw * 1.08, this.w / 2 + bw * 1.08][r], y = this.h * (0.97 - [0.3, 0.22, 0.15][r]);
      this.ring(x, y, bw * 0.9, ['#ffe27a', '#e2e8f0', '#f6c29b'][r], 0.6, 10);
      this.burst(x, y, r === 0 ? 60 : 24, { c: ['#ffe27a', '#fff', '#ffb020'], v0: 120, v1: 340, g: 380, kind: 'star', r0: 4, r1: 8, ang: -Math.PI / 2, spread: 1.3 });
      if (r === 0) { this.flash = 0.9; this.flashC = '255,240,190'; this.shake(10, 0.5); this.fireworks(['#ffd36b', '#fff', '#ff4d6d', '#60a5fa'], 5, 0.1, 0.4); this.confetti(['#ffd36b', '#ff4d6d', '#14b8a6', '#c084fc', '#fff'], 160); this.sfx('win'); }
      else this.sfx(r === 1 ? 'coins' : 'pop');
    });
  }
  draw() {
    const g = this.g, W = this.w, H = this.h, t = this.t, k0 = this.t - this.t0;
    if (!this.cover('bg-stage', 0.85, H * 0.97)) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a1450'); gr.addColorStop(1, '#5a1f3e'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    // đèn quét
    g.save(); g.globalCompositeOperation = 'lighter';
    [[-0.05, 1], [1.05, -1]].forEach(([sx, d], i) => {
      const a = 0.35 * Math.sin(t * 0.7 + i * 2) * d, x0 = W * sx, L = H * 1.3;
      const gr = g.createLinearGradient(x0, 0, x0, L); gr.addColorStop(0, 'rgba(255,240,180,.32)'); gr.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x0, -10);
      const ang = Math.PI / 2 + (d > 0 ? -0.55 : 0.55) + a, sp = 0.13;
      g.lineTo(x0 + Math.cos(ang - sp) * L, Math.sin(ang - sp) * L); g.lineTo(x0 + Math.cos(ang + sp) * L, Math.sin(ang + sp) * L); g.fill();
    });
    g.restore();
    // bục 1-2-3
    const bw = clamp(W * 0.17, 110, 220), base = H * 0.97, hs = [H * 0.3, H * 0.22, H * 0.15], xs = [W / 2, W / 2 - bw * 1.08, W / 2 + bw * 1.08];
    const cols = [['#ffe27a', '#f5b700', '#b8860b'], ['#f1f5f9', '#b8c2cc', '#7b8794'], ['#f6c29b', '#cd7f32', '#8a4b1c']];
    [2, 1, 0].forEach(r => {
      const p = this.top[r], rise = easeOut((k0 - (2 - r) * 0.25) / 0.6), h = hs[r] * rise, x = xs[r] - bw / 2, y = base - h, c = cols[r];
      if (h <= 1) return;
      const dep = bw * 0.12;
      g.fillStyle = c[0]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dep, y - dep); g.lineTo(x + bw + dep, y - dep); g.lineTo(x + bw, y); g.fill();
      g.fillStyle = c[2]; g.beginPath(); g.moveTo(x + bw, y); g.lineTo(x + bw + dep, y - dep); g.lineTo(x + bw + dep, base - dep); g.lineTo(x + bw, base); g.fill();
      const gr = g.createLinearGradient(x, 0, x + bw, 0); gr.addColorStop(0, c[1]); gr.addColorStop(0.5, c[0]); gr.addColorStop(1, c[1]);
      g.fillStyle = gr; g.fillRect(x, y, bw, h);
      g.font = `${FW} ${Math.min(h * 0.6, bw * 0.55)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(String(r + 1), x + bw / 2, y + h * 0.5); g.textBaseline = 'alphabetic';
      if (!p) return;
      // nhân vật rơi xuống bục
      const drop = easeOut((k0 - this.at[r]) / 0.5), av = bw * 0.33, ay = y - dep - av * 1.3 - (1 - drop) * H * 0.6 + (r === 0 ? Math.sin(t * 3) * 4 : 0);
      if (drop <= 0 && this.opt.reveal) { // chưa lật: dấu ? lơ lửng trên bục
        g.font = `${FW} ${bw * 0.5}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = 'rgba(20,10,40,.8)';
        const qy = y - dep - bw * 0.45 + Math.sin(t * 4 + r) * 6; g.strokeText('?', xs[r], qy); g.fillStyle = '#fff'; g.fillText('?', xs[r], qy); g.textBaseline = 'alphabetic';
      }
      if (drop <= 0) return;
      if (r === 0) { const gl = g.createRadialGradient(xs[0], ay, av * 0.4, xs[0], ay, av * 2.4); gl.addColorStop(0, 'rgba(255,225,120,.75)'); gl.addColorStop(1, 'rgba(255,225,120,0)'); g.fillStyle = gl; g.beginPath(); g.arc(xs[0], ay, av * 2.4, 0, 7); g.fill(); }
      this.avatar(xs[r], ay, av, p, c[1]);
      this.pic('medal' + (r + 1), xs[r] + av * 0.85, ay + av * 1.05, av * 1.05, { rot: Math.sin(t * 2 + r) * 0.12 });
      if (r === 0 && !this.pic('crown', xs[0], ay - av * 0.7 + Math.sin(t * 4) * 3, av * 1.05, { rot: Math.sin(t * 2.5) * 0.08 })) this.emoji('👑', xs[0], ay - av * 1.2, av);
      this.label(xs[r], ay - av * (r === 0 ? 1.95 : 1.45), p.name, { size: clamp(av * 0.42, 14, 26), maxW: bw * 1.1, border: c[2] });
      this.label(xs[r], y - dep - 2 + clamp(av * 0.38, 12, 22) * 0.1, `⭐ ${Math.round(p.score * easeOut((k0 - this.at[r] - 0.3) / 0.9))}`, { size: clamp(av * 0.36, 12, 22), bg: 'rgba(20,10,40,.85)', c: '#ffe28a' });
    });
  }
}

// =================== 🦄 ĐUA THÚ (cô 18/12, tiểu học): mỗi em 1 con thú chạy trên đường đua ===================
// art: bg-race (đường đua dưới 55%), an-0..an-15 (thú chạy, quay phải, theo thứ tự AVATARS), race-carrot/race-flag/race-trophy
const ANIMALS = ['🐱', '🐶', '🐼', '🦊', '🐸', '🐵', '🐧', '🐰', '🐯', '🦄', '🐙', '🐲', '🦖', '🐝', '🦉', '🐨'];
export class AnimalRace extends Scene {
  // C2 (cô 18/12): rào chắn ở bước 5/10/15 (thú nhảy qua), sai = vũng bùn + sao chóng mặt, FINAL STRETCH, ảnh chụp về đích
  init() { this.ppl = []; this.cols = {}; this.pos = {}; this.prev = null; this.won = false; this.pops = []; this.wr = {}; this.trip = {}; this.stretch = null; this.photo = null;
    preloadArt(['bg-race', 'race-carrot', 'trophy', ...ANIMALS.map((_, i) => 'an-' + i)]); }
  // đường đua trong bg-race: từ 40% tới 88% chiều cao ảnh, vạch đích ở ~92% chiều ngang
  geo() { const W = this.w, H = this.h, n = Math.max(1, this.ppl.length), im = art('bg-race');
    let top = H * 0.47, bot = H * 0.95, fin = W * 0.9;
    if (im) { const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), h = im.naturalHeight * s, w = im.naturalWidth * s, oy = clamp(H - 0.88 * h, H - h, 0), ox = (W - w) / 2;
      top = oy + 0.385 * h; bot = Math.min(H * 0.99, oy + 0.87 * h); fin = ox + 0.915 * w; }
    const lane = (bot - top) / n, sz = clamp(lane * 0.95, 34, H * 0.22);
    return { W, H, n, top, bot, lane, x0: W * 0.07, x1: fin - sz * 0.45, fin, sz, art: !!im }; }
  // rào sọc đỏ-trắng (vẽ tay, art race-hurdle bị cắt hỏng)
  hurdle(x, y, h, a) {
    const g = this.g, w = h * 0.75, bar = h * 0.2, o = Math.max(2, h * 0.06);
    g.save(); g.globalAlpha = a; g.lineJoin = 'round';
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y, w * 0.7, h * 0.08, 0, 0, 7); g.fill();
    [-w / 2, w / 2].forEach(dx => { g.fillStyle = '#f1f5f9'; g.strokeStyle = '#3b2410'; g.lineWidth = o; this.rr(x + dx - h * 0.06, y - h, h * 0.12, h, h * 0.05); g.fill(); g.stroke(); });
    const by = y - h * 0.82; this.rr(x - w / 2 - h * 0.08, by, w + h * 0.16, bar, bar * 0.4); g.fillStyle = '#fff'; g.fill();
    g.save(); g.clip(); g.fillStyle = '#e11d48'; for (let k = -2; k < 8; k++) { const sx = x - w / 2 + k * bar * 1.3; g.beginPath(); g.moveTo(sx, by + bar); g.lineTo(sx + bar * 0.65, by + bar); g.lineTo(sx + bar * 1.3, by); g.lineTo(sx + bar * 0.65, by); g.fill(); } g.restore();
    this.rr(x - w / 2 - h * 0.08, by, w + h * 0.16, bar, bar * 0.4); g.lineWidth = o; g.strokeStyle = '#3b2410'; g.stroke();
    g.restore();
  }
  // vũng bùn + giọt bắn khi trả lời sai
  mud(x, y, w, a, k) {
    const g = this.g; g.save(); g.globalAlpha = a;
    g.fillStyle = '#5b3416'; g.beginPath(); g.ellipse(x, y, w * 0.55, w * 0.14, 0, 0, 7); g.fill();
    g.fillStyle = '#7a4a22'; g.beginPath(); g.ellipse(x - w * 0.04, y - w * 0.015, w * 0.45, w * 0.1, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x - w * 0.18, y - w * 0.04, w * 0.12, w * 0.025, -0.2, 0, 7); g.fill();
    if (k < 0.6) for (let i = 0; i < 6; i++) { const ang = Math.PI + (i / 5) * Math.PI, d = w * (0.2 + k * 0.9); g.fillStyle = '#6b3f1c'; g.beginPath(); g.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.6 - k * w * 0.2, w * 0.04 * (1 - k), 0, 7); g.fill(); }
    g.restore();
  }
  update(list, goal) {
    this.goal = goal; this.ppl = byJoin(list); this.cols = colorsOf(list);
    if (!this.prev) { this.prev = {}; list.forEach(p => { this.prev[p.id] = p.score; this.pos[p.id] = p.score; this.wr[p.id] = p.wrong; }); return; }
    const G = this.geo();
    this.ppl.forEach((p, i) => {
      if ((p.wrong || 0) > (this.wr[p.id] ?? p.wrong)) { this.trip[p.id] = this.t; this.sfx('empty'); }
      this.wr[p.id] = p.wrong || 0;
      if (!this.stretch && p.score >= goal - 3 && p.score < goal) { this.stretch = this.t; this.sfx('magic'); }
      const d = p.score - (this.prev[p.id] ?? p.score); this.prev[p.id] = p.score; if (this.pos[p.id] == null) this.pos[p.id] = p.score;
      if (d > 0) { const x = lerp(G.x0, G.x1, p.score / goal), y = G.top + G.lane * (i + 0.5);
        if (d >= 2) { this.pops.push({ x, y: y - G.sz * 0.9, t: this.t }); this.say(x, y - G.sz, '🥕 +2', '#ffb703', clamp(G.sz * 0.45, 18, 40)); this.sfx('magic'); }
        if (p.score >= goal && !this.won) { this.won = true; this.photo = { p, t: this.t }; this.flash = 1; this.flashC = '255,255,255'; this.fireworks(['#ffd60a', '#ff4d6d', '#4cc9f0', '#80ed99'], 8); this.confetti(['#ffd60a', '#ff4d6d', '#4cc9f0', '#80ed99', '#c77dff']); this.sfx('jackpot'); } }
    });
  }
  step(dt) {
    const G = this.geo();
    this.ppl.forEach((p, i) => { const cur = this.pos[p.id] ?? 0, tgt = p.score, nx = cur + (tgt - cur) * Math.min(1, dt * 3.2); this.pos[p.id] = nx;
      if (tgt - nx > 0.05 && Math.random() < 0.5) { const x = lerp(G.x0, G.x1, nx / this.goal), y = G.top + G.lane * (i + 0.5) + G.sz * 0.42;
        this.parts.push({ x: x - G.sz * 0.35, y, vx: rnd(-90, -30), vy: rnd(-40, -5), g: 60, life: 0.6, age: 0, r: rnd(3, 7), c: 'rgba(180,140,90,.7)', kind: 'smoke', drag: 1, grow: 1.5, spin: 0 }); } });
    this.pops = this.pops.filter(q => this.t - q.t < 1);
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, top, lane, x0, x1, sz } = G;
    if (!this.cover('bg-race', 0.88, H)) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#9be7ff'); gr.addColorStop(0.45, '#bde0a5'); gr.addColorStop(0.46, '#d9b382'); gr.addColorStop(1, '#c49a6c'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    // vạch đích + cột mốc
    if (!G.art) { const fx = x1 + sz * 0.3; for (let r = 0, y = top; y < G.bot; r++, y += 10) for (let c = 0; c < 2; c++) { g.fillStyle = (r + c) % 2 ? '#222' : '#fff'; g.fillRect(fx + c * 10, y, 10, 10); } }
    this.ppl.forEach((p, i) => {
      const y = top + lane * (i + 0.5), k = (this.pos[p.id] ?? 0) / this.goal, x = lerp(x0, x1, k), run = (p.score - (this.pos[p.id] ?? 0)) > 0.05;
      if (!G.art && i < G.n - 1) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.setLineDash([14, 12]); g.beginPath(); g.moveTo(0, y + lane / 2); g.lineTo(G.fin, y + lane / 2); g.stroke(); g.setLineDash([]); }
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x, y + sz * 0.45, sz * 0.4, sz * 0.09, 0, 0, 7); g.fill();
      // rào chắn ở bước 5, 10, 15 – thú tới gần thì nhảy qua
      const pos = this.pos[p.id] ?? 0;
      [5, 10, 15].forEach(st => this.hurdle(lerp(x0, x1, st / this.goal) + sz * 0.15, y + sz * 0.48, sz * 0.42, pos > st + 0.6 ? 0.55 : 1));
      const near = [5, 10, 15].map(st => pos - (st - 0.5)).find(d => d > -0.6 && d < 0.6), hop = near != null ? Math.cos((near / 0.6) * Math.PI / 2) * sz * 0.45 : 0;
      const tr = this.trip[p.id] != null ? this.t - this.trip[p.id] : 9, dizzy = tr < 1.6;
      if (dizzy) this.mud(x - sz * 0.1, y + sz * 0.5, sz * 1.05, Math.min(1, (1.6 - tr) * 2), tr);
      const ai = ANIMALS.indexOf(p.avatar), bob = (run ? Math.abs(Math.sin(this.t * 14 + i)) * sz * 0.12 : Math.sin(this.t * 3 + i) * sz * 0.03) + hop;
      const rot = dizzy ? Math.sin(tr * 18) * 0.18 * (1.6 - tr) : run ? Math.sin(this.t * 14 + i) * 0.06 : 0;
      (ai >= 0 && this.pic('an-' + ai, x, y + sz * 0.5 - bob, sz, { rot })) || this.drawSprite(p.avatar || '🙂', x, y - bob, sz * 0.8, { sx: -1 });
      if (dizzy) for (let k = 0; k < 3; k++) { const a = this.t * 5 + k * 2.1; g.fillStyle = '#ffe066'; this.star(x + Math.cos(a) * sz * 0.3, y - sz * 0.45 + Math.sin(a) * sz * 0.08, sz * 0.08, a); }
      const lfs = clamp(sz * 0.22, 11, 18); this.label(x - sz * 0.2, Math.min(y + sz * 0.58, H - lfs * 0.75 - 3), `${p.name} ${p.score}/${this.goal}`, { size: lfs, maxW: sz * 2.4, bg: p.score >= this.goal ? '#ffd23f' : 'rgba(255,255,255,.92)', border: this.cols[p.id] });
      if (p.score >= this.goal) this.pic('trophy', x + sz * 0.45, y - sz * 0.25, sz * 0.55);
    });
    this.pops.forEach(q => { const k = (this.t - q.t); this.pic('race-carrot', q.x, q.y - k * 30, sz * 0.5, { alpha: 1 - k, rot: k * 2 }); });
    if (this.stretch != null && this.t - this.stretch < 2.4 && !this.won) { // FINAL STRETCH!
      const k = this.t - this.stretch, a = k < 0.3 ? k / 0.3 : k > 2 ? (2.4 - k) / 0.4 : 1;
      g.globalAlpha = a; this.label(W / 2, H * 0.2, '🏁 FINAL STRETCH! 🏁', { size: clamp(H * 0.09, 22, 54) * (k < 0.3 ? 0.7 + k : 1), bg: '#e11d48', c: '#fff', border: '#3b2410' }); g.globalAlpha = 1;
    }
    if (this.photo) { // 📸 ảnh chụp về đích: polaroid trượt vào giữa màn
      const k = clamp((this.t - this.photo.t - 0.5) / 0.5, 0, 1); if (k <= 0) return;
      const p = this.photo.p, ai = ANIMALS.indexOf(p.avatar), pw = clamp(H * 0.62, 180, 380), ph = pw * 1.12, cx = W / 2, cy = H * 0.5 + (1 - easeOut(k)) * H;
      g.save(); g.translate(cx, cy); g.rotate(-0.06 + Math.sin(this.t * 1.5) * 0.01);
      g.fillStyle = 'rgba(0,0,0,.3)'; this.rr(-pw / 2 + 8, -ph / 2 + 10, pw, ph, 10); g.fill();
      g.fillStyle = '#fffdf6'; this.rr(-pw / 2, -ph / 2, pw, ph, 10); g.fill();
      const iw = pw * 0.88, ih = iw * 0.8, ix = -iw / 2, iy = -ph / 2 + pw * 0.06;
      const gr = g.createLinearGradient(0, iy, 0, iy + ih); gr.addColorStop(0, '#8fd8ff'); gr.addColorStop(0.62, '#c9f0a8'); gr.addColorStop(0.63, '#e0b47a'); gr.addColorStop(1, '#c99a62'); g.fillStyle = gr; g.fillRect(ix, iy, iw, ih);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) { g.fillStyle = (r + c) % 2 ? '#222' : '#fff'; g.fillRect(ix + iw * 0.8 + c * iw * 0.05, iy + ih * 0.3 + r * ih * 0.07, iw * 0.05, ih * 0.07); }
      if (ai >= 0) this.pic('an-' + ai, ix + iw * 0.5, iy + ih * 0.95, ih * 0.75, { rot: -0.05 });
      g.font = `${FW} ${pw * 0.085}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#e11d48'; g.fillText('📸 PHOTO FINISH', 0, iy + ih + pw * 0.11);
      g.fillStyle = '#3b2410'; g.font = `${FW} ${pw * 0.075}px ${FONT}`; g.fillText(p.name + ' wins! 🏆', 0, iy + ih + pw * 0.2);
      g.restore();
    }
  }
}

// =================== 🍦 THÁP KEM (cô 18/12, tiểu học): đúng = thêm 1 viên kem, 3 sai liền = rơi 1 viên ===================
// art: bg-cream, ic-cone, ic-s0..ic-s10 (vị kem), ic-cherry, ic-splat, ic-crown
const FLAV = 10;
const hashId = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export const flavourOf = (pid, k) => { const h = hashId(pid); return (h + k * [3, 7, 9, 1][(h >>> 3) % 4] + ((k * k + (h >>> 5)) % 3)) % FLAV; };
// 🍦 THÁP KEM (cô 19/12): sai 1 câu = con cóc nhảy tới ăn 1 viên; trời đổi theo độ cao (cửa tiệm → chim → diều → mây → máy bay → cầu vồng → hoàng hôn → trăng → vũ trụ)
// opt.solo = id em (điện thoại): chỉ tháp của em, camera bám đỉnh tháp, thước đo mét + số viên + vùng trời + hạng
const CM = 10; // 1 viên = 10 m
const CZONES = [[0, '🍦 Ice-cream shop'], [8, '🐦 Bird zone'], [13, '🪁 Kite sky'], [19, '☁️ Cloud zone'], [27, '✈️ Plane zone'], [33, '🌈 Rainbow sky'], [40, '🌇 Sunset sky'], [46, '🌙 Moon zone'], [52, '🪐 Space!'], [62, '🛸 UFO land']];
const czone = s => { let z = 0; CZONES.forEach((c, i) => { if (s >= c[0]) z = i; }); return z; };
const CSKY = [[0, [255, 222, 240]], [7, [186, 226, 255]], [18, [140, 196, 255]], [30, [92, 160, 248]], [38, [255, 170, 150]], [43, [214, 120, 170]], [48, [86, 72, 158]], [55, [32, 28, 82]], [68, [8, 8, 32]]];
function skyAt(a) {
  let i = 0; while (i < CSKY.length - 2 && a > CSKY[i + 1][0]) i++;
  const [a0, c0] = CSKY[i], [a1, c1] = CSKY[i + 1], k = clamp((a - a0) / (a1 - a0), 0, 1);
  return `rgb(${c0.map((v, j) => Math.round(lerp(v, c1[j], k))).join(',')})`;
}
// vật trên trời: [độ cao (viên), x 0–1, hình, cao (× bước 1 viên), trôi (màn/giây)]
const CTHINGS = [[9, 0.8, 'sy-birds', 2.2, 0.025], [13, 0.16, 'sy-kite', 2.6, 0], [17, 0.84, 'sy-balloon', 3.2, 0], [20, 0.12, 'sy-cloud', 2.3, 0.006], [23, 0.72, 'sy-cloud', 2, -0.005],
  [26, 0.3, 'sy-pink', 2.3, 0.004], [29, 0.8, 'sy-plane', 2, 0.045], [31, 0.14, 'sy-cloud', 2.1, 0.006], [35, 0.64, 'sy-rainbow', 3.2, 0], [39, 0.2, 'sy-blimp', 2.3, 0.018],
  [43, 0.8, 'sy-pink', 2.1, -0.004], [47, 0.84, 'sy-moon', 3, 0], [53, 0.2, 'sy-planet', 3, 0], [58, 0.76, 'sy-rocket', 3, 0], [63, 0.28, 'sy-ufo', 2.6, 0]];
for (let a = 69, i = 0; a < 400; a += 6, i++) CTHINGS.push([a, i % 2 ? 0.22 : 0.78, ['sy-planet', 'sy-ufo', 'sy-rocket', 'sy-moon'][i % 4], 2.6, 0]);
const FROG_T = 2.7;
export class CreamShop extends Scene {
  init() { this.ppl = []; this.all = []; this.cols = {}; this.prev = null; this.drops = []; this.frogs = []; this.wr = {}; this.wob = {}; this.mile = {}; this.zone = {};
    preloadArt(['bg-cream', 'ic-cone', 'ic-cherry', 'ic-crown', ...Array.from({ length: FLAV }, (_, i) => 'ic-s' + i), 'fr-jump', 'fr-tongue', 'fr-chew', 'fr-full', 'fr-bye', ...new Set(CTHINGS.map(c => c[2]))]); }
  // bg-cream: quầy có 4 đế ở x = 20/40/60/80%, mặt đế ở y ≈ 81% ảnh → 4 em thì mỗi tháp đứng trên 1 đế
  geo() { const W = this.w, H = this.h, solo = !!this.opt.solo, n = solo ? 1 : Math.max(1, this.ppl.length), im = art('bg-cream');
    if (solo) { // điện thoại: tháp to, đế 40% của ảnh đặt giữa màn, camera giữ đỉnh tháp ở ~40% chiều cao
      const base = clamp(Math.min(W * 0.21, H * 0.23), 34, 100), cone = base * 1.25, step = base * 0.58, sc = this.ppl[0]?.score || 0;
      let floor = H * 0.9, bg = null, x = W / 2;
      if (im) { const s = Math.max(W / im.naturalWidth, H / im.naturalHeight, (1.35 * W) / im.naturalWidth), w = im.naturalWidth * s, h = im.naturalHeight * s;
        const ox = clamp(W / 2 - 0.4 * w, W - w, 0), oy = clamp(H - 0.95 * h, H - h, 0); bg = { ox, oy, w, h }; floor = oy + 0.815 * h; x = ox + 0.4 * w; }
      const top = cone * 0.92 + sc * step + base * 0.7, cam = Math.max(0, top - (floor - H * 0.4));
      return { W, H, n, col: W, floor, z: 1, cam, stand: [x], base, cone, step, bg, solo }; }
    let floor = H * 0.93, stand = null, col = Math.min(W * 0.9 / n, H * 0.45);
    if (im) { const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), h = im.naturalHeight * s, w = im.naturalWidth * s, oy = clamp(H - 0.95 * h, H - h, 0), ox = (W - w) / 2;
      floor = oy + 0.815 * h; if (n <= 4) { stand = [[0.4], [0.4, 0.6], [0.2, 0.4, 0.6], [0.2, 0.4, 0.6, 0.8]][n - 1].map(f => ox + f * w); col = Math.min(col, 0.2 * w); } }
    const max = Math.max(3, ...this.ppl.map(p => p.score)), base = clamp(col * 0.55, 40, 130), cone = base * 1.25, step = base * 0.58;
    // thu nhỏ tới 30% thôi, cao hơn nữa thì camera nâng lên theo tháp cao nhất (cam = số px đẩy cảnh xuống)
    const need = cone * 0.92 + max * step + base * 1.3, room = floor - H * 0.1, z = clamp(room / need, 0.3, 1), cam = Math.max(0, need * z - room);
    return { W, H, n, col, floor, z, cam, stand, base: base * z, cone: cone * z, step: step * z, solo }; }
  cx(i, G) { return G.stand ? G.stand[i] : G.W / 2 + (i - (G.n - 1) / 2) * G.col; }
  topY(G, s) { return G.floor - G.cone * 0.92 - s * G.step; } // tâm viên kem thứ s (toạ độ thế giới)
  update(list) {
    const solo = this.opt.solo;
    this.all = byJoin(list); this.ppl = solo ? this.all.filter(p => p.id === solo) : this.all; this.cols = colorsOf(list);
    if (!this.prev) { this.prev = {}; this.ppl.forEach(p => { this.prev[p.id] = p.score; this.wr[p.id] = p.wrong || 0; this.mile[p.id] = Math.floor(p.score / 10); this.zone[p.id] = czone(p.score); }); return; }
    const G = this.geo(), best = Math.max(0, ...this.all.map(p => p.score));
    this.ppl.forEach((p, i) => {
      const old = this.prev[p.id] ?? p.score; this.prev[p.id] = p.score;
      const wrong = (p.wrong || 0) > (this.wr[p.id] ?? 0); this.wr[p.id] = p.wrong || 0;
      if (wrong) this.wob[p.id] = this.t; // sai → tháp lắc
      const x = this.cx(i, G), cam = this.cam || 0;
      const m = Math.floor(p.score / 10); if (m > (this.mile[p.id] ?? 0) && p.score > old) { const y = this.topY(G, p.score);
        this.say(x, y - G.base * 0.6 + cam, `🎉 ${m * 10} scoops!`, '#fff', clamp(G.base * 0.55, 16, 44), { star: 'rgba(255,90,160,.6)', life: 1.6 }); this.burst(x, y + cam, 30, { kind: 'conf', c: ['#ff7eb6', '#ffd166', '#7ae7c7', '#a78bfa'], v0: 120, v1: 300, g: 300 }); this.sfx('magic'); }
      this.mile[p.id] = m;
      const zn = czone(p.score); // vào vùng trời mới: điện thoại = mọi lần, máy chiếu = tháp cao nhất
      if (zn > (this.zone[p.id] ?? 0) && p.score > old && (solo || p.score === best)) this.zoneFx = { txt: CZONES[zn][1], t: this.t, x: solo ? G.W / 2 : x };
      this.zone[p.id] = zn;
      for (let k = old; k < p.score; k++) this.drops.push({ pid: p.id, k, t: this.t + (k - old) * 0.15 });
      if (p.score < old) for (let k = p.score; k < old; k++) { this.frogs.push({ pid: p.id, k, f: flavourOf(p.id, k), t: this.t + (k - p.score) * 0.5, side: i % 2 && !solo ? 1 : -1 }); }
    });
    this.frogs.forEach(f => { if (!f.sfx && this.t >= f.t) { f.sfx = 1; this.sfx('wrong'); } });
  }
  step(dt) { this.drops = this.drops.filter(d => this.t - d.t < 0.5); this.frogs = this.frogs.filter(f => this.t - f.t < FROG_T);
    this.frogs.forEach(f => { if (!f.sfx && this.t >= f.t) { f.sfx = 1; this.sfx('wrong'); } if (!f.ch && this.t - f.t > 0.9) { f.ch = 1; const G = this.geo(), i = this.ppl.findIndex(p => p.id === f.pid);
      if (i >= 0) { const mx = this.cx(i, G) + f.side * G.base * 0.75, my = this.topY(G, f.k) + (this.cam || 0); this.burst(mx, my, 12, { c: [PAL[f.f % PAL.length], '#fff'], v0: 50, v1: 160, g: 260, r0: 2, r1: 4 }); this.say(mx, my - G.base * 0.5, 'CHOMP!', '#4ade80', clamp(G.base * 0.42, 14, 34), { life: 0.9 }); } } });
    const c = this.geo().cam; this.cam = (this.cam ?? c) + (c - (this.cam ?? c)) * Math.min(1, dt * 2.5); }
  altAt(G, cam, ys) { return (G.floor - G.cone * 0.92 + cam - ys) / G.step; } // độ cao (viên) ở dòng màn hình ys
  sky(G, cam) {
    const g = this.g, { W, H } = G, gr = g.createLinearGradient(0, 0, 0, H);
    for (let f = 0; f <= 1.001; f += 0.2) gr.addColorStop(f, skyAt(this.altAt(G, cam, f * H)));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const aTop = this.altAt(G, cam, 0), sa = clamp((aTop - 42) / 12, 0, 1); // sao hiện dần khi lên cao
    if (sa > 0) { g.fillStyle = `rgba(255,255,255,${0.9 * sa})`; for (let i = 0; i < 40; i++) { const sx = ((i * 197 + 61) % 1000) / 1000 * W, sy = ((((i * 331) % 1000) / 1000) * H + cam * 0.25) % H;
      if (this.altAt(G, cam, sy) > 42) this.star(sx, sy, 1.5 + (i % 3) * 1.2 + Math.sin(this.t * 3 + i) * 0.6, 0, 4, 0.4); } }
  }
  things(G, cam) { // vẽ trong hệ toạ độ thế giới (đã dịch cam)
    const { W, H, step } = G, lo = this.altAt(G, cam, H + step * 4), hi = this.altAt(G, cam, -step * 4);
    CTHINGS.forEach(([a, x0, nm, sz, v], i) => { if (a < lo || a > hi) return;
      const x = v ? (((x0 + v * this.t) % 1.3) + 1.3) % 1.3 - 0.15 : x0, bob = Math.sin(this.t * 1.3 + i) * step * 0.18;
      this.pic(nm, x * W, G.floor - G.cone * 0.92 - a * step + bob - (nm === 'sy-rocket' ? (this.t * 6) % (step * 2) : 0), step * sz, { ay: 0.5, alpha: 0.95, flip: v < 0 }); });
  }
  ruler(G, cam) { // thước đo bên trái: vạch mỗi viên, số mét mỗi 5 viên
    const g = this.g, { W, H, step } = G, x = G.solo ? W * 0.045 : W * 0.022, lo = Math.max(0, Math.floor(this.altAt(G, cam, H))), hi = Math.ceil(this.altAt(G, cam, 0)), fs = clamp(step * 0.42, 10, 15);
    g.save(); g.lineCap = 'round';
    for (let a = lo; a <= hi; a++) { const y = this.topY(G, a) + step * 0.5, big = a % 5 === 0;
      g.strokeStyle = 'rgba(40,20,60,.55)'; g.lineWidth = big ? 5 : 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (big ? 16 : 8), y); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = big ? 3 : 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (big ? 16 : 8), y); g.stroke();
      if (big && a > 0) this.label(x + 18 + fs * 1.6, y, `${a * CM} m`, { size: fs, bg: 'rgba(255,255,255,.85)' }); }
    g.restore();
  }
  frog(G, f, x0, sway, cam) { // con cóc: nhảy tới → thè lưỡi → nhai → no → vẫy tay đi
    const k = this.t - f.t; if (k < 0) return;
    const { base, W, H } = G, fh = base * (G.solo ? 1.35 : 1.25), sx = x0 + sway, sy = this.topY(G, f.k), s = f.side; // s = -1: cóc đứng bên trái, nhìn sang phải
    const tw = fh * (420 / 293), restX = sx + s * (base * 0.45 + tw * 0.62), restY = sy + fh * 0.62, o = { ay: 1, flip: s > 0 };
    if (k < 0.45) { const a = easeOut(k / 0.45), fx = lerp(restX + s * W * 0.35, restX, a), fy = lerp(restY + H * 0.25, restY, a) - Math.sin(a * Math.PI) * base * 1.2;
      this.pic('fr-jump', fx, fy, fh * 0.85, o); this.pic('ic-s' + f.f, sx, sy, base, { ay: 0.5 }); return; }
    if (k < 0.95) { const a = clamp((k - 0.6) / 0.3, 0, 1), bx = lerp(sx, restX - s * tw * 0.05, easeOut(a)), by = lerp(sy, restY - fh * 0.6, a);
      this.pic('fr-tongue', restX - s * tw * 0.2, restY, fh, { ...o, ax: 0.5 }); this.pic('ic-s' + f.f, bx, by, base * (1 - a * 0.5), { ay: 0.5 }); return; }
    if (k < 1.65) { this.pic('fr-chew', restX, restY + Math.sin(k * 30) * 2, fh * 1.08, o); return; }
    if (k < 2.1) { this.pic('fr-full', restX, restY, fh * 1.1, o); return; }
    const a = (k - 2.1) / (FROG_T - 2.1); this.pic('fr-bye', restX + s * a * W * 0.4, restY + a * H * 0.2 - Math.sin(a * Math.PI * 3) * base * 0.4, fh, { ...o, alpha: 1 - a * a });
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, floor, base, cone, step } = G, cam = this.cam ?? G.cam, solo = G.solo;
    this.sky(G, cam);
    g.save(); g.translate(0, cam);
    this.things(G, cam);
    if (G.bg) g.drawImage(art('bg-cream'), G.bg.ox, G.bg.oy, G.bg.w, G.bg.h);
    else if (!this.cover('bg-cream', 0.95, H)) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#ffe3f1'); gr.addColorStop(1, '#c7f9e5'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    const best = Math.max(0, ...this.all.map(p => p.score)), top0 = -cam - step;
    if (solo || cam > 2) this.ruler(G, cam); // máy chiếu: thước hiện khi tháp đã cao quá màn
    // vạch mốc 10 / 20 / 30…
    for (let m = 10; m <= Math.max(best, ...this.ppl.map(p => p.score)) + 9 && this.topY(G, m) > top0; m += 10) { const y = this.topY(G, m) + step * 0.5;
      if (y > H - cam + step) continue;
      g.save(); g.setLineDash([10, 8]); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W * 0.1, y); g.lineTo(W * 0.97, y); g.stroke(); g.restore();
      // điện thoại: nhãn mốc không đè bảng số ở góc trên
      if (!(solo && y + cam < clamp(Math.min(W * 0.05, H * 0.065), 13, 22) * 3.6)) this.label(W - (solo ? 52 : 70), y, `${m} 🍨 · ${m * CM} m`, { size: clamp(step * 0.4, 11, 16), bg: m <= best ? '#ffe28a' : 'rgba(255,255,255,.85)' }); }
    this.ppl.forEach((p, i) => {
      const x = this.cx(i, G), wk = this.t - (this.wob[p.id] ?? -9), hard = wk < 1.2 ? (1 - wk / 1.2) : 0;
      const sway = Math.sin(this.t * 1.8 + i * 1.3) * Math.min(base * 0.5, p.score * base * 0.025) + Math.sin(wk * 18) * hard * base * 0.6; // độ lệch ở đỉnh, uốn dần từ đế
      const wob = Math.sin(this.t * 2 + i) * Math.min(0.02, p.score * 0.002);
      g.save(); g.translate(x, floor); g.rotate(wob);
      this.pic('ic-cone', 0, 0, cone) || (g.fillStyle = '#e0a458', g.beginPath(), g.moveTo(-base * 0.4, -cone), g.lineTo(base * 0.4, -cone), g.lineTo(0, 0), g.fill());
      const k0 = Math.max(0, Math.floor(this.altAt(G, cam, H + base)) - 1); // viên khuất dưới màn thì khỏi vẽ
      for (let k = k0; k < p.score; k++) {
        const d = this.drops.find(q => q.pid === p.id && q.k === k); let y = this.topY(G, k) - floor;
        if (d) { const a = clamp((this.t - d.t) / 0.35, 0, 1); if (a <= 0) continue; y = lerp(-floor - base - cam, y, easeOut(a)); }
        if (y + floor + cam < -base) continue;
        const bx = sway * ((k + 1) / Math.max(1, p.score)) ** 2;
        this.pic('ic-s' + flavourOf(p.id, k), bx, y, base, { ay: 0.5, rot: bx / base * 0.25 }) || (g.fillStyle = PAL[flavourOf(p.id, k) % PAL.length], g.beginPath(), g.arc(bx, y, base * 0.45, 0, 7), g.fill());
      }
      const ty = this.topY(G, p.score) - floor;
      if (p.score > 0) this.pic('ic-cherry', sway, ty + base * 0.2, base * 0.45);
      if (p.score === best && best > 0 && (!solo || this.all.length > 1)) this.pic('ic-crown', sway, ty - base * 0.3 - Math.abs(Math.sin(this.t * 3)) * 6, base * 0.55);
      if (hard > 0 && !this.frogs.some(f => f.pid === p.id)) this.emoji('😱', sway + base * 0.7, ty - base * 0.1, base * 0.5);
      g.restore();
      this.frogs.filter(f => f.pid === p.id).forEach(f => this.frog(G, f, x, sway, cam));
      if (solo) return;
      const lab = `${p.avatar} ${p.name} · ${p.score} 🍨`, ls = { size: clamp(G.col * 0.085, 11, 18), maxW: G.col * 0.95, border: this.cols[p.id], bg: p.score === best && best ? '#ffe28a' : 'rgba(255,255,255,.94)' };
      if (cam < 2) this.label(x, floor + Math.min(G.stand ? base * 0.85 : 18, (H - floor) * 0.7), lab, ls);
      else { const sy = Math.min(floor + ty - base * (p.score === best ? 1.15 : 0.75), H - cam - 16); // camera nâng: tên trên đỉnh tháp, tháp khuất thì dính mép dưới
        this.label(x + (sy < floor + ty - base ? 0 : sway), sy, lab + (sy >= H - cam - 17 ? ' ⬇' : ''), ls); }
    });
    g.restore();
    this.hud(G, best);
  }
  hud(G, best) { // bảng số: điện thoại = của em; máy chiếu = tháp cao nhất
    const { W, H } = G, solo = G.solo, me = this.ppl[0];
    if (solo && me) {
      const fs = clamp(Math.min(W * 0.05, H * 0.065), 13, 22), rank = [...this.all].sort((a, b) => b.score - a.score).findIndex(p => p.id === me.id) + 1;
      this.label(12 + fs * 3.6, fs * 1.1, `🍨 ${me.score} scoop${me.score === 1 ? '' : 's'}`, { size: fs, bg: '#fff', border: '#ff7eb6', maxW: W * 0.5 });
      this.label(12 + fs * 3.6, fs * 2.75, `📏 ${me.score * CM} m`, { size: fs, bg: '#fff', border: '#38bdf8', maxW: W * 0.5 });
      this.label(W - 12 - fs * 3.4, fs * 1.1, this.all.length > 1 && best > 0 ? (me.score === best ? '👑 Tallest!' : `#${rank} · top ${best}`) : CZONES[czone(me.score)][1], { size: fs * 0.85, bg: me.score === best && best ? '#ffe28a' : 'rgba(255,255,255,.92)', maxW: W * 0.42 });
      if (this.all.length > 1 && best > 0) this.label(W - 12 - fs * 3.4, fs * 2.6, CZONES[czone(me.score)][1], { size: fs * 0.8, bg: 'rgba(255,255,255,.85)', maxW: W * 0.42 });
    } else if (best > 0) {
      const lead = this.all.find(p => p.score === best), fs = clamp(H * 0.035, 13, 22);
      this.label(W / 2, fs * 1.1, `👑 ${lead.avatar} ${lead.name}: ${best} 🍨 · ${best * CM} m · ${CZONES[czone(best)][1]}`, { size: fs, bg: '#ffe28a', maxW: W * 0.8 });
    }
    const z = this.zoneFx; // tên vùng trời mới bay lên giữa màn
    if (z && this.t - z.t < 2.2) { const k = (this.t - z.t) / 2.2, s = clamp(Math.min(W * 0.07, H * 0.09), 16, 46) * (k < 0.12 ? 0.6 + k * 3.3 : 1);
      const g = this.g; g.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1; this.label(z.x, H * 0.3 - k * H * 0.05, z.txt + '!', { size: s, bg: 'rgba(255,255,255,.95)', border: '#a78bfa', maxW: W * 0.9 }); g.globalAlpha = 1; }
  }
}

// ô lưới cho nhiều em trên 1 màn: 1 → cả màn, 2 → 2 cột, 3–4 → 2×2, 5–6 → 3×2, 7–8 → 4×2
function cells(n, W, H) {
  const c = n <= 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4, r = Math.ceil(Math.max(1, n) / c), w = W / c, h = H / r;
  return i => ({ x: (i % c) * w, y: Math.floor(i / c) * h, w, h });
}
function coverIn(sc, name, w, h, fy = 1) {
  const im = art(name); if (!im) return false;
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s;
  sc.g.drawImage(im, (w - iw) / 2, (h - ih) * fy, iw, ih); return ih;
}

// =================== 🍦 TIỆM KEM (cô 18/12, làm lại 20/12 "thấy được tiệm kem thật"): mỗi em 1 tiệm trên bãi biển ===================
// mỗi món mua hiện thành vật phẩm: tượng kem trên mái (Big scoop), biển hiệu + sao (Big sign), quầy bày vị + topping, ghế cho khách ngồi,
// bóng bay / đèn dây / chậu hoa / nốt nhạc (Decorations), quầy → ki-ốt → cửa hàng (Bigger shop), linh vật phụ việc (Helper)
// khách: 😊 → 😐 → 😠 (đỏ mặt, bốc khói, 💢); khách vui đi về kèm tim, khách giận giậm chân bỏ đi; sự kiện chung: ☀️ nắng nóng, 🌟 giờ vàng, 🚌 xe buýt
const CU_E = { rush: '⏱️', party: '🎉', vip: '👑', critic: '📝' }; // tính cách khách (eco.js CUST)
const STALL = ['sh-cart', 'sh-kiosk', 'sh-store'], UP_NAME = { scoop: '🥄 Big scoop', flav: '🌈 New flavour', top: '🍒 Toppings', chair: '🪑 Chairs', sign: '🪧 Big sign', deco: '🎈 Decoration', shop: '🏪 Bigger shop', help: '🍦 Helper' };
const SEV_UI = { heat: ['☀️', 'HEATWAVE', '#ff8a00'], gold: ['🌟', 'GOLDEN HOUR', '#f5b301'], bus: ['🚌', 'TOUR BUS', '#2563eb'], critic: ['📝', 'FOOD CRITIC', '#7c3aed'] };
const TOP_IMG = ['ic-sprinkles', 'ic-cherry', 'ic-wafer'], FLAVS_ALL = [0, 1, 2, 7, 3, 5];
const arrOf = v => Array.isArray(v) ? v.filter(x => x != null) : Object.values(v || {});
export class ShopStreet extends Scene {
  init() {
    this.ppl = []; this.prev = null; this.cols = {}; this.seen = {}; this.ups = {}; this.exits = []; this.hn = {}; this.helpFx = []; this.sev = null; this.bus = null; this.news = [];
    preloadArt(['home-bg', ...STALL, 'sh-mascot', 'up-chair', 'up-sign', 'sy-balloon', 'ic-cone', ...TOP_IMG, ...Array.from({ length: 8 }, (_, i) => 'cu-' + i), ...Array.from({ length: 10 }, (_, i) => 'ic-s' + i)]);
  }
  layout() {
    const solo = !!this.opt.solo, n = this.ppl.length, W = this.w, H = this.h;
    const cl = n <= 4 ? Math.max(1, n) : n <= 6 ? 3 : 4, rw = Math.ceil(Math.max(1, n) / cl); // chia đều: 5–6 em = 3 × 2
    return solo ? (() => ({ x: 0, y: 0, w: W, h: H })) : (i => ({ x: (i % cl) * W / cl, y: Math.floor(i / cl) * H / rw, w: W / cl, h: H / rw }));
  }
  geo(c, up) { // ô cao (hầu hết): tiệm to phía sau, dãy ghế + hàng khách phía trước kéo ngang · ô dẹt: tiệm trái, khách phải
    const solo = !!this.opt.solo, two = c.h > c.w * 0.62;
    if (two) { const base = c.y + c.h * 0.65, sh = Math.min(c.h * 0.41, c.w * 0.5), sx = c.x + Math.max(c.w * 0.36, sh * 0.66), qb = c.y + c.h * (solo ? 0.97 : 0.9), cs = Math.min(c.h * 0.25, c.w * 0.19);
      return { solo, two, base, sh, sx, cs, gap: cs * 0.95, qx: c.x + c.w * 0.13, qb }; }
    const base = c.y + c.h * (solo ? 0.93 : 0.88), sh = Math.min(c.h * (solo ? 0.5 : 0.46), c.w * (solo ? 0.3 : 0.36)), sx = c.x + sh * 0.66;
    const cs = solo ? Math.min(c.h * 0.4, c.w * 0.15) : clamp(sh * 0.52, 24, 110), qx = sx + sh * 0.56 + cs * 0.5 + (up?.help ? sh * 0.34 : 0);
    return { solo, two, base, sh, sx, cs, gap: cs * 0.92, qx, qb: base };
  }
  // chỗ của từng món trên tiệm (để lấp lánh đúng chỗ khi vừa mua)
  itemAt(k, G) {
    const { base, sh, sx, qx, cs } = G, roofY = base - sh;
    return ({ scoop: [sx + sh * 0.3, roofY - sh * 0.1], sign: [sx - sh * 0.08, roofY - sh * 0.12], flav: [sx, base - sh * 0.05], top: [sx, base - sh * 0.05], chair: [qx, G.qb - cs * 0.4],
      deco: [sx, roofY + sh * 0.2], shop: [sx, base - sh * 0.5], help: [sx + sh * 0.62, base - sh * 0.25] })[k] || [sx, base - sh * 0.5];
  }
  update(list, sev, sel) {
    const solo = this.opt.solo; this.sel = sel ?? null; // điện thoại: khách đang chọn ở tab Serve có mũi tên
    this.ppl = solo ? list.filter(p => p.id === solo) : byJoin(list); this.cols = colorsOf(list);
    const now = this.now();
    // sự kiện mới
    if (sev?.k && sev.n !== this.sev?.n && now < (sev.at || 0) + 15000) {
      const U = SEV_UI[sev.k];
      if (U && this.sev) { this.say(this.w / 2, this.h * 0.3, `${U[0]} ${U[1]}!`, '#fff', clamp(this.w * (solo ? 0.08 : 0.05), 22, 60), { life: 2.6, rise: 10, stroke: U[2], star: 'rgba(255,255,255,.35)' }); this.sfx('jackpot'); }
      if (sev.k === 'bus') this.bus = { t: this.t };
      if (sev.k === 'gold' && this.sev) this.confetti(['#ffd23f', '#fff3b0', '#f5b301'], 60);
    }
    this.sev = sev || null;
    const L = this.layout();
    this.ppl.forEach((p, i) => {
      const e = p.eco || {}, c = L(solo ? 0 : i), G = this.geo(c, e.up), q = arrOf(e.q), out = arrOf(e.out), seen = this.seen[p.id] || (this.seen[p.id] = {});
      // khách vừa rời hàng: vui (đã phục vụ) hay giận (chờ lâu)
      const ids = new Set(q.map(cu => cu.id));
      Object.entries(seen).forEach(([id, s]) => {
        if (ids.has(+id)) return; delete seen[id]; if (!this.prev) return;
        const r = out.find(o => o.i === +id)?.r || 's';
        this.exits.push({ x: s.x, y: G.qb, a: s.a, r, t: this.t, cs: G.cs, dir: r === 'a' ? 1 : -1 });
        if (r === 'a') { this.say(s.x, G.qb - G.cs * 1.3, '😡 −⭐', '#ff3b3b', clamp(G.cs * 0.32, 14, 30), { stroke: '#fff', life: 1.6 }); this.sfx('wrong'); }
        else { this.burst(s.x, G.qb - G.cs * 0.8, 10, { c: ['#ff6b9a', '#ffd23f'], v0: 40, v1: 140, g: -60, l0: 0.7, l1: 1.2, kind: 'star' }); }
      });
      q.slice(0, 5).forEach((cu, k) => { seen[cu.id] = { x: G.qx + k * G.gap, a: cu.a }; });
      // món mới mua → lấp lánh + "NEW!"
      const old = this.ups[p.id], up = e.up || {};
      if (old && this.prev) Object.keys(UP_NAME).forEach(k => { if ((up[k] || 0) > (old[k] || 0)) { const [x, y] = this.itemAt(k, G); this.burst(x, y, 30, { c: ['#fff', '#ffd23f', '#ff8fc7'], v0: 80, v1: 260, g: 120, kind: 'star', r0: 3, r1: 6 }); this.ring(x, y, G.sh * 0.45, '#ffd23f', 0.7, 6); this.news.push({ p: p.id, txt: `NEW! ${UP_NAME[k]}`, t: this.t, x: c.x + c.w * 0.7, y: c.y + c.h * (solo ? 0.2 : 0.14), ix: x, iy: y }); this.sfx('magic'); } });
      this.ups[p.id] = { ...up };
      // người phụ việc múc kem
      if ((e.hn || 0) > (this.hn[p.id] ?? e.hn ?? 0)) this.helpFx.push({ p: p.id, t: this.t });
      this.hn[p.id] = e.hn || 0;
    });
    if (!this.prev) { this.prev = {}; list.forEach(p => { this.prev[p.id] = p.score; }); return; }
    this.ppl.forEach((p, i) => {
      const d = p.score - (this.prev[p.id] ?? p.score); this.prev[p.id] = p.score;
      if (d > 0) { const G = this.geo(L(solo ? 0 : i), p.eco?.up), x = G.sx, y = G.base - G.sh * 0.75; this.say(x, y, `+${d} 🪙`, '#ffd23f', clamp(G.cs * 0.38, 18, 40), { stroke: '#7a4a00' }); this.burst(x, y, 14, { c: ['#ffd23f', '#fff3b0'], v0: 60, v1: 180, g: 260, r0: 2, r1: 4 }); if (!solo) this.sfx('coin'); }
      else if (d < 0) { const G = this.geo(L(solo ? 0 : i), p.eco?.up); this.say(G.sx, G.base - G.sh * 0.75, `${d} 🪙`, '#ff3b3b', clamp(G.cs * 0.34, 16, 34), { stroke: '#fff' }); }
    });
  }
  step(dt) {
    this.exits = this.exits.filter(x => this.t - x.t < 1.6);
    this.helpFx = this.helpFx.filter(x => this.t - x.t < 0.7);
    this.news = this.news.filter(x => this.t - x.t < 2.6);
    if (this.bus && this.t - this.bus.t > 4) this.bus = null;
    const S = this.sev, now = this.now();
    if (S?.k === 'gold' && now < S.until && Math.random() < dt * 8) this.parts.push({ x: rnd(0, this.w), y: rnd(0, this.h * 0.7), vx: 0, vy: 20, g: 0, life: 1.2, age: 0, r: rnd(2, 4), c: '#ffe066', kind: 'star', spin: 0, grow: 0 });
  }
  draw() {
    const g = this.g, W = this.w, H = this.h, solo = !!this.opt.solo, n = this.ppl.length, now = this.now(), t = this.t, S = this.sev, sevOn = S?.k && now < (S.until || 0);
    if (!this.cover('home-bg', 0.9, H)) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#8fd8ff'); gr.addColorStop(0.6, '#bdf0ff'); gr.addColorStop(0.61, '#f6dc9c'); gr.addColorStop(1, '#eec779'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    if (sevOn && S.k === 'heat') { g.fillStyle = `rgba(255,140,0,${0.16 + 0.05 * Math.sin(t * 3)})`; g.fillRect(0, 0, W, H); }
    if (sevOn && S.k === 'gold') { g.fillStyle = 'rgba(255,215,60,.14)'; g.fillRect(0, 0, W, H); }
    const L = this.layout();
    this.ppl.forEach((p, i) => this.shopDraw(p, L(solo ? 0 : i), now));
    // khách rời đi
    this.exits.forEach(x => {
      const k = (this.t - x.t) / 1.6, xx = x.x + x.dir * k * x.cs * 3, hop = Math.abs(Math.sin(k * (x.r === 'a' ? 22 : 12))) * x.cs * (x.r === 'a' ? 0.05 : 0.12);
      g.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
      this.pic('cu-' + (x.a % 8), xx, x.y - hop, x.cs, { flip: x.dir > 0, tint: x.r === 'a' ? '#ff2020' : null, tintA: x.r === 'a' ? 0.35 : 0 });
      this.emoji(x.r === 'a' ? '😡' : '😋', xx + x.cs * 0.28, x.y - x.cs * 1.02 - hop, x.cs * 0.32);
      if (x.r === 'a' && Math.random() < 0.4) this.smoke(xx, x.y - x.cs * 1.05, x.cs);
      else if (x.r === 's' && Math.random() < 0.12) this.parts.push({ x: xx, y: x.y - x.cs, vx: rnd(-10, 10), vy: -50, g: -20, life: 1, age: 0, r: x.cs * 0.06, c: '#ff5c8a', kind: 'star', spin: 0, grow: 0 });
      g.globalAlpha = 1;
    });
    // chữ "NEW!" khi vừa mua
    this.news.forEach(x => { const k = (this.t - x.t) / 2.6; g.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      const r = Math.max(10, this.h * 0.05) * (1 + 0.25 * Math.sin(this.t * 8)); g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.setLineDash([6, 5]); g.beginPath(); g.arc(x.ix, x.iy, r * 2.2, 0, 7); g.stroke(); g.setLineDash([]); // khoanh chỗ món mới
      this.label(x.x, x.y - k * 12, x.txt, { size: clamp(this.h * (solo ? 0.09 : 0.035), 12, 22), bg: '#ff4d8d', c: '#fff', border: '#fff' }); g.globalAlpha = 1; });
    // 🚌 xe buýt du lịch chạy ngang
    if (this.bus) { const k = (this.t - this.bus.t) / 4; this.emoji('🚌', -60 + k * (W + 120), H * (solo ? 0.62 : 0.5), clamp(H * 0.16, 40, 110)); }
    // băng rôn sự kiện + đồng hồ
    if (sevOn && SEV_UI[S.k] && (S.k === 'heat' || S.k === 'gold')) { const U = SEV_UI[S.k], left = Math.ceil((S.until - now) / 1000); this.label(W / 2, clamp(H * 0.06, 14, 30), `${U[0]} ${U[1]} · ${left}s`, { size: clamp(H * (solo ? 0.08 : 0.04), 12, 24), bg: U[2], c: '#fff', border: '#fff' }); }
    if (!n) this.label(W / 2, H / 2, 'Waiting for players…', { size: 24 });
  }
  smoke(x, y, cs) { this.parts.push({ x: x + rnd(-cs * 0.12, cs * 0.12), y, vx: rnd(-12, 12), vy: rnd(-55, -30), g: -10, life: rnd(0.7, 1.1), age: 0, r: cs * rnd(0.05, 0.08), c: Math.random() < 0.5 ? 'rgba(90,90,100,.7)' : 'rgba(150,150,160,.6)', kind: 'smoke', spin: 0, grow: 1.6 }); }
  shopDraw(p, c, now) {
    const g = this.g, t = this.t, e = p.eco || {}, up = e.up || {}, G = this.geo(c, up), { solo, base, sh, sx, cs, gap, qx, qb } = G, q = arrOf(e.q).slice(0, 5), rate = e.rate ?? 3;
    const deco = up.deco || 0, seats = [0, 2, 3, 5][up.chair || 0] || 0, stall = STALL[up.shop || 0], roofY = base - sh;
    // 🎈 chùm bóng bay buộc ở góc trái tiệm (bay cao hẳn lên trời)
    if (deco >= 1) { const ax = sx - sh * 0.48, ay = base - sh * 0.35; for (let k = 0; k < 3; k++) { const bx = ax - sh * 0.1 + k * sh * 0.1, by = roofY + sh * 0.05 - k % 2 * sh * 0.12 + Math.sin(t * 1.8 + k) * sh * 0.03; g.strokeStyle = 'rgba(80,60,40,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(bx, by); g.lineTo(ax, ay); g.stroke(); this.pic('sy-balloon', bx, by, sh * 0.3, { rot: Math.sin(t * 1.5 + k) * 0.08 }) || this.emoji('🎈', bx, by - sh * 0.1, sh * 0.22); } }
    // quầy / ki-ốt / cửa hàng
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(sx, base, sh * 0.52, sh * 0.06, 0, 0, 7); g.fill();
    this.pic(stall, sx, base, sh) || this.drawSprite('🍦', sx, base - sh / 2, sh * 0.7);
    // 💡 đèn dây vắt ngang mái
    if (deco >= 2) { const x0 = sx - sh * 0.48, x1 = sx + sh * 0.48, y0 = roofY + sh * 0.22; g.strokeStyle = 'rgba(60,40,30,.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(sx, y0 + sh * 0.12, x1, y0); g.stroke(); for (let k = 0; k <= 8; k++) { const u = k / 8, x = lerp(x0, x1, u), y = y0 + 4 * u * (1 - u) * sh * 0.06 + 3, on = Math.sin(t * 4 + k * 1.3) > -0.2, col = ['#ff4d6d', '#ffd23f', '#4ade80', '#60a5fa'][k % 4]; if (on) { const gr = g.createRadialGradient(x, y, 0, x, y, sh * 0.06); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, sh * 0.06, 0, 7); g.fill(); } g.fillStyle = on ? col : '#ddd'; g.beginPath(); g.arc(x, y, Math.max(2.5, sh * 0.018), 0, 7); g.fill(); } }
    // 🪧 bảng hiệu trên mái: tên tiệm + sao đánh giá (to dần theo cấp)
    const st = Math.round(rate * 2) / 2, starTxt = '★'.repeat(Math.floor(st)) + (st % 1 ? '½' : '') + '☆'.repeat(5 - Math.ceil(st));
    if (up.sign) { const sH = sh * (0.36 + 0.07 * up.sign), sX = sx - sh * 0.08, sY = roofY + sh * 0.1 + Math.sin(t * 1.3) * 1; // chân bảng cắm xuống mái
      this.pic('up-sign', sX, sY, sH);
      const sw = sH * 316 / 289 * 0.7; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `${FW} ${Math.max(8, sH * 0.17)}px ${FONT}`; g.fillStyle = '#d6336c'; const nm = `${p.name || ''}'s`; let fs = Math.max(8, sH * 0.17); while (fs > 7 && g.measureText(nm).width > sw) { fs -= 1; g.font = `${FW} ${fs}px ${FONT}`; } g.fillText(nm, sX, sY - sH * 0.46);
      g.font = `${FW} ${Math.max(7, sH * 0.13)}px ${FONT}`; g.fillStyle = '#f59e0b'; g.fillText(starTxt, sX, sY - sH * 0.3); g.textBaseline = 'alphabetic'; }
    // 🥄 tượng kem ở góc mái phải: càng nhiều cấp càng nhiều viên, càng to
    if (up.scoop) { const ch = sh * (0.2 + 0.04 * up.scoop), cx = sx + sh * 0.32, cy = roofY + sh * 0.16 + Math.sin(t * 2) * 1.5; this.pic('ic-cone', cx, cy, ch); for (let k = 0; k < up.scoop; k++) this.pic('ic-s' + FLAVS_ALL[k % 6], cx, cy - ch * 0.6 - k * ch * 0.36, ch * 0.66); }
    // quầy bày phía trước: các vị đã có + hũ topping
    const fl = [0, 1, 2, ...[7, 3, 5].slice(0, up.flav || 0)], tp = TOP_IMG.slice(0, up.top || 0), ts = Math.max(10, sh * 0.15), nItems = fl.length + tp.length, bw = nItems * ts * 0.8 + ts * 0.4, bx = sx - bw / 2, by = base + (solo ? -ts * 0.1 : ts * 0.05);
    g.fillStyle = '#c98a4b'; this.rr(bx, by - ts * 0.15, bw, ts * 0.42, ts * 0.12); g.fill(); g.fillStyle = '#9a6233'; g.fillRect(bx + 3, by + ts * 0.2, bw - 6, ts * 0.08);
    fl.forEach((f, k) => this.pic('ic-s' + f, bx + ts * 0.2 + (k + 0.5) * ts * 0.8, by, ts));
    tp.forEach((im, k) => this.pic(im, bx + ts * 0.2 + (fl.length + k + 0.5) * ts * 0.8, by, ts * 0.9));
    // 🌸 chậu hoa hai bên cửa
    if (deco >= 3) [sx - sh * 0.52, sx + sh * 0.5].forEach((x, k) => { this.emoji(k ? '🌷' : '🌻', x, base - sh * 0.12 + Math.sin(t * 2 + k) * 1.5, sh * 0.2); g.fillStyle = '#b45309'; this.rr(x - sh * 0.07, base - sh * 0.06, sh * 0.14, sh * 0.07, 3); g.fill(); });
    // 🎵 nốt nhạc bay ra từ tiệm
    if (deco >= 4) for (let k = 0; k < 3; k++) { const u = ((t * 0.5 + k / 3) % 1); g.globalAlpha = 1 - u; this.emoji(k % 2 ? '🎵' : '🎶', sx - sh * 0.2 + k * sh * 0.2 + Math.sin(u * 6 + k) * sh * 0.06, roofY + sh * 0.35 - u * sh * 0.45, sh * 0.15); g.globalAlpha = 1; }
    // 🍦 linh vật phụ việc đứng cạnh tiệm
    if (up.help) { const hx = sx + sh * 0.68, hh = sh * (0.45 + 0.06 * up.help), wav = this.helpFx.find(x => x.p === p.id), k = wav ? (this.t - wav.t) / 0.7 : 1, hop = k < 1 ? Math.sin(k * Math.PI) * hh * 0.15 : Math.abs(Math.sin(t * 3)) * hh * 0.03;
      this.pic('sh-mascot', hx, base - hop, hh, { rot: k < 1 ? Math.sin(k * 12) * 0.15 : Math.sin(t * 2) * 0.04 });
      if (k < 1 && q[0]) { const x = lerp(hx, qx, k), y = lerp(base, qb, k) - hh * 0.8 - Math.sin(k * Math.PI) * hh * 0.5; this.pic('ic-s' + FLAVS_ALL[Math.floor(this.t) % 3], x, y, hh * 0.28); } }
    // 🪑 dãy ghế bành trước tiệm (luôn thấy, kể cả khi chưa có khách): cấp 1 = 2 ghế, cấp 2 = 3, cấp 3 = 5
    const chH = cs * 0.8, edge = c.x + c.w - cs * 0.3;
    for (let k = 0; k < seats; k++) { const x = qx + k * gap; if (x > edge) break; if (!q[k]) this.pic('up-chair', x, qb, chH); }
    // khách: ngồi lọt trong ghế (thân trên nhô ra, tay vịn + nệm ghế che chân) hoặc đứng xếp hàng
    g.fillStyle = 'rgba(0,0,0,.12)'; q.forEach((cu, k) => { const x = qx + k * gap; if (x <= edge) { g.beginPath(); g.ellipse(x, qb, cs * 0.36, cs * 0.06, 0, 0, 7); g.fill(); } });
    q.forEach((cu, k) => {
      let x = qx + k * gap; if (x > edge) return;
      const seat = k < seats, o = arrOf(cu.o), dn = arrOf(cu.d), left = clamp(1 - (now - cu.t0) / (cu.pat || 40000), 0, 1), mad = left < 0.3, meh = left < 0.6;
      const ch = seat ? cs * 0.86 : cs, sy = seat ? qb - chH * 0.22 : qb, jit = mad ? Math.sin(t * 40 + k) * cs * 0.025 : 0, bob = mad ? Math.abs(Math.sin(t * 9 + k)) * cs * 0.05 : meh ? Math.abs(Math.sin(t * 5 + k)) * cs * 0.03 : Math.abs(Math.sin(t * 3 + k)) * cs * 0.02;
      if (cu.k === 'vip' || cu.k === 'critic') { const gr = g.createRadialGradient(x, sy - ch * 0.5, cs * 0.1, x, sy - ch * 0.5, cs * 0.75); gr.addColorStop(0, cu.k === 'vip' ? `rgba(255,215,80,${0.55 + 0.2 * Math.sin(t * 4)})` : `rgba(180,130,255,${0.5 + 0.2 * Math.sin(t * 4)})`); gr.addColorStop(1, 'rgba(255,215,80,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, sy - ch * 0.5, cs * 0.75, 0, 7); g.fill(); }
      if (seat) this.pic('up-chair', x, qb, chH); // lưng ghế phía sau
      this.pic('cu-' + (cu.a % 8), x + jit, sy - (seat ? 0 : bob), ch, { tint: '#ff2020', tintA: mad ? 0.25 + 0.15 * Math.sin(t * 8) : 0 }) || this.drawSprite('🐰', x, sy - ch / 2, ch * 0.8);
      if (seat) this.pic('up-chair', x, qb, chH, { crop: [0.42, 1] }); // tay vịn + nệm ghế phía trước che chân → nhìn như đang ngồi
      // mặt + khói
      const hy = sy - ch - (seat ? 0 : bob);
      this.emoji(mad ? '😠' : meh ? '😐' : '😊', x + cs * 0.3, hy + cs * 0.12, cs * 0.26);
      if (mad) { this.emoji('💢', x - cs * 0.28, hy + cs * 0.08 + Math.sin(t * 10) * 2, cs * 0.22); if (Math.random() < 0.35) this.smoke(x, hy, cs); }
      if (cu.k === 'rush' && !mad) this.emoji('💦', x - cs * 0.3, hy + cs * 0.15 + Math.sin(t * 8) * 2, cs * 0.18);
      // bong bóng gọi món + vạch kiên nhẫn
      const bs = cs * 0.34, bw2 = o.length * bs * 0.9 + bs * 0.5, bby = hy - bs * 0.85 - (k % 2) * bs * 1.45, col = mad ? '#ef4444' : meh ? '#f59e0b' : '#22c55e';
      const x0 = x; x = clamp(x, c.x + bw2 / 2 + 4, c.x + c.w - bw2 / 2 - 4); if (k % 2) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, hy - bs * 0.1); g.lineTo(x0, bby + bs * 0.62); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.95)'; this.rr(x - bw2 / 2, bby - bs * 0.62, bw2, bs * 1.24, bs * 0.45); g.fill(); g.lineWidth = 3; g.strokeStyle = col; g.stroke();
      const used = [...dn];
      o.forEach((f, j) => { const ui = used.indexOf(f), done = ui >= 0; if (done) used.splice(ui, 1); this.pic(f >= 100 ? TOP_IMG[f - 100] : 'ic-s' + f, x - bw2 / 2 + bs * 0.7 + j * bs * 0.9, bby, bs, { ay: 0.5, alpha: done ? 0.3 : 1 }); });
      if (CU_E[cu.k]) this.emoji(CU_E[cu.k], x - bw2 / 2 - bs * 0.05, bby - bs * 0.55, bs * 0.85);
      if (solo && this.sel != null && cu.id === this.sel) { const ay = bby - bs * 1.05 - Math.abs(Math.sin(t * 5)) * bs * 0.35; g.fillStyle = '#ff4d8d'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - bs * 0.38, ay - bs * 0.4); g.lineTo(x + bs * 0.38, ay - bs * 0.4); g.lineTo(x, ay); g.closePath(); g.stroke(); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.18)'; this.rr(x - bw2 / 2 + 4, bby + bs * 0.72, bw2 - 8, 5, 3); g.fill();
      g.fillStyle = col; this.rr(x - bw2 / 2 + 4, bby + bs * 0.72, (bw2 - 8) * left, 5, 3); g.fill();
    });
    // tên + sao (màn chiếu) · kho + xu + sao (điện thoại)
    if (!solo) this.label(c.x + c.w * 0.5, c.y + c.h - Math.min(14, c.h * 0.06), `${p.avatar} ${p.name} · ${p.score} 🪙 · ⭐${rate.toFixed(1)}`, { size: clamp(c.w * 0.045, 11, 19), maxW: c.w * 0.95, border: this.cols[p.id] });
    else this.label(c.x + c.w - 92, c.y + 20, `🍨 ${e.stock ?? 0} · 🪙 ${e.cash ?? 0} · ⭐${rate.toFixed(1)}`, { size: 15 });
  }
}

// =================== 🛡️ THỦ THÀNH v3 (cô 18/12 tối): bản đồ đường đất uốn lượn (vẽ bằng code), tháp ở ô xây, rào chắn ngang đường ===================
// Phát lại trận WaveSim (eco.js) – toạ độ bản đồ MAP (1.75 × 1) → điểm ảnh bằng mapGeo của từng ô.
// art: df-house / df-house2 (hư), df-wood/stone/iron, df-archer/cannon/magic, df-rubble, df-molehill, mo-*, df-arrow/ball/bolt, df-poof
const SHOT_ROT = { archer: Math.PI, magic: 0 }; // mũi tên vẽ hướng trái, tia phép hướng phải
const TOWER_H = 0.23, PAD_RX = 0.078, PAD_RY = 0.036, HOUSE_PT = [0.26, 0.37];
const mapGeo = (w, h) => { const k = Math.min(w / MAP.W, h / MAP.H); return { k, ox: (w - MAP.W * k) / 2, oy: (h - MAP.H * k) / 2 }; };
const seeded = n => { let s = n >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
function pathDist(x, y) { // khoảng cách từ 1 điểm tới đường (đơn vị bản đồ)
  const p = PATH.pts; let best = 1e9;
  for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9, t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)); }
  return Math.min(best, y < 0.02 ? Math.abs(x - MAP.PTS[0][0]) : 1e9); // đoạn đường nhô ra khỏi mép trên
}
export class DefendField extends Scene {
  init() { this.ppl = []; this.cols = {}; this.sims = {}; this.k = null; this.geo = {}; this.tmp = []; this.bgc = new Map(); this.sel = null;
    preloadArt(['df-molehill', 'df-house', 'df-house2', 'df-rubble', 'df-poof', ...Object.values(DEF.WALLS).map(x => x.img), ...Object.values(DEF.TOWERS).flatMap(x => [x.img, x.shot]), ...Object.values(DEF.MON).map(x => x.img)]); }
  update(list, startedAt, dur, sel) {
    const solo = this.opt.solo;
    this.ppl = solo ? list.filter(p => p.id === solo) : byJoin(list); this.cols = colorsOf(list); this.startedAt = startedAt; this.dur = dur || 900; this.sel = sel || null;
  }
  step() {
    if (!this.startedAt) return;
    const now = this.now(), k = waveNo(this.startedAt, now);
    if (this.k === null) this.k = k;
    if (k > this.k) { this.k = k; const boss = k >= bossWave(this.dur);
      this.say(this.w / 2, this.h * 0.32, boss ? '👑 BOSS WAVE!' : `👾 WAVE ${k}!`, boss ? '#c084fc' : '#ff5d5d', clamp(this.h * 0.12, 24, 70), { life: 2 }); this.sfx('robbed'); this.shake(boss ? 10 : 6, 0.5); }
    this.ppl.forEach(p => {
      const r = p.eco?.res; if (!r || !r.pre) return;
      const el = (now - waveAt(this.startedAt, r.k)) / 1000;
      if (el < 0 || el > r.dur + 3) return;
      let S = this.sims[p.id];
      if (!S || S.k !== r.k) { S = this.sims[p.id] = new WaveSim(r.pre, r.k, r.boss); S.evi = 0; S.r = r; }
      let n = 0; while (!S.done && S.t + 0.05 <= el && n++ < 2000) S.step();
      for (; S.evi < S.ev.length; S.evi++) { const e = S.ev[S.evi]; if (el - e.t < 0.8) this.fx(p, e); }
    });
    this.tmp = this.tmp.filter(f => this.t - f.t < f.life);
  }
  active(p) { const S = this.sims[p.id], r = p.eco?.res; if (!S || !r || S.k !== r.k) return null; const el = (this.now() - waveAt(this.startedAt, r.k)) / 1000; return el >= 0 && el <= r.dur + 3 ? S : null; }
  // điểm bản đồ → điểm màn hình (cả canvas)
  scr(G, x, y) { return [G.x + G.ox + x * G.k, G.y + G.oy + y * G.k]; }
  fx(p, e) {
    const G = this.geo[p.id]; if (!G) return;
    const u = G.k;
    if (e.kind === 'kill') { const M = DEF.MON[e.m], [x, y0] = this.scr(G, e.px, e.py), y = M.fly ? y0 - u * 0.09 : y0;
      this.tmp.push({ img: 'df-poof', x, y: y + u * 0.02, h: u * M.sz * 0.6, t: this.t, life: 0.45 });
      this.say(x, y - u * M.sz * 0.35, `+${e.g} 🪙`, '#ffd23f', clamp(u * (M.boss ? 0.14 : 0.07), 11, M.boss ? 50 : 24), { life: 1 });
      if (M.boss) { this.fireworks(['#ffd60a', '#c084fc', '#4cc9f0'], 6); this.sfx('jackpot'); } else if (!this.opt.solo || Math.random() < 0.6) this.sfx('coin'); }
    else if (e.kind === 'hit') { const T = DEF.TOWERS[e.k], [x, y] = this.scr(G, e.px, e.py - 0.04), c = e.k === 'magic' ? ['#e9d5ff', '#c084fc'] : e.k === 'cannon' ? ['#ffb703', '#fb5607', '#555'] : ['#fff', '#ffe08a'];
      this.burst(x, y, e.k === 'cannon' ? 16 : 6, { c, v0: 30, v1: e.k === 'cannon' ? 160 : 90, g: 200, r0: 1.5, r1: e.k === 'cannon' ? 4 : 2.5, l0: 0.25, l1: 0.5 });
      if (e.k === 'cannon') { this.ring(x, y + u * 0.03, u * T.splash, '#ffb703', 0.35, 5); this.sfx('hit'); } }
    else if (e.kind === 'leak') { const [x, y] = this.scr(G, HOUSE_PT[0], HOUSE_PT[1] - 0.12); this.say(x, y, `−${e.d} ❤️`, '#ff4d4d', clamp(u * 0.08, 13, 30), { life: 1 }); this.burst(x, y, 12, { c: ['#ff4d4d', '#ffd166'], v0: 60, v1: 160 }); this.shake(4, 0.25); this.sfx('robbed'); }
    else if (e.kind === 'wallbreak') { const [x, y] = this.scr(G, e.px, e.py); this.tmp.push({ img: 'df-rubble', x, y: y + u * 0.03, h: u * 0.08, t: this.t, life: 2.5 }); this.burst(x, y - u * 0.03, 18, { c: ['#8b5a2b', '#bbb', '#6b4423'], v0: 50, v1: 180, g: 400 }); this.sfx('boom'); }
    else if (e.kind === 'freeze') { this.say(G.x + G.w / 2, G.y + G.h * 0.4, '❄️ FREEZE!', '#bfefff', clamp(u * 0.12, 16, 48), { life: 1.4 }); if (this.opt.solo || this.ppl.length < 2) { this.flashC = '190,235,255'; this.flash = Math.max(this.flash, 0.5); } this.sfx('magic'); }
    else if (e.kind === 'boom') { const [x, y] = this.scr(G, e.px, e.py); this.ring(x, y, u * 0.2, '#ff7b00', 0.5, 10); this.ring(x, y, u * 0.14, '#ffd60a', 0.4, 6);
      this.burst(x, y, 40, { c: ['#ff7b00', '#ffd60a', '#ff3d00', '#5a3a2a'], v0: 60, v1: 260, g: 260, r0: 2, r1: 6 }); this.burst(x, y, 12, { c: '#888', kind: 'smoke', v0: 20, v1: 60, g: -20, r0: 6, r1: 12, grow: 2, l0: 0.8, l1: 1.4 });
      this.say(x, y - u * 0.12, '☄️ BOOM!', '#ffb703', clamp(u * 0.1, 14, 40), { life: 1.1 }); this.shake(9, 0.45); this.sfx('boom'); }
    else if (e.kind === 'boss') { this.say(G.x + G.w / 2, G.y + G.h * 0.3, '👑 BOSS!', '#c084fc', clamp(u * 0.14, 18, 56), { life: 1.6 }); this.shake(8, 0.5); }
  }
  // em bấm vào bản đồ điện thoại → ô tháp {t:'t', s} hoặc điểm chắn rào {t:'w', s}
  pick(cx, cy) {
    const p = this.ppl[0]; if (!p || !this.w) return null; const G = this.geo[p.id] || { x: 0, y: 0, ...mapGeo(this.w, this.h) };
    const r = this.cv.getBoundingClientRect(), mx = (cx - r.left - G.x - G.ox) / G.k, my = (cy - r.top - G.y - G.oy) / G.k;
    let best = null, bd = 0.13;
    MAP.TS.forEach(([x, y], s) => { const d = Math.hypot((mx - x) * 1.2, my < y ? Math.max(0, y - my - TOWER_H * 0.75) : (my - y) * 1.4); if (d < bd) { bd = d; best = { t: 't', s }; } });
    MAP.WS.forEach(([x, y], s) => { const d = Math.hypot(mx - x, my - y) * 1.05; if (d < bd) { bd = d; best = { t: 'w', s }; } });
    return best;
  }
  draw() {
    const g = this.g, W = this.w, H = this.h, solo = !!this.opt.solo, n = this.ppl.length, L = cells(solo ? 1 : n, W, H);
    if (!n) { g.drawImage(this.mapBg(W, H), 0, 0, W, H); this.label(W / 2, H / 2, 'Waiting for players…', { size: 24 }); return; }
    let anyFight = false;
    this.ppl.forEach((p, i) => { const c = L(solo ? 0 : i); g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip(); g.translate(c.x, c.y); if (this.cell(p, c, solo)) anyFight = true; g.restore();
      if (!solo && n > 1) { g.strokeStyle = 'rgba(60,35,15,.55)'; g.lineWidth = 3; g.strokeRect(c.x + 1.5, c.y + 1.5, c.w - 3, c.h - 3); } });
    this.tmp.forEach(f => { const k = (this.t - f.t) / f.life; this.pic(f.img, f.x, f.y, f.h * (f.img === 'df-poof' ? 0.8 + k * 0.5 : 1), { alpha: f.img === 'df-poof' ? 1 - k : Math.min(1, (1 - k) * 3) }); });
    if (this.startedAt && !anyFight) {
      const k = waveNo(this.startedAt, this.now()), boss = k + 1 >= bossWave(this.dur), nx = waveAt(this.startedAt, k + 1), s = Math.max(0, Math.ceil((nx - this.now()) / 1000));
      this.label(W / 2, solo ? 14 : 22, `${boss ? '👑 BOSS WAVE' : '👾 Wave ' + (k + 1)} in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, { size: solo ? 13 : clamp(H * 0.045, 16, 26), bg: s <= 10 ? '#ffd6d6' : 'rgba(255,255,255,.94)', c: s <= 10 ? '#b91c1c' : '#2b1a10' });
    }
  }
  // nền bản đồ (cỏ, đường đất, bụi cây, đá, ô xây, lỗ chuột) vẽ 1 lần cho mỗi cỡ ô rồi dán lại
  mapBg(w, h) {
    const key = `${Math.round(w)}x${Math.round(h)}@${this.dpr}`; let cv = this.bgc.get(key); if (cv) return cv;
    if (this.bgc.size > 12) this.bgc.clear();
    cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * this.dpr)); cv.height = Math.max(1, Math.round(h * this.dpr));
    const g = cv.getContext('2d'); g.scale(this.dpr, this.dpr);
    const { k, ox, oy } = mapGeo(w, h), P = (x, y) => [ox + x * k, oy + y * k], R = seeded(7), x0 = -ox / k, x1 = (w - ox) / k, y0 = -oy / k, y1 = (h - oy) / k;
    // cỏ: nền + mảng sáng tối + cụm cỏ
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#93d466'); gr.addColorStop(1, '#78c24f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const [x, y] = P(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0)); g.fillStyle = R() < 0.5 ? 'rgba(255,255,190,.13)' : 'rgba(40,110,30,.12)'; g.beginPath(); g.ellipse(x, y, k * (0.12 + R() * 0.2), k * (0.06 + R() * 0.1), 0, 0, 7); g.fill(); }
    g.lineCap = 'round';
    for (let i = 0; i < 140; i++) { const mx = x0 + R() * (x1 - x0), my = y0 + R() * (y1 - y0); if (pathDist(mx, my) < MAP.PW * 0.75) continue; const [x, y] = P(mx, my), s = k * 0.018;
      g.strokeStyle = R() < 0.5 ? '#5aa83c' : '#4d9a33'; g.lineWidth = Math.max(1, k * 0.005); g.beginPath(); g.moveTo(x - s, y - s * 1.2); g.lineTo(x - s * 0.3, y); g.lineTo(x, y - s * 1.6); g.lineTo(x + s * 0.3, y); g.lineTo(x + s, y - s * 1.1); g.stroke(); }
    // đường đất: viền cỏ đậm → viền nâu → cát → vệt sáng giữa
    const pp = new Path2D(), first = P(MAP.PTS[0][0], Math.min(-0.12, y0 - 0.05)); pp.moveTo(...first); PATH.pts.forEach(([x, y]) => pp.lineTo(...P(x, y)));
    g.lineJoin = 'round';
    [[MAP.PW * 1.42, 'rgba(60,120,40,.55)'], [MAP.PW * 1.16, '#b98d55'], [MAP.PW, '#e9d39c'], [MAP.PW * 0.42, 'rgba(250,240,200,.55)']].forEach(([lw, c]) => { g.strokeStyle = c; g.lineWidth = lw * k; g.stroke(pp); });
    for (let d = 0.05; d < PATH.L; d += 0.07) { const [px, py, tx, ty] = pathAt(d), o = (R() - 0.5) * MAP.PW * 0.75, [x, y] = P(px - ty * o, py + tx * o);
      g.fillStyle = R() < 0.5 ? 'rgba(160,120,70,.45)' : 'rgba(255,250,225,.6)'; g.beginPath(); g.ellipse(x, y, k * (0.006 + R() * 0.008), k * (0.004 + R() * 0.005), 0, 0, 7); g.fill(); }
    // cổng quái: hang đá ở mép trên
    { const [x, y] = P(MAP.PTS[0][0], Math.max(0.02, y0 + 0.02)), r = MAP.PW * 0.95 * k;
      g.fillStyle = '#6b6b75'; [[-1.05, 0.1, 0.42], [1.05, 0.1, 0.42], [-0.7, -0.3, 0.38], [0.7, -0.3, 0.38], [0, -0.55, 0.42]].forEach(([dx, dy, rr]) => { g.beginPath(); g.arc(x + dx * r, y + dy * r, rr * r, 0, 7); g.fill(); });
      g.fillStyle = '#2a1d2e'; g.beginPath(); g.ellipse(x, y + r * 0.05, r * 0.72, r * 0.5, 0, Math.PI, 0); g.lineTo(x + r * 0.72, y + r * 0.3); g.lineTo(x - r * 0.72, y + r * 0.3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.18)'; [[-1.05, 0.1], [0.7, -0.3], [0, -0.55]].forEach(([dx, dy]) => { g.beginPath(); g.arc(x + dx * r - r * 0.12, y + dy * r - r * 0.12, r * 0.13, 0, 7); g.fill(); }); }
    // lỗ chuột chũi
    { const [x, y] = P(DIG_PT[0] + 0.07, DIG_PT[1] + 0.085); g.fillStyle = '#9a6a3a'; g.beginPath(); g.ellipse(x, y, k * 0.05, k * 0.025, 0, 0, 7); g.fill(); g.fillStyle = '#3b2412'; g.beginPath(); g.ellipse(x, y + k * 0.003, k * 0.03, k * 0.014, 0, 0, 7); g.fill(); }
    // ô xây tháp: bệ đá tròn
    MAP.TS.forEach(([sx, sy]) => { const [x, y] = P(sx, sy);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y + k * 0.008, k * PAD_RX * 1.08, k * PAD_RY * 1.15, 0, 0, 7); g.fill();
      g.fillStyle = '#9d968a'; g.beginPath(); g.ellipse(x, y, k * PAD_RX, k * PAD_RY, 0, 0, 7); g.fill();
      g.fillStyle = '#c9c2b4'; g.beginPath(); g.ellipse(x, y - k * 0.006, k * PAD_RX * 0.86, k * PAD_RY * 0.75, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(90,80,70,.5)'; g.lineWidth = Math.max(1, k * 0.004); g.setLineDash([k * 0.012, k * 0.01]); g.beginPath(); g.ellipse(x, y - k * 0.006, k * PAD_RX * 0.6, k * PAD_RY * 0.5, 0, 0, 7); g.stroke(); g.setLineDash([]); });
    // điểm chắn rào: 2 cọc gỗ 2 bên đường
    MAP.WS.forEach(([sx, sy]) => { [-1, 1].forEach(sd => { const [x, y] = P(sx + sd * MAP.PW * 0.62, sy);
      g.fillStyle = '#7a4a22'; this.rrIn(g, x - k * 0.009, y - k * 0.04, k * 0.018, k * 0.045, k * 0.005); g.fill(); g.fillStyle = '#a8703c'; this.rrIn(g, x - k * 0.009, y - k * 0.04, k * 0.018, k * 0.01, k * 0.004); g.fill(); }); });
    // bụi cây, đá, hoa (tránh đường, ô xây, nhà)
    const free = (mx, my, r) => pathDist(mx, my) > MAP.PW * 0.6 + r && MAP.TS.every(([x, y]) => Math.hypot(mx - x, (my - y) * 1.3) > 0.1 + r) && Math.hypot(mx - HOUSE_PT[0], my - HOUSE_PT[1] + 0.1) > 0.2 + r;
    const deco = []; for (let i = 0; i < 90 && deco.length < 34; i++) { const mx = x0 + R() * (x1 - x0), my = y0 + 0.04 + R() * (y1 - y0 - 0.04), t = R(), r = t < 0.55 ? 0.035 + R() * 0.025 : t < 0.8 ? 0.025 : 0.015; if (free(mx, my, r)) deco.push([mx, my, t < 0.55 ? 'bush' : t < 0.8 ? 'rock' : 'flower', r]); }
    deco.sort((a, b) => a[1] - b[1]).forEach(([mx, my, kind, r]) => { const [x, y] = P(mx, my), s = r * k;
      if (kind === 'bush') { g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(x, y + s * 0.25, s * 1.3, s * 0.4, 0, 0, 7); g.fill();
        [[-0.6, -0.1, 0.65, '#3f8a2f'], [0.6, -0.1, 0.65, '#3f8a2f'], [0, -0.45, 0.8, '#4c9c37'], [-0.3, -0.55, 0.45, '#66b84a'], [0.35, -0.3, 0.4, '#5aab40']].forEach(([dx, dy, rr, c]) => { g.fillStyle = c; g.beginPath(); g.arc(x + dx * s, y + dy * s, rr * s, 0, 7); g.fill(); });
        g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(x - s * 0.35, y - s * 0.75, s * 0.16, 0, 7); g.fill(); }
      else if (kind === 'rock') { g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(x, y + s * 0.2, s * 1.1, s * 0.35, 0, 0, 7); g.fill();
        g.fillStyle = '#8e8a85'; g.beginPath(); g.ellipse(x, y - s * 0.2, s, s * 0.65, 0, 0, 7); g.fill(); g.fillStyle = '#b5b0a8'; g.beginPath(); g.ellipse(x - s * 0.2, y - s * 0.4, s * 0.55, s * 0.32, 0, 0, 7); g.fill(); }
      else { ['#fff', '#ffd23f', '#ff8fab'].forEach((c, j) => { const a = j * 2.1 + mx * 9, fx = x + Math.cos(a) * s * 1.6, fy = y + Math.sin(a) * s * 0.8; g.fillStyle = c; g.beginPath(); g.arc(fx, fy, s * 0.55, 0, 7); g.fill(); g.fillStyle = '#f59e0b'; g.beginPath(); g.arc(fx, fy, s * 0.22, 0, 7); g.fill(); }); } });
    this.bgc.set(key, cv); return cv;
  }
  rrIn(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  cell(p, c, solo) {
    const g = this.g, w = c.w, h = c.h, S = this.active(p), live = p.eco || {};
    g.drawImage(this.mapBg(w, h), 0, 0, w, h);
    const { k: u, ox, oy } = mapGeo(w, h), P = (x, y) => [ox + x * u, oy + y * u];
    this.geo[p.id] = { x: c.x, y: c.y, w, h, k: u, ox, oy };
    const walls = S ? S.walls : wallList(Array.isArray(live.walls) ? live.walls : Object.values(live.walls || {})).map(wl => ({ ...wl, max: DEF.WALLS[wl.k]?.hp || wl.hp, p: MAP.WS[wl.s] }));
    const towers = S ? S.towers : towerList(Array.isArray(live.towers) ? live.towers : Object.values(live.towers || {})).map(t => ({ ...t, p: MAP.TS[t.s] }));
    const house = S ? S.house : live.house ?? DEF.HOUSE, sel = solo ? this.sel : null, items = [];
    // ô đang chọn (điện thoại): vòng tầm bắn + viền sáng; ô trống nhấp nháy dấu +
    if (solo) {
      const pul = 0.5 + 0.5 * Math.sin(this.t * 4);
      MAP.TS.forEach(([sx, sy], s) => { if (towers.some(t => t.s === s)) return; const [x, y] = P(sx, sy - 0.006), r = Math.max(7, u * 0.028); g.globalAlpha = 0.7 + 0.3 * pul; g.fillStyle = '#22c55e'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#fff'; g.font = `${FW} ${r * 1.7}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', x, y + r * 0.08); g.globalAlpha = 1; g.textBaseline = 'alphabetic'; });
      if (sel?.t === 't' && MAP.TS[sel.s]) { const [sx, sy] = MAP.TS[sel.s], t = towers.find(q => q.s === sel.s), R = tStat(t?.k || 'archer', t?.l).range, [x, y] = P(sx, sy);
        g.fillStyle = 'rgba(255,255,255,.16)'; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.arc(x, y, R * u, 0, 7); g.fill(); g.stroke(); g.setLineDash([]);
        g.strokeStyle = '#ffd23f'; g.lineWidth = 3 + pul * 2; g.beginPath(); g.ellipse(x, y, u * PAD_RX * 1.15, u * PAD_RY * 1.3, 0, 0, 7); g.stroke(); }
      if (sel?.t === 'w' && MAP.WS[sel.s]) { const [sx, sy] = MAP.WS[sel.s], [x, y] = P(sx, sy); g.strokeStyle = `rgba(255,210,63,${0.6 + 0.4 * pul})`; g.lineWidth = Math.max(3, u * 0.018); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - MAP.PW * 0.7 * u, y); g.lineTo(x + MAP.PW * 0.7 * u, y); g.stroke(); }
    }
    // nhà (cuối đường, trên trái)
    { const [hx, hy] = P(HOUSE_PT[0], HOUSE_PT[1]), hh = u * 0.3, shake = S && S.ev.some(e => e.kind === 'leak' && S.t - e.t < 0.3) ? Math.sin(this.t * 70) * 3 : 0;
      items.push([hy, () => { this.pic(house <= DEF.HOUSE / 2 ? 'df-house2' : 'df-house', hx + shake, hy, hh) || this.pic('df-house', hx, hy, hh) || this.drawSprite('🏠', hx, hy - hh * 0.45, hh * 0.8);
        this.bar(hx, Math.max(hy - hh - u * 0.03, 16), u * 0.24, Math.max(5, u * 0.028), house / DEF.HOUSE, `🏠 ${Math.round(house)}`); }]); }
    // tháp
    towers.forEach(t => { const T = DEF.TOWERS[t.k]; if (!T || !t.p) return; const l = t.l || 1, cd = t.T?.cd ?? T.cd, [x, y] = P(t.p[0], t.p[1]), rec = S && t.cd > cd - 0.15 ? 1 - (cd - t.cd) / 0.15 * 0.06 : 1, th = u * TOWER_H * (1 + 0.12 * (l - 1));
      items.push([y, () => {
        if (l >= 3) { const gl = g.createRadialGradient(x, y - th * 0.45, 0, x, y - th * 0.45, th * 0.7); gl.addColorStop(0, `rgba(255,215,80,${0.45 + 0.15 * Math.sin(this.t * 4 + t.s)})`); gl.addColorStop(1, 'rgba(255,215,80,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y - th * 0.45, th * 0.7, 0, 7); g.fill(); }
        this.pic(T.img, x, y + u * 0.012, th, { sy: rec }) || this.drawSprite(T.e, x, y - u * 0.1, u * 0.16);
        if (l > 1) { const fs = Math.max(9, u * 0.045); g.font = `${FW} ${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = '#7a4a00'; const st = '★'.repeat(l); g.strokeText(st, x, y - th - fs * 0.3); g.fillStyle = '#ffd23f'; g.fillText(st, x, y - th - fs * 0.3); g.textBaseline = 'alphabetic'; }
      }]); });
    // hàng rào chắn ngang đường
    walls.forEach(wl => { const Wd = DEF.WALLS[wl.k]; if (!Wd || !wl.p) return; const [x, y] = P(wl.p[0], wl.p[1]), cr = wl.hp < (wl.max || Wd.hp), im = art(Wd.img);
      items.push([y + u * 0.01, () => { (im && this.pic(Wd.img, x, y + u * 0.02, 0, { scale: MAP.PW * 1.45 * u / im.naturalWidth, filter: cr ? `brightness(${0.75 + 0.25 * wl.hp / (wl.max || Wd.hp)}) sepia(.3)` : 'none' })) || this.drawSprite(Wd.e, x, y - u * 0.03, u * 0.1);
        if (cr) this.bar(x, y - u * 0.1, u * 0.1, Math.max(3, u * 0.018), wl.hp / (wl.max || Wd.hp)); }]); });
    if (S) {
      // quái
      S.mons.forEach(m => {
        if (m.st === 'leak' || m.st === 'dead' || m.px == null) return;
        const M = DEF.MON[m.m], sz = u * M.sz * 0.66, lane = (m.lane - 2) * u * 0.012, [bx, by] = P(m.px - (m.dy || 0) * (M.fly ? 0 : (m.lane - 2) * 0.012), m.py + (m.dx || 0) * (M.fly ? 0 : (m.lane - 2) * 0.012));
        if (Math.abs(m.dx || 0) > 0.3) m.face = m.dx > 0 ? 1 : -1;
        if (underground(m)) { // chuột chũi đang đào: ụ đất chạy dưới đường, tháp không bắn được
          const wob = Math.abs(Math.sin(this.t * 12 + m.id)) * u * 0.008;
          items.push([by, () => this.pic('df-molehill', bx, by + u * 0.015 - wob, u * 0.06) || this.drawSprite('🟤', bx, by - u * 0.02, u * 0.05)]); return; }
        const hurt = S.ev.some(e => e.kind === 'hit' && S.t - e.t < 0.12 && e.ids?.includes(m.id)), ice = S.t < S.frz;
        const fy = M.fly ? by - u * 0.1 + Math.sin(this.t * 6 + m.id) * u * 0.015 : by + u * 0.015;
        const hop = ice ? 0 : m.st === 'atk' ? Math.abs(Math.sin(this.t * 10 + m.id)) * sz * 0.14 : Math.abs(Math.sin(this.t * 8 + m.id)) * sz * 0.06;
        items.push([M.fly ? by + 0.5 : by, () => {
          if (M.fly) { g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(bx, by + u * 0.01, sz * 0.35, sz * 0.1, 0, 0, 7); g.fill(); }
          this.pic(M.img, bx, fy - hop, sz, { tint: hurt ? '#ffffff' : '#8fdcff', tintA: hurt ? 0.6 : ice ? 0.55 : 0, flip: m.face === 1 }) || this.drawSprite(M.e, bx, fy - sz / 2 - hop, sz * 0.8);
          if (m.hp < m.max) this.bar(bx, fy - sz - u * 0.02, Math.max(u * 0.06, sz * 0.6), Math.max(3, u * (M.boss ? 0.025 : 0.014)), m.hp / m.max); }]);
      });
    }
    items.sort((a, b) => a[0] - b[0]).forEach(it => it[1]());
    if (S) {
      // đạn bay từ đỉnh tháp tới quái
      S.shots.forEach(s => {
        const T = DEF.TOWERS[s.k], k = clamp((S.t - s.t0) / (s.land - s.t0), 0, 1), tp = MAP.TS[s.s]; if (!tp) return;
        const tgt = S.mons.find(m => m.id === s.to), M = tgt ? DEF.MON[tgt.m] : null;
        const [x0, y0] = P(tp[0], tp[1] - TOWER_H * 0.82), [x1, y1b] = P(s.px, s.py), y1 = y1b - (M?.fly ? u * 0.12 : u * (M ? M.sz * 0.22 : 0.04));
        const arc = s.k === 'cannon' ? u * 0.16 : s.k === 'archer' ? u * 0.05 : 0, x = lerp(x0, x1, k), y = lerp(y0, y1, k) - Math.sin(k * Math.PI) * arc;
        const dx = x1 - x0, dy = (y1 - y0) - Math.cos(k * Math.PI) * Math.PI * arc, ang = Math.atan2(dy, dx);
        if (s.k === 'magic') { this.g.globalAlpha = 0.5; this.burst(x, y, 1, { c: '#d8b4fe', v0: 5, v1: 20, g: 0, l0: 0.2, l1: 0.35, r0: 2, r1: 4 }); this.g.globalAlpha = 1; }
        this.pic(T.shot, x, y, u * (s.k === 'cannon' ? 0.045 : s.k === 'magic' ? 0.04 : 0.035), { ay: 0.5, rot: s.k === 'cannon' ? 0 : ang + SHOT_ROT[s.k] }) || this.drawSprite(s.k === 'cannon' ? '⚫' : '➶', x, y, u * 0.04);
      });
      // ☄️ thiên thạch đang rơi
      S.ev.forEach(e => { if (e.kind !== 'meteor' || S.t < e.t || S.t > e.at) return; const k = clamp((S.t - e.t) / (e.at - e.t), 0, 1), [x1, y1] = P(e.px, e.py), x = lerp(x1 + u * 0.35, x1, k), y = lerp(y1 - u * 0.75, y1, k * k), r = u * 0.045;
        g.strokeStyle = 'rgba(255,140,0,.45)'; g.lineWidth = r * 1.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + u * 0.12, y - u * 0.2); g.lineTo(x, y); g.stroke();
        const fg = g.createRadialGradient(x, y, 0, x, y, r); fg.addColorStop(0, '#fff3b0'); fg.addColorStop(0.5, '#ff9f1c'); fg.addColorStop(1, '#c2410c'); g.fillStyle = fg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,80,0,.8)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(x1, y1, u * 0.2, u * 0.1, 0, 0, 7); g.stroke(); g.setLineDash([]); });
      // kết quả cuối trận
      if (S.done && S.r) { const r = S.r;
        this.label(w * 0.5, h * 0.5, r.fell ? '💥 The house fell!' : r.dmg ? `😬 ${r.kills}/${r.n} beaten · 🏠 −${r.dmg}` : `🛡️ SAFE! ${r.kills}/${r.n} beaten`, { size: clamp(u * 0.08, 13, 30), bg: r.dmg ? '#ffd0d0' : '#c8f7c5', c: r.dmg ? '#991b1b' : '#166534' }); }
      else { const fs = clamp(u * 0.055, 11, 18), t = `⚔️ ${S.r?.boss ? 'BOSS' : 'Wave ' + S.k} · 👾 ${S.mons.filter(m => m.st === 'walk' || m.st === 'atk').length + S.spawn.length - S.si} left`; g.font = `${FW} ${fs}px ${FONT}`;
        const tw = g.measureText(t).width + fs * 0.9; this.label(tw / 2 + 4, h - fs * 0.85, t, { size: fs, bg: '#fff3c4' }); }
    }
    const fs = clamp(u * 0.06, 11, 18); g.font = `${FW} ${fs}px ${FONT}`;
    const nm = `${solo ? '' : p.avatar + ' ' + p.name + ' · '}🪙 ${live.cash ?? 0}${live.kills ? ' · 👾 ' + live.kills : ''}`, nw = Math.min(w * 0.6, g.measureText(nm).width + fs * 0.9);
    this.label(w - nw / 2 - 4, h - fs * 0.85, nm, { size: fs, maxW: w * 0.6 - fs, border: this.cols[p.id] });
    return !!S;
  }
  bar(x, y, w, h, k, txt) {
    const g = this.g; k = clamp(k, 0, 1); y = Math.max(y, h / 2 + 4 + (txt ? h * 1.6 : 0));
    g.fillStyle = 'rgba(0,0,0,.55)'; this.rr(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, h); g.fill();
    g.fillStyle = k > 0.6 ? '#22c55e' : k > 0.3 ? '#f59e0b' : '#ef4444'; this.rr(x - w / 2, y - h / 2, Math.max(h, w * k), h, h / 2); g.fill();
    if (txt) { g.font = `${FW} ${Math.max(10, h * 1.5)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(txt, x, y - h); g.fillStyle = '#fff'; g.fillText(txt, x, y - h); g.textBaseline = 'alphabetic'; }
  }
}

// =================== 🏝️ SẢNH CHỜ (cô 18/12, D1): em vào phòng = con thú chạy vào bãi biển; ĐT bấm 👋⭐💃❤️ = thú làm động tác ===================
// art: home-bg (bãi cát ~86–100% chiều cao ảnh, rương bên phải), an-0..an-15 (thú quay phải, theo thứ tự AVATARS)
const EMO = { wave: '👋', jump: '⭐', dance: '🎵', love: '❤️' };
export class LobbyIsland extends Scene {
  init() { this.ppl = []; this.st = {}; this.cols = {}; preloadArt(['home-bg', ...ANIMALS.map((_, i) => 'an-' + i)]); }
  geo() {
    const W = this.w, H = this.h, n = Math.max(1, this.ppl.length), per = n <= 6 ? n : Math.ceil(n / 2), rows = n <= 6 ? 1 : 2;
    const sz = clamp(Math.min(H * (rows > 1 ? 0.3 : 0.38), (W * 0.62) / per * 0.95), 46, 170);
    return { W, H, n, per, rows, sz };
  }
  slot(i, G) { // hàng sau (mép nước) cao hơn, hàng trước (bãi cát) thấp hơn; tránh rương bên phải
    const row = G.rows > 1 && i >= G.per ? 1 : 0, k = row ? i - G.per : i, cnt = row ? G.n - G.per : Math.min(G.n, G.per);
    const x = G.W * (0.1 + 0.62 * ((k + 0.5) / cnt)) + (row ? G.sz * 0.25 : 0);
    const y = G.rows > 1 ? (row ? G.H * 0.9 : G.H * 0.72) : G.H * 0.87;
    return { x, y, row };
  }
  update(list) {
    this.ppl = byJoin(list); this.cols = colorsOf(list);
    const G = this.geo(), ids = new Set();
    this.ppl.forEach((p, i) => {
      ids.add(p.id);
      const sl = this.slot(i, G);
      let s = this.st[p.id];
      if (!s) {
        const left = i % 2 === 0;
        s = this.st[p.id] = { x: left ? -G.sz : G.W + G.sz, y: sl.y, emo: p.emo?.t || 0, act: null, hop: rnd(3, 8) };
        this.sfx('pop');
      }
      s.tx = sl.x; s.ty = sl.y; s.row = sl.row;
      if (p.emo && p.emo.t !== s.emo) {
        s.emo = p.emo.t; s.act = { k: p.emo.k, t: this.t };
        const hx = s.x, hy = s.y - G.sz;
        if (p.emo.k === 'jump') { this.burst(hx, s.y, 14, { kind: 'star', c: ['#ffe066', '#fff', '#ffb020'], v0: 90, v1: 220, g: 260, r0: 5, r1: 9, ang: -Math.PI / 2, spread: 1.2 }); this.sfx('pop'); }
        else if (p.emo.k === 'love') { this.say(hx, hy, '❤️', '#ff4d6d', G.sz * 0.45, { rise: G.sz * 0.6 }); this.sfx('coin'); }
        else if (p.emo.k === 'dance') this.sfx('magic');
        else this.sfx('click');
      }
    });
    Object.keys(this.st).forEach(id => { if (!ids.has(id)) delete this.st[id]; });
  }
  step(dt) {
    const G = this.geo();
    Object.values(this.st).forEach(s => {
      const dx = (s.tx ?? s.x) - s.x, v = G.W * 0.42 * dt;
      s.run = Math.abs(dx) > 2;
      s.dir = dx < -2 ? -1 : dx > 2 ? 1 : s.dir || 1;
      s.x += Math.abs(dx) <= v ? dx : Math.sign(dx) * v;
      s.y += ((s.ty ?? s.y) - s.y) * Math.min(1, dt * 6);
      if (s.run && Math.random() < 0.4) this.parts.push({ x: s.x - s.dir * G.sz * 0.3, y: s.y - 4, vx: -s.dir * rnd(30, 80), vy: rnd(-40, -10), g: 60, life: 0.5, age: 0, r: rnd(3, 6), c: 'rgba(214,180,120,.8)', kind: 'smoke', drag: 1, grow: 1.4, spin: 0 });
      s.hop -= dt;
      if (s.hop <= 0 && !s.act && !s.run) { s.hop = rnd(4, 9); s.act = { k: 'idle', t: this.t }; }
      if (s.act && this.t - s.act.t > ({ jump: 0.8, wave: 1.3, dance: 1.6, love: 1.1, idle: 0.45 }[s.act.k] || 1)) s.act = null;
    });
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, sz } = G;
    if (!this.cover('home-bg', 0.97, H)) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#5ad1f0'); gr.addColorStop(0.62, '#19b6c9'); gr.addColorStop(0.63, '#f3d58f'); gr.addColorStop(1, '#e2b86b'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    if (!this.ppl.length) {
      const k = (Math.sin(this.t * 2.2) + 1) / 2;
      this.label(W * 0.4, H * 0.55, 'Waiting for players…', { size: clamp(H * 0.09, 18, 34), bg: `rgba(255,255,255,${0.82 + k * 0.12})`, border: '#a66a35' });
      return;
    }
    const order = this.ppl.map(p => [p, this.st[p.id]]).filter(([, s]) => s).sort((a, b) => a[1].y - b[1].y);
    order.forEach(([p, s]) => {
      const ai = ANIMALS.indexOf(p.avatar), a = s.act, k = a ? (this.t - a.t) : 0, ph = this.t * 3 + (s.tx || 0);
      let lift = s.run ? Math.abs(Math.sin(this.t * 15 + s.x * 0.01)) * sz * 0.1 : Math.abs(Math.sin(ph)) * sz * 0.025, rot = s.run ? Math.sin(this.t * 15) * 0.07 : 0, sx = 1, sy = 1, flip = s.dir < 0;
      if (a?.k === 'jump') { const u = clamp(k / 0.8, 0, 1); lift = Math.sin(u * Math.PI) * sz * 0.9; sy = u < 0.1 || u > 0.9 ? 0.86 : 1.06; sx = 2 - sy; }
      else if (a?.k === 'idle') lift = Math.sin(clamp(k / 0.45, 0, 1) * Math.PI) * sz * 0.22;
      else if (a?.k === 'wave') rot = Math.sin(k * 14) * 0.22;
      else if (a?.k === 'dance') { flip = Math.floor(k * 4) % 2 === 1; lift = Math.abs(Math.sin(k * 8)) * sz * 0.18; rot = Math.sin(k * 8) * 0.12; }
      else if (a?.k === 'love') { const u = Math.sin(clamp(k / 1.1, 0, 1) * Math.PI); sx = sy = 1 + u * 0.15; }
      g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(s.x, s.y - 2, sz * 0.38 * (1 - lift / sz * 0.5), sz * 0.08, 0, 0, 7); g.fill();
      g.globalAlpha = p.online === false ? 0.5 : 1;
      (ai >= 0 && this.pic('an-' + ai, s.x, s.y - lift, sz, { flip, rot, sx, sy })) || this.drawSprite(p.avatar || '🙂', s.x, s.y - lift - sz * 0.45, sz * 0.8);
      g.globalAlpha = 1;
      if (a && EMO[a.k]) { // bong bóng động tác
        const bx = s.x + sz * 0.42, by = s.y - lift - sz * 1.05, r = sz * 0.26, pop = Math.min(1, k / 0.15);
        g.fillStyle = '#fff'; g.strokeStyle = '#3b2410'; g.lineWidth = 3;
        g.beginPath(); g.arc(bx, by, r * pop, 0, 7); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(bx - r * 0.5, by + r * 0.7); g.lineTo(bx - r * 0.9, by + r * 1.25); g.lineTo(bx - r * 0.05, by + r * 0.95); g.fill();
        if (pop > 0.6) this.emoji(EMO[a.k], bx, by + r * 0.06, r * 1.15);
      }
      this.label(s.x, s.y + clamp(sz * 0.13, 10, 18), p.name, { size: clamp(sz * 0.2, 12, 22), maxW: sz * 1.6, border: this.cols[p.id] });
    });
  }
}

// =================== 🏴‍☠️ TREASURE (C, cô 18/12): bãi biển, mỗi em đứng cạnh đống vàng của mình ===================
// em chọn rương → rương đúng màu (gỗ / bạc / vàng) bật mở trên đầu, vàng bay vào đống; trộm = gấu mèo chạy sang; đổi = mũi tên xoay
const CHEST_C = [{ b: '#c98a4b', l: '#dca068', m: '#5b3a1e', k: '#facc15' }, { b: '#cbd5e1', l: '#eef2f7', m: '#64748b', k: '#60a5fa' }, { b: '#f6b51e', l: '#ffd659', m: '#a0520c', k: '#f43f5e' }];
export class TreasureCove extends Scene {
  init() { this.ppl = []; this.cols = {}; this.prev = null; this.ck = {}; this.fx = []; this.joy = {}; this.hurt = {}; this.lead = null; this.leadFx = null; this.parrot = { t: 5, x: -1 };
    preloadArt(['home-bg', 'mys-thief', 'mys-swap', 'mys-gem', 'mys-bomb', 'crown', 'medal1', 'medal2', 'medal3', 'ui-parrot', ...ANIMALS.map((_, i) => 'an-' + i)]); }
  geo() {
    const W = this.w, H = this.h, n = Math.max(1, this.ppl.length), rows = n <= 6 ? 1 : n <= 14 ? 2 : 3, per = Math.ceil(n / rows);
    const sz = clamp(Math.min(H * [0.34, 0.25, 0.19][rows - 1], ((W * 0.72) / per) * 0.6), 34, 150);
    return { W, H, n, rows, per, sz };
  }
  slot(i, G) {
    const row = Math.min(G.rows - 1, Math.floor(i / G.per)), k = i - row * G.per, cnt = row < G.rows - 1 ? G.per : G.n - G.per * (G.rows - 1);
    const x = G.W * (0.04 + 0.72 * ((k + 0.5) / Math.max(1, cnt))) + (row % 2 ? G.sz * 0.22 : 0) - G.sz * 0.2;
    const ys = [[0.88], [0.7, 0.93], [0.6, 0.77, 0.94]][G.rows - 1];
    return { x, y: G.H * ys[row] };
  }
  at(id) { const G = this.geo(), i = this.ppl.findIndex(p => p.id === id); return i < 0 ? null : { ...this.slot(i, G), sz: G.sz }; }
  update(list) {
    this.ppl = byJoin(list); this.cols = colorsOf(list);
    const sc = p => p.score || 0, best = [...list].sort((a, b) => sc(b) - sc(a));
    if (!this.prev) { this.prev = {}; list.forEach(p => { this.prev[p.id] = sc(p); this.ck[p.id] = p.ck?.t || 0; }); this.lead = best[0]?.id || null; return; }
    this.ppl.forEach(p => { if (p.ck && p.ck.t !== (this.ck[p.id] || 0)) { this.ck[p.id] = p.ck.t; this.fx.push({ k: 'chest', id: p.id, tier: clamp(p.ck.r | 0, 0, 2), t: this.t }); } });
    const ds = this.ppl.map(p => ({ p, old: this.prev[p.id] ?? sc(p), d: sc(p) - (this.prev[p.id] ?? sc(p)) })).filter(x => x.d);
    this.ppl.forEach(p => { this.prev[p.id] = sc(p); });
    const used = new Set();
    ds.filter(x => x.d < 0).forEach(v => {
      used.add(v.p.id); this.hurt[v.p.id] = this.t;
      const m = ds.find(x => !used.has(x.p.id) && x.d === -v.d);
      if (m) { used.add(m.p.id); const swap = sc(m.p) === v.old && sc(v.p) === m.old;
        this.fx.push({ k: swap ? 'swap' : 'thief', from: v.p.id, to: m.p.id, n: m.d, t: this.t }); this.sfx(swap ? 'swap' : 'steal');
        const a = this.at(v.p.id); if (a) this.say(a.x, a.y - a.sz * 1.1, `-${-v.d}`, '#ff5a5a', clamp(a.sz * 0.42, 16, 40));
      } else { this.fx.push({ k: 'boom', id: v.p.id, t: this.t }); const a = this.at(v.p.id);
        if (a) { this.say(a.x, a.y - a.sz * 1.1, `💸 -${-v.d}`, '#ff5a5a', clamp(a.sz * 0.38, 15, 36)); this.burst(a.x + a.sz * 0.5, a.y - a.sz * 0.2, 14, { c: ['#f5b400', '#ffe27a'], v0: 90, v1: 220, g: 420, r0: 3, r1: 5, ang: -Math.PI / 2, spread: 1.3 }); } }
    });
    ds.filter(x => x.d > 0 && !used.has(x.p.id)).forEach(u => {
      const a = this.at(u.p.id); if (!a) return; this.joy[u.p.id] = this.t;
      const big = u.d >= 100 || (u.old >= 20 && u.d >= u.old), cy = a.y - a.sz * 1.55;
      this.coins(a.x, cy, a.x + a.sz * 0.5, a.y - a.sz * 0.25, clamp(Math.round(u.d / 8), 4, 22));
      this.say(a.x, cy - a.sz * 0.35, big && u.d < 100 ? `✨ +${u.d}` : `+${u.d}`, big ? '#ffe066' : '#fff3b0', clamp(a.sz * (big ? 0.55 : 0.4), 16, big ? 54 : 38), { star: big ? 'rgba(255,170,0,.55)' : null, life: 1.9 });
      if (big) { this.fx.push({ k: 'gem', id: u.p.id, t: this.t }); this.ring(a.x, cy, a.sz * 1.4, '#ffe066', 0.7, 6); this.sfx('jackpot'); this.shake(4, 0.3); }
    });
    const top = best[0];
    if (top && sc(top) > 0 && top.id !== this.lead && sc(top) > sc(best[1] || { score: -1 })) {
      this.lead = top.id; this.leadFx = { p: top, t: this.t }; this.sfx('magic');
      const a = this.at(top.id); if (a) this.burst(a.x, a.y - a.sz * 1.1, 26, { kind: 'star', c: ['#ffe066', '#fff', '#ffb020'], v0: 120, v1: 280, g: 200, r0: 4, r1: 8 });
    }
  }
  coins(x0, y0, x1, y1, n) { // đồng vàng bay theo cầu vồng vào đống
    for (let i = 0; i < n; i++) { const T = rnd(0.55, 0.85), vx = (x1 - x0) / T + rnd(-30, 30), g = 900, vy = (y1 - y0 - 0.5 * g * T * T) / T;
      this.parts.push({ x: x0 + rnd(-6, 6), y: y0, vx, vy, g, life: T, age: -i * 0.035, r: rnd(3.5, 5.5), c: i % 3 ? '#f5b400' : '#ffe27a', kind: '', drag: 0, grow: 0, spin: 0 }); }
  }
  step(dt) {
    this.fx = this.fx.filter(f => this.t - f.t < ({ chest: 3.3, thief: 1.8, swap: 2.2, boom: 1.1, gem: 1.8 }[f.k] || 2));
    const P = this.parrot; P.t -= dt;
    if (P.t <= 0 && P.x < 0) { P.x = 0; P.y = rnd(0.08, 0.2); }
    if (P.x >= 0) { P.x += dt / 5.5; if (P.x > 1.15) { P.x = -1; P.t = rnd(12, 22); } }
  }
  pile(x, y, w, h) { // đống vàng hình tháp
    const g = this.g, cr = clamp(w * 0.15, 3, 12);
    const rows = Math.max(1, Math.round(h / (cr * 0.85)));
    for (let r = 0; r < rows; r++) {
      const yy = y - r * cr * 0.85 - cr * 0.4, ww = Math.max(cr * 1.6, w * (1 - r / (rows + 0.8))), n = Math.max(1, Math.round(ww / (cr * 1.55)));
      for (let k = 0; k < n; k++) { const xx = x - ww / 2 + ((k + 0.5) * ww) / n + (r % 2 ? cr * 0.25 : 0);
        g.fillStyle = '#f5b400'; g.strokeStyle = '#8a5200'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(xx, yy, cr, cr * 0.55, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#ffe58a'; g.beginPath(); g.ellipse(xx - cr * 0.15, yy - cr * 0.12, cr * 0.5, cr * 0.22, 0, 0, 7); g.fill(); }
    }
    const tw = (Math.sin(this.t * 3 + x) + 1) / 2; if (tw > 0.85) { g.fillStyle = '#fff'; this.star(x + w * 0.15, y - h * 0.7, cr * (tw - 0.8) * 5, this.t, 4, 0.3); }
  }
  // rương vẽ tay: (x,y) = đáy giữa, s = rộng, op = độ mở 0–1
  chest(x, y, s, tier, op, rot = 0) {
    const g = this.g, c = CHEST_C[tier] || CHEST_C[0], h = s * 0.46, o = Math.max(1.5, s * 0.035);
    g.save(); g.translate(x, y); g.rotate(rot); g.lineJoin = 'round'; g.strokeStyle = '#3b2410'; g.lineWidth = o;
    if (op > 0) { // tia sáng
      g.save(); g.translate(0, -h); g.rotate(this.t * 0.8); g.fillStyle = `rgba(255,${tier === 2 ? 200 : tier === 1 ? 235 : 225},${tier === 1 ? 255 : 120},${0.45 * op})`;
      for (let i = 0; i < 10; i++) { g.rotate(Math.PI / 5); g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 1.1 * op, -s * 0.12); g.lineTo(s * 1.1 * op, s * 0.12); g.fill(); }
      g.restore(); g.fillStyle = `rgba(255,236,150,${op})`; g.beginPath(); g.ellipse(0, -h, s * 0.42, s * 0.1, 0, 0, 7); g.fill();
    }
    g.fillStyle = c.b; this.rr(-s / 2, -h, s, h, s * 0.06); g.fill(); g.stroke();
    if (tier === 0) { g.strokeStyle = 'rgba(80,45,15,.45)'; g.lineWidth = o * 0.6; [0.33, 0.66].forEach(f => { g.beginPath(); g.moveTo(-s / 2 + o, -h * f); g.lineTo(s / 2 - o, -h * f); g.stroke(); }); g.strokeStyle = '#3b2410'; g.lineWidth = o; }
    g.fillStyle = c.m; [-0.33, 0.33].forEach(f => { g.fillRect(f * s - s * 0.05, -h, s * 0.1, h); g.strokeRect(f * s - s * 0.05, -h, s * 0.1, h); });
    g.save(); g.translate(0, -h - op * h * 0.55); g.scale(1, 1 - op * 0.55); // nắp
    g.fillStyle = c.l; g.beginPath(); g.moveTo(-s / 2, 0); g.lineTo(-s / 2, -h * 0.35); g.quadraticCurveTo(-s / 2, -h * 0.85, 0, -h * 0.85); g.quadraticCurveTo(s / 2, -h * 0.85, s / 2, -h * 0.35); g.lineTo(s / 2, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = c.m; [-0.33, 0.33].forEach(f => { g.fillRect(f * s - s * 0.05, -h * 0.78, s * 0.1, h * 0.78); });
    g.restore();
    if (op < 0.3) { g.fillStyle = c.k; this.rr(-s * 0.09, -h * 1.08, s * 0.18, h * 0.42, s * 0.04); g.fill(); g.stroke(); g.fillStyle = '#3b2410'; g.beginPath(); g.arc(0, -h * 0.92, s * 0.025, 0, 7); g.fill(); }
    if (tier === 2 && op === 0) { const k = (Math.sin(this.t * 5) + 1) / 2; g.fillStyle = `rgba(255,255,255,${k})`; this.star(s * 0.36, -h * 1.15, s * 0.07, this.t, 4, 0.3); }
    g.restore();
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, sz } = G;
    if (!this.cover('home-bg', 0.97, H)) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#5ad1f0'); gr.addColorStop(0.55, '#19b6c9'); gr.addColorStop(0.56, '#f3d58f'); gr.addColorStop(1, '#e2b86b'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    const P = this.parrot; if (P.x >= 0) this.pic('ui-parrot', lerp(-W * 0.1, W * 1.05, P.x), H * P.y + Math.sin(this.t * 6) * H * 0.02, clamp(H * 0.13, 30, 70), { flip: true, sy: 1 + Math.sin(this.t * 14) * 0.06 });
    const max = Math.max(50, ...this.ppl.map(p => p.score || 0)), rank = [...this.ppl].sort((a, b) => (b.score || 0) - (a.score || 0));
    const rk = id => { const i = rank.findIndex(p => p.id === id); return i < 3 && (rank[i].score || 0) > 0 ? i : -1; };
    const ord = this.ppl.map((p, i) => [p, this.slot(i, G)]).sort((a, b) => a[1].y - b[1].y);
    ord.forEach(([p, s]) => {
      const sc = p.score || 0, px = s.x + sz * 0.52, ph = sc > 0 ? sz * (0.12 + 0.62 * Math.sqrt(sc / max)) : 0;
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(s.x + sz * 0.2, s.y - 2, sz * 0.62, sz * 0.09, 0, 0, 7); g.fill();
      if (ph) this.pile(px, s.y, sz * 0.62, ph);
      const jk = this.t - (this.joy[p.id] ?? -9), hk = this.t - (this.hurt[p.id] ?? -9), ai = ANIMALS.indexOf(p.avatar);
      const lift = jk < 0.6 ? Math.sin((jk / 0.6) * Math.PI) * sz * 0.35 : Math.abs(Math.sin(this.t * 2.4 + s.x)) * sz * 0.02, rot = hk < 1 ? Math.sin(hk * 30) * 0.12 * (1 - hk) : 0;
      g.globalAlpha = p.online === false ? 0.5 : 1;
      (ai >= 0 && this.pic('an-' + ai, s.x, s.y - lift, sz, { rot })) || this.drawSprite(p.avatar || '🙂', s.x, s.y - lift - sz * 0.45, sz * 0.8);
      g.globalAlpha = 1;
      if (hk < 1.2) for (let k = 0; k < 3; k++) { const a = this.t * 5 + (k * Math.PI * 2) / 3; g.fillStyle = '#ffe066'; this.star(s.x + Math.cos(a) * sz * 0.3, s.y - sz * 1.02 - lift + Math.sin(a) * sz * 0.08, sz * 0.07, a, 5); }
      const r = rk(p.id);
      if (r === 0) this.pic('crown', s.x, s.y - sz * 0.9 - lift + Math.sin(this.t * 3) * 2, sz * 0.34, { rot: -0.15 });
      if (ph) this.label(px, s.y - ph - clamp(sz * 0.14, 9, 16), String(sc), { size: clamp(sz * 0.17, 10, 18), bg: '#ffd54a', c: '#5b3400', border: '#a66a00' });
      this.label(s.x, s.y + clamp(sz * 0.12, 8, 16), p.name, { size: clamp(sz * 0.19, 10, 20), maxW: sz * 1.45, border: r >= 0 ? ['#f5b400', '#a8b4c4', '#c98a4b'][r] : this.cols[p.id] });
    });
  }
  over() {
    const g = this.g, G = this.geo(), { W, H, sz } = G;
    this.fx.forEach(f => {
      const k = this.t - f.t;
      if (f.k === 'chest' || f.k === 'gem') { const a = this.at(f.id); if (!a) return;
        const cy = a.y - a.sz * 1.15, cs = clamp(a.sz * 0.75, 30, 90);
        if (f.k === 'gem') { const u = clamp(k / 0.3, 0, 1); this.pic('mys-gem', a.x, cy - cs * 0.55 - u * cs * 0.4, cs * 0.6 * easeOut(u), { alpha: k > 1.4 ? 1 - (k - 1.4) / 0.4 : 1 }); return; }
        const rise = easeOut(clamp(k / 0.25, 0, 1)), op = clamp((k - 0.75) / 0.25, 0, 1), fade = k > 2.8 ? 1 - (k - 2.8) / 0.5 : 1, wob = k > 0.25 && k < 0.75 ? Math.sin(k * 40) * 0.12 : 0;
        g.globalAlpha = Math.max(0, fade); this.chest(a.x, cy + (1 - rise) * cs * 0.6, cs * rise, f.tier, op, wob); g.globalAlpha = 1;
        if (op > 0 && !f.pop) { f.pop = 1; this.burst(a.x, cy - cs * 0.3, f.tier === 2 ? 22 : 12, { kind: 'star', c: f.tier === 2 ? ['#ffe066', '#fff', '#ff9ec7'] : f.tier === 1 ? ['#e0f2fe', '#fff', '#93c5fd'] : ['#ffe066', '#fff'], v0: 80, v1: 220, g: 160, r0: 3, r1: 6 }); }
      } else if (f.k === 'thief') { const A = this.at(f.from), B = this.at(f.to); if (!A || !B) return;
        const u = clamp(k / 1.2, 0, 1), x = lerp(A.x, B.x, easeInOut(u)), y = lerp(A.y, B.y, u) - Math.sin(u * Math.PI) * H * 0.18 - A.sz * 0.5, h = clamp(A.sz * 0.75, 34, 90);
        if (u < 1) { this.pic('mys-thief', x, y, h, { flip: B.x < A.x, rot: Math.sin(this.t * 18) * 0.1 }); if (Math.random() < 0.6) this.parts.push({ x, y: y - h * 0.3, vx: rnd(-40, 40), vy: rnd(-20, 60), g: 500, life: 0.6, age: 0, r: 4, c: '#f5b400', kind: '', drag: 0, grow: 0, spin: 0 }); }
        else if (!f.done) { f.done = 1; this.joy[f.to] = this.t; this.say(B.x, B.y - B.sz * 1.2, `🦝 +${f.n}`, '#ffe066', clamp(B.sz * 0.45, 16, 42)); }
      } else if (f.k === 'swap') { const A = this.at(f.from), B = this.at(f.to); if (!A || !B) return;
        const u = clamp(k / 2, 0, 1), mx = (A.x + B.x) / 2, my = Math.min(A.y, B.y) - Math.max(A.sz, B.sz) * 1.3, h = clamp(A.sz * 0.85, 36, 100);
        g.save(); g.globalAlpha = 1 - u * u; g.setLineDash([8, 8]); g.lineDashOffset = -this.t * 60; g.strokeStyle = '#fff'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(A.x, A.y - A.sz); g.quadraticCurveTo(mx, my - h * 0.4, B.x, B.y - B.sz); g.stroke(); g.restore();
        this.pic('mys-swap', mx, my + h * 0.5, h, { rot: u * Math.PI * 2, ay: 0.5, alpha: 1 - u * u });
      } else if (f.k === 'boom') { const a = this.at(f.id); if (!a) return; const u = clamp(k / 0.9, 0, 1);
        this.pic('mys-bomb', a.x, a.y - a.sz * 1.2, clamp(a.sz * 0.8, 30, 90) * (0.6 + easeOut(clamp(u * 3, 0, 1)) * 0.4), { alpha: 1 - u * u, ay: 0.5 }); }
    });
    // top 3 góc phải
    const top = [...this.ppl].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 3).filter(p => (p.score || 0) > 0);
    if (top.length) {
      const lh = clamp(H * 0.085, 24, 40), bw = clamp(W * 0.2, 170, 290), bx = W - bw - W * 0.015, by = H * 0.03, fs = lh * 0.48;
      g.fillStyle = 'rgba(255,250,235,.93)'; this.rr(bx, by, bw, lh * top.length + lh * 0.3, lh * 0.4); g.fill(); g.lineWidth = 3; g.strokeStyle = '#a66a35'; g.stroke();
      top.forEach((p, i) => { const y = by + lh * 0.15 + lh * (i + 0.5), ai = ANIMALS.indexOf(p.avatar);
        this.pic('medal' + (i + 1), bx + lh * 0.5, y + lh * 0.42, lh * 0.85) || this.emoji(['🥇', '🥈', '🥉'][i], bx + lh * 0.5, y, lh * 0.7);
        (ai >= 0 && this.pic('an-' + ai, bx + lh * 1.35, y + lh * 0.42, lh * 0.85)) || this.emoji(p.avatar, bx + lh * 1.35, y, lh * 0.7);
        g.font = `${FW} ${fs}px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#2b1a10';
        let nm = p.name; while (g.measureText(nm).width > bw - lh * 3.6 && nm.length > 2) nm = nm.slice(0, -2) + '…';
        g.fillText(nm, bx + lh * 1.9, y); g.textAlign = 'right'; g.fillStyle = '#a05a00'; g.fillText(String(p.score), bx + bw - lh * 0.3, y); g.textBaseline = 'alphabetic'; });
    }
    const L = this.leadFx; if (L) { const k = this.t - L.t; if (k > 2.4) this.leadFx = null; else {
      const a = k < 0.2 ? k / 0.2 : k > 2 ? 1 - (k - 2) / 0.4 : 1; g.globalAlpha = a;
      this.label(W * 0.4, H * 0.12 + (1 - Math.min(1, k / 0.2)) * -30, `👑 NEW LEADER: ${L.p.name}!`, { size: clamp(H * 0.07, 18, 38), bg: '#ffd54a', c: '#5b3400', border: '#fff' }); g.globalAlpha = 1; } }
  }
}

// =================== ⚡ SURVIVAL (C, cô 18/12): sân khấu game show – mỗi em đứng trên bục, 3 tim trên đầu ===================
// đang hỏi: ⏳ / ✅ (không lộ đáp án); lộ đáp án: sét đánh em mất tim, hết tim → cửa sập rơi xuống, thành ma bay
export class SurvivalStage extends Scene {
  init() { this.ppl = []; this.cols = {}; this.R = null; this.seen = ''; this.fx = []; this.hit = {}; this.fall = {}; this.cheer = {};
    preloadArt(['bg-stage', 'ghost', 'crown', ...ANIMALS.map((_, i) => 'an-' + i)]); }
  geo() {
    const W = this.w, H = this.h, n = Math.max(1, this.ppl.length), rows = n <= 8 ? 1 : n <= 18 ? 2 : 3, per = Math.ceil(n / rows);
    const sz = clamp(Math.min(H * [0.36, 0.24, 0.18][rows - 1], ((W * 0.9) / per) * 0.62), 30, 140);
    return { W, H, n, rows, per, sz };
  }
  slot(i, G) {
    const row = Math.min(G.rows - 1, Math.floor(i / G.per)), k = i - row * G.per, cnt = row < G.rows - 1 ? G.per : G.n - G.per * (G.rows - 1);
    const ys = [[0.86], [0.6, 0.93], [0.5, 0.72, 0.94]][G.rows - 1];
    return { x: G.W * (0.05 + 0.9 * ((k + 0.5) / Math.max(1, cnt))) + (row % 2 ? G.sz * 0.25 : 0), y: G.H * ys[row] - G.sz * 0.3 };
  }
  update(list, R) {
    this.ppl = byJoin(list); this.cols = colorsOf(list); this.R = R;
    const key = R ? R.n + R.state : '';
    if (key === this.seen) return;
    const first = this.seen === ''; this.seen = key;
    if (!R || R.state !== 'reveal' || first) return;
    const G = this.geo(), lost = R.lost || [];
    this.ppl.forEach((p, i) => {
      const s = this.slot(i, G);
      if (lost.includes(p.id)) { this.hit[p.id] = this.t; this.fx.push({ k: 'bolt', x: s.x, y: s.y - G.sz * 0.6, t: this.t, seed: Math.random() * 99 });
        this.say(s.x, s.y - G.sz * 1.5, '💔', '#ff4d6d', clamp(G.sz * 0.5, 18, 46));
        if ((p.hearts || 0) <= 0) this.fall[p.id] = this.t + 0.45; }
      else if ((p.hearts || 0) > 0) this.cheer[p.id] = this.t;
    });
    if (lost.length) { this.flash = 0.7; this.flashC = '255,255,210'; this.shake(8, 0.4); this.sfx('boom'); }
    else this.say(G.W / 2, G.H * 0.3, 'Everyone is safe!', '#fff', clamp(G.H * 0.1, 26, 60), { star: 'rgba(80,220,140,.6)', life: 1.8 });
    const alive = this.ppl.filter(p => (p.hearts || 0) > 0);
    if (alive.length === 1 && this.ppl.length > 1) { this.last = { p: alive[0], t: this.t + 0.8 }; this.confetti(['#ffd60a', '#ff4d6d', '#4cc9f0', '#80ed99', '#c77dff']); }
  }
  step() { this.fx = this.fx.filter(f => this.t - f.t < 0.6); }
  heart(x, y, s, on) {
    const g = this.g; g.save(); g.translate(x, y); g.scale(s / 20, s / 20);
    g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-10, -2, -9, -10, -4.5, -10); g.bezierCurveTo(-2, -10, 0, -8, 0, -6); g.bezierCurveTo(0, -8, 2, -10, 4.5, -10); g.bezierCurveTo(9, -10, 10, -2, 0, 6); g.closePath();
    g.fillStyle = on ? '#ff3b5c' : 'rgba(40,30,60,.75)'; g.fill(); g.lineWidth = 2; g.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.4)'; g.stroke();
    if (on) { g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(-4, -6, 2, 1.3, -0.5, 0, 7); g.fill(); }
    g.restore();
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, sz } = G, R = this.R;
    if (!this.cover('bg-stage', 0.9, H)) { g.fillStyle = '#2a1650'; g.fillRect(0, 0, W, H); }
    const alive = this.ppl.filter(p => (p.hearts || 0) > 0 || (this.fall[p.id] && this.t < this.fall[p.id] + 1.2));
    // đèn rọi xuống các bạn còn trong cuộc
    g.save(); g.globalCompositeOperation = 'lighter';
    alive.forEach(p => { const i = this.ppl.indexOf(p), s = this.slot(i, G), gr = g.createLinearGradient(0, 0, 0, s.y);
      gr.addColorStop(0, 'rgba(255,250,220,0)'); gr.addColorStop(1, 'rgba(255,250,220,.16)'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(s.x - sz * 0.15, 0); g.lineTo(s.x + sz * 0.15, 0); g.lineTo(s.x + sz * 0.6, s.y + sz * 0.1); g.lineTo(s.x - sz * 0.6, s.y + sz * 0.1); g.fill(); });
    g.restore();
    const ord = this.ppl.map((p, i) => [p, this.slot(i, G)]).sort((a, b) => a[1].y - b[1].y);
    ord.forEach(([p, s]) => {
      const hp = p.hearts || 0, fk = this.fall[p.id] != null ? this.t - this.fall[p.id] : -1, out = hp <= 0, col = this.cols[p.id];
      // bục
      const pw = sz * 0.95, ph = sz * 0.42, py = s.y;
      g.fillStyle = out ? '#3b3350' : col; this.rr(s.x - pw / 2, py, pw, ph, sz * 0.08); g.fill();
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(s.x - pw / 2, py + ph * 0.55, pw, ph * 0.45);
      g.fillStyle = out ? '#55496e' : 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(s.x, py, pw / 2, sz * 0.09, 0, 0, 7); g.fill();
      if (out && fk >= 0) { g.fillStyle = '#120c20'; g.beginPath(); g.ellipse(s.x, py, pw * 0.36 * Math.min(1, fk * 4 + 0.3), sz * 0.06, 0, 0, 7); g.fill(); } // cửa sập
      const ai = ANIMALS.indexOf(p.avatar), hk = this.t - (this.hit[p.id] ?? -9), ck = this.t - (this.cheer[p.id] ?? -9);
      const pend = this.fall[p.id] != null && fk < 0;
      if (!out || pend || (fk >= 0 && fk < 0.9)) {
        let y = py, alpha = 1, rot = 0, lift = Math.abs(Math.sin(this.t * 2.2 + s.x)) * sz * 0.02;
        if (ck < 0.7) lift = Math.sin((ck / 0.7) * Math.PI) * sz * 0.3;
        if (hk < 0.8) rot = Math.sin(hk * 40) * 0.15 * (1 - hk / 0.8);
        if (out && !pend && fk >= 0) { y = py + fk * fk * sz * 3; alpha = Math.max(0, 1 - fk / 0.9); g.save(); g.beginPath(); g.rect(0, 0, W, py); g.clip(); }
        g.globalAlpha = alpha * (p.online === false ? 0.5 : 1);
        (ai >= 0 && this.pic('an-' + ai, s.x, y - lift, sz, { rot, tint: '#ff2d2d', tintA: hk < 0.6 ? 0.55 * (1 - hk / 0.6) : 0 })) || this.drawSprite(p.avatar || '🙂', s.x, y - lift - sz * 0.45, sz * 0.8);
        g.globalAlpha = 1; if (out && !pend && fk >= 0) g.restore();
      }
      if (out && !pend && (fk < 0 || fk > 0.6)) { const a = fk < 0 ? 0.75 : Math.min(0.75, (fk - 0.6) * 2); g.globalAlpha = a;
        this.pic('ghost', s.x + Math.sin(this.t * 1.5 + s.x) * sz * 0.1, py - sz * 0.35 - Math.sin(this.t * 2 + s.x) * sz * 0.08 - (fk >= 0 ? Math.min(1, fk - 0.6) * sz * 0.2 : sz * 0.2), sz * 0.6); g.globalAlpha = 1; }
      // tim
      if (!out || pend) { const hs = clamp(sz * 0.2, 10, 26); for (let k = 0; k < 3; k++) this.heart(s.x + (k - 1) * hs * 1.15, py - sz * 1.12, hs, k < hp); }
      // ⏳ / ✅ khi đang hỏi
      if (R && R.state === 'q' && !out) { const done = p.ans && p.ans.n === R.n, bx = s.x + sz * 0.45, by = py - sz * 0.8, r = clamp(sz * 0.17, 9, 22);
        g.fillStyle = done ? '#22c55e' : 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
        this.emoji(done ? '✔️' : '⏳', bx, by + 1, r * 1.1); }
      this.label(s.x, py + ph * 0.55, p.name, { size: clamp(sz * 0.19, 10, 20), maxW: pw * 1.1, bg: out ? 'rgba(60,50,80,.9)' : 'rgba(255,255,255,.95)', c: out ? '#b9b0d0' : '#2b1a10', border: out ? null : col });
    });
    // sét
    this.fx.forEach(f => { const k = (this.t - f.t) / 0.6; if (f.k !== 'bolt') return;
      g.save(); g.globalAlpha = 1 - k; g.strokeStyle = '#fff6a8'; g.lineWidth = sz * 0.09; g.lineJoin = 'round'; g.shadowColor = '#ffe066'; g.shadowBlur = 18;
      g.beginPath(); let x = f.x + Math.sin(f.seed) * 30, y = 0; g.moveTo(x, y); const n = 7;
      for (let s = 1; s <= n; s++) { y = (f.y * s) / n; x = s === n ? f.x : f.x + Math.sin(f.seed + s * 2.3) * sz * 0.5 * (1 - s / n); g.lineTo(x, y); }
      g.stroke(); g.lineWidth = sz * 0.035; g.strokeStyle = '#fff'; g.stroke(); g.restore(); });
    // góc trên: còn bao nhiêu bạn
    const left = this.ppl.filter(p => (p.hearts || 0) > 0).length, fs = clamp(H * 0.05, 14, 26);
    this.label(fs * 4.6, fs * 1.2, `🧍 ${left} / ${this.ppl.length} left`, { size: fs, bg: 'rgba(20,10,40,.85)', c: '#ffe28a', border: '#ffb703' });
    const L = this.last; if (L && this.t > L.t) { const i = this.ppl.findIndex(p => p.id === L.p.id); if (i >= 0) { const s = this.slot(i, G);
      this.pic('crown', s.x, s.y - sz * 1.3 + Math.sin(this.t * 3) * 3, sz * 0.4);
      this.label(W / 2, H * 0.14, `👑 LAST ONE STANDING: ${L.p.name}!`, { size: clamp(H * 0.065, 18, 40), bg: '#ffd54a', c: '#5b3400', border: '#fff' }); } }
  }
}

// =================== ⚔️ DUEL (C, cô 18/12): mỗi cặp = 2 con vật đối mặt trong đấu trường, thắng lao tới chém, thua bị đẩy lùi ===================
// info = { pairs: [[a,b|null]], w: {id: số hiệp thắng}, need, res: {id: win|lose|match|out|tie}, state, n, dec: {cặp: id thắng}, fans: [id] }
export class DuelArena extends Scene {
  init() { this.ppl = {}; this.info = null; this.seen = ''; this.act = {}; preloadArt(['ghost', 'trophy', 'crown', ...ANIMALS.map((_, i) => 'an-' + i)]); }
  cellsOf(n, fanH) {
    const W = this.w, H = this.h - fanH - (fanH ? 6 : 0), c = n <= 3 ? 1 : n <= 8 ? 2 : 3, r = Math.ceil(Math.max(1, n) / c), gap = 8;
    const w = (W - gap * (c - 1)) / c, h = Math.min((H - gap * (r - 1)) / r, w * 0.75);
    return i => ({ x: (i % c) * (w + gap), y: Math.floor(i / c) * (h + gap), w, h });
  }
  update(list, info) {
    this.ppl = Object.fromEntries(list.map(p => [p.id, p])); this.info = info;
    const key = info ? info.n + info.state : '';
    if (key === this.seen) return; const first = !this.seen; this.seen = key;
    if (first || !info || info.state !== 'reveal') return;
    Object.entries(info.res || {}).forEach(([id, r]) => { this.act[id] = { r, t: this.t }; });
    if (Object.values(info.res || {}).includes('match')) this.sfx('jackpot');
  }
  fighter(p, x, y, sz, face, a, opp) {
    const g = this.g, ai = ANIMALS.indexOf(p.avatar), k = a ? this.t - a.t : 9; let dx = 0, rot = 0, tint = 0, lift = Math.abs(Math.sin(this.t * 3 + x)) * sz * 0.03;
    if (a && ['win', 'match'].includes(a.r) && k < 0.9) { const u = k < 0.25 ? k / 0.25 : k < 0.5 ? 1 : 1 - (k - 0.5) / 0.4; dx = face * u * sz * 0.55; rot = face * u * 0.25; }
    if (a && ['lose', 'out'].includes(a.r) && k < 1.1) { const u = k < 0.25 ? 0 : k < 0.45 ? (k - 0.25) / 0.2 : 1 - (k - 0.45) / 0.65; dx = -face * u * sz * 0.4; rot = -face * u * 0.35; tint = k > 0.25 && k < 0.8 ? 0.55 : 0; }
    if (a && a.r === 'tie' && k < 0.7) { dx = face * Math.sin((k / 0.7) * Math.PI) * sz * 0.3; }
    if (a && a.r === 'match' && k > 0.9 && k < 2.2) lift = Math.abs(Math.sin((k - 0.9) * 9)) * sz * 0.25;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + dx, y, sz * 0.36, sz * 0.07, 0, 0, 7); g.fill();
    g.globalAlpha = p.online === false ? 0.45 : 1;
    (ai >= 0 && this.pic('an-' + ai, x + dx, y - lift, sz, { flip: face < 0, rot, tint: '#ff2d2d', tintA: tint })) || this.drawSprite(p.avatar || '🙂', x + dx, y - lift - sz * 0.45, sz * 0.8);
    g.globalAlpha = 1;
    if (a && ['lose', 'out'].includes(a.r) && k > 0.25 && k < 1.6) for (let s = 0; s < 3; s++) { const ang = this.t * 6 + s * 2.1; g.fillStyle = '#ffe066'; this.star(x + dx + Math.cos(ang) * sz * 0.28, y - sz * 1.02 + Math.sin(ang) * sz * 0.07, sz * 0.07, ang); }
    return dx;
  }
  draw() {
    const g = this.g, W = this.w, H = this.h, I = this.info; if (!I) return;
    const fans = (I.fans || []).map(id => this.ppl[id]).filter(Boolean), fanH = fans.length ? clamp(H * 0.17, 44, 80) : 0, prs = I.pairs || [], cell = this.cellsOf(prs.length, fanH), final = prs.length === 1 && prs[0][1];
    prs.forEach(([a, b], i) => {
      const c = cell(i), A = this.ppl[a], B = b ? this.ppl[b] : null, dec = I.dec?.[i] || null;
      // khung cặp đấu
      g.fillStyle = final ? 'rgba(80,40,0,.55)' : 'rgba(40,20,10,.45)'; this.rr(c.x, c.y, c.w, c.h, 16); g.fill();
      g.lineWidth = final ? 5 : 3; g.strokeStyle = final ? '#ffd23f' : 'rgba(255,226,138,.6)'; g.stroke();
      const sz = Math.min(c.h * 0.52, c.w * 0.27), fy = c.y + c.h * 0.8;
      if (final) this.label(c.x + c.w / 2, c.y + clamp(c.h * 0.07, 14, 26), '🏆 FINAL', { size: clamp(c.h * 0.07, 14, 28), bg: '#ffd23f', c: '#5b3400', border: '#fff' });
      if (!B) { if (A) { this.fighter(A, c.x + c.w / 2, fy, sz, 1, null); this.label(c.x + c.w / 2, fy + clamp(sz * 0.14, 9, 16), `${A.name} · BYE ✅`, { size: clamp(sz * 0.17, 10, 18), maxW: c.w * 0.9 }); } return; }
      const lx = c.x + c.w * 0.27, rx = c.x + c.w * 0.73;
      [[A, a, lx, 1, B], [B, b, rx, -1, A]].forEach(([p, id, x, face]) => {
        if (!p) return; const lostM = dec && dec !== id;
        g.globalAlpha = lostM ? 0.45 : 1; this.fighter(p, x, fy, sz, face, this.act[id]); g.globalAlpha = 1;
        // chấm thắng hiệp
        const need = I.need || 2, wn = (I.w || {})[id] || 0, pr = clamp(sz * 0.08, 4, 10);
        for (let k = 0; k < need; k++) { g.beginPath(); g.arc(x + (k - (need - 1) / 2) * pr * 2.8, fy - sz * 1.12, pr, 0, 7); g.fillStyle = k < wn ? '#ffd23f' : 'rgba(255,255,255,.25)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
        if (I.state === 'q') { const done = p.ans && p.ans.n === I.n, bx = x + face * sz * 0.42, by = fy - sz * 0.85, r = clamp(sz * 0.15, 8, 18);
          g.fillStyle = done ? '#22c55e' : 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); this.emoji(done ? '🔒' : '⏳', bx, by + 1, r * 1.05); }
        if (dec === id) this.pic('crown', x, fy - sz * 1.2 - Math.abs(Math.sin(this.t * 3)) * 4, sz * 0.32);
        this.label(x, fy + clamp(sz * 0.14, 9, 16), p.name, { size: clamp(sz * 0.17, 10, 18), maxW: c.w * 0.44, bg: dec === id ? '#ffe28a' : 'rgba(255,255,255,.95)' });
      });
      // VS + tia chạm kiếm khi lộ đáp án
      const mx = c.x + c.w / 2, my = fy - sz * 0.5, hit = [a, b].map(id => this.act[id]).find(x => x && this.t - x.t < 0.5 && x.r !== 'out' && x.r !== 'lose');
      if (hit) { const k = (this.t - hit.t) / 0.5; g.save(); g.translate(mx, my); g.rotate(k * 2); g.fillStyle = `rgba(255,240,150,${1 - k})`; this.star(0, 0, sz * (0.3 + k * 0.4), 0, 8, 0.35); g.restore(); }
      this.label(mx, my, 'VS', { size: clamp(sz * 0.22, 12, 30), bg: '#e11d48', c: '#fff', border: '#ffe28a' });
    });
    if (fans.length) { // khán đài: các bạn đã bị loại cổ vũ
      const y = H - fanH * 0.15, s = Math.min(fanH * 0.7, (W * 0.8) / fans.length);
      this.label(clamp(W * 0.06, 40, 70), H - fanH * 0.55, '👀 Fans', { size: clamp(fanH * 0.24, 11, 18), bg: 'rgba(20,10,40,.85)', c: '#ffe28a' });
      fans.forEach((p, i) => { const x = W * 0.16 + (i + 0.5) * ((W * 0.82) / fans.length), ai = ANIMALS.indexOf(p.avatar), j = Math.abs(Math.sin(this.t * 4 + i * 1.7)) * s * 0.15;
        (ai >= 0 && this.pic('an-' + ai, x, y - j, s)) || this.emoji(p.avatar, x, y - s * 0.4 - j, s * 0.7); });
    }
  }
}
