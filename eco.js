// eco.js – 2 chế độ "kiếm nguyên liệu rồi xây / bán" cho tiểu học (cô 18/12), chơi ~15 phút
// 🍦 shop: đúng = viên kem vào kho → khách tới gọi món (hình) → bấm đúng vị để giao → xu → nâng cấp tiệm
// 🛡️ defend: đúng = xu → mua hàng rào / tháp (đắt = mạnh) → cứ 2 phút 1 đợt quái, đợt sau mạnh hơn
const rint = n => Math.floor(Math.random() * n);

// ---------------- 🍦 ICE-CREAM SHOP ----------------
export const FLAV_NAME = ['Strawberry', 'Chocolate', 'Vanilla', 'Mint', 'Blueberry', 'Mango', 'Bubblegum', 'Rainbow', 'Cookies', 'Matcha'];
// topping (cô 20/12): mã 100+ trong đơn, không tốn viên kem, +10 🪙 mỗi topping
export const TOPS = [{ id: 100, name: 'Sprinkles', img: 'ic-sprinkles' }, { id: 101, name: 'Cherry', img: 'ic-cherry' }, { id: 102, name: 'Wafer', img: 'ic-wafer' }];
export const isTop = f => f >= 100;
export const itemName = f => isTop(f) ? TOPS[f - 100].name : FLAV_NAME[f];
export const itemImg = f => isTop(f) ? TOPS[f - 100].img : 'ic-s' + f;
const DECO = ['Balloons', 'Fairy lights', 'Flowers', 'Music'], SHOPLV = ['Cart', 'Kiosk', 'Ice-cream store'];
export const HELP_MS = [9000, 6000, 4000];
export const SHOP = {
  BASE: [0, 1, 2],       // vị có sẵn
  EXTRA: [7, 3, 5],      // vị mua thêm (rainbow, mint, mango) – bán đắt hơn
  PAY: 10, PAY_EXTRA: 10, PAY_TOP: 10, TIP: 5, CUSTOMERS: 8,
  // cô 20/12: mỗi món mua → hiện thêm vật phẩm trong tiệm + tác dụng rõ; các món đắt (tiệm lớn, người phụ việc) để tiêu tiền về cuối
  UP: {
    scoop: { name: 'Big scoop', img: 'up-scoop', e: '🥄', price: [40, 90, 160], txt: l => `${shopScoops({ scoop: l })} scoops per right answer` },
    flav: { name: 'New flavour', img: 'ic-s7', e: '🌈', price: [50, 110, 180], txt: l => l < 3 ? `New: ${FLAV_NAME[SHOP.EXTRA[l]]} (+10 🪙 a scoop)` : 'All flavours!' },
    top: { name: 'Toppings', img: 'ic-cherry', e: '🍒', price: [60, 120, 200], txt: l => l < 3 ? `New: ${TOPS[l].name} (+10 🪙, no scoop needed)` : 'All toppings!' },
    chair: { name: 'Comfy chairs', img: 'up-chair', e: '🪑', price: [30, 70, 130], txt: l => `${[0, 2, 3, 5][l]} armchairs · customers wait ${Math.round(shopPatience({ chair: l }) / 1000)} s` },
    sign: { name: 'Big sign', img: 'up-sign', e: '🪧', price: [50, 110, 180], txt: () => 'More customers come' },
    deco: { name: 'Decorations', img: 'sy-balloon', e: '🎈', price: [80, 140, 200, 280], txt: l => l < 4 ? `${DECO[l]}: +3 🪙 tip, more VIPs` : 'Fully decorated!' },
    shop: { name: 'Bigger shop', img: 'sh-kiosk', imgs: ['sh-kiosk', 'sh-store'], e: '🏪', price: [250, 500], txt: l => l < 2 ? `${SHOPLV[l + 1]}: +25% coins, +1 customer` : 'Biggest shop!' },
    help: { name: 'Helper', img: 'sh-mascot', e: '🍦', price: [150, 300, 500], txt: l => l < 3 ? `Serves 1 scoop every ${HELP_MS[l] / 1000} s for you` : 'Super helper!' },
  },
};
export const shopScoops = up => 3 + 2 * (up?.scoop || 0);
export const shopPatience = up => 40000 + 12000 * (up?.chair || 0);
// ⭐ đánh giá tiệm (1–5, đầu = 3): khách vui → tăng, khách giận bỏ đi → giảm; sao cao = khách tới nhanh hơn, tiền boa to hơn, nhiều VIP hơn
export const RATE0 = 3;
export const shopGap = (up, rate = RATE0, heat) => (9000 - 1800 * (up?.sign || 0) + rint(3000)) * (1.3 - 0.1 * rate) * (heat ? 0.45 : 1);
export const shopMaxQ = up => 3 + ((up?.sign || 0) >= 2 ? 1 : 0) + (up?.shop || 0);
export const shopFlavs = up => [...SHOP.BASE, ...SHOP.EXTRA.slice(0, up?.flav || 0)];
export const shopTops = up => TOPS.slice(0, up?.top || 0).map(x => x.id);
export const shopStall = up => ['sh-cart', 'sh-kiosk', 'sh-store'][up?.shop || 0];
// tính cách khách (cô 18/12): ⏱️ vội = chờ ngắn, thưởng +10 · 🎉 tiệc = 4 viên, thưởng +15 · 👑 VIP = trả ×2 · 📝 giám khảo (sự kiện) = +40, ⭐ ±1
export const CUST = {
  rush: { e: '⏱️', tag: 'Hurry! +10', pat: 0.55, bonus: 10 },
  party: { e: '🎉', tag: 'Party +15', n: 4, bonus: 15 },
  vip: { e: '👑', tag: 'VIP ×2', mul: 2 },
  critic: { e: '📝', tag: 'Food critic ⭐', pat: 0.8, bonus: 40, n: 3 },
};
export function newCustomer(up, now, id, rate = RATE0, kind) {
  const vip = 0.04 + 0.02 * rate + 0.03 * (up?.deco || 0), r0 = Math.random();
  const k = kind || (r0 < vip ? 'vip' : r0 < vip + 0.2 ? 'rush' : r0 < vip + 0.32 ? 'party' : ''), K = CUST[k] || {};
  const fl = shopFlavs(up), r = Math.random(), n = K.n || (r < 0.4 ? 1 : r < 0.82 ? 2 : 3);
  const o = Array.from({ length: n }, () => fl[rint(fl.length)]);
  if (up?.flav && Math.random() < 0.55) o[0] = SHOP.EXTRA[rint(up.flav)]; // vị mới hay được gọi
  const tp = shopTops(up); if (tp.length && (k === 'critic' || Math.random() < 0.5)) o.push(tp[rint(tp.length)]);
  return { id, a: rint(SHOP.CUSTOMERS), k, o, d: [], t0: now, pat: Math.round(shopPatience(up) * (K.pat || 1)) };
}
// tiền 1 đơn: viên kem (+vị mới) + topping, × tiệm lớn (+25%/cấp), × VIP; boa khi nhanh (to hơn khi nhiều sao / trang trí); ×2 giờ vàng
export function orderPay(o, tip, k, up, rate = RATE0, gold) {
  const K = CUST[k] || {};
  let s = o.reduce((s, f) => s + (isTop(f) ? SHOP.PAY_TOP : SHOP.PAY + (SHOP.EXTRA.includes(f) ? SHOP.PAY_EXTRA : 0)), 0) * (K.mul || 1) * (1 + 0.25 * (up?.shop || 0));
  s += (tip ? SHOP.TIP + 2 * Math.floor(rate - 1) + 3 * (up?.deco || 0) : 0) + (K.bonus || 0);
  return Math.round(s * (gold ? 2 : 1));
}
// sự kiện chung cả lớp (máy cô bật, cô 20/12 "càng chơi càng có thứ thú vị"): game.sev = { n, k, at, until }
export const SEV = {
  heat: { e: '☀️', name: 'HEATWAVE', txt: 'Customers come 2× faster!', ms: 45000 },
  bus: { e: '🚌', name: 'TOUR BUS', txt: '3 extra customers for everyone!', ms: 6000 },
  critic: { e: '📝', name: 'FOOD CRITIC', txt: 'Serve the critic: +40 🪙 and ⭐!', ms: 8000 },
  gold: { e: '🌟', name: 'GOLDEN HOUR', txt: 'Every order pays ×2!', ms: 30000 },
};
export const SEV_GAP = [85000, 115000];
// các viên còn thiếu của 1 đơn (đã giao d)
export function stillNeed(c) { const left = [...c.o]; (c.d || []).forEach(f => { const i = left.indexOf(f); if (i >= 0) left.splice(i, 1); }); return left; }

// ---------------- 🛡️ MONSTER DEFENSE (v3 cô 18/12 tối: đường uốn lượn như tower defense thật, em tự chọn ô xây tháp + điểm chắn rào) ----------------
// Trận đánh = mô phỏng tất định (bước 0,05 s) chạy y hệt trên điện thoại và màn chiếu từ cùng 1 ảnh chụp 'pre'.
// Tiến độ x của quái: 1.04 = cổng (trên phải), 0.22 = cửa nhà (trên trái); x đổi ra điểm trên đường bằng pathAt(distOf(x)).
// Bản đồ đơn vị 1.75 × 1: đường đi zig-zag 4 cột; tháp đứng ở ô giữa 2 cột → ô sát khúc cua bắn được 2–3 đoạn đường.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const DEF = {
  WAVE_MS: typeof location !== 'undefined' && /[?&]fastwave/.test(location.search) ? 40000 : 120000, // ?fastwave = thử nhanh
  COIN: 10, HOUSE: 100, REPAIR: { c: 25, hp: 40 }, REBUILD: 50, MAX_WALLS: 4, MAX_TOWERS: 8, HOUSE_X: 0.22, GATE_X: 1.04,
  WALLS: {
    wood: { name: 'Wood fence', img: 'df-wood', e: '🪵', c: 20, hp: 30 },
    stone: { name: 'Stone wall', img: 'df-stone', e: '🧱', c: 45, hp: 80 },
    iron: { name: 'Iron wall', img: 'df-iron', e: '🛡️', c: 90, hp: 200 },
  },
  // range / splash = bán kính (đơn vị bản đồ, rộng bản đồ 1.75)
  TOWERS: {
    archer: { name: 'Archer tower', img: 'df-archer', e: '🏹', c: 40, dmg: 5, cd: 0.8, range: 0.42, fly: 0.35, shot: 'df-arrow', txt: '1 arrow · fast' },
    cannon: { name: 'Cannon tower', img: 'df-cannon', e: '💣', c: 80, dmg: 11, cd: 1.8, range: 0.4, fly: 0.6, splash: 0.1, shot: 'df-ball', txt: 'BOOM hits a group' },
    magic: { name: 'Magic tower', img: 'df-magic', e: '🔮', c: 150, dmg: 20, cd: 1.3, range: 0.52, fly: 0.3, shot: 'df-bolt', txt: 'very strong · long range' },
  },
  // sp = tốc độ (tiến độ / giây), atk = sát thương / giây vào hàng rào, leak = máu nhà mất khi lọt vào, gold = xu khi diệt
  MON: {
    slime: { name: 'Slime', hp: 10, sp: 0.055, atk: 3, leak: 5, gold: 2, img: 'mo-slime', e: '🟢', sz: 0.2 },
    bat: { name: 'Bat', hp: 8, sp: 0.1, atk: 0, leak: 4, gold: 3, img: 'mo-bat', e: '🦇', sz: 0.17, fly: true }, // bay THẲNG từ cổng tới nhà, bỏ qua đường + rào
    goblin: { name: 'Goblin', hp: 22, sp: 0.065, atk: 5, leak: 8, gold: 4, img: 'mo-goblin', e: '👺', sz: 0.22 },
    mole: { name: 'Mole', hp: 18, sp: 0.08, atk: 0, leak: 6, gold: 5, img: 'mo-mole', e: '🐀', sz: 0.2, dig: 0.4 }, // đào hầm tới x 0.4 (lỗ chuột dưới trái) rồi trồi lên
    ogre: { name: 'Ogre', hp: 75, sp: 0.04, atk: 12, leak: 15, gold: 10, img: 'mo-ogre', e: '👹', sz: 0.34 },
    boss: { name: 'Dragon King', hp: 850, sp: 0.028, atk: 25, leak: 30, gold: 60, img: 'mo-boss', e: '🐉', sz: 0.55, boss: true },
  },
};
// đường: PTS = các góc (bo tròn bán kính R), TS = 8 ô tháp (chân tháp), WS = 6 điểm chắn rào (trên các đoạn dọc)
export const MAP = { W: 1.75, H: 1, PW: 0.12, R: 0.11,
  PTS: [[1.5, -0.12], [1.5, 0.84], [1.08, 0.84], [1.08, 0.16], [0.66, 0.16], [0.66, 0.84], [0.26, 0.84], [0.26, 0.35]],
  TS: [[1.29, 0.71], [1.29, 0.38], [0.87, 0.46], [0.87, 0.94], [0.46, 0.71], [0.46, 0.4], [1.665, 0.6], [0.1, 0.7]],
  WS: [[1.5, 0.3], [1.5, 0.6], [1.08, 0.5], [0.66, 0.4], [0.66, 0.66], [0.26, 0.6]],
};
export const PATH = (() => {
  const P = MAP.PTS, R = MAP.R, pts = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const [ax, ay] = P[i - 1], [bx, by] = P[i], [cx, cy] = P[i + 1], l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by);
    const p0 = [bx - (bx - ax) / l1 * R, by - (by - ay) / l1 * R], p2 = [bx + (cx - bx) / l2 * R, by + (cy - by) / l2 * R];
    for (let k = 0; k <= 10; k++) { const t = k / 10, a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; pts.push([a * p0[0] + b * bx + c * p2[0], a * p0[1] + b * by + c * p2[1]]); }
  }
  pts.push(P[P.length - 1]);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, L: cum[cum.length - 1] };
})();
const SPAN = DEF.GATE_X - DEF.HOUSE_X;
export const distOf = x => clamp((DEF.GATE_X - x) / SPAN, 0, 1) * PATH.L;  // quãng đã đi từ cổng
export const xOfDist = d => DEF.GATE_X - d / PATH.L * SPAN;
// điểm trên đường cách cổng d: [x, y, hướng x, hướng y]
export function pathAt(d) {
  const { pts, cum } = PATH; d = clamp(d, 0, PATH.L);
  let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi], len = cum[hi] - cum[lo] || 1, k = (d - cum[lo]) / len;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / len, (b[1] - a[1]) / len];
}
// điểm gần nhất trên đường → quãng d
function distNear(px, py) {
  const { pts, cum } = PATH; let best = 1e9, bd = 0;
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1), qx = ax + dx * t, qy = ay + dy * t, e = Math.hypot(px - qx, py - qy);
    if (e < best) { best = e; bd = cum[i - 1] + t * Math.sqrt(l2); } }
  return bd;
}
export const WALL_X = MAP.WS.map(([x, y]) => xOfDist(distNear(x, y)));  // tiến độ x của từng điểm chắn
export const wallX = s => WALL_X[s] ?? WALL_X[0];
const GAP = 0.075 / PATH.L * SPAN;                                         // quái đứng cách rào 0.075 đơn vị bản đồ
export const DIG_PT = pathAt(distOf(DEF.MON.mole.dig));                  // lỗ chuột chũi trồi lên
// vị trí quái trên bản đồ (dơi bay thẳng cổng → nhà)
export function monPos(m) {
  if (DEF.MON[m.m]?.fly) { const a = PATH.pts[0], b = PATH.pts[PATH.pts.length - 1], k = clamp((DEF.GATE_X - m.x) / SPAN, 0, 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, b[0] - a[0], b[1] - a[1]]; }
  return pathAt(distOf(m.x));
}
// cô 19/12: bấm mua mà chưa chọn ô → tự đặt vào ô trống gần nhà nhất (theo đường, từ nhà ra cổng)
export const AUTO_T = MAP.TS.map((p, i) => [i, distNear(p[0], p[1])]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
export const AUTO_W = MAP.WS.map((p, i) => [i, distNear(p[0], p[1])]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
// thứ tự ô mặc định (dữ liệu cũ chưa có ô)
const T_ORDER = [4, 2, 0, 7, 5, 1, 3, 6], W_ORDER = [5, 3, 2, 1, 4, 0];

// v4 (cô 18/12 khuya: em giỏi dư tiền, boss không làm mất máu) → chỗ tiêu tiền + quái mạnh theo sức thủ của từng em
// ⭐ cấp tháp: Lv2 giá 2×, Lv3 giá 4× giá gốc (cung 40 → 80 → 160)
export const LV = { dmg: [1, 1.8, 3], cd: [1, 0.9, 0.8], range: [0, 0.04, 0.08], splash: [0, 0.02, 0.04], cost: [1, 2, 4], max: 3 };
export function tStat(k, l) { const T = DEF.TOWERS[k], i = clamp((l || 1) - 1, 0, 2); return { ...T, dmg: T.dmg * LV.dmg[i], cd: T.cd * LV.cd[i], range: T.range + LV.range[i], splash: T.splash ? T.splash + LV.splash[i] : 0 }; }
export const upCost = (k, l) => (l || 1) >= LV.max ? null : DEF.TOWERS[k].c * LV.cost[l || 1];   // giá lên cấp kế
export const towerWorth = t => DEF.TOWERS[t.k].c * LV.cost.slice(0, t.l || 1).reduce((a, b) => a + b, 0);
// ✨ phép dùng 1 lần cho đợt kế (tự kích hoạt trong trận): giá tăng theo đợt
export const SPELLS = {
  freeze: { name: 'Ice freeze', e: '❄️', txt: 'All monsters stop 5 s', c: k => 40 + 20 * k },
  meteor: { name: 'Meteor', e: '☄️', txt: 'BOOM on the biggest group', c: k => 60 + 30 * k },
};
export const repairCost = n => Math.round(25 * 1.55 ** (n || 0) / 5) * 5;   // 25, 40, 60, 95, 145 …
// sức thủ = giá trị tháp (kể cả nâng cấp) + rào (theo máu còn lại); quái mạnh lên khi sức thủ vượt mức chuẩn của đợt
export const defPower = pre => towerList(pre?.towers).reduce((s, t) => s + towerWorth(t), 0) + wallList(pre?.walls).reduce((s, w) => s + DEF.WALLS[w.k].c * Math.min(1, w.hp / DEF.WALLS[w.k].hp), 0);
export const REF = k => 90 + 150 * (k - 1);
// fell = nhà vừa sập ở đợt trước → đợt này quái yếu đi 30% (đỡ nản cho em yếu)
// 19/12 bỏ tháp tặng → 1.6·x^1.05, sàn 0.5 (bal4: mọi mức em ≤1 lần sập, boss vẫn đánh mạnh em nhanh)
export const hpMul = (pre, k, fell) => Math.round(clamp(1.6 * (defPower(pre) / REF(k)) ** 1.05 * (fell ? 0.7 : 1), fell ? 0.35 : 0.5, 14) * 100) / 100;
export const waveAt = (startedAt, k) => startedAt + k * DEF.WAVE_MS;
// cô 19/12: mỗi đợt 2 phút = 1:30 làm bài kiếm xu + 0:30 cuối giờ xây (tự nhảy sang tab Build, vẫn quay lại làm bài được)
export const BUILD_MS = Math.round(DEF.WAVE_MS / 4);
export const waveNo = (startedAt, now) => startedAt ? Math.max(0, Math.floor((now - startedAt) / DEF.WAVE_MS)) : 0; // số đợt đã tới
export const bossWave = durSec => Math.max(1, Math.floor((durSec * 1000 - 30000) / DEF.WAVE_MS)); // đợt cuối còn ≥30 s trước giờ hết
// quái đợt k: 5, 8, 11 … con + chuột chũi 1 + ⌊k/2⌋; goblin từ đợt 2, dơi từ đợt 2, ogre từ đợt 3; đợt boss thêm Vua Rồng đi sau cùng
export function waveList(k, boss, hm = 1) {
  const mole = 1 + Math.floor(k / 2), n = 5 + 3 * (k - 1), ogre = boss ? 1 : k >= 3 ? Math.floor((k - 1) / 2) : 0, bat = k >= 2 ? Math.floor(k * 0.75) + 1 : 0, gob = k >= 2 ? k : 0;
  const rest = Math.max(2, n - ogre - bat - gob), out = [];
  const bag = [...Array(rest).fill('slime'), ...Array(gob).fill('goblin'), ...Array(bat).fill('bat'), ...Array(ogre).fill('ogre'), ...Array(mole).fill('mole')];
  // xen kẽ: slime đi trước, ogre đi sau
  const order = { slime: 0, bat: 1, goblin: 1, mole: 1, ogre: 2 };
  bag.sort((a, b) => order[a] - order[b]);
  // phòng thủ mạnh → thêm quái (tối đa ×3), đi dày hơn
  const cf = monCount(hm), extra = Math.round(bag.length * (cf - 1)), base = bag.length; for (let i = 0; i < extra; i++) bag.splice(Math.round((i + 1) * base / (extra + 1)) + i, 0, bag[(i * 7) % base]);
  const gap = 0.7 / Math.sqrt(cf); bag.forEach((m, i) => out.push({ m, t: 0.5 + i * gap }));
  for (let i = 1; i < out.length - 1; i += 3) if (out[i].m !== out[i + 1].m) [out[i].m, out[i + 1].m] = [out[i + 1].m, out[i].m];
  if (boss) out.push({ m: 'boss', t: out[out.length - 1].t + 4 });
  return out;
}
export const monCount = hm => clamp((hm || 1) ** 0.5, 1, 3);   // phòng thủ mạnh → quái đông hơn (tối đa ×3), phần còn lại vào máu
export function waveInfo(k, boss, hm = 1) { const L = waveList(k, boss, hm), c = {}; L.forEach(x => { c[x.m] = (c[x.m] || 0) + 1; }); return { n: L.length, c, hp: L.reduce((s, x) => s + DEF.MON[x.m].hp, 0) }; }

export const underground = m => { const d = DEF.MON[m.m]?.dig; return !!d && m.x > d; };
const live = m => m.st === 'walk' || m.st === 'atk';
// dữ liệu cũ: tháp = 'archer' / rào không có ô → gán ô theo thứ tự mặc định
export function towerList(ts) { const used = new Set(); return (ts || []).map((t, i) => { const o = typeof t === 'string' ? { k: t, l: 1 } : { l: 1, ...t }; if (!(o.s >= 0) || used.has(o.s)) o.s = T_ORDER.find(s => !used.has(s)); used.add(o.s); return o; }).filter(t => DEF.TOWERS[t.k] && t.s != null); }
export function wallList(ws) { const used = new Set(); return (ws || []).map(w => { const o = { ...w }; if (!(o.s >= 0) || used.has(o.s)) o.s = W_ORDER.find(s => !used.has(s)); used.add(o.s); return o; }).filter(w => DEF.WALLS[w.k] && w.s != null); }
export class WaveSim {
  constructor(pre, k, boss) {
    this.k = k; this.t = 0; this.done = false; this.ev = []; this.shots = []; this.kills = 0; this.gold = 0; this.leaked = 0;
    this.house = pre?.house ?? DEF.HOUSE; this.house0 = this.house;
    this.walls = wallList(pre?.walls).map(w => ({ k: w.k, s: w.s, hp: w.hp, max: DEF.WALLS[w.k].hp, x: wallX(w.s), p: MAP.WS[w.s] })).filter(w => w.hp > 0);
    this.towers = towerList(pre?.towers).map((t, i) => ({ k: t.k, l: t.l || 1, T: tStat(t.k, t.l), s: t.s, p: MAP.TS[t.s], cd: 0.3 + i * 0.2 }));
    this.hm = pre?.hm ?? hpMul(pre, k); this.hp1 = this.hm / monCount(this.hm);   // máu mỗi con × hp1
    this.sp = { ...(pre?.spells || {}) }; this.frz = 0; this.met = null;
    this.spawn = waveList(k, boss, this.hm); this.mons = []; this.si = 0; this.id = 0;
  }
  step(dt = 0.05) {
    if (this.done) return;
    this.t += dt; const t = this.t;
    while (this.si < this.spawn.length && this.spawn[this.si].t <= t) { const s = this.spawn[this.si++], M = DEF.MON[s.m]; const hp = Math.round(M.hp * (M.boss ? this.hm : (1 + 0.28 * (this.k - 1)) * this.hp1));
      const m = { id: ++this.id, m: s.m, hp, max: hp, x: DEF.GATE_X, st: 'walk', lane: (this.id * 37) % 5 }; [m.px, m.py, m.dx, m.dy] = monPos(m); this.mons.push(m); if (M.boss) this.ev.push({ t, kind: 'boss' }); }
    // quái đi / đánh hàng rào trước mặt / lọt vào nhà
    // ✨ phép: ❄️ khi con đầu tiên qua nửa đường; ☄️ khi có nhóm ≥4 con (hoặc boss / quái tới gần nhà)
    const alive = this.mons.filter(m => live(m) && !underground(m));
    if (this.sp.freeze && alive.some(m => m.x < 0.63)) { this.sp.freeze = 0; this.frz = t + 5; this.ev.push({ t, kind: 'freeze' }); }
    if (this.sp.meteor && !this.met && alive.length) {
      let best = null, bn = 0; alive.forEach(a => { if (a.x > 0.86) return; const n = alive.filter(b => Math.hypot(a.px - b.px, a.py - b.py) <= 0.16).length + (DEF.MON[a.m].boss ? 3 : 0); if (n > bn) { bn = n; best = a; } });
      if (best && (bn >= 4 || alive.some(m => m.x < 0.45))) { this.sp.meteor = 0; this.met = { px: best.px, py: best.py, at: t + 0.8 }; this.ev.push({ t, kind: 'meteor', px: best.px, py: best.py, at: t + 0.8 }); }
    }
    if (this.met && this.met.at <= t) { const { px, py } = this.met, dm = 35 * (1 + 0.28 * (this.k - 1)) * this.hp1; this.met = { done: 1, at: 1e9 };
      this.mons.filter(m => live(m) && !underground(m) && Math.hypot(m.px - px, m.py - py) <= 0.2).forEach(m => { m.hp -= DEF.MON[m.m].boss ? dm * 3 : dm; if (m.hp <= 0) { m.st = 'dead'; m.dt = t; this.kills++; this.gold += DEF.MON[m.m].gold; this.ev.push({ t, kind: 'kill', px: m.px, py: m.py, m: m.m, g: DEF.MON[m.m].gold }); } });
      this.ev.push({ t, kind: 'boom', px, py }); }
    const frozen = t < this.frz;
    this.mons.filter(live).forEach(m => {
      const M = DEF.MON[m.m]; if (frozen) return;
      const front = M.fly ? null : this.walls.reduce((a, w) => (w.hp > 0 && w.x + GAP <= m.x + 0.001 && !(M.dig && w.x >= M.dig) && (!a || w.x > a.x) ? w : a), null);
      const stopAt = front ? front.x + GAP : -1;
      if (front && m.x <= stopAt + 0.001) { m.st = 'atk'; m.x = stopAt; front.hp -= M.atk * dt; if (front.hp <= 0) { front.hp = 0; this.ev.push({ t, kind: 'wallbreak', s: front.s, w: front.k, px: front.p[0], py: front.p[1] }); } }
      else { m.st = 'walk'; m.x -= M.sp * dt; if (front && m.x < stopAt) m.x = stopAt; }
      [m.px, m.py, m.dx, m.dy] = monPos(m);
      if (m.x <= DEF.HOUSE_X) { m.st = 'leak'; this.house = Math.max(0, this.house - M.leak); this.leaked++; this.ev.push({ t, kind: 'leak', d: M.leak, m: m.m }); }
    });
    this.walls = this.walls.filter(w => w.hp > 0);
    // tháp bắn con gần nhà nhất trong vòng tầm bắn
    this.towers.forEach(tw => {
      const T = tw.T; tw.cd -= dt; if (tw.cd > 0) return;
      let tgt = null; this.mons.forEach(m => { if (live(m) && !underground(m) && Math.hypot(m.px - tw.p[0], m.py - tw.p[1]) <= T.range && (!tgt || m.x < tgt.x)) tgt = m; });
      if (!tgt) return;
      tw.cd = T.cd; this.shots.push({ k: tw.k, l: tw.l, s: tw.s, to: tgt.id, px: tgt.px, py: tgt.py, t0: t, land: t + T.fly });
    });
    // đạn tới nơi → trừ máu
    this.shots = this.shots.filter(s => {
      if (s.land > t) { const m = this.mons.find(q => q.id === s.to); if (m && m.st !== 'dead' && m.st !== 'leak') { s.px = m.px; s.py = m.py; } return true; }
      const T = tStat(s.k, s.l), hit = T.splash ? this.mons.filter(m => live(m) && !underground(m) && Math.hypot(m.px - s.px, m.py - s.py) <= T.splash) : this.mons.filter(m => m.id === s.to && live(m));
      hit.forEach(m => { m.hp -= T.dmg; if (m.hp <= 0) { m.st = 'dead'; m.dt = t; this.kills++; this.gold += DEF.MON[m.m].gold; this.ev.push({ t, kind: 'kill', px: m.px, py: m.py, m: m.m, g: DEF.MON[m.m].gold }); } });
      this.ev.push({ t, kind: 'hit', px: s.px, py: s.py, k: s.k, n: hit.length, ids: hit.map(m => m.id) });
      return false;
    });
    const left = this.si < this.spawn.length || this.mons.some(live);
    if (!left && !this.shots.length) this.done = true;
    if (t > 110) { this.mons.forEach(m => { if (live(m)) { m.st = 'leak'; this.house = Math.max(0, this.house - DEF.MON[m.m].leak); this.leaked++; } }); this.done = true; }
  }
  run() { let i = 0; while (!this.done && i++ < 6000) this.step(); return this; }
  result() { return { k: this.k, kills: this.kills, gold: this.gold, leaked: this.leaked, dmg: this.house0 - this.house, house: this.house, walls: this.walls.map(w => ({ k: w.k, s: w.s, hp: Math.max(1, Math.round(w.hp)) })), dur: Math.round(this.t * 10) / 10, hm: this.hm }; }
}
export const towerDPS = e => towerList(e?.towers).reduce((s, t) => { const T = DEF.TOWERS[t.k]; return s + (T ? T.dmg / T.cd : 0); }, 0);
const tVal = k => DEF.TOWERS[k].c; // thay bằng tháp đắt hơn (đắt = mạnh)
// xây tháp ở ô s: ô trống (còn chỗ) hoặc thay tháp rẻ hơn
export function towerSlot(e, kind, s) {
  const ts = towerList(e.towers), cur = ts.find(t => t.s === s);
  if (cur) return tVal(kind) > tVal(cur.k) ? { ok: true, cur: cur.k } : { ok: false, cur: cur.k, why: cur.k === kind ? 'built' : 'weaker' };
  return ts.length < DEF.MAX_TOWERS ? { ok: true } : { ok: false, why: 'full' };
}
// rào ở điểm s: điểm trống (còn chỗ), hoặc thay / làm mới bằng loại có máu cao hơn máu còn lại
export function wallSlot(e, kind, s) {
  const ws = wallList(e.walls), cur = ws.find(w => w.s === s);
  if (cur) return DEF.WALLS[kind].hp > cur.hp ? { ok: true, cur: cur.k, hp: cur.hp } : { ok: false, cur: cur.k, hp: cur.hp, why: 'strong' };
  return ws.length < DEF.MAX_WALLS ? { ok: true } : { ok: false, why: 'full' };
}

// ô tự chọn cho món kind (null = hết chỗ trống)
export function autoSpot(e, isW, kind) {
  const order = isW ? AUTO_W : AUTO_T, used = new Set((isW ? wallList(e.walls) : towerList(e.towers)).map(x => x.s));
  for (const s of order) if (!used.has(s) && (isW ? wallSlot(e, kind, s) : towerSlot(e, kind, s)).ok) return s;
  return null;
}

// Firebase làm mất mảng rỗng / biến mảng thành object → chuẩn hoá lại
const arr = v => Array.isArray(v) ? v.filter(x => x != null) : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]).filter(x => x != null) : [];
export function ecoNorm(md, e, now) {
  e = e && typeof e === 'object' ? JSON.parse(JSON.stringify(e)) : {};
  e.cash = e.cash || 0;
  if (md === 'shop') {
    e.stock = e.stock ?? 3; e.up = e.up || {}; e.srv = e.srv || 0; e.cid = e.cid || 0; e.nx = e.nx || now + 1500; e.rate = e.rate ?? RATE0; e.out = arr(e.out);
    e.q = arr(e.q).map(c => ({ ...c, o: arr(c.o), d: arr(c.d) }));
  } else {
    e.walls = wallList(arr(e.walls)); e.towers = towerList(arr(e.towers)); e.house = e.house ?? DEF.HOUSE; e.kills = e.kills || 0;
    if (e.res) e.res = { ...e.res, pre: e.res.pre ? { ...e.res.pre, walls: wallList(arr(e.res.pre.walls)), towers: towerList(arr(e.res.pre.towers)) } : null };
  }
  return e;
}
