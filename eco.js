// eco.js – 2 chế độ "kiếm nguyên liệu rồi xây / bán" cho tiểu học (cô 18/12), chơi ~15 phút
// 🍦 shop: đúng = viên kem vào kho → khách tới gọi món (hình) → bấm đúng vị để giao → xu → nâng cấp tiệm
// 🛡️ defend: đúng = xu → mua hàng rào / tháp (đắt = mạnh) → cứ 2 phút 1 đợt quái, đợt sau mạnh hơn
const rint = n => Math.floor(Math.random() * n);

// ---------------- 🍦 ICE-CREAM SHOP ----------------
export const FLAV_NAME = ['Strawberry', 'Chocolate', 'Vanilla', 'Mint', 'Blueberry', 'Mango', 'Bubblegum', 'Rainbow', 'Cookies', 'Matcha'];
export const SHOP = {
  BASE: [0, 1, 2],       // vị có sẵn
  EXTRA: [7, 3, 5],      // vị mua thêm (rainbow, mint, mango) – bán đắt hơn
  PAY: 10, PAY_EXTRA: 10, TIP: 5, CUSTOMERS: 8,
  UP: {
    scoop: { name: 'Big scoop', img: 'up-scoop', e: '🥄', price: [40, 90, 160], txt: l => `${shopScoops({ scoop: l })} scoops per right answer` },
    flav: { name: 'New flavour', img: 'ic-s7', e: '🌈', price: [50, 110, 180], txt: l => l < 3 ? `New: ${FLAV_NAME[SHOP.EXTRA[l]]} (+10 🪙 a scoop)` : 'All flavours!' },
    chair: { name: 'Comfy chairs', img: 'up-chair', e: '🪑', price: [30, 70, 130], txt: l => `Customers wait ${Math.round(shopPatience({ chair: l }) / 1000)} s` },
    sign: { name: 'Big sign', img: 'up-sign', e: '🪧', price: [50, 110, 180], txt: () => 'More customers come' },
  },
};
export const shopScoops = up => 3 + 2 * (up?.scoop || 0);
export const shopPatience = up => 40000 + 12000 * (up?.chair || 0);
export const shopGap = up => 9000 - 1800 * (up?.sign || 0) + rint(3000);
export const shopMaxQ = up => 3 + ((up?.sign || 0) >= 2 ? 1 : 0);
export const shopFlavs = up => [...SHOP.BASE, ...SHOP.EXTRA.slice(0, up?.flav || 0)];
export function newCustomer(up, now, id) {
  const fl = shopFlavs(up), r = Math.random(), n = r < 0.4 ? 1 : r < 0.82 ? 2 : 3;
  const o = Array.from({ length: n }, () => fl[rint(fl.length)]);
  if (up?.flav && Math.random() < 0.55) o[0] = SHOP.EXTRA[rint(up.flav)]; // vị mới hay được gọi
  return { id, a: rint(SHOP.CUSTOMERS), o, d: [], t0: now, pat: shopPatience(up) };
}
export const orderPay = (o, tip) => o.reduce((s, f) => s + SHOP.PAY + (SHOP.EXTRA.includes(f) ? SHOP.PAY_EXTRA : 0), 0) + (tip ? SHOP.TIP : 0);
// các viên còn thiếu của 1 đơn (đã giao d)
export function stillNeed(c) { const left = [...c.o]; (c.d || []).forEach(f => { const i = left.indexOf(f); if (i >= 0) left.splice(i, 1); }); return left; }

// ---------------- 🛡️ MONSTER DEFENSE (v2 cô 18/12: bắn thấy được, nhà có máu, quái đông dần, đợt cuối có boss) ----------------
// Trận đánh = mô phỏng tất định (bước 0,05 s) chạy y hệt trên điện thoại và màn chiếu từ cùng 1 ảnh chụp 'pre'.
// Trục x: 0 = mép trái (nhà), 1 = mép phải (quái tới). Nhà ở 0.12, quái chạm x ≤ HOUSE_X là lọt vào nhà.
export const DEF = {
  WAVE_MS: typeof location !== 'undefined' && /[?&]fastwave/.test(location.search) ? 40000 : 120000, // ?fastwave = thử nhanh
  COIN: 10, HOUSE: 100, REPAIR: { c: 25, hp: 40 }, REBUILD: 50, MAX_WALLS: 4, MAX_TOWERS: 3, HOUSE_X: 0.22,
  WALLS: {
    wood: { name: 'Wood fence', img: 'df-wood', e: '🪵', c: 20, hp: 30 },
    stone: { name: 'Stone wall', img: 'df-stone', e: '🧱', c: 45, hp: 80 },
    iron: { name: 'Iron wall', img: 'df-iron', e: '🛡️', c: 90, hp: 200 },
  },
  TOWERS: {
    archer: { name: 'Archer tower', img: 'df-archer', e: '🏹', c: 40, dmg: 4, cd: 0.8, range: 0.6, fly: 0.35, shot: 'df-arrow', txt: '1 arrow · fast' },
    cannon: { name: 'Cannon tower', img: 'df-cannon', e: '💣', c: 80, dmg: 11, cd: 1.8, range: 0.55, fly: 0.6, splash: 0.07, shot: 'df-ball', txt: 'BOOM hits a group' },
    magic: { name: 'Magic tower', img: 'df-magic', e: '🔮', c: 150, dmg: 20, cd: 1.3, range: 0.75, fly: 0.3, shot: 'df-bolt', txt: 'very strong · long range' },
  },
  // sp = tốc độ (phần màn / giây), atk = sát thương / giây vào hàng rào, leak = máu nhà mất khi lọt vào, gold = xu khi diệt
  MON: {
    slime: { name: 'Slime', hp: 10, sp: 0.055, atk: 3, leak: 5, gold: 2, img: 'mo-slime', e: '🟢', sz: 0.2 },
    bat: { name: 'Bat', hp: 8, sp: 0.1, atk: 0, leak: 4, gold: 3, img: 'mo-bat', e: '🦇', sz: 0.17, fly: true },
    goblin: { name: 'Goblin', hp: 22, sp: 0.065, atk: 5, leak: 8, gold: 4, img: 'mo-goblin', e: '👺', sz: 0.22 },
    mole: { name: 'Mole', hp: 18, sp: 0.08, atk: 0, leak: 6, gold: 5, img: 'mo-mole', e: '🐀', sz: 0.2, dig: 0.4 }, // đào hầm: tháp không bắn được, rào không chặn, trồi lên ở x 0.4 (sau rào)
    ogre: { name: 'Ogre', hp: 75, sp: 0.04, atk: 12, leak: 15, gold: 10, img: 'mo-ogre', e: '👹', sz: 0.34 },
    boss: { name: 'Dragon King', hp: 800, sp: 0.028, atk: 25, leak: 30, gold: 60, img: 'mo-boss', e: '🐉', sz: 0.55, boss: true },
  },
};
export const wallX = i => 0.62 - i * 0.06;   // walls[0] = ngoài cùng
export const towerX = i => 0.27 + i * 0.065;
export const waveAt = (startedAt, k) => startedAt + k * DEF.WAVE_MS;
export const waveNo = (startedAt, now) => startedAt ? Math.max(0, Math.floor((now - startedAt) / DEF.WAVE_MS)) : 0; // số đợt đã tới
export const bossWave = durSec => Math.max(1, Math.floor((durSec * 1000 - 30000) / DEF.WAVE_MS)); // đợt cuối còn ≥30 s trước giờ hết
// quái đợt k: 5, 8, 11 … con + chuột chũi 1 + ⌊k/2⌋; goblin từ đợt 2, dơi từ đợt 2, ogre từ đợt 3; đợt boss thêm Vua Rồng đi sau cùng
export function waveList(k, boss) {
  const mole = 1 + Math.floor(k / 2), n = 5 + 3 * (k - 1), ogre = boss ? 1 : k >= 3 ? Math.floor((k - 1) / 2) : 0, bat = k >= 2 ? Math.floor(k * 0.75) + 1 : 0, gob = k >= 2 ? k : 0;
  const rest = Math.max(2, n - ogre - bat - gob), out = [];
  const bag = [...Array(rest).fill('slime'), ...Array(gob).fill('goblin'), ...Array(bat).fill('bat'), ...Array(ogre).fill('ogre'), ...Array(mole).fill('mole')];
  // xen kẽ: slime đi trước, ogre đi sau
  const order = { slime: 0, bat: 1, goblin: 1, mole: 1, ogre: 2 };
  bag.sort((a, b) => order[a] - order[b]).forEach((m, i) => out.push({ m, t: 0.5 + i * 0.7 }));
  for (let i = 1; i < out.length - 1; i += 3) if (out[i].m !== out[i + 1].m) [out[i].m, out[i + 1].m] = [out[i + 1].m, out[i].m];
  if (boss) out.push({ m: 'boss', t: out.length * 0.85 + 1.5 });
  return out;
}
export function waveInfo(k, boss) { const L = waveList(k, boss), c = {}; L.forEach(x => { c[x.m] = (c[x.m] || 0) + 1; }); return { n: L.length, c, hp: L.reduce((s, x) => s + DEF.MON[x.m].hp, 0) }; }

export const underground = m => { const d = DEF.MON[m.m]?.dig; return !!d && m.x > d; };
export class WaveSim {
  constructor(pre, k, boss) {
    this.k = k; this.t = 0; this.done = false; this.ev = []; this.shots = []; this.kills = 0; this.gold = 0; this.leaked = 0;
    this.house = pre?.house ?? DEF.HOUSE; this.house0 = this.house;
    this.walls = (pre?.walls || []).map((w, i) => ({ k: w.k, hp: w.hp, max: DEF.WALLS[w.k]?.hp || w.hp, x: wallX(i) })).filter(w => w.hp > 0);
    this.towers = (pre?.towers || []).map((t, i) => ({ k: t, x: towerX(i), cd: 0.3 + i * 0.2 })).filter(t => DEF.TOWERS[t.k]);
    this.spawn = waveList(k, boss); this.mons = []; this.si = 0; this.id = 0;
  }
  step(dt = 0.05) {
    if (this.done) return;
    this.t += dt; const t = this.t;
    while (this.si < this.spawn.length && this.spawn[this.si].t <= t) { const s = this.spawn[this.si++], M = DEF.MON[s.m]; const hp = Math.round(M.hp * (M.boss ? 1 : 1 + 0.35 * (this.k - 1))); this.mons.push({ id: ++this.id, m: s.m, hp, max: hp, x: 1.04, st: 'walk', lane: (this.id * 37) % 5 }); if (M.boss) this.ev.push({ t, kind: 'boss' }); }
    const alive = this.mons.filter(m => m.st === 'walk' || m.st === 'atk');
    // quái đi / đánh hàng rào / lọt vào nhà
    alive.forEach(m => {
      const M = DEF.MON[m.m], front = M.fly || M.dig ? null : this.walls.filter(w => w.hp > 0).reduce((a, w) => (!a || w.x > a.x ? w : a), null);
      const stopAt = front ? front.x + 0.035 : -1;
      if (front && m.x <= stopAt + 0.001) { m.st = 'atk'; m.x = stopAt; front.hp -= M.atk * dt; if (front.hp <= 0) { front.hp = 0; this.ev.push({ t, kind: 'wallbreak', x: front.x, w: front.k }); } }
      else { m.st = 'walk'; m.x -= M.sp * dt; if (front && m.x < stopAt) m.x = stopAt; }
      if (m.x <= DEF.HOUSE_X) { m.st = 'leak'; this.house = Math.max(0, this.house - M.leak); this.leaked++; this.ev.push({ t, kind: 'leak', x: m.x, d: M.leak, m: m.m }); }
    });
    this.walls = this.walls.filter(w => w.hp > 0);
    // tháp bắn con gần nhà nhất trong tầm
    this.towers.forEach(tw => {
      const T = DEF.TOWERS[tw.k]; tw.cd -= dt; if (tw.cd > 0) return;
      const tgt = this.mons.filter(m => (m.st === 'walk' || m.st === 'atk') && !underground(m) && m.x <= tw.x + T.range && m.x < 1).sort((a, b) => a.x - b.x)[0];
      if (!tgt) return;
      tw.cd = T.cd; this.shots.push({ k: tw.k, from: tw.x, to: tgt.id, x: tgt.x, t0: t, land: t + T.fly });
    });
    // đạn tới nơi → trừ máu
    this.shots = this.shots.filter(s => {
      if (s.land > t) { const m = this.mons.find(q => q.id === s.to); if (m && m.st !== 'dead') s.x = m.x; return true; }
      const T = DEF.TOWERS[s.k], hit = T.splash ? this.mons.filter(m => (m.st === 'walk' || m.st === 'atk') && !underground(m) && Math.abs(m.x - s.x) <= T.splash) : this.mons.filter(m => m.id === s.to && (m.st === 'walk' || m.st === 'atk'));
      hit.forEach(m => { m.hp -= T.dmg; if (m.hp <= 0) { m.st = 'dead'; m.dt = t; this.kills++; this.gold += DEF.MON[m.m].gold; this.ev.push({ t, kind: 'kill', x: m.x, m: m.m, g: DEF.MON[m.m].gold }); } });
      this.ev.push({ t, kind: 'hit', x: s.x, k: s.k, n: hit.length });
      return false;
    });
    const left = this.si < this.spawn.length || this.mons.some(m => m.st === 'walk' || m.st === 'atk');
    if (!left && !this.shots.length) this.done = true;
    if (t > 75) { this.mons.forEach(m => { if (m.st === 'walk' || m.st === 'atk') { m.st = 'leak'; this.house = Math.max(0, this.house - DEF.MON[m.m].leak); this.leaked++; } }); this.done = true; }
  }
  run() { let i = 0; while (!this.done && i++ < 4000) this.step(); return this; }
  result() { return { k: this.k, kills: this.kills, gold: this.gold, leaked: this.leaked, dmg: this.house0 - this.house, house: this.house, walls: this.walls.map(w => ({ k: w.k, hp: Math.max(1, Math.round(w.hp)) })), dur: Math.round(this.t * 10) / 10 }; }
}
export const towerDPS = e => (e?.towers || []).reduce((s, t) => { const T = DEF.TOWERS[t]; return s + (T ? T.dmg / T.cd : 0); }, 0);
// mua hàng rào khi đã đủ ô → thay cái yếu nhất (nếu cái mới mạnh hơn)
export function wallSlot(e, kind) {
  const ws = e.walls || [];
  if (ws.length < DEF.MAX_WALLS) return { ok: true, i: -1 };
  let wi = 0; ws.forEach((w, i) => { if (w.hp < ws[wi].hp) wi = i; });
  return DEF.WALLS[kind].hp > ws[wi].hp ? { ok: true, i: wi } : { ok: false };
}
export function towerSlot(e, kind) {
  const ts = e.towers || [], val = k => DEF.TOWERS[k].dmg / DEF.TOWERS[k].cd;
  if (ts.length < DEF.MAX_TOWERS) return { ok: true, i: -1 };
  let wi = 0; ts.forEach((t, i) => { if (val(t) < val(ts[wi])) wi = i; });
  return val(kind) > val(ts[wi]) ? { ok: true, i: wi } : { ok: false };
}

// Firebase làm mất mảng rỗng / biến mảng thành object → chuẩn hoá lại
const arr = v => Array.isArray(v) ? v.filter(x => x != null) : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]).filter(x => x != null) : [];
export function ecoNorm(md, e, now) {
  e = e && typeof e === 'object' ? JSON.parse(JSON.stringify(e)) : {};
  e.cash = e.cash || 0;
  if (md === 'shop') {
    e.stock = e.stock ?? 3; e.up = e.up || {}; e.srv = e.srv || 0; e.cid = e.cid || 0; e.nx = e.nx || now + 1500;
    e.q = arr(e.q).map(c => ({ ...c, o: arr(c.o), d: arr(c.d) }));
  } else {
    e.walls = arr(e.walls); e.towers = arr(e.towers); e.house = e.house ?? DEF.HOUSE; e.kills = e.kills || 0;
    if (e.res) e.res = { ...e.res, pre: e.res.pre ? { ...e.res.pre, walls: arr(e.res.pre.walls), towers: arr(e.res.pre.towers) } : null };
  }
  return e;
}
