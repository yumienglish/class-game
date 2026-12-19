// 🚢 Ship race – cảnh biển 2D vẽ bằng canvas (màn giáo viên: mỗi em 1 làn; màn học sinh: 1 hải trình chung)
const PAL = ['#ff4d6d', '#14b8a6', '#ff9f1c', '#5b6cff', '#c04cfd', '#2fbf4a', '#ff6b35', '#1e90ff', '#e84393', '#00a6a6', '#f4c20d', '#8e5cff'];
const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
const FONT = '"Baloo 2",system-ui,sans-serif';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EMOC = new Map(); // bộ đệm emoji đã vẽ (xem emoji())
const rnd = (a, b) => a + Math.random() * (b - a);
// tranh (art/*.webp): con vật lái thuyền, rương báu, vẹt, vương miện
const ART = new Map(), ANIMALS = ['🐱', '🐶', '🐼', '🦊', '🐸', '🐵', '🐧', '🐰', '🐯', '🦄', '🐙', '🐲', '🦖', '🐝', '🦉', '🐨'];
const art = n => { let im = ART.get(n); if (!im) { im = new Image(); im.src = `art/${n}.webp?v=2`; ART.set(n, im); im.decode().then(() => { im._ok = 1; }, () => { im._ok = 1; }); } return im._ok && im.complete && im.naturalWidth ? im : null; };
['ui-chest', 'ui-parrot', 'crown', ...ANIMALS.map((_, i) => 'an-' + i)].forEach(art);

// màu buồm cố định theo thứ tự vào phòng (giáo viên và học sinh thấy giống nhau)
export function shipColors(list) {
  const ids = [...list].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1)).map(p => p.id);
  const m = {}; ids.forEach((id, i) => { m[id] = PAL[i % PAL.length]; }); return m;
}

export class SeaRace {
  constructor(canvas, { goal = 20, track = false, fit = false } = {}) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.goal = goal; this.track = track; this.fit = fit;
    this.ships = new Map(); this.order = []; this.me = null;
    this.parts = []; this.texts = []; this.fx = []; this.flash = 0;
    this.clouds = Array.from({ length: 5 }, (_, i) => ({ x: Math.random(), y: rnd(.15, .7), s: rnd(.7, 1.3), v: rnd(.004, .012) * (i % 2 ? 1 : .6) }));
    this.gulls = Array.from({ length: 3 }, () => ({ x: Math.random(), y: rnd(.2, .6), v: rnd(.02, .04), p: Math.random() * 6 }));
    this.last = performance.now(); this.t = 0;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement);
    this.resize();
    const loop = now => {
      if (!this.cv.isConnected) { this.ro.disconnect(); return; }
      const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.t += dt;
      this.step(dt); this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  resize() {
    const w = this.cv.parentElement.clientWidth || 600, n = Math.max(1, this.order.length);
    let h;
    if (this.track) h = this.fit ? Math.max(110, this.cv.parentElement.clientHeight || 140) : w < 500 ? 120 : 140;
    else { this.laneH = clamp((innerHeight - 250) / n, 62, 124); h = this.skyH() + n * this.laneH + 14; }
    if (h === this.h && w === this.w) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.w = w; this.h = h; this.dpr = dpr;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
  }
  skyH() { return this.track ? 34 : clamp((this.w || 900) * .06, 44, 70); }

  // list = playersOf(game), me = id của em đang xem (màn học sinh)
  update(list, me) {
    this.me = me || null;
    const cols = shipColors(list), seen = new Set();
    const byJoin = [...list].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
    byJoin.forEach((p, i) => {
      seen.add(p.id);
      let s = this.ships.get(p.id);
      if (!s) { s = { id: p.id, x: p.score, score: p.score, lane: i, ly: i, tilt: 0, won: false }; this.ships.set(p.id, s); }
      else if (p.score !== s.score) this.onChange(s, p.score - s.score);
      Object.assign(s, { name: p.name, avatar: p.avatar, color: cols[p.id], score: p.score, lane: i, online: p.online });
    });
    [...this.ships.keys()].forEach(id => { if (!seen.has(id)) this.ships.delete(id); });
    const top = Math.max(0, ...list.map(p => p.score));
    this.leader = top > 0 ? list.find(p => p.score === top)?.id : null;
    this.rank = {}; [...list].filter(p => p.score > 0).sort((a, b) => b.score - a.score).forEach((p, i, a) => { this.rank[p.id] = i && a[i - 1].score === p.score ? this.rank[a[i - 1].id] : i + 1; });
    const ord = byJoin.map(p => p.id).join('|');
    if (ord !== this.order.join('|')) { this.order = byJoin.map(p => p.id); this.resize(); }
  }

  onChange(s, d) {
    const p = this.pos(s);
    if (d > 0) {
      this.splash(p.x, p.y, 18 + d * 6);
      this.say(p.x, p.y - p.size * .9, '+' + d, '#16a34a');
      if (s.score + d >= this.goal && !s.won) { s.won = true; this.fireworks(); }
    } else if (d < 0) {
      this.fx.push({ kind: d === -1 ? 'kraken' : 'storm', id: s.id, t: 0, dur: d === -1 ? 1.8 : 2.2 });
      this.say(p.x, p.y - p.size * .9, String(d), '#dc2626');
      if (d !== -1) this.flash = 1;
    }
  }

  // ---- bố cục ----
  geo() {
    const W = this.w, H = this.h, sky = this.skyH();
    const dock = this.track ? 26 : clamp(W * .13, 96, 190), isl = this.track ? 62 : clamp(W * .11, 90, 170);
    const S = this.track ? Math.min((H - sky) * .66, W * .2) : this.laneH * .66;
    return { W, H, sky, dock, isl, x0: dock + S * .55 + 8, xF: W - isl - 10 - S * .2 };
  }
  pos(s) {
    const G = this.geo(), k = clamp(s.x / this.goal, 0, 1);
    const x = G.x0 + (G.xF - G.x0) * k;
    if (this.track) {
      const mine = s.id === this.me || !this.me;
      const S = Math.min((this.h - G.sky) * .66, this.w * .2);
      return { x, y: G.sky + (this.h - G.sky) * (mine ? .78 : .55), size: mine ? S : S * .64 };
    }
    return { x, y: G.sky + this.laneH * (s.ly + .74) + 4, size: this.laneH * .66 };
  }

  // ---- hạt hiệu ứng ----
  splash(x, y, n) {
    for (let i = 0; i < n; i++) this.parts.push({ x: x + rnd(-14, 14), y, vx: rnd(-90, 60), vy: rnd(-220, -80), g: 520, life: rnd(.5, .9), age: 0, r: rnd(2, 4.5), c: Math.random() < .5 ? '#ffffff' : '#bfeaff' });
  }
  fireworks() {
    const G = this.geo();
    for (let b = 0; b < 6; b++) {
      const cx = G.xF + rnd(-G.W * .25, G.isl * .5), cy = rnd(G.sky * .6, this.h * .55), c = PAL[Math.floor(Math.random() * PAL.length)], d = b * .28;
      for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, v = rnd(120, 220); this.parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, life: 1.3, age: -d, r: 3, c, spark: 1 }); }
    }
    for (let i = 0; i < 90; i++) this.parts.push({ x: rnd(0, this.w), y: -10, vx: rnd(-40, 40), vy: rnd(40, 160), g: 60, life: 3, age: -rnd(0, 1), r: rnd(3, 6), c: PAL[i % PAL.length], conf: rnd(0, 6) });
  }
  say(x, y, txt, c) { this.texts.push({ x, y, txt, c, age: 0, life: 1.4 }); }

  step(dt) {
    this.ships.forEach(s => {
      const d = s.score - s.x;
      s.x += d * Math.min(1, dt * 2.2);
      if (Math.abs(d) < .002) s.x = s.score;
      s.ly += (s.lane - s.ly) * Math.min(1, dt * 6);
      s.moving = Math.abs(d) > .05;
      s.tilt += ((s.moving ? (d > 0 ? -.06 : .08) : 0) - s.tilt) * Math.min(1, dt * 4);
      if (s.moving && Math.random() < dt * 40) { const p = this.pos(s); this.parts.push({ x: p.x - p.size * .45, y: p.y + p.size * .12, vx: rnd(-50, -15) * Math.sign(d || 1), vy: rnd(-12, 6), g: 0, life: rnd(.6, 1.1), age: 0, r: rnd(2.5, 5), c: 'rgba(255,255,255,.85)', foam: 1 }); }
    });
    this.parts = this.parts.filter(p => { p.age += dt; if (p.age < 0) return true; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.age < p.life; });
    this.texts = this.texts.filter(t => (t.age += dt) < t.life);
    this.fx = this.fx.filter(f => (f.t += dt) < f.dur);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.clouds.forEach(c => { c.x += c.v * dt; if (c.x > 1.15) c.x = -.15; });
    this.gulls.forEach(b => { b.x += b.v * dt; if (b.x > 1.1) { b.x = -.1; b.y = rnd(.2, .6); } });
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
  }

  // ---- vẽ ----
  draw() {
    const g = this.g, G = this.geo(), { W, H, sky } = G, t = this.t;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    // trời
    let gr = g.createLinearGradient(0, 0, 0, sky);
    gr.addColorStop(0, '#7cc8ff'); gr.addColorStop(1, '#d4f1ff');
    g.fillStyle = gr; g.fillRect(0, 0, W, sky);
    const sunX = W * .62, sunY = sky * .5, sr = sky * .32;
    gr = g.createRadialGradient(sunX, sunY, sr * .3, sunX, sunY, sr * 2.4);
    gr.addColorStop(0, 'rgba(255,236,120,.9)'); gr.addColorStop(1, 'rgba(255,236,120,0)');
    g.fillStyle = gr; g.fillRect(sunX - sr * 3, 0, sr * 6, sky);
    g.fillStyle = '#ffe066'; g.beginPath(); g.arc(sunX, sunY, sr, 0, 7); g.fill();
    this.clouds.forEach(c => this.cloud(c.x * W, c.y * sky, sky * .2 * c.s, 'rgba(255,255,255,.92)'));
    g.strokeStyle = '#334'; g.lineWidth = 1.6; g.lineCap = 'round';
    this.gulls.forEach(b => { const x = b.x * W, y = b.y * sky, f = Math.sin(t * 8 + b.p) * 3, s = this.track ? 4 : 7; g.beginPath(); g.moveTo(x - s, y - f); g.quadraticCurveTo(x - s / 2, y - s * .6, x, y); g.quadraticCurveTo(x + s / 2, y - s * .6, x + s, y - f); g.stroke(); });
    // biển
    gr = g.createLinearGradient(0, sky, 0, H);
    gr.addColorStop(0, '#3fb6ea'); gr.addColorStop(1, '#0b5f9e');
    g.fillStyle = gr; g.fillRect(0, sky, W, H - sky);
    g.lineWidth = 2;
    for (let y = sky + 10, r = 0; y < H; y += 18, r++) {
      g.strokeStyle = `rgba(255,255,255,${.1 + (r % 3) * .04})`; g.beginPath();
      for (let x = 0; x <= W; x += 12) { const yy = y + Math.sin(x * .035 + t * 1.6 + r * 1.7) * 3; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.stroke();
    }
    for (let i = 0; i < 14; i++) { const x = (i * 137.5 + t * 18) % W, y = sky + ((i * 53) % (H - sky)), a = (Math.sin(t * 3 + i) + 1) / 2; g.fillStyle = `rgba(255,255,255,${a * .5})`; g.fillRect(x, y, 3, 1.5); }
    // làn + phao
    if (!this.track) {
      this.order.forEach((id, i) => {
        const y = sky + this.laneH * (i + 1) + 4;
        if (i < this.order.length - 1) { g.setLineDash([10, 8]); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(G.x0, y); g.lineTo(G.xF, y); g.stroke(); g.setLineDash([]); }
      });
    }
    for (let k = 1; k < this.goal; k++) {
      const x = G.x0 + (G.xF - G.x0) * k / this.goal, big = k % 5 === 0;
      if (big) {
        g.fillStyle = 'rgba(255,255,255,.9)'; g.font = `800 ${this.track ? 12 : 15}px ${FONT}`; g.textAlign = 'center';
        g.fillText(k, x, sky - (this.track ? 4 : 6));
        g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, sky); g.lineTo(x, H); g.stroke();
      }
      const rows = this.track ? [sky + (H - sky) * .74 + 8] : this.order.map((_, i) => sky + this.laneH * (i + .74) + 10);
      rows.forEach(y => this.buoy(x, y + Math.sin(t * 2 + k) * 1.5, big ? (this.track ? 5 : 6) : 2.6, big));
    }
    // vạch đích ô cờ
    const sq = this.track ? 7 : 10;
    for (let y = sky, j = 0; y < H; y += sq, j++) for (let c = 0; c < 2; c++) { g.fillStyle = (j + c) % 2 ? 'rgba(20,20,30,.75)' : 'rgba(255,255,255,.9)'; g.fillRect(G.xF + c * sq - sq, y, sq, sq); }
    this.island(G);
    this.dockDraw(G);
    // thuyền (của em vẽ sau cùng)
    const ships = [...this.ships.values()].sort((a, b) => (a.id === this.me) - (b.id === this.me) || a.ly - b.ly);
    ships.forEach(s => {
      const p = this.pos(s);
      const kr = this.fx.find(f => f.id === s.id && f.kind === 'kraken');
      if (kr) this.tentacles(p, kr, false);
      this.ship(p.x, p.y, p.size, s);
      if (kr) this.tentacles(p, kr, true);
      const st = this.fx.find(f => f.id === s.id && f.kind === 'storm');
      if (st) this.storm(p, st);
    });
    // bọt, pháo hoa, chữ bay
    this.parts.forEach(p => {
      if (p.age < 0) return;
      const a = 1 - p.age / p.life;
      g.globalAlpha = Math.max(0, a);
      g.fillStyle = p.c;
      if (p.conf != null) { g.save(); g.translate(p.x, p.y); g.rotate(p.conf + p.age * 6); g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.r * (p.foam ? 1 + p.age : 1), 0, 7); g.fill(); }
    });
    g.globalAlpha = 1;
    this.texts.forEach(tx => {
      const k = tx.age / tx.life, s = this.track ? 26 : 38;
      g.globalAlpha = 1 - k * k; g.font = `800 ${s * (k < .15 ? .6 + k * 2.7 : 1)}px ${FONT}`; g.textAlign = 'center';
      g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeText(tx.txt, tx.x, tx.y - k * 46);
      g.fillStyle = tx.c; g.fillText(tx.txt, tx.x, tx.y - k * 46);
    });
    g.globalAlpha = 1;
    if (this.flash > 0) { g.fillStyle = `rgba(255,255,255,${this.flash * .45})`; g.fillRect(0, 0, W, H); }
  }

  cloud(x, y, r, c) {
    const g = this.g; g.fillStyle = c; g.beginPath();
    g.arc(x, y, r, 0, 7); g.arc(x + r * 1.1, y - r * .4, r * 1.2, 0, 7); g.arc(x + r * 2.3, y, r * .95, 0, 7); g.arc(x + r * 1.1, y + r * .3, r, 0, 7);
    g.fill();
  }
  buoy(x, y, r, big) {
    const g = this.g;
    g.fillStyle = big ? '#ff4d4d' : 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    if (big) { g.fillStyle = '#fff'; g.fillRect(x - r, y - r * .25, r * 2, r * .5); }
  }
  dockDraw(G) {
    const g = this.g, { sky, H, dock } = G;
    g.fillStyle = '#9a6a3c'; g.fillRect(0, sky, dock, H - sky);
    for (let x = 0; x < dock; x += 16) { g.fillStyle = (x / 16) % 2 ? '#a8784a' : '#8e5f34'; g.fillRect(x, sky, 15, H - sky); }
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(dock - 6, sky, 6, H - sky);
    for (let y = sky + 10; y < H; y += 40) { g.fillStyle = '#5b3a1a'; g.beginPath(); g.arc(dock - 2, y, 6, 0, 7); g.fill(); }
    if (this.track) return;
    this.order.forEach((id, i) => {
      const s = this.ships.get(id); if (!s) return;
      const y = sky + this.laneH * (i + .5) + 4, h = clamp(this.laneH * .62, 34, 64), w = dock - 16;
      g.fillStyle = '#f3d9a4'; this.rr(8, y - h / 2, w, h, 10); g.fill();
      g.lineWidth = 4; g.strokeStyle = s.color; g.stroke();
      g.fillStyle = '#4a2c12'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = clamp(h * .5, 16, 30); g.font = `800 ${fs}px ${FONT}`;
      while (g.measureText(s.name).width > w - 12 && fs > 11) { fs--; g.font = `800 ${fs}px ${FONT}`; }
      g.globalAlpha = s.online === false ? .45 : 1;
      g.fillText(s.name, 8 + w / 2, y + 2);
      const rk = this.rank?.[id]; if (rk && rk <= 3) this.emoji(['🥇', '🥈', '🥉'][rk - 1], 12, y - h / 2 + 4, clamp(h * .42, 14, 26));
      g.globalAlpha = 1; g.textBaseline = 'alphabetic';
    });
  }
  island(G) {
    const g = this.g, { W, H, sky, isl, xF } = G, t = this.t, x0 = xF + 6;
    // nước nông
    g.fillStyle = 'rgba(120,230,220,.55)'; g.beginPath(); g.moveTo(x0, sky);
    for (let y = sky; y <= H; y += 10) g.lineTo(x0 + 10 + Math.sin(y * .08 + t * 2) * 5, y);
    g.lineTo(W, H); g.lineTo(W, sky); g.fill();
    // cát
    const sx = x0 + 22;
    g.fillStyle = '#f7d38b'; g.beginPath(); g.moveTo(sx, sky);
    for (let y = sky; y <= H; y += 10) g.lineTo(sx + Math.sin(y * .05) * 7, y);
    g.lineTo(W, H); g.lineTo(W, sky); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath();
    for (let y = sky; y <= H; y += 10) { const x = sx - 3 + Math.sin(y * .05) * 7 + Math.sin(t * 3 + y * .2) * 2; y === sky ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke();
    const cx = sx + (W - sx) / 2, mid = sky + (H - sky) / 2, sc = this.track ? .55 : clamp((H - sky) / 260, .7, 1.5);
    if (this.track) { this.pic('ui-chest', cx, mid + 24, 34) || this.emoji('💰', cx, mid + 8, 30); this.emoji('🏴‍☠️', cx + 4, mid - 22, 22); return; }
    this.palm(cx + isl * .12, mid - 40 * sc, sc);
    if (H - sky > 260) this.palm(cx - isl * .2, H - 30 * sc, sc * .85);
    // rương báu + lấp lánh
    this.pic('ui-chest', cx - isl * .05, mid + 62 * sc, 70 * sc) || this.emoji('💰', cx - isl * .05, mid + 34 * sc, 46 * sc);
    const pk = (t * .07) % 1, px = sx - pk * (W * .5), py = sky + (H - sky) * .12 + Math.sin(t * 2.2) * 10; if (pk < .9) this.pic('ui-parrot', px, py, 40 * sc, { flip: true, rot: Math.sin(t * 9) * .08 });
    for (let i = 0; i < 4; i++) { const a = (Math.sin(t * 4 + i * 1.7) + 1) / 2; this.emoji('✨', cx - isl * .05 + Math.cos(i * 1.6) * 30 * sc, mid + 20 * sc + Math.sin(i * 2.1) * 22 * sc, 18 * sc * (.6 + a * .6)); }
    // cờ cướp biển
    const fx = sx + 14, fy = sky + 16;
    g.strokeStyle = '#5b3a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(fx, fy + 70 * sc); g.lineTo(fx, fy); g.stroke();
    g.fillStyle = '#1f1f28'; g.beginPath(); g.moveTo(fx, fy);
    for (let k = 0; k <= 10; k++) g.lineTo(fx + k * 4.4 * sc, fy + Math.sin(t * 6 + k * .7) * 3);
    g.lineTo(fx + 44 * sc, fy + 30 * sc + Math.sin(t * 6 + 7) * 3); g.lineTo(fx, fy + 30 * sc); g.fill();
    this.emoji('☠️', fx + 21 * sc, fy + 17 * sc, 18 * sc);
  }
  palm(x, y, s) {
    const g = this.g, t = this.t, sw = Math.sin(t * 1.5) * 3;
    g.strokeStyle = '#8b5a2b'; g.lineWidth = 9 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y + 60 * s); g.quadraticCurveTo(x - 14 * s, y + 20 * s, x + sw, y - 20 * s); g.stroke();
    g.fillStyle = '#2fa84f';
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * .62 + Math.sin(t * 1.5 + k) * .05;
      g.save(); g.translate(x + sw, y - 20 * s); g.rotate(a);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(22 * s, -12 * s, 46 * s, 6 * s); g.quadraticCurveTo(22 * s, 2 * s, 0, 0); g.fill();
      g.restore();
    }
    g.fillStyle = '#7a4b1e'; [[-4, -16], [4, -14], [0, -10]].forEach(([dx, dy]) => { g.beginPath(); g.arc(x + sw + dx * s, y + dy * s, 4.5 * s, 0, 7); g.fill(); });
  }

  ship(x, y, S, s) {
    const g = this.g, t = this.t, bob = Math.sin(t * 2.2 + s.lane * 1.3) * S * .04, mine = s.id === this.me;
    const won = s.score >= this.goal;
    if (this.track && this.me && !mine) g.globalAlpha = .55;
    if (s.online === false) g.globalAlpha = .4;
    // bóng + gợn nước
    g.fillStyle = 'rgba(0,30,60,.25)'; g.beginPath(); g.ellipse(x, y + S * .3, S * .55, S * .08, 0, 0, 7); g.fill();
    g.save(); g.translate(x, y + bob); g.rotate(s.tilt + Math.sin(t * 2.2 + s.lane) * .035);
    // buồm
    g.fillStyle = '#5b3a1a'; g.fillRect(-S * .05, -S * .95, S * .055, S * .95);
    g.beginPath(); g.moveTo(-S * .02, -S * .9); g.quadraticCurveTo(S * .46 + Math.sin(t * 3) * S * .02, -S * .55, -S * .02, -S * .16); g.closePath();
    g.fillStyle = s.color; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.25)'; g.stroke();
    g.beginPath(); g.moveTo(-S * .07, -S * .82); g.quadraticCurveTo(-S * .42, -S * .5, -S * .07, -S * .2); g.closePath();
    g.fillStyle = '#fffaf0'; g.fill(); g.stroke();
    g.fillStyle = s.color; g.beginPath(); g.moveTo(-S * .02, -S * .95); g.lineTo(S * .18, -S * .9 + Math.sin(t * 7) * 2); g.lineTo(-S * .02, -S * .85); g.fill();
    g.restore();
    const ax = x + S * .13, ay = y + bob - S * .53, ai = ANIMALS.indexOf(s.avatar), hop = s.moving ? Math.abs(Math.sin(t * 9)) * S * .06 : 0;
    if (!(ai >= 0 && this.pic('an-' + ai, x + S * .16, y + bob - S * .02 - hop, S * .62))) {
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ax, ay, S * .2, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.2)'; g.stroke();
      this.emoji(s.avatar || '🙂', ax, ay + S * .01, S * .27);
    }
    g.save(); g.translate(x, y + bob); g.rotate(s.tilt + Math.sin(t * 2.2 + s.lane) * .035);
    // thân thuyền
    g.beginPath(); g.moveTo(-S * .5, -S * .12); g.lineTo(S * .56, -S * .12); g.quadraticCurveTo(S * .42, S * .2, S * .3, S * .24); g.lineTo(-S * .38, S * .24); g.quadraticCurveTo(-S * .48, S * .1, -S * .5, -S * .12); g.closePath();
    let gr = g.createLinearGradient(0, -S * .12, 0, S * .24); gr.addColorStop(0, '#b07642'); gr.addColorStop(1, '#6e4220');
    g.fillStyle = gr; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#3d230d'; g.stroke();
    g.fillStyle = s.color; g.fillRect(-S * .47, -S * .06, S * .98, S * .07);
    g.fillStyle = 'rgba(255,255,255,.85)'; [-.25, 0, .25].forEach(k => { g.beginPath(); g.arc(S * k, S * .1, S * .035, 0, 7); g.fill(); });
    g.restore();
    // điểm
    const fs = this.track ? 17 : clamp(S * .34, 16, 32), lbl = won ? '🏆' : String(s.score);
    g.font = `800 ${fs}px ${FONT}`; const bw = Math.max(g.measureText(lbl).width + fs * .8, fs * 1.6);
    const bx = x + S * .62 + bw / 2, by = y + bob - S * .42;
    if (!this.track || mine) {
      g.fillStyle = mine ? '#ff4d6d' : '#fff'; this.rr(bx - bw / 2, by - fs * .8, bw, fs * 1.25, fs * .6); g.fill();
      g.lineWidth = 2; g.strokeStyle = s.color; g.stroke();
      g.fillStyle = mine ? '#fff' : '#2b1a10'; g.textAlign = 'center'; g.fillText(lbl, bx, by + fs * .28);
    }
    if (s.id === this.leader && !this.track) this.pic('crown', x + S * .16, y + bob - S * .6, S * .3, { rot: Math.sin(t * 2.5) * .08 }) || this.emoji('👑', x - S * .03, y + bob - S * 1.08, S * .3);
    g.globalAlpha = 1;
  }
  storm(p, f) {
    const g = this.g, k = f.t / f.dur, a = k < .15 ? k / .15 : k > .8 ? (1 - k) / .2 : 1, cy = p.y - p.size * 1.25;
    g.globalAlpha = a;
    this.cloud(p.x - p.size * .55, cy, p.size * .26, '#4b5563');
    this.cloud(p.x - p.size * .35, cy - p.size * .1, p.size * .22, '#374151');
    g.strokeStyle = 'rgba(190,220,255,.9)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) { const rx = p.x - p.size * .6 + ((i * 37 + f.t * 400) % (p.size * 1.3)), ry = cy + p.size * .2 + ((i * 53 + f.t * 600) % (p.size * .9)); g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 4, ry + 10); g.stroke(); }
    if ((f.t > .25 && f.t < .45) || (f.t > .7 && f.t < .82)) {
      g.strokeStyle = '#fff59d'; g.lineWidth = 4; g.beginPath(); g.moveTo(p.x, cy + p.size * .15);
      g.lineTo(p.x - p.size * .12, p.y - p.size * .55); g.lineTo(p.x + p.size * .05, p.y - p.size * .5); g.lineTo(p.x - p.size * .08, p.y - p.size * .1); g.stroke();
    }
    g.globalAlpha = 1;
  }
  tentacles(p, f, front) {
    const g = this.g, k = f.t / f.dur, h = Math.sin(Math.min(1, k * 1.3) * Math.PI) * p.size * .9;
    g.strokeStyle = '#9b4dca'; g.lineCap = 'round';
    (front ? [-.35, .4] : [-.6, .05, .62]).forEach((dx, i) => {
      const bx = p.x + dx * p.size, by = p.y + p.size * .22, w = Math.sin(this.t * 6 + i) * p.size * .15;
      g.lineWidth = p.size * .11; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + w, by - h * .6, bx - w * .6, by - h); g.stroke();
      g.fillStyle = '#e7c6ff'; for (let j = 1; j < 4; j++) { g.beginPath(); g.arc(bx + w * .4 * (j / 4), by - h * j / 4.5, p.size * .022, 0, 7); g.fill(); }
    });
  }
  pic(n, x, y, h, o = {}) { // neo giữa-đáy
    const im = art(n); if (!im) return false; const g = this.g, w = im.naturalWidth * h / im.naturalHeight;
    g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.flip) g.scale(-1, 1); g.drawImage(im, -w / 2, -h, w, h); g.restore(); return true;
  }
  emoji(e, x, y, size) { // QA 20/12: emoji vẽ sẵn 1 lần (cỡ làm tròn 4px), mỗi khung chỉ drawImage – fillText emoji đổi cỡ liên tục (✨) làm máy chiếu tụt ~38 fps
    size = Math.max(6, size);
    const dpr = this.dpr || 1, s = Math.ceil(size / 4) * 4, k = e + '|' + s + '|' + dpr;
    let c = EMOC.get(k);
    if (!c) {
      const p = Math.ceil(s * 1.5); c = document.createElement('canvas'); c.width = c.height = Math.ceil(p * dpr);
      const q = c.getContext('2d'); q.scale(dpr, dpr); q.font = `${s}px ${EMOJI}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(e, p / 2, p / 2);
      if (EMOC.size > 300) EMOC.clear(); EMOC.set(k, c);
    }
    const g = this.g, d = size * 1.5; g.font = `${size}px ${EMOJI}`; g.textAlign = 'center'; g.drawImage(c, x - d / 2, y - d / 2, d, d);
  }
  rr(x, y, w, h, r) { const g = this.g; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
}
