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

// ---------------- 🛡️ MONSTER DEFENSE ----------------
export const DEF = {
  WAVE_MS: typeof location !== 'undefined' && /[?&]fastwave/.test(location.search) ? 20000 : 120000, COIN: 10, HEARTS: 3, MAX_WALLS: 4, MAX_TOWERS: 3, // ?fastwave = thử nhanh (20 s / đợt)
  WALLS: { wood: { name: 'Wood fence', img: 'df-wood', e: '🪵', c: 20, hp: 15 }, stone: { name: 'Stone wall', img: 'df-stone', e: '🧱', c: 45, hp: 40 }, iron: { name: 'Iron wall', img: 'df-iron', e: '🛡️', c: 90, hp: 90 } },
  TOWERS: { archer: { name: 'Archer tower', img: 'df-archer', e: '🏹', c: 40, d: 12, shot: 'df-arrow' }, cannon: { name: 'Cannon tower', img: 'df-cannon', e: '💣', c: 80, d: 30, shot: 'df-ball' }, magic: { name: 'Magic tower', img: 'df-magic', e: '🔮', c: 150, d: 65, shot: 'df-bolt' } },
  MON: { slime: { hp: 5, img: 'mo-slime', e: '🟢' }, bat: { hp: 8, img: 'mo-bat', e: '🦇' }, goblin: { hp: 12, img: 'mo-goblin', e: '👺' }, ogre: { hp: 40, img: 'mo-ogre', e: '👹' } },
};
export const waveAt = (startedAt, k) => startedAt + k * DEF.WAVE_MS;
export const waveNo = (startedAt, now) => startedAt ? Math.max(0, Math.floor((now - startedAt) / DEF.WAVE_MS)) : 0; // số đợt đã tới
export const waveHP = k => 15 + 30 * (k - 1);
export const towerDmg = e => (e?.towers || []).reduce((s, t) => s + (DEF.TOWERS[t]?.d || 0), 0);
export const wallHP = e => (e?.walls || []).reduce((s, w) => s + Math.max(0, w.hp || 0), 0);
// danh sách quái của đợt k (để vẽ): ogre từ đợt 3, rồi goblin / dơi / slime cho đủ máu
export function waveMonsters(k) {
  let hp = waveHP(k); const out = [];
  for (let i = 0; i < Math.floor((k - 1) / 2) && hp >= 40; i++) { out.push('ogre'); hp -= 40; }
  const cyc = ['goblin', 'slime', 'bat'];
  for (let i = 0; hp > 0 && out.length < 14; i++) { const m = cyc[(i + k) % 3]; out.push(m); hp -= DEF.MON[m].hp; }
  return out;
}
// đánh 1 đợt: tháp bắn trước, quái còn lại đập hàng rào (trước → sau), còn dư thì đánh vào nhà
export function fight(e, k) {
  const S = waveHP(k), D = towerDmg(e);
  let rem = Math.max(0, S - D);
  const walls = (e.walls || []).map(w => ({ ...w }));
  for (const w of walls) { if (rem <= 0) break; const x = Math.min(w.hp, rem); w.hp -= x; rem -= x; }
  const left = walls.filter(w => w.hp > 0);
  return { k, S, D, walls: left, broke: walls.length - left.length, house: rem > 0, safe: rem <= 0, bonus: rem <= 0 ? 10 * k : 0 };
}
// mua hàng rào khi đã đủ ô → thay cái yếu nhất (nếu cái mới mạnh hơn)
export function wallSlot(e, kind) {
  const ws = e.walls || [];
  if (ws.length < DEF.MAX_WALLS) return { ok: true, i: -1 };
  let wi = 0; ws.forEach((w, i) => { if (w.hp < ws[wi].hp) wi = i; });
  return DEF.WALLS[kind].hp > ws[wi].hp ? { ok: true, i: wi } : { ok: false };
}
export function towerSlot(e, kind) {
  const ts = e.towers || [];
  if (ts.length < DEF.MAX_TOWERS) return { ok: true, i: -1 };
  let wi = 0; ts.forEach((t, i) => { if (DEF.TOWERS[t].d < DEF.TOWERS[ts[wi]].d) wi = i; });
  return DEF.TOWERS[kind].d > DEF.TOWERS[ts[wi]].d ? { ok: true, i: wi } : { ok: false };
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
    e.walls = arr(e.walls); e.towers = arr(e.towers); e.hearts = e.hearts ?? DEF.HEARTS; e.safe = e.safe || 0;
  }
  return e;
}
