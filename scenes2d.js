// 🐙 Boss / 💣 Bom / 🪢 Kéo co – cảnh 2D vẽ bằng canvas cho màn chiếu của cô (cùng kiểu race2d.js)
const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
const FONT = '"Baloo 2",system-ui,sans-serif';
const PAL = ['#ff4d6d', '#14b8a6', '#ff9f1c', '#5b6cff', '#c04cfd', '#2fbf4a', '#ff6b35', '#1e90ff', '#e84393', '#00a6a6', '#f4c20d', '#8e5cff'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = k => 1 - (1 - clamp(k, 0, 1)) ** 3;
const byJoin = list => [...list].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
const colorsOf = list => { const m = {}; byJoin(list).forEach((p, i) => { m[p.id] = PAL[i % PAL.length]; }); return m; };

// ---------- khung chung: vòng lặp, hạt, chữ bay, rung, chớp ----------
class Scene {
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
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
      this.step(dt); this.stepFx(dt); this.frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  init() {}
  step() {}
  resize() {
    const w = this.cv.parentElement.clientWidth || 800, h = Math.round(clamp(innerHeight - (this.opt.reserve ?? 290), this.opt.minH ?? 340, this.opt.maxH ?? 620));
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
      g.font = `800 ${s}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = Math.max(4, s * 0.16); g.strokeStyle = x.stroke; g.strokeText(x.txt, x.x, y);
      g.fillStyle = x.c; g.fillText(x.txt, x.x, y);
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
  emoji(e, x, y, size) { const g = this.g; g.font = `${Math.max(6, size)}px ${EMOJI}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, x, y); g.textBaseline = 'alphabetic'; }
  rr(x, y, w, h, r) { const g = this.g; r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  label(x, y, txt, o = {}) {
    const g = this.g, fs = o.size || 16; g.font = `800 ${fs}px ${FONT}`;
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

// =================== 🐙 BOSS: đáy biển, các em bắn quả cầu năng lượng vào boss ===================
export class BossFight extends Scene {
  init() {
    this.boss = null; this.dying = null; this.next = null; this.banner = null; this.victory = false;
    this.prev = null; this.shots = []; this.hpT = 0; this.hpShow = 0; this.hpLag = 0; this.max = 1; this.lagWait = 0;
    this.hop = new Map(); this.list = []; this.cols = {}; this.fwT = 0;
    this.bubbles = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(2, 7), v: rnd(0.03, 0.09), w: rnd(0, 6) }));
    this.weeds = Array.from({ length: 11 }, (_, i) => ({ x: (i + 0.5) / 11 + rnd(-0.03, 0.03), h: rnd(0.14, 0.3), c: i % 2 ? '#1f9d6b' : '#13805a', p: rnd(0, 6) }));
    this.fish = Array.from({ length: 4 }, (_, i) => ({ x: Math.random(), y: rnd(0.2, 0.6), v: rnd(0.02, 0.05) * (i % 2 ? 1 : -1), e: ['🐠', '🐟', '🐡', '🐠'][i] }));
  }
  geo() {
    const W = this.w, H = this.h, floor = H * 0.84;
    return { W, H, floor, bx: W / 2, by: H * 0.47, bs: Math.min(H * 0.44, W * 0.3), hy: floor + Math.min(H * 0.07, 34) * 0.1, hr: clamp(H * 0.055, 18, 32) };
  }
  heroPos(i, n) { const G = this.geo(), m = G.W * 0.07; return { x: n === 1 ? G.W * 0.2 : m + ((G.W - 2 * m) * i) / Math.max(1, n - 1), y: G.floor + 4 }; }
  // info = bossInfo(game, list) + { e, name }
  update(info, list) {
    if (!info) return;
    this.list = byJoin(list); this.cols = colorsOf(list); this.max = info.max;
    const pending = this.shots.reduce((s, x) => s + x.d, 0);
    if (!this.boss && !this.dying && !this.next) {
      this.boss = { e: info.e, name: info.name, lvl: info.lvl, enter: info.done ? 1 : 0, hit: 0, laugh: 0 };
      this.n = info.n; this.victory = info.done;
      if (!info.done) this.banner = { t: 0, a: `BOSS ${info.lvl + 1}/${info.n}`, b: info.name };
      this.hpShow = this.hpLag = info.hp;
    } else if (this.boss && info.lvl !== this.boss.lvl) {
      // boss gục: nổ tung, rồi boss mới trồi lên
      const G = this.geo();
      this.dying = { ...this.boss, t: 0 }; this.boss = null; this.shots = [];
      this.flash = 0.9; this.shake(22, 0.9);
      this.burst(G.bx, G.by, 140, { v0: 120, v1: 520, g: 160, l0: 0.7, l1: 1.5, r0: 3, r1: 8, c: ['#fff6a8', '#ffb347', '#ff6b35', '#ffffff'], drag: 0.8 });
      this.burst(G.bx, G.by, 30, { v0: 40, v1: 140, g: -30, l0: 1.2, l1: 2, r0: 14, r1: 26, c: 'rgba(200,220,255,.7)', kind: 'smoke', grow: 1.5, drag: 1 });
      this.ring(G.bx, G.by, G.bs * 1.4, '#fff', 0.7, 14);
      this.say(G.bx, G.by - G.bs * 0.2, 'DEFEATED!', '#ffd36b', clamp(G.W * 0.07, 44, 84), { life: 1.8, rise: 30, stroke: '#7a2e00' });
      this.sfx('jackpot');
      if (info.done) this.next = { done: true, at: 1.4 };
      else this.next = { info, at: 1.6 };
      this.hpShow = 0; this.hpLag = 0;
    }
    if (this.next && !this.next.done) this.next.info = info;
    this.hpT = info.hp;
    // ai vừa trả lời đúng → bắn; ai vừa sai → boss hồi máu
    const G = this.geo();
    if (this.prev && this.boss) {
      list.forEach(p => {
        const [s0, w0] = this.prev[p.id] || [p.score, p.wrong];
        const ds = p.score - s0, dw = p.wrong - w0;
        if (ds > 0) this.fire(p, ds);
        if (dw > 0) {
          this.boss.laugh = 1;
          this.burst(G.bx, G.by + G.bs * 0.2, 26, { ang: -Math.PI / 2, spread: 1.1, v0: 60, v1: 180, g: -40, l0: 0.8, l1: 1.3, r0: 3, r1: 6, c: ['#86efac', '#4ade80', '#bbf7d0'], kind: 'star', jx: G.bs * 0.35 });
          this.say(G.bx + rnd(-G.bs * 0.4, G.bs * 0.4), G.by - G.bs * 0.35, `+${dw * 5} 💚`, '#86efac', 34, { stroke: '#14532d' });
        }
      });
    }
    this.prev = Object.fromEntries(list.map(p => [p.id, [p.score, p.wrong]]));
    if (!this.shots.length) this.hpShow = this.boss ? info.hp : this.hpShow;
    else this.hpShow = Math.min(this.max, info.hp + pending);
  }
  fire(p, d) {
    const G = this.geo(), i = this.list.findIndex(x => x.id === p.id), hp = this.heroPos(Math.max(0, i), this.list.length);
    const crit = d > 10;
    this.hop.set(p.id, 1);
    this.shots.push({ x0: hp.x, y0: hp.y - G.hr * 1.2, x1: G.bx + rnd(-G.bs * 0.25, G.bs * 0.25), y1: G.by + rnd(-G.bs * 0.2, G.bs * 0.15), t: 0, dur: crit ? 0.6 : 0.5, d, crit, c: crit ? '#ffd36b' : this.cols[p.id] || '#fff', arc: rnd(0.25, 0.45) });
  }
  step(dt) {
    const G = this.geo();
    this.bubbles.forEach(b => { b.y -= b.v * dt; if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); } });
    this.fish.forEach(f => { f.x += f.v * dt; if (f.x > 1.1) f.x = -0.1; if (f.x < -0.1) f.x = 1.1; });
    this.hop.forEach((v, k) => { v -= dt * 3; v > 0 ? this.hop.set(k, v) : this.hop.delete(k); });
    if (this.boss) {
      const b = this.boss;
      b.enter = Math.min(1, b.enter + dt / 0.9); b.hit = Math.max(0, b.hit - dt * 4); b.laugh = Math.max(0, b.laugh - dt * 1.5);
    }
    if (this.dying) { this.dying.t += dt; if (this.dying.t > 1.3) this.dying = null; }
    if (this.next) {
      this.next.at -= dt;
      if (this.next.at <= 0) {
        const nx = this.next; this.next = null;
        if (nx.done) { this.victory = true; this.fwT = 0; this.confetti(['#ffd36b', '#ff4d6d', '#14b8a6', '#5b6cff', '#fff']); this.say(G.W / 2, G.H * 0.42, 'VICTORY!', '#ffd36b', clamp(G.W * 0.09, 56, 110), { life: 3, rise: 10, stroke: '#7a2e00' }); }
        else {
          const i = nx.info;
          this.boss = { e: i.e, name: i.name, lvl: i.lvl, enter: 0, hit: 0, laugh: 0 };
          this.banner = { t: 0, a: `BOSS ${i.lvl + 1}/${i.n}`, b: i.name };
          this.hpShow = this.hpLag = i.hp; this.max = i.max; this.prev = null;
          this.shake(10, 0.8); this.sfx('start');
        }
      }
    }
    if (this.victory) { this.fwT -= dt; if (this.fwT <= 0) { this.fwT = 1.1; this.fireworks(['#ffd36b', '#ff4d6d', '#14b8a6', '#c04cfd', '#fff'], 3, 0.12, 0.45); } }
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 2.2) this.banner = null; }
    // quả cầu bay
    this.shots = this.shots.filter(s => {
      s.t += dt;
      const k = Math.min(1, s.t / s.dur), x = lerp(s.x0, s.x1, k), y = lerp(s.y0, s.y1, k) - Math.sin(k * Math.PI) * G.H * s.arc;
      s.x = x; s.y = y;
      if (Math.random() < dt * 70) this.parts.push({ x, y, vx: rnd(-20, 20), vy: rnd(-20, 20), g: 0, life: 0.35, age: 0, r: s.crit ? 6 : 4, c: s.c, kind: '', spin: 0, grow: -0.6 });
      if (k < 1) return true;
      this.impact(s); return false;
    });
    if (!this.shots.length && this.boss) this.hpShow = this.hpT;
    // thanh máu trễ (trắng) chạy theo sau
    if (this.hpLag > this.hpShow) { this.lagWait -= dt; if (this.lagWait <= 0) this.hpLag = Math.max(this.hpShow, this.hpLag - this.max * dt * 0.6); }
    else { this.hpLag = this.hpShow; this.lagWait = 0.35; }
  }
  impact(s) {
    const G = this.geo();
    if (this.boss) this.boss.hit = 1;
    this.burst(s.x, s.y, s.crit ? 46 : 24, { v0: 80, v1: s.crit ? 420 : 280, g: 200, l0: 0.35, l1: 0.8, r0: 2, r1: s.crit ? 7 : 5, c: [s.c, '#ffffff', '#fff3b0'], kind: 'streak', drag: 1.5 });
    this.burst(s.x, s.y, s.crit ? 10 : 5, { v0: 40, v1: 140, g: 0, l0: 0.5, l1: 0.8, r0: 5, r1: 9, c: '#fff', kind: 'star', drag: 2 });
    this.ring(s.x, s.y, s.crit ? 110 : 60, s.crit ? '#ffd36b' : '#fff', 0.45, s.crit ? 12 : 7);
    this.shake(s.crit ? 16 : 7, s.crit ? 0.45 : 0.25);
    if (s.crit) { this.flash = 0.35; this.flashC = '255,230,120'; }
    this.say(s.x, s.y - 20, s.crit ? `CRIT −${s.d}` : `−${s.d}`, s.crit ? '#ffd36b' : '#fff', s.crit ? clamp(G.W * 0.05, 40, 64) : clamp(G.W * 0.035, 28, 44), { stroke: s.crit ? '#9a3412' : '#b91c1c', star: s.crit ? 'rgba(255,90,40,.85)' : null });
    this.sfx(s.crit ? 'magic' : 'hit');
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, floor } = G, t = this.t;
    // nước biển + tia nắng
    let gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#1a78b8'); gr.addColorStop(0.5, '#0c4479'); gr.addColorStop(1, '#061f3d');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) {
      const x = W * (0.12 + 0.19 * i) + Math.sin(t * 0.3 + i) * W * 0.03, a = 0.05 + 0.035 * Math.sin(t * 0.7 + i * 2);
      g.fillStyle = `rgba(190,235,255,${a})`; g.beginPath(); g.moveTo(x - 24, 0); g.lineTo(x + 46, 0); g.lineTo(x + 190, floor); g.lineTo(x - 70, floor); g.fill();
    }
    // đá xa
    g.fillStyle = '#0a2f55'; g.beginPath(); g.moveTo(0, floor);
    for (let x = 0; x <= W; x += W / 12) g.lineTo(x, floor - H * (0.12 + 0.1 * Math.abs(Math.sin(x * 0.013 + 1.3))));
    g.lineTo(W, floor); g.fill();
    this.fish.forEach(f => { g.save(); g.globalAlpha = 0.5; g.translate(f.x * W, f.y * H + Math.sin(t * 2 + f.x * 9) * 6); if (f.v > 0) g.scale(-1, 1); this.emoji(f.e, 0, 0, clamp(H * 0.05, 18, 30)); g.restore(); });
    // cát + rong
    gr = g.createLinearGradient(0, floor - 10, 0, H); gr.addColorStop(0, '#e6c88a'); gr.addColorStop(1, '#b98f4f');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) g.lineTo(x, floor + Math.sin(x * 0.02) * 6);
    g.lineTo(W, H); g.fill();
    g.lineCap = 'round';
    this.weeds.forEach(w => {
      const x = w.x * W, h = w.h * H, sw = Math.sin(t * 1.4 + w.p) * h * 0.18;
      g.strokeStyle = w.c; g.lineWidth = clamp(W * 0.008, 5, 10);
      g.beginPath(); g.moveTo(x, floor + 6); g.quadraticCurveTo(x - sw, floor - h * 0.5, x + sw, floor - h); g.stroke();
    });
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5;
    this.bubbles.forEach(b => { g.beginPath(); g.arc(b.x * W + Math.sin(t * 2 + b.w) * 6, b.y * H, b.r, 0, 7); g.stroke(); });
    // boss
    const B = this.boss || this.dying;
    if (B) {
      const dy = this.dying && !this.boss ? this.dying : null;
      const e = easeOut(B.enter ?? 1), idle = Math.sin(t * 2) * G.bs * 0.03, breathe = 1 + Math.sin(t * 2.6) * 0.03;
      let x = G.bx, y = G.by + idle + (1 - e) * H * 0.6, sz = G.bs * (0.4 + 0.6 * e), rot = Math.sin(t * 1.3) * 0.04, alpha = 1;
      if (B.hit > 0) { x += rnd(-1, 1) * G.bs * 0.05 * B.hit; rot += rnd(-0.08, 0.08) * B.hit; }
      if (B.laugh > 0) { sz *= 1 + Math.sin(B.laugh * Math.PI) * 0.08; rot += Math.sin(t * 30) * 0.05 * B.laugh; }
      if (dy) { const k = dy.t / 1.3; rot = k * 5; sz *= 1 + k * 0.6; alpha = 1 - k; }
      // bóng + hào quang
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(G.bx, floor + 6, G.bs * 0.45 * e, G.bs * 0.08, 0, 0, 7); g.fill();
      gr = g.createRadialGradient(x, y, sz * 0.2, x, y, sz * 0.9);
      gr.addColorStop(0, `rgba(255,80,120,${0.28 * alpha})`); gr.addColorStop(1, 'rgba(255,80,120,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, sz * 0.9, 0, 7); g.fill();
      this.drawSprite(B.e, x, y, sz, { rot, sx: breathe, sy: 2 - breathe, alpha, tint: '#ffffff', tintA: B.hit * 0.85 + (dy ? 0.6 : 0) });
      if (B.laugh > 0.3) this.emoji('😆', x + sz * 0.42, y - sz * 0.42, sz * 0.22);
    }
    if (this.victory && !this.dying) {
      const bob = Math.sin(t * 3) * 8;
      gr = g.createRadialGradient(G.bx, G.by, 10, G.bx, G.by, G.bs);
      gr.addColorStop(0, 'rgba(255,230,120,.55)'); gr.addColorStop(1, 'rgba(255,230,120,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(G.bx, G.by, G.bs, 0, 7); g.fill();
      this.drawSprite('🏆', G.bx, G.by + bob, G.bs * 0.75, { rot: Math.sin(t * 2) * 0.06 });
    }
    // các em
    const n = this.list.length;
    this.list.forEach((p, i) => {
      const pos = this.heroPos(i, n), hop = this.hop.get(p.id) || 0, y = pos.y - G.hr * 1.1 - Math.sin(hop * Math.PI) * G.hr * 0.9;
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(pos.x, pos.y, G.hr * 1.3, G.hr * 0.35, 0, 0, 7); g.fill();
      this.avatar(pos.x, y, G.hr, p, this.cols[p.id]);
      this.label(pos.x, pos.y + G.hr * 0.55, `${p.name} ⚔️${p.score}`, { size: clamp(G.hr * 0.55, 11, 16), maxW: (W / Math.max(2, n)) * 0.95 });
    });
    // quả cầu
    this.shots.forEach(s => {
      const r = s.crit ? 15 : 10;
      gr = g.createRadialGradient(s.x, s.y, 1, s.x, s.y, r * 2.4);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, s.c); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(s.x, s.y, r * 2.4, 0, 7); g.fill();
      if (s.crit) this.emoji('⚡', s.x, s.y, r * 1.6);
    });
    this.hpBar(G);
  }
  hpBar(G) {
    const g = this.g, { W } = G, bh = clamp(G.H * 0.06, 24, 36), x = W * 0.17, w = W * 0.66, y = clamp(G.H * 0.08, 30, 48);
    const name = this.victory ? '🏆 All bosses defeated!' : this.boss ? `${this.boss.e} ${this.boss.name} · ${this.boss.lvl + 1}/${this.n}` : '…';
    g.font = `800 ${clamp(bh * 0.72, 17, 26)}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(name, W / 2, y - 8); g.fillStyle = '#ffe28a'; g.fillText(name, W / 2, y - 8);
    const hp = this.victory ? 0 : this.hpShow, k = clamp(hp / (this.max || 1), 0, 1), kl = clamp(this.hpLag / (this.max || 1), 0, 1);
    g.fillStyle = '#2b1638'; this.rr(x, y, w, bh, bh / 2); g.fill();
    g.save(); this.rr(x, y, w, bh, bh / 2); g.clip();
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w * kl, bh);
    const gr = g.createLinearGradient(0, y, 0, y + bh);
    const [c1, c2] = k > 0.5 ? ['#4ade80', '#16a34a'] : k > 0.25 ? ['#fde047', '#eab308'] : ['#f87171', '#dc2626'];
    gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillRect(x, y, w * k, bh);
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x, y + 3, w * k, bh * 0.25);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 1; i < 10; i++) g.fillRect(x + (w * i) / 10 - 1, y, 2, bh);
    g.restore();
    g.lineWidth = 4; g.strokeStyle = '#fff'; this.rr(x, y, w, bh, bh / 2); g.stroke();
    g.font = `800 ${bh * 0.62}px ${FONT}`; g.textBaseline = 'middle';
    const txt = `${Math.max(0, Math.round(hp))} / ${this.max}`;
    g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(txt, W / 2, y + bh / 2 + 1); g.fillStyle = '#fff'; g.fillText(txt, W / 2, y + bh / 2 + 1);
    g.textBaseline = 'alphabetic';
    this.emoji('❤️', x - bh * 0.1, y + bh / 2, bh * 1.1);
  }
  over() {
    const b = this.banner; if (!b) return;
    const g = this.g, W = this.w, H = this.h, k = b.t / 2.2, a = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
    const y = H * 0.5, bh = clamp(H * 0.22, 90, 150), slide = (1 - easeOut(Math.min(1, b.t / 0.35))) * W;
    g.globalAlpha = a * 0.85; g.fillStyle = '#1a0b2e'; g.fillRect(0, y - bh / 2, W, bh);
    g.globalAlpha = a;
    g.fillStyle = '#e0364f';
    for (let x = -60 + ((b.t * 160) % 60); x < W + 60; x += 60) { g.beginPath(); g.moveTo(x, y - bh / 2); g.lineTo(x + 30, y - bh / 2); g.lineTo(x + 18, y - bh / 2 + 10); g.lineTo(x - 12, y - bh / 2 + 10); g.fill(); g.beginPath(); g.moveTo(x, y + bh / 2); g.lineTo(x + 30, y + bh / 2); g.lineTo(x + 18, y + bh / 2 - 10); g.lineTo(x - 12, y + bh / 2 - 10); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = `800 ${bh * 0.42}px ${FONT}`; g.lineWidth = 8; g.strokeStyle = '#7a1020'; g.strokeText('⚠ ' + b.a, W / 2 + slide, y - bh * 0.13); g.fillStyle = '#ffd36b'; g.fillText('⚠ ' + b.a, W / 2 + slide, y - bh * 0.13);
    g.font = `800 ${bh * 0.24}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(b.b, W / 2 - slide, y + bh * 0.25);
    g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
  }
}

// =================== 💣 BOM: tiệc đêm, các em ngồi vòng tròn, bom bay qua lại ===================
export class BombParty extends Scene {
  init() {
    this.list = []; this.cols = {}; this.B = null; this.key = ''; this.prev = null;
    this.bomb = { x: 0, y: 0, fx: 0, fy: 0, k: 1, from: null, rot: 0, drop: 0 };
    this.soot = new Map(); this.hold = new Map();
    this.stars = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random() * 0.4, p: rnd(0, 6) }));
  }
  geo() { const W = this.w, H = this.h; return { W, H, cx: W / 2, cy: H * 0.6, rx: Math.min(W * 0.38, H * 0.95), ry: H * 0.27, ar: clamp(H * 0.065, 22, 40) }; }
  seat(i, n) { const G = this.geo(), a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, n); return { x: G.cx + Math.cos(a) * G.rx, y: G.cy + Math.sin(a) * G.ry }; }
  holderSpot() {
    const G = this.geo(), i = this.list.findIndex(p => p.id === this.B?.holder);
    if (i < 0) return { x: G.cx, y: G.cy };
    const s = this.seat(i, this.list.length);
    return { x: lerp(s.x, G.cx, 0.36), y: lerp(s.y, G.cy, 0.36) };
  }
  update(list, B) {
    this.list = byJoin(list); this.cols = colorsOf(list); this.B = B || null;
    const G = this.geo();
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
      else { b.fx = b.x; b.fy = b.y; b.drop = 0; this.sfx('swap'); }
      b.k = 0;
    } else if (B?.state === 'boom' && prev) this.explode(B.victim);
  }
  explode(victim) {
    const b = this.bomb, x = b.x, y = b.y;
    this.flash = 1; this.flashC = '255,240,200'; this.shake(26, 0.9);
    this.ring(x, y, this.h * 0.7, '#fff', 0.6, 18); this.ring(x, y, this.h * 0.45, '#ffb347', 0.8, 10);
    this.burst(x, y, 120, { v0: 160, v1: 620, g: 260, l0: 0.5, l1: 1.2, r0: 3, r1: 9, c: ['#fff6a8', '#ffb347', '#ff6b35', '#e0364f'], drag: 1.2 });
    this.burst(x, y, 40, { v0: 200, v1: 520, g: 600, l0: 0.8, l1: 1.4, r0: 3, r1: 6, c: ['#2b2b2b', '#4b4b4b'], kind: 'conf' });
    this.burst(x, y, 34, { v0: 30, v1: 160, g: -40, l0: 1.4, l1: 2.4, r0: 16, r1: 30, c: ['rgba(90,90,100,.8)', 'rgba(140,140,150,.7)'], kind: 'smoke', grow: 1.6, drag: 1.2 });
    this.say(this.w / 2, this.h * 0.62, 'BOOM!', '#ffe14d', clamp(this.w * 0.09, 64, 120), { life: 1.6, rise: 20, stroke: '#b91c1c', star: '#ff6b35' });
    if (victim) { this.soot.set(victim, 4.5); const i = this.list.findIndex(p => p.id === victim); if (i >= 0) { const s = this.seat(i, this.list.length); this.say(s.x, s.y - 50, '−50', '#ff4d6d', 44, { life: 2, stroke: '#fff' }); } }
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
    if (b.k >= 1) b.rot *= 0.9;
    const left = this.B.explodeAt - this.now(), hot = left < 5000;
    const fx = b.x + this.br() * 0.75, fy = b.y - this.br() * 1.25;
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
    const behind = order.filter(o => o.s.y < this.bomb.y), front = order.filter(o => o.s.y >= this.bomb.y);
    behind.forEach(o => this.seatDraw(o, G));
    this.bombDraw(G);
    front.forEach(o => this.seatDraw(o, G));
  }
  seatDraw({ p, s }, G) {
    const g = this.g, t = this.t, holding = this.B?.state === 'live' && this.B.holder === p.id, soot = this.soot.get(p.id) || 0;
    const r = G.ar * (holding ? 1.12 : 1);
    g.fillStyle = this.cols[p.id]; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(s.x, s.y + r * 0.95, r * 1.35, r * 0.45, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    const jx = holding ? Math.sin(t * 40) * 2.5 : 0;
    this.avatar(s.x + jx, s.y, r, p, holding ? '#ff4d6d' : this.cols[p.id], { tint: '#1f1f1f', tintA: soot > 0 ? Math.min(0.7, soot / 2) : 0 });
    if (holding) { this.emoji('💦', s.x + r * 0.95, s.y - r * 0.8 + Math.sin(t * 8) * 3, r * 0.55); }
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

// =================== 🪢 KÉO CO: sân cỏ, 2 đội nghiêng người kéo dây ===================
export class TugWar extends Scene {
  init() {
    this.list = []; this.T = null; this.pos = 0; this.posT = 0; this.prevS = null; this.pull = [0, 0]; this.won = null; this.wonT = 0;
    this.teams = [{ c: '#e0364f', d: '#9f1239', n: 'Red team', e: '🔴' }, { c: '#3563e9', d: '#1e3a8a', n: 'Blue team', e: '🔵' }];
    this.clouds = Array.from({ length: 5 }, () => ({ x: Math.random(), y: rnd(0.05, 0.25), s: rnd(0.7, 1.3), v: rnd(0.005, 0.012) }));
  }
  geo() { const W = this.w, H = this.h, body = clamp(H * 0.17, 48, 104), ropeY = H * 0.55; return { W, H, hor: H * 0.34, ropeY, Z: W * 0.17, feet: ropeY + body * 1.05, body, hr: clamp(H * 0.075, 22, 46) }; }
  update(list, T, result) {
    this.list = byJoin(list); this.T = T; this.posT = T.pos;
    const G = this.geo();
    if (this.prevS) [0, 1].forEach(k => {
      const d = T.s[k] - this.prevS[k];
      if (d > 0) {
        this.pull[k] = 1; this.sfx('hit');
        const x = G.W / 2 + this.off() + (k ? 1 : -1) * G.W * 0.16;
        this.say(x, G.ropeY - G.body * 1.6, `+${d}`, '#fff', 34, { stroke: this.teams[k].d });
        this.burst(x + (k ? 1 : -1) * 30, G.feet, 12, { ang: k ? -0.4 : Math.PI + 0.4, spread: 0.6, v0: 40, v1: 120, g: -10, l0: 0.6, l1: 1, r0: 6, r1: 11, c: 'rgba(190,160,110,.7)', kind: 'smoke', grow: 1.2, drag: 2, jx: G.W * 0.08 });
      }
    });
    this.prevS = [...T.s];
    const w = result && (result.team === 0 || result.team === 1) ? result.team : null;
    if (w !== null && this.won === null) {
      this.won = w; this.wonT = 0;
      this.confetti([this.teams[w].c, '#fff', '#ffd36b'], 150); this.fireworks([this.teams[w].c, '#ffd36b', '#fff'], 5);
      this.burst(G.W / 2, G.ropeY + G.H * 0.12, 60, { ang: -Math.PI / 2, spread: 1.2, v0: 120, v1: 360, g: 700, l0: 0.7, l1: 1.2, r0: 4, r1: 9, c: ['#6b4423', '#7a5230', '#5a3a1c'] });
      this.say(G.W / 2, G.H * 0.3, `${this.teams[w].n} wins!`, '#fff', clamp(G.W * 0.07, 44, 90), { life: 3.5, rise: 10, stroke: this.teams[w].d });
    }
  }
  off() { return -this.pos * this.geo().Z; }
  step(dt) {
    this.pos += (this.posT - this.pos) * Math.min(1, dt * 3);
    this.pull = this.pull.map(v => Math.max(0, v - dt * 2.2));
    this.clouds.forEach(c => { c.x += c.v * dt; if (c.x > 1.2) c.x = -0.2; });
    if (this.won !== null) this.wonT += dt;
  }
  draw() {
    const g = this.g, G = this.geo(), { W, H, hor, ropeY, Z } = G, t = this.t, off = this.off();
    // trời + mây + đồi
    let gr = g.createLinearGradient(0, 0, 0, hor); gr.addColorStop(0, '#6ec3ff'); gr.addColorStop(1, '#d9f2ff');
    g.fillStyle = gr; g.fillRect(0, 0, W, hor);
    g.fillStyle = '#ffe066'; g.beginPath(); g.arc(W * 0.85, hor * 0.32, hor * 0.17, 0, 7); g.fill();
    this.clouds.forEach(c => { const x = c.x * W, y = c.y * H, r = hor * 0.09 * c.s; g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r, y - r * 0.4, r * 1.2, 0, 7); g.arc(x + r * 2.2, y, r * 0.9, 0, 7); g.fill(); });
    [['#8fd17a', 0.55, 0.008], ['#6fbf5c', 0.25, 0.012]].forEach(([c, a, f]) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, hor); for (let x = 0; x <= W; x += 16) g.lineTo(x, hor - H * 0.06 * a - Math.sin(x * f + a * 9) * H * 0.04); g.lineTo(W, hor); g.fill(); });
    // sân cỏ sọc
    gr = g.createLinearGradient(0, hor, 0, H); gr.addColorStop(0, '#6cc04f'); gr.addColorStop(1, '#3f8f2f');
    g.fillStyle = gr; g.fillRect(0, hor, W, H - hor);
    for (let i = 0; i < 12; i++) if (i % 2) { g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect((W * i) / 12, hor, W / 12, H - hor); }
    // vùng thắng 2 bên
    g.fillStyle = 'rgba(224,54,79,.18)'; g.fillRect(0, hor, W / 2 - Z, H - hor);
    g.fillStyle = 'rgba(53,99,233,.18)'; g.fillRect(W / 2 + Z, hor, W / 2 - Z, H - hor);
    g.setLineDash([14, 10]); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.9)';
    [W / 2 - Z, W / 2 + Z].forEach(x => { g.beginPath(); g.moveTo(x, hor + 6); g.lineTo(x, H); g.stroke(); });
    g.setLineDash([]);
    // vũng bùn giữa
    const my = G.feet - H * 0.03;
    g.fillStyle = '#6b4423'; g.beginPath(); g.ellipse(W / 2, my, W * 0.07, H * 0.09, 0, 0, 7); g.fill();
    g.fillStyle = '#7a5230'; g.beginPath(); g.ellipse(W / 2 - 6, my - 4, W * 0.05, H * 0.06, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(W / 2 + Math.sin(t + i * 2) * W * 0.03, my + (i - 1) * H * 0.03, 6, 3, 0, 0, 7); g.fill(); }
    // dây thừng (đi theo cờ)
    const sag = Math.sin(t * 9) * (this.pull[0] + this.pull[1]) * 3;
    g.lineCap = 'round'; g.strokeStyle = '#8a6232'; g.lineWidth = 11;
    g.beginPath(); g.moveTo(-20, ropeY); g.quadraticCurveTo(W / 2 + off, ropeY + 6 + sag, W + 20, ropeY); g.stroke();
    g.strokeStyle = '#d9b26f'; g.lineWidth = 7; g.setLineDash([9, 7]); g.lineDashOffset = -off;
    g.beginPath(); g.moveTo(-20, ropeY); g.quadraticCurveTo(W / 2 + off, ropeY + 6 + sag, W + 20, ropeY); g.stroke();
    g.setLineDash([]);
    // cờ giữa dây
    const fx = W / 2 + off, fy = ropeY + 3;
    g.strokeStyle = '#5b3a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy + H * 0.09); g.stroke();
    g.fillStyle = '#ff2d55'; g.beginPath(); g.moveTo(fx, fy + 4);
    for (let k = 0; k <= 8; k++) g.lineTo(fx + k * 5, fy + 4 + Math.sin(t * 7 + k * 0.8) * 3);
    g.lineTo(fx + 40, fy + 30 + Math.sin(t * 7 + 7) * 3); g.lineTo(fx, fy + 28); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(fx, fy, 6, 0, 7); g.fill();
    // 2 đội
    [0, 1].forEach(k => {
      const mem = this.list.filter(p => p.team === k), sp = clamp(G.body * 0.95, 44, 110);
      mem.forEach((p, i) => this.person(p, k, W / 2 + off + (k ? 1 : -1) * (W * 0.05 + G.body * 0.75 + i * sp), G, i));
    });
    // bảng điểm 2 đội
    const T = this.T || { s: [0, 0], n: [0, 0] };
    [0, 1].forEach(k => {
      const tm = this.teams[k], bw = clamp(W * 0.2, 150, 260), bh = clamp(H * 0.1, 40, 60), x = k ? W - bw - 16 : 16, y = 14;
      g.fillStyle = tm.d; this.rr(x, y + 5, bw, bh, 16); g.fill();
      g.fillStyle = tm.c; this.rr(x, y, bw, bh, 16); g.fill();
      g.fillStyle = '#fff'; g.font = `800 ${bh * 0.36}px ${FONT}`; g.textAlign = k ? 'right' : 'left'; g.textBaseline = 'middle';
      g.fillText(`${tm.e} ${tm.n}`, k ? x + bw - 14 : x + 14, y + bh / 2);
      g.font = `800 ${bh * 0.6}px ${FONT}`; g.textAlign = k ? 'left' : 'right';
      g.fillText(String(T.s[k]), k ? x + 14 : x + bw - 14, y + bh / 2 + 2);
      g.textBaseline = 'alphabetic';
    });
    g.font = `800 ${clamp(H * 0.06, 22, 36)}px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#7a2e00'; g.strokeText('VS', W / 2, clamp(H * 0.1, 40, 60)); g.fillStyle = '#ffd36b'; g.fillText('VS', W / 2, clamp(H * 0.1, 40, 60));
  }
  person(p, k, x, G, i) {
    const g = this.g, t = this.t, tm = this.teams[k], dir = k ? 1 : -1;
    const win = this.won === k, lose = this.won === 1 - k;
    let lean = dir * (0.42 + 0.18 * this.pull[k] + Math.sin(t * 6 + i) * 0.03), jump = 0, fall = 0;
    if (win) { jump = Math.abs(Math.sin(this.wonT * 7 + i)) * G.body * 0.5; lean = dir * 0.1; }
    if (lose) { fall = Math.min(1, this.wonT * 2); lean = lerp(lean, -dir * 1.3, fall); }
    const fy = G.feet - jump, hipX = x + Math.sin(lean) * G.body * 0.15, hipY = fy - G.body * 0.75;
    g.globalAlpha = p.online === false ? 0.45 : 1;
    // bóng
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x, G.feet + 4, G.body * 0.4, G.body * 0.1, 0, 0, 7); g.fill();
    // chân
    g.strokeStyle = '#2b2b3a'; g.lineWidth = G.body * 0.13; g.lineCap = 'round';
    const step = Math.sin(t * 10 + i) * G.body * 0.06 * this.pull[k];
    [[-1, step], [1, -step]].forEach(([s, st]) => { g.beginPath(); g.moveTo(hipX, hipY); g.lineTo(x + s * G.body * 0.2 - dir * G.body * 0.1 + st, fy); g.stroke(); });
    // thân (nghiêng về sau)
    const len = G.body * 0.75, sx = hipX + Math.sin(lean) * len, sy = hipY - Math.cos(lean) * len;
    g.strokeStyle = tm.c; g.lineWidth = G.body * 0.34;
    g.beginPath(); g.moveTo(hipX, hipY); g.lineTo(sx, sy); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = G.body * 0.06;
    g.beginPath(); g.moveTo(lerp(hipX, sx, 0.35), lerp(hipY, sy, 0.35)); g.lineTo(lerp(hipX, sx, 0.65), lerp(hipY, sy, 0.65)); g.stroke();
    // tay nắm dây
    if (!win) {
      const hx = x - dir * G.body * 0.35, hy = G.ropeY + 2;
      g.strokeStyle = '#f2c79b'; g.lineWidth = G.body * 0.1;
      g.beginPath(); g.moveTo(sx, sy + G.body * 0.08); g.lineTo(hx, hy); g.stroke();
      g.fillStyle = '#f2c79b'; g.beginPath(); g.arc(hx, hy, G.body * 0.08, 0, 7); g.fill();
    }
    // đầu = con vật của em
    const hx = sx + Math.sin(lean) * G.hr * 0.9, hy = sy - Math.cos(lean) * G.hr * 0.9;
    this.avatar(hx, hy, G.hr, p, tm.c, { tint: '#6b4423', tintA: lose ? fall * 0.55 : 0 });
    if (this.pull[k] > 0.5 && !win) this.emoji('💦', hx - dir * G.hr * 1.1, hy - G.hr * 0.5, G.hr * 0.6);
    this.label(x, G.feet + G.hr * 0.8, p.name, { size: clamp(G.hr * 0.5, 12, 19), maxW: clamp(G.body * 1.1, 56, 120), border: tm.c });
    g.globalAlpha = 1;
  }
}
