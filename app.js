import { connect } from './backend.js?v=2';
import { sfx, sfxAt, music, musicSpeed, controls } from './sound.js?v=6';
import { SeaRace } from './race2d.js?v=5';
import { BossFight, BombParty, TugWar, LavaTower, KingHill, FishLake, LandMap, AwardShow, AnimalRace, CreamShop, ShopStreet, DefendField, LobbyIsland, TreasureCove, SurvivalStage, DuelArena, flavourOf, artUrl } from './scenes2d.js?v=38';
import { juiceInit, INTRO_MS, intro, closeIntro, wipe, feedback, countText, ring, accHtml, final30, titleAwards, titlesHtml, rulesHtml } from './juice.js?v=6';
import { SHOP, CUST, DEF, FLAV_NAME, TOPS, isTop, itemName, itemImg, shopTops, HELP_MS, SEV, SEV_GAP, shopScoops, shopGap, shopMaxQ, shopFlavs, newCustomer, orderPay, stillNeed, waveNo, waveAt, waveInfo, bossWave, towerDPS, WaveSim, wallSlot, towerSlot, towerList, wallList, ecoNorm, LV, tStat, upCost, SPELLS, repairCost, hpMul, BUILD_MS, autoSpot } from './eco.js?v=11';

const $app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AVATARS = ['🐱', '🐶', '🐼', '🦊', '🐸', '🐵', '🐧', '🐰', '🐯', '🦄', '🐙', '🐲', '🦖', '🐝', '🦉', '🐨'];
const COLORS = ['#ff7a93', '#2fb59c', '#f5a031', '#7b8cff'];
const SHAPES = ['▲', '◆', '●', '■'];
const RACE_COLORS = ['#e0364f', '#0b8f78', '#c96400', '#4352d1'];
// ✨ juice (cô 18/12 gói A + D1): mở màn, chuyển cảnh, phản hồi, 30 giây cuối, HUD, danh hiệu – xem juice.js
juiceInit({ sfx, sfxAt, artUrl, now: () => (api ? api.now() : Date.now()) });
// hình con thú của avatar (an-0..an-15 theo thứ tự AVATARS), không có thì emoji
const avImg = (av, cls = '') => { const i = AVATARS.indexOf(av); return i >= 0 ? `<img class="${cls}" src="${artUrl('an-' + i)}" alt="" draggable="false">` : `<span class="${cls}">${av}</span>`; };
const introTitle = md => (MODES[md] || '').replace(/^\S+\s/, ''), introGoal = md => (MODE_SHORT[md] || '').split(' · ')[0];

const store = s => ({
  get(k, d) { try { const v = s.getItem('classgame.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { s.setItem('classgame.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { s.removeItem('classgame.' + k); } catch {} },
});
const LS = store(localStorage), SS = store(sessionStorage);

const SAMPLE = `# One question per line:  Question | RIGHT answer | wrong | wrong | wrong
She ___ to school every day. | goes | go | going | gone
They ___ football on Sundays. | play | plays | playing | is play
___ he like pizza? | Does | Do | Is | Are
I ___ like fish. | don't | doesn't | not | isn't
My mum ___ TV in the evening. | watches | watch | watchs | watching
Which word is a fruit? | banana | table | pencil | river
"Thư viện" in English is… | library | bookstore | classroom | museum
Opposite of "hot"? | cold | warm | big | wet
Where ___ you live? | do | does | are | is
The sun ___ in the east. | rises | rise | rising | rose
We ___ English on Monday and Friday. | have | has | having | haves
How ___ apples are there? | many | much | any | lot`;

let api;
let unsubs = [], timers = [];
function stopAll() { setTheme(null); unsubs.forEach(u => { try { u(); } catch {} }); unsubs = []; timers.forEach(clearInterval); timers = []; }
const listen = (p, cb) => unsubs.push(api.listen(p, cb));
const every = (ms, fn) => timers.push(setInterval(fn, ms));

function toast(html, ms = 2800) {
  const box = document.getElementById('toast');
  const d = document.createElement('div');
  d.className = 'toast-item'; d.innerHTML = html; box.appendChild(d);
  setTimeout(() => d.classList.add('out'), ms);
  setTimeout(() => d.remove(), ms + 400);
}

const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmtTime = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtPin = p => String(p).replace(/(\d{3})(\d{3})/, '$1 $2');
const medal = i => ['🥇', '🥈', '🥉'][i] || '#' + (i + 1);
// Mã QR của link vào phòng (qrcode.js, MIT) — học sinh quét là vào luôn, PIN điền sẵn.
const qrImg = text => { try { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return `<img src="${q.createDataURL(8, 2)}" alt="QR code">`; } catch { return ''; } };
const joinUrl = pin => location.origin + location.pathname + '?pin=' + pin + (api.local ? '&demo' : '');
const playersOf = g => Object.entries(g?.players || {})
  .filter(([, p]) => p && p.name)
  .map(([id, p]) => ({ id, name: p.name, avatar: p.avatar || '🙂', score: p.score || 0, right: p.right || 0, wrong: p.wrong || 0, online: p.online !== false, joinedAt: p.joinedAt || 0, hearts: p.hearts ?? HEARTS, ans: p.ans || null, eco: p.eco || null, miss: p.miss || {}, hist: p.hist ?? null, fixed: p.fixed || {}, redo: p.redo || null, team: p.team ?? null, booms: p.booms || 0, pass: p.pass || null, gd: p.gd || null, skip: p.skip ?? null, draw: p.draw || null, act: p.act || 0, claim: p.claim || null, fishc: p.fishc || null, fdex: p.fdex || '', lv: p.lv || null, ck: p.ck || null }))
  .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);

// ---------- Bộ từ vựng có tranh ----------
const DECKS = {
  ts10: { title: 'Grade 10 Entrance – English (PIE01 · TP.HCM 2026 format)', file: './decks/ts10.js?v=2', types: ['mc'], retry: true },
  hk11fix: { title: 'Mock Fix – English 11 (Thảo · Phát, mock mistakes)', file: './decks/hk11fix.js?v=1', types: ['mc'], retry: true },
  hk12fix: { title: 'Mock Fix – English 12 (My · Gấu, mock mistakes)', file: './decks/hk12fix.js?v=1', types: ['mc'], retry: true },
  hk12: { title: 'HK1 Traps + Hard Words – English 12 (IE603 · Units 1–5)', file: './decks/hk12.js?v=3', types: ['mc'], retry: true },
  hk6: { title: 'HK1 Review – English 6 (KET01 · Units 1–6)', file: './decks/hk6.js?v=2', types: ['mc'], retry: true },
  hk189: { title: 'HK1 Exam & Traps – English 8 + 9 (PIE02 · G8 / G9)', file: './decks/hk189.js?v=1', types: ['mc'], levels: [8, 9], retry: true },
  hk145: { title: 'HK1 – English 4 + 5 (🐣 Grade 4 / Grade 5)', file: './decks/hk145.js?v=3', types: ['mc'], levels: true },
  gs10fix: { title: 'Missed Words – English 10 (PET01 · game 17/12)', file: './decks/gs10fix.js?v=1', types: ['vi', 'en2vi', 'spell'], retry: true },
  gs10m2fix: { title: 'Mock 2 Fix – English 10 (PET01, mock mistakes 22/12)', file: './decks/gs10m2fix.js?v=1', types: ['mc'], retry: true },
  gs10: { title: 'Grade 10 – Global Success U1–5 (HK1)', file: './decks/gs10.js?v=2', types: ['vi', 'en2vi', 'spell', 'form', 'col'] },
  u8: { title: 'Unit 8 – Get Set, Go! (PET B1)', file: './decks/unit8.js?v=3', types: ['pic', 'vi', 'def', 'word2pic'] },
};
const deckLv = id => { const v = DECKS[id]?.levels; return Array.isArray(v) ? v : v ? [4, 5] : null; };
const uEsc = s => esc(s).replace(/&lt;u&gt;(.*?)&lt;\/u&gt;/g, '<u>$1</u>');
const QTYPES = { pic: '🖼️ Picture → word', vi: '💬 Vietnamese → word', def: '📖 Meaning → word', word2pic: '🔤 Word → picture',
  mc: '✏️ Sentences', en2vi: '🇻🇳 Word → Vietnamese', spell: '🔠 Spell it', form: '🧩 Word form', col: '🔗 Collocation' };
const WORD_TYPES = ['pic', 'vi', 'def', 'word2pic', 'en2vi', 'spell'];
const MODES = { treasure: '🏴‍☠️ Treasure chests', race: '🚢 Ship race', survival: '⚡ Survival', boss: '🐙 Boss battle', bomb: '💣 Hot bomb', tug: '🪢 Tug of war', draw: '🎨 Draw & guess', lava: '🌋 Floor is lava', board: '🎁 Mystery board',
  duel: '⚔️ Duel tournament', land: '🗺️ Land grab', king: '👑 King of the hill', fish: '🎣 Lucky fishing', animal: '🦄 Animal race', cream: '🍦 Ice-cream tower', shop: '🍨 Ice-cream shop', defend: '🛡️ Monster defense' };
// Thẻ chọn chế độ (cô 18/12): nhóm + mô tả ngắn + tranh art/mode-<k>.webp
const MODE_GROUPS = [
  ['👶 Best for primary', 'simple rules · nobody is out', ['shop', 'defend', 'animal', 'cream', 'race', 'boss', 'lava', 'fish', 'treasure']],
  ['🤝 Teams & class', 'play together', ['tug', 'board', 'draw']],
  ['⚔️ Competitive', 'for older students', ['survival', 'duel', 'bomb', 'king', 'land']],
];
const MODE_SHORT = { shop: 'Serve your customers · 15 min', defend: 'Build walls, stop monsters · 15 min', treasure: 'Open chests, win coins', race: 'Sail to the island', survival: '3 hearts – last one wins', boss: 'Beat the sea monsters', bomb: 'Pass the bomb!', tug: '2 teams pull the rope',
  draw: 'Draw it, guess it', lava: 'Build above the lava', board: 'Teams pick gift boxes', duel: '1 vs 1 tournament', land: 'Grab the most land', king: 'Take the crown', fish: 'Catch the biggest fish', animal: 'Your animal runs to the finish', cream: 'Build the tallest ice cream' };
const modeCard = k => `<button data-mode="${k}" class="mcard"><img src="art/mode-${k}.webp?v=1" alt="" onerror="this.style.visibility='hidden'"><span class="mt">${esc(MODES[k].replace(/^\S+\s/, ''))}</span><span class="md">${esc(MODE_SHORT[k] || '')}</span></button>`;
const MODE_HINT = {
  shop: 'Right answer → +3 ice-cream scoops. Customers come and order (pictures). Tap the right flavours to serve them → 🪙 coins (fast = tip!). Angry customers leave: −5 🪙 and your ⭐ rating drops (more ⭐ = more customers + bigger tips). Special customers: 👑 VIP ×2, ⏱️ hurry +10, 🎉 party +15. Buy upgrades you can SEE in your shop: toppings, chairs, sign, decorations, a bigger shop, a helper! Watch for ☀️ Heatwave, 🚌 Tour bus, 📝 Food critic, 🌟 Golden hour. Most coins wins! (best 12–15 min)',
  defend: 'Right answer → +10 🪙 (3 in a row = +20). Monsters walk along the winding road to your 🏠. Tap a ⭕ spot next to the road to build a tower (arrows, cannonballs, magic) – a spot at a bend can shoot two roads! Tap a road post to put a fence across the road – monsters must stop and break it while your towers shoot. More expensive = stronger. Every 2 minutes more monsters come: 1:30 📝 answer for 🪙, then 0:30 🔨 BUILD TIME (the game opens Build for you – you can go back and answer). Tap a Buy button without a spot → it is built next to your 🏠. The LAST wave has a 👑 BOSS! Monsters that get in hurt your 🏠 house. Beat monsters = 🪙. Most coins wins! (best 15 min)',
  animal: 'Right answer → your animal runs 1 step. 3 in a row = 🥕 carrot boost (+2). First to the finish line wins!',
  cream: 'Right answer → +1 ice-cream scoop (3 in a row = +2). Wrong answer → a frog jumps in and eats 1 scoop! 🐸 The tallest tower wins.',
  treasure: 'Right answer → pick a chest: points, steal, swap…',
  race: 'Right answer → your ship sails 1 step + a message bottle. First to the treasure island wins!',
  survival: 'Everyone gets the same question, 12 seconds. Wrong (or slowest) → lose a ❤️. Last one alive wins!',
  boss: 'The whole class vs 3 sea monsters! Right answer → hit the boss (3 in a row = CRIT ×2). Wrong → the boss heals. Beat all 3 before time is up!',
  bomb: 'A bomb with a secret timer. Got the bomb? Answer right to pass it to a friend! BOOM in your hands → −50. Everyone else: right = +10. (2+ players)',
  tug: '2 teams pull a rope. Right answer → your team pulls (3 in a row = +1). Pull the flag to your side to win! Click a name in the lobby to change team. (2+ players)',
  draw: 'One student draws a word on their phone, everyone else types the word. Faster = more points. The artist gets points for every friend who guesses! (picture/word sets only, 2+ players)',
  lava: 'The whole class builds ONE tower. Right answer = +1 block (3 in a row = +2). The lava rises faster and faster, and every wrong answer makes it jump! Keep the tower above the lava until time is up!',
  duel: '1 vs 1 knockout! Everyone gets the same question. Right beats wrong, faster beats slower. Win 2 points → next round. Knocked out? Keep answering for fan points. The champion gets +100! (2+ players)',
  land: 'Right answer → tap the map to take 1 square next to your land. You can take a friend’s square too (new squares have a 🛡️ for 10 s). Most land wins! (3 in a row = 2 squares)',
  king: 'One King on the throne gets points every second. Right answer → hit the King (−1 ❤️). The last hit takes the crown! The King answers right to heal. (2+ players)',
  fish: 'Right answer → cast your rod and catch something: small fish, big fish, golden fish… or an old boot! Biggest total weight wins. Watch out for FRENZY time (×2)!',
  board: 'Teams on ONE screen, no phones needed. A team picks a box and answers out loud; you click the answer they say. Right → the box opens: points, ×2, steal, swap, BOOM…',
};
const GOAL = 20, SV_TIME = 12000, SV_REVEAL = 4000, HEARTS = 3;
// ---- 🐙 Boss: cả lớp đánh 3 boss; máu = tổng sát thương (score) − hồi máu (wrong × 5) ----
const BOSSES = [{ e: '🦀', name: 'Giant Crab' }, { e: '🐙', name: 'Kraken' }, { e: '🐉', name: 'Sea Dragon' }];
const BOSS_HIT = 10, BOSS_HEAL = 5, BOSS_RATE = 45; // máu mỗi em mỗi phút (chia cho 3 boss)
function bossInfo(game, list) {
  const B = game?.boss, hps = toArr(B?.hps);
  if (!hps.length) return null;
  const D = list.reduce((s, p) => s + p.score - BOSS_HEAL * p.wrong, 0);
  const lvl = B.lvl || 0, done = lvl >= hps.length, max = hps[Math.min(lvl, hps.length - 1)];
  const hp = done ? 0 : Math.max(0, Math.min(max, max - (D + (B.x || 0) - (B.base || 0)))); // x = sát thương thêm (choáng) / máu hồi (đập) từ đòn gồng
  return { lvl, max, hp, done, n: hps.length, boss: BOSSES[Math.min(lvl, BOSSES.length - 1)] };
}
// ---- 💣 Bom: giờ nổ bí mật, chỉ máy giáo viên ghi games/x/bomb ----
const BOMB_FUSE = [15000, 30000], BOMB_LOSS = 50, BOOM_SHOW = 3500, BOMB_WIN = 100, BOMB_SURVIVE = 50;
const isAlive = p => !p.booms; // 💣 bị nổ 1 lần = 👻 ma: vẫn trả lời lấy điểm, không cầm bom nữa
// ---- 🪢 Kéo co: 2 đội, đội ít người được nhân hệ số ----
const TEAMS = [{ name: 'Red team', e: '🔴', c: '#e0364f' }, { name: 'Blue team', e: '🔵', c: '#3563e9' }];
function tugInfo(game, list) {
  const n = [0, 0], s = [0, 0];
  list.forEach(p => { if (p.team === 0 || p.team === 1) { n[p.team]++; s[p.team] += p.score; } });
  const mx = Math.max(1, n[0], n[1]), w = n.map(k => (k ? mx / k : 0));
  const rope = s[0] * w[0] - s[1] * w[1], win = game?.tugWin || 10;
  return { n, s: s.map((v, i) => Math.round(v * w[i])), rope, win, pos: Math.max(-1, Math.min(1, rope / win)) };
}
// chia đội: giữ đội đã có, em chưa có đội → đội ít người hơn; không để 1 đội trống
function teamPlan(ps) {
  const t = {}, n = [0, 0];
  ps.forEach(p => { if (p.team === 0 || p.team === 1) { t[p.id] = p.team; n[p.team]++; } });
  ps.forEach(p => { if (t[p.id] === undefined) { const k = n[0] <= n[1] ? 0 : 1; t[p.id] = k; n[k]++; } });
  if (ps.length >= 2 && (!n[0] || !n[1])) {
    const k = n[0] ? 0 : 1;
    ps.filter(p => t[p.id] === k).slice(-Math.floor(n[k] / 2)).forEach(p => { t[p.id] = 1 - k; n[k]--; n[1 - k]++; });
  }
  return { t, n };
}
// ---- 🎨 Vẽ & đoán: máy cô ra lượt (round), em vẽ gửi nét lên players/<em>/draw, em khác tự chấm khi gõ đúng ----
const DRAW_TIME = 60000, DRAW_REVEAL = 5000, DRAW_W = 1000, DRAW_H = 750;
const DRAW_COLORS = ['#1f2937', '#e0364f', '#f5a031', '#f4c20d', '#2fb59c', '#3563e9', '#8b5cf6', '#8b5a2b', '#ffffff'], DRAW_SIZES = [6, 14, 30];
const normWord = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
// phần chính của từ (bỏ phần ngoặc: "balance (on)" → "balance"); gõ phần chính hoặc cả cụm đều đúng
const mainWord = w => String(w).replace(/\s*\([^)]*\)\s*/g, ' ').trim() || String(w);
const guessOk = (v, w) => { const g = normWord(v); return !!g && (g === normWord(mainWord(w)) || g === normWord(w)); };
function drawPool(deck, game) {
  const ws = deck.words.map((w, i) => ({ w, i })).filter(x => (game.cats || []).includes(x.w.c) && normWord(mainWord(x.w.w)).length >= 2);
  if (game.review) { const ks = new Set(toArr(game.reviewAll)); const f = ws.filter(x => ks.has('w:' + fbKey(x.w.w))); if (f.length) return f; }
  return ws;
}
// gợi ý: ô chữ trống; quá nửa giờ hiện chữ đầu; 3/4 giờ hiện nghĩa Việt
function drawHint(word, R, now, full = false) {
  const k = R.state === 'reveal' || full ? 1 : 1 - Math.max(0, R.endsAt - now) / DRAW_TIME, w = mainWord(word.w), extra = full ? '' : (String(word.w).match(/\([^)]*\)/g) || []).join(' ');
  const n = normWord(w).length, first = k >= 0.5;
  const pat = [...(full ? word.w : w)].map((c, i) => /[a-z]/i.test(c) ? `<i>${full || (first && i === 0) ? esc(c) : ''}</i>` : c === ' ' ? '<b class="sp"></b>' : `<b>${esc(c)}</b>`).join('');
  return `<div class="dslots">${pat}${extra ? `<b class="dx">${esc(extra)}</b>` : ''}</div><div class="dsub">${n} letters${k >= 0.75 && !full ? ` · 💡 ${esc(word.vi)}` : ''}</div>`;
}
// bảng vẽ (toạ độ 1000×750): vẽ dần các đoạn nét (chunk) theo khoá push; khoá đổi khác (xoá / hoàn tác) → vẽ lại hết
class DrawPad {
  constructor(cv) { this.cv = cv; cv.width = DRAW_W; cv.height = DRAW_H; this.g = cv.getContext('2d'); this.keys = []; this.clear(); }
  clear() { this.g.fillStyle = '#fff'; this.g.fillRect(0, 0, DRAW_W, DRAW_H); this.keys = []; }
  line(c, w, p) {
    const g = this.g; if (p.length < 2) return;
    g.strokeStyle = DRAW_COLORS[c] || '#000'; g.lineWidth = DRAW_SIZES[w] || 10; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 2) g.lineTo(p[0] + 0.1, p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  }
  show(obj) {
    const ks = Object.keys(obj || {}).sort();
    if (!(this.keys.length <= ks.length && this.keys.every((k, i) => ks[i] === k))) this.clear();
    for (let i = this.keys.length; i < ks.length; i++) { const c = obj[ks[i]]; this.line(c.c, c.w, String(c.p || '').split(',').map(Number)); }
    this.keys = ks;
  }
}
// ---- 🌋 Dung nham: cả lớp xây 1 tháp (tổng điểm = số khối); dung nham do máy cô tính, dâng nhanh dần ----
const LAVA_HEAD = 8, LAVA_R0 = 2, LAVA_R1 = 5, LAVA_WRONG = 0.5; // khối / em / phút: đầu giờ → cuối giờ; mỗi câu sai +0.5
const lavaInfo = (game, list) => ({ tower: list.reduce((s, p) => s + p.score, 0), lava: game?.lava ? game.lava.h : -LAVA_HEAD, w: game?.lava?.w ?? null });
// ---- ⚔️ Đấu loại 1-1: dùng chung round (câu hỏi do máy cô phát) với Sinh tồn; game.duel = { r, pairs ['a|b'], w {id: điểm trận}, out {id: true} } ----
const DU_WIN = 2, DU_BOUT = 5, DU_MATCH = 30, DU_CHAMP = 100;
const duPairs = D => toArr(D?.pairs).map(x => String(x).split('|')).map(([a, b]) => [a, b || null]);
const duStage = n => (n <= 2 ? '🏆 FINAL' : n <= 4 ? '🔥 Semi-finals' : n <= 8 ? '⚔️ Quarter-finals' : '⚔️ Round');
// ---- 👑 Vua: game.king = { id, hp, max, since }; em gửi số lượt đúng (players/x/act), máy cô trừ / hồi máu ----
const KING_PTS = 3; // điểm / giây cho vua
// ---- 🎣 Câu cá: điểm = tổng cân nặng; game.fish = { ev: 'frenzy', until } ----
const FISH = [
  { id: 'boot', name: 'Old boot', lb: [0, 0], w: 10 }, { id: 'can', name: 'Tin can', lb: [0, 0], w: 7 }, { id: 'duck', name: 'Rubber duck', lb: [1, 1], w: 5 },
  { id: 'minnow', name: 'Minnow', lb: [3, 8], w: 20 }, { id: 'clown', name: 'Clownfish', lb: [6, 14], w: 16 }, { id: 'puffer', name: 'Pufferfish', lb: [10, 22], w: 12 },
  { id: 'tuna', name: 'Tuna', lb: [25, 45], w: 9 }, { id: 'octo', name: 'Octopus', lb: [20, 40], w: 7 }, { id: 'sword', name: 'Swordfish', lb: [40, 70], w: 5 },
  { id: 'shark', name: 'Shark', lb: [60, 100], w: 3 }, { id: 'chest', name: 'Treasure chest', lb: [50, 50], w: 3, chest: true }, { id: 'gold', name: 'GOLDEN FISH', lb: [150, 200], w: 1 },
];
const FRENZY = [55000, 80000], FRENZY_LEN = 15000;
// C (cô 18/12): sổ sưu tầm 12 loài (loài mới +5 lb) + độ hiếm mỗi lần câu
const FISH_RAR = { gold: ['legend', 'LEGENDARY!'], shark: ['epic', 'EPIC!'], sword: ['epic', 'EPIC!'], chest: ['epic', 'EPIC!'], tuna: ['rare', 'RARE!'], octo: ['rare', 'RARE!'], boot: ['bad', 'JUNK'], can: ['bad', 'JUNK'], duck: ['bad', 'JUNK'] };
const DEX_NEW = 5;
// ---- 🗺️ Chiếm đất: game.land = { cw, ch, c: { ô: { o, t } } }; em gửi players/x/claim = { i, n }, máy cô duyệt ----
const LAND_SHIELD = 10000, LAND_PAL = ['#ff4d6d', '#14b8a6', '#ff9f1c', '#5b6cff', '#c04cfd', '#2fbf4a', '#ff6b35', '#1e90ff', '#e84393', '#00a6a6', '#f4c20d', '#8e5cff'];
const landColors = list => { const m = {}; byJoin(list).forEach((p, i) => { m[p.id] = LAND_PAL[i % LAND_PAL.length]; }); return m; };
const landCells = L => { const out = {}; Object.entries(L?.c || {}).forEach(([k, v]) => { if (v && v.o) out[k] = v; }); return out; };
const landNb = (L, i) => { const x = i % L.cw, y = Math.floor(i / L.cw), r = []; if (x > 0) r.push(i - 1); if (x < L.cw - 1) r.push(i + 1); if (y > 0) r.push(i - L.cw); if (y < L.ch - 1) r.push(i + L.cw); return r; };
function landOptions(L, me, now) {
  const C = landCells(L), N = L.cw * L.ch, mine = Object.keys(C).filter(k => C[k].o === me).map(Number);
  const free = i => !C[i] || (C[i].o !== me && now - (C[i].t || 0) >= LAND_SHIELD);
  let ok = new Set();
  if (mine.length) mine.forEach(i => landNb(L, i).forEach(j => { if (free(j)) ok.add(j); }));
  if (!ok.size) for (let i = 0; i < N; i++) if (!C[i]) ok.add(i);
  if (!ok.size) for (let i = 0; i < N; i++) if (free(i)) ok.add(i);
  return ok;
}
// 📱 cô 19/12: điện thoại chia đôi – nửa trên cảnh game (em nào cũng thấy nhân vật của mình), nửa dưới câu hỏi
const PSOLO = ['cream', 'animal', 'boss', 'fish', 'treasure'], PGROUP = ['bomb', 'tug', 'lava', 'king', 'land', 'survival'], NOSPLIT = ['draw', 'board'];
const NEED2 = ['bomb', 'tug', 'draw', 'duel', 'king'], STRIP = ['boss', 'bomb', 'tug', 'lava', 'duel', 'king', 'fish', 'land', 'animal', 'cream'];
const deckCache = {};
function loadDeck(id) {
  if (!DECKS[id]) return Promise.reject(new Error('Word set not found: ' + id));
  return deckCache[id] ||= import(DECKS[id].file).then(m => m.DECK);
}
function pickDistractors(deck, word, n, pool) {
  const bad = new Set([word.w]);
  deck.confuse.forEach(g => { if (g.includes(word.w)) g.forEach(x => bad.add(x)); });
  const ok = w => !bad.has(w.w);
  const out = shuffle(deck.words.filter(w => w.c === word.c && ok(w))).slice(0, n);
  for (const src of [pool, deck.words]) {
    if (out.length >= n) break;
    shuffle(src.filter(w => ok(w) && !out.includes(w))).slice(0, n - out.length).forEach(w => out.push(w));
  }
  return out;
}
const imgTag = (src, cls = '') => `<img src="${esc(src)}" alt="" class="${cls}" draggable="false">`;
// ---- dạng câu mới: từ → nghĩa Việt, xếp chữ, dạng từ, cụm từ ----
const canSpell = w => /^[a-z][a-z -]{2,15}$/i.test(w.w);
const fbKey = s => String(s).replace(/[.#$\[\]\/]/g, '_');
function deckPool(deck, cats, types, lv) {
  const inCat = x => cats.includes(x.c), out = [];
  // lv: lớp của em (4 | 5) – bộ có g thì chỉ lấy câu đúng lớp; không truyền lv = lấy hết
  if (types.includes('mc')) (deck.qs || []).forEach((item, i) => inCat(item) && (!lv || !item.g || item.g === lv) && out.push({ k: 'mc', item, key: 'm:' + i }));
  if (types.some(t => WORD_TYPES.includes(t))) deck.words.filter(inCat).forEach(item => out.push({ k: 'w', item, key: 'w:' + fbKey(item.w) }));
  if (types.includes('form')) (deck.forms || []).forEach((item, i) => inCat(item) && out.push({ k: 'form', item, key: 'f:' + i }));
  if (types.includes('col')) (deck.cols || []).forEach((item, i) => inCat(item) && out.push({ k: 'col', item, key: 'c:' + i }));
  return out;
}
const textPool = qs => (qs || []).map((item, i) => ({ k: 'q', item, key: 'q:' + i }));
const toArr = v => (Array.isArray(v) ? v.filter(Boolean) : v ? Object.values(v) : []);
// Ôn từ sai: mỗi em chơi lại từ mình sai (ít hơn 3 → dùng danh sách chung của lớp)
function reviewPool(pool, game, uid) {
  if (!game.review) return pool;
  const own = uid ? toArr(game.players?.[uid]?.redo) : [], all = toArr(game.reviewAll);
  const keys = own.length >= 3 ? own : all.length ? all : own;
  const f = pool.filter(e => keys.includes(e.key));
  return f.length ? f : pool;
}
function missHtml(deck, game, key) {
  const t = key[0], rest = key.slice(2);
  if (t === 'w') { const w = deck?.words.find(x => fbKey(x.w) === rest); return w ? `<b>${esc(w.w)}</b> – ${esc(w.vi)}` : esc(rest); }
  if (t === 'm') { const it = deck?.qs?.[+rest]; return it ? `${uEsc(it.s)} → <b>${uEsc(it.x || it.a[0])}</b>` : esc(key); }
  if (t === 'f' || t === 'c') { const it = deck?.[t === 'f' ? 'forms' : 'cols']?.[+rest]; return it ? gapHtml(it.s, it.a[0]) : esc(key); }
  const q = game?.questions?.[+rest]; return q ? `${esc(q.q)} → <b>${esc(q.a[0])}</b>` : esc(key);
}
const classMiss = list => { const c = {}; list.forEach(p => missKeys(p).forEach(k => { c[k] = (c[k] || 0) + 1; })); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
const htmlText = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
const missKeys = p => Object.entries(p.miss || {}).sort((a, b) => b[1] - a[1]).map(([k]) => k);
// 📒 Sổ từ sai qua nhiều buổi – lưu trên máy chiếu của cô (localStorage), theo bộ câu + tên em (bỏ dấu)
const histKey = deck => 'hist:' + deck;
const nmKey = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const histTop = (deck, name, n = 8) => Object.entries((LS.get(histKey(deck), {}) || {})[nmKey(name)] || {}).sort((a, b) => b[1].n - a[1].n || b[1].d - a[1].d).slice(0, n).map(([k]) => k);
const histList = p => String(p?.hist || '').split('|').filter(k => k && k !== '-');
const learnedOf = p => histList(p).filter(k => p.fixed?.[k] && !p.miss?.[k]);
// gộp từ sai của trận vào sổ: tính lại từ bản gốc trước trận → gọi nhiều lần vẫn đúng
function histMerge(game, list) {
  if (!game.deck || !game.startedAt) return;
  const bk = 'histbase:' + game.deck + ':' + game.startedAt;
  let base = LS.get(bk, null);
  if (!base) {
    base = LS.get(histKey(game.deck), {}) || {}; LS.set(bk, base);
    const old = LS.get('histbases', []).concat(bk).slice(-12); LS.set('histbases', old); // chỉ giữ 12 bản gốc gần nhất
    Object.keys(localStorage).filter(k => k.startsWith('classgame.histbase:') && !old.includes(k.slice(10))).forEach(k => localStorage.removeItem(k));
  }
  const H = JSON.parse(JSON.stringify(base)), now = Date.now();
  list.forEach(p => {
    const nk = nmKey(p.name); if (!nk) return;
    const h = H[nk] = H[nk] || {};
    learnedOf(p).forEach(k => delete h[k]);
    Object.entries(p.miss || {}).forEach(([k, c]) => { h[k] = { n: (h[k]?.n || 0) + c, d: now }; });
    if (!Object.keys(h).length) delete H[nk];
  });
  LS.set(histKey(game.deck), H);
}
const gapHtml = (s, fill) => esc(s).replace('___', fill ? `<u class="fill">${esc(fill)}</u>` : '<span class="gap">_____</span>');
function gapQuestion(it, k) {
  return {
    prompt: `${it.img ? imgTag(it.img, 'qimg stk') : ''}<div class="qsub">${k === 'form' ? '🧩 Choose the correct word form' : '🔗 Complete the phrase'}</div><div class="qtext ${k === 'form' ? 'def' : ''}">${gapHtml(it.s)}</div>`,
    answer: gapHtml(it.s, it.a[0]),
    opts: shuffle(it.a.map((t, i) => ({ html: esc(t), ok: i === 0 }))),
  };
}
// '\n' trong câu (vd. câu sắp xếp a/b/c/d) = xuống dòng, căn trái
const nlHtml = h => h.includes('\n') ? `<div style="display:inline-block;text-align:left">${h.replace(/\n/g, '<br>')}</div>` : h;
const MC_SUB = { gap: '✏️ Fill the gap', mist: '🔍 Which word is wrong?', mc: '🅰️ Choose the answer', ask: '❓ Which question?', pron: '🔊 Different underlined sound?', stress: '🔊 Different main stress?', rw: '✍️ Choose the best rewrite' };
function mcQuestion(it) {
  const oneGap = (it.t === 'gap' || (it.t === 'mc' && it.s.includes('___') && !it.a[0].includes(' / ')));
  const prompt = it.t === 'gap' || (it.t === 'mc' && it.s.includes('___')) ? gapHtml(it.s) : it.t === 'ask' ? `💬 “${esc(it.s)}”` : nlHtml(uEsc(it.s));
  return {
    prompt: `<div class="qsub">${MC_SUB[it.t] || ''}</div><div class="qtext">${prompt}</div>`,
    answer: oneGap ? gapHtml(it.s, it.a[0]) : `<b>${uEsc(it.x || it.a[0])}</b>`,
    opts: shuffle(it.a.map((t, i) => ({ html: uEsc(t), ok: i === 0 }))),
  };
}
function makeDeckQ(deck, entry, types, cats, noSpell) {
  if (entry.k === 'mc') return mcQuestion(entry.item);
  if (entry.k !== 'w') return gapQuestion(entry.item, entry.k);
  const w = entry.item;
  let wt = types.filter(t => WORD_TYPES.includes(t)).filter(t =>
    (t !== 'spell' || (!noSpell && canSpell(w))) && (!['pic', 'word2pic'].includes(t) || w.img) && (t !== 'def' || w.en));
  if (!wt.length) wt = ['vi'];
  return deckQuestion(deck, w, wt[Math.floor(Math.random() * wt.length)], deck.words.filter(x => cats.includes(x.c)));
}
function deckQuestion(deck, word, type, pool) {
  const answer = `${word.img ? imgTag(word.img, 'mini') + ' ' : ''}<b>${esc(word.w)}</b> – ${esc(word.vi)}`;
  if (type === 'spell') return { spell: word.w, answer, prompt: `<div class="qsub">🔠 Spell the word:</div><div class="qtext">${esc(word.vi)}</div>` };
  const opts = shuffle([word, ...pickDistractors(deck, word, 3, pool)]);
  if (type === 'en2vi') return {
    answer, prompt: `<div class="qsub">🇻🇳 What does it mean?</div><div class="qtext">${esc(word.w)}</div>`,
    opts: opts.map(w => ({ html: esc(w.vi), ok: w === word })),
  };
  if (type === 'word2pic') return {
    pics: true, answer,
    prompt: `<div class="qsub">🔤 Find the picture:</div><div class="qtext">${esc(word.w)}</div>`,
    opts: opts.map(w => ({ html: imgTag(w.img), ok: w === word })),
  };
  const prompt = type === 'pic' ? `${imgTag(word.img, 'qimg')}<div class="qsub">What is this?</div>`
    : type === 'vi' ? `<div class="qsub">💬 Which word is…</div><div class="qtext">${esc(word.vi)}</div>`
    : `<div class="qsub">📖 Which word means…</div><div class="qtext def">“${esc(word.en)}”</div>`;
  return { prompt, answer, opts: opts.map(w => ({ html: esc(w.w), ok: w === word })) };
}
function textQuestion(q) {
  return { prompt: `<div class="qtext">${esc(q.q)}</div>`, answer: `<b>${esc(q.a[0])}</b>`, opts: shuffle(q.a.map((t, i) => ({ html: esc(t), ok: i === 0 }))) };
}

function parseQuestions(text) {
  const qs = [], errors = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const s = line.trim();
    if (!s || s.startsWith('#')) return;
    const parts = s.split('|').map(x => x.trim()).filter(Boolean);
    if (parts.length < 3) { errors.push(i + 1); return; }
    qs.push({ q: parts[0], a: parts.slice(1, 5) });
  });
  return { qs, errors };
}

// ---------- Rương ----------
const PRIZES = [
  { type: 'add', n: 10, w: 18, icon: '🪙', label: '+10' },
  { type: 'add', n: 20, w: 16, icon: '🪙', label: '+20' },
  { type: 'add', n: 30, w: 12, icon: '💰', label: '+30' },
  { type: 'add', n: 50, w: 8, icon: '💰', label: '+50' },
  { type: 'add', n: 100, w: 3, icon: '💎', label: '+100' },
  { type: 'mul', n: 2, w: 6, icon: '✨', label: 'Double!' },
  { type: 'mul', n: 3, w: 2, icon: '🌟', label: 'Triple!' },
  { type: 'steal', w: 12, icon: '🦝', label: 'Steal!' },
  { type: 'swap', w: 4, icon: '🔄', label: 'Swap!' },
  { type: 'lose', w: 6, icon: '💸', label: 'Oops! -10%' },
  { type: 'none', w: 8, icon: '🕸️', label: 'Empty' },
];
function rollPrize() {
  let r = Math.random() * PRIZES.reduce((s, p) => s + p.w, 0);
  for (const p of PRIZES) if ((r -= p.w) < 0) return p;
  return PRIZES[0];
}
// C (cô 18/12): 3 hạng rương nhìn thấy trước – gỗ an toàn, bạc có trộm / ×2, vàng = 💎 hoặc 💣 (liều thì to)
const P_ = (label) => PRIZES.find(p => p.label === label);
const TIERS = [
  { name: 'Wood', hint: ['ui-coins'], pool: [['+10', 6], ['+20', 6], ['+30', 4], ['Empty', 2]] },
  { name: 'Silver', hint: ['mys-bag', 'mys-thief'], pool: [['+30', 4], ['+50', 5], ['Steal!', 5], ['Double!', 3], ['Empty', 2], ['Oops! -10%', 1]] },
  { name: 'Gold', hint: ['mys-gem', 'mys-bomb'], pool: [['+100', 4], ['Triple!', 2], ['Double!', 3], ['Swap!', 2], ['Oops! -10%', 4], ['Empty', 3]] },
];
const PRIZE_ART = { '+10': 'mys-coins', '+20': 'mys-coins', '+30': 'mys-bag', '+50': 'mys-bag', '+100': 'mys-gem', 'Double!': 'mys-x2', 'Triple!': 'mys-x2', 'Steal!': 'mys-thief', 'Swap!': 'mys-swap', 'Oops! -10%': 'mys-bomb' };
const RARITY = p => p.n >= 100 || p.n === 3 ? ['legend', 'LEGENDARY!'] : p.type === 'mul' || p.type === 'swap' ? ['epic', 'EPIC!'] : p.n >= 50 || p.type === 'steal' ? ['rare', 'RARE!'] : p.type === 'lose' ? ['bad', 'TRAP!'] : p.type === 'none' ? ['bad', 'EMPTY…'] : ['common', 'NICE!'];
const rollTier = () => { const r = Math.random(); return r < 0.5 ? 0 : r < 0.85 ? 1 : 2; };
function rollFrom(t) { const pool = TIERS[t].pool; let r = Math.random() * pool.reduce((s, x) => s + x[1], 0); for (const [l, w] of pool) if ((r -= w) < 0) return P_(l); return P_(pool[0][0]); }
const CHEST_COL = [['#c98a4b', '#dca068', '#5b3a1e', '#facc15'], ['#cbd5e1', '#eef2f7', '#64748b', '#60a5fa'], ['#f6b51e', '#ffd659', '#a0520c', '#f43f5e']];
function chestSvg(t) {
  const [b, l, m, k] = CHEST_COL[t];
  return `<svg class="tchest t${t}" viewBox="0 0 120 104" aria-hidden="true"><g stroke="#3b2410" stroke-width="4" stroke-linejoin="round">
    <rect x="10" y="50" width="100" height="48" rx="6" fill="${b}"/>${t === 0 ? '<path d="M14 66H106M14 82H106" stroke="rgba(80,45,15,.45)" stroke-width="3"/>' : ''}
    <rect x="25" y="50" width="12" height="48" fill="${m}"/><rect x="83" y="50" width="12" height="48" fill="${m}"/>
    <g class="lid"><path d="M10 52V34Q10 12 60 12Q110 12 110 34V52Z" fill="${l}"/><rect x="25" y="16" width="12" height="36" fill="${m}" stroke="none"/><rect x="83" y="16" width="12" height="36" fill="${m}" stroke="none"/></g>
    <rect x="50" y="42" width="20" height="24" rx="4" fill="${k}"/><circle cx="60" cy="53" r="3" fill="#3b2410" stroke="none"/></g></svg>`;
}

// ---------- Bảng xếp hạng (các hàng trượt lên/xuống khi đổi hạng) ----------
function renderBoard(el, list, me, rowH = 58) {
  const max = Math.max(1, ...list.map(p => p.score));
  el.style.height = list.length * rowH + 'px';
  const keep = new Set();
  list.forEach((p, i) => {
    keep.add(p.id);
    let r = [...el.children].find(c => c.dataset.id === p.id);
    if (!r) {
      r = document.createElement('div');
      r.className = 'lb-row'; r.dataset.id = p.id;
      r.innerHTML = '<span class="rk"></span><span class="av"></span><div class="bar"><div class="fill"></div><span class="nm"></span></div><b class="sc"></b>';
      r.style.transform = `translateY(${i * rowH}px)`;
      el.appendChild(r);
    }
    r.style.transform = `translateY(${i * rowH}px)`;
    r.style.height = rowH - 8 + 'px';
    r.querySelector('.rk').textContent = medal(i);
    r.querySelector('.av').textContent = p.avatar;
    r.querySelector('.nm').textContent = p.name;
    r.querySelector('.fill').style.width = Math.max(3, (p.score / max) * 100) + '%';
    const sc = r.querySelector('.sc');
    if (sc.textContent !== String(p.score)) {
      sc.textContent = p.score;
      r.classList.remove('bump'); void r.offsetWidth; r.classList.add('bump');
    }
    r.classList.toggle('me', p.id === me);
    r.classList.toggle('off', !p.online);
  });
  [...el.children].forEach(c => { if (!keep.has(c.dataset.id)) c.remove(); });
}

// ---------- Bản đồ đua thuyền (canvas 2D, race2d.js) ----------
function renderRace(el, list, me, track = false, fit = false) {
  if (!el) return;
  if (!el._scene) { el.innerHTML = '<canvas class="seacv"></canvas>'; el._scene = new SeaRace(el.firstChild, { goal: GOAL, track, fit }); }
  el._scene.update(list, me);
}
const heartsHtml = n => '❤️'.repeat(Math.max(0, n)) + '🖤'.repeat(Math.max(0, HEARTS - n));
const THEMES = { shop: 'shopmode', defend: 'defmode', animal: 'animalmode', cream: 'creammode', race: 'seamode', boss: 'bossmode', bomb: 'bombmode', tug: 'tugmode', draw: 'drawmode', lava: 'lavamode', board: 'boardmode', duel: 'duelmode', land: 'landmode', king: 'kingmode', fish: 'fishmode' };
function setTheme(md) { [...Object.values(THEMES), 'ghostmode', 'splitplay'].forEach(c => document.body.classList.remove(c)); if (THEMES[md]) document.body.classList.add(THEMES[md]); }
const replay = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const byJoin = list => [...list].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));

// ---------- 🐙 Boss / 💣 Bom / 🪢 Kéo co: cảnh 2D canvas (scenes2d.js) ----------
function sceneOf(el, Cls, opt = {}) {
  if (!el) return null;
  if (!el._scene) { el.innerHTML = '<canvas class="scv"></canvas>'; el._scene = new Cls(el.firstChild, { sfx, now: () => api.now(), ...opt }); }
  return el._scene;
}
function renderBoss(el, game, list) {
  const bi = bossInfo(game, list); if (!bi) return;
  const ch = game.boss?.ch || null, got = ch?.st === 'on' ? list.reduce((s, p) => s + (p.right || 0), 0) - ch.from : 0;
  sceneOf(el, BossFight)?.update({ ...bi, e: bi.done ? '🏆' : bi.boss.e, name: bi.boss.name, ch, got }, list);
}
function renderBomb(el, game, list) { sceneOf(el, BombParty)?.update(list, game.bomb, game.result); }
function renderTug(el, game, list) { sceneOf(el, TugWar)?.update(list, tugInfo(game, list), game.result); }
function renderLava(el, game, list) { sceneOf(el, LavaTower)?.update(list, lavaInfo(game, list), game.result); }

function resultBanner(game, me) {
  const r = game.result, md = game.mode;
  if (md === 'boss' && r) return r.win ? `<div class="banner win">🏆 The class beat all ${r.n} bosses!</div>`
    : `<div class="banner lose">${BOSSES[Math.min(r.lvl, BOSSES.length - 1)].e} The ${esc(BOSSES[Math.min(r.lvl, BOSSES.length - 1)].name)} got away with ❤️ ${r.left} left… Bosses beaten: <b>${r.lvl}/${r.n}</b></div>`;
  if (md === 'bomb' && r) {
    const ps = playersOf(game), w = ps.find(p => p.id === r.win), alive = ps.filter(p => toArr(r.alive).includes(p.id));
    if (w && alive.length === 1) return `<div class="banner win">👑 ${w.avatar} ${esc(w.name)} is the last one standing! +${BOMB_WIN}${me === w.id ? ' 🎉' : ''}</div>`;
    return alive.length ? `<div class="banner">⏰ Time’s up! Survivors +${BOMB_SURVIVE}: ${alive.map(p => p.avatar + ' ' + esc(p.name)).join(', ')}</div>` : '<div class="banner lose">💥 Nobody survived!</div>';
  }
  if (md === 'duel' && r) {
    const c = playersOf(game).find(p => p.id === r.champ);
    return c ? `<div class="banner win">🏆 ${c.avatar} ${esc(c.name)} is the ${r.time ? 'last one standing' : 'CHAMPION'}!${me === c.id ? ' 🎉' : ''}</div>` : '';
  }
  if ((md === 'animal' || md === 'cream') && game.status === 'ended') {
    const top = playersOf(game).sort((a, b) => b.score - a.score)[0];
    if (top && top.score > 0) return `<div class="banner win">${md === 'animal' ? `🏁 ${top.avatar} ${esc(top.name)} ${top.score >= GOAL ? 'crossed the finish line first' : 'ran the furthest'}!` : `🍦 ${top.avatar} ${esc(top.name)} built the tallest tower: <b>${top.score}</b> scoops!`}${me === top.id ? ' 🎉' : ''}</div>`;
  }
  if ((md === 'shop' || md === 'defend') && game.status === 'ended') {
    const top = playersOf(game).sort((a, b) => b.score - a.score)[0];
    if (top && top.score > 0) return `<div class="banner win">${md === 'shop' ? '🍨' : '🛡️'} ${top.avatar} ${esc(top.name)} ${md === 'shop' ? 'has the best ice-cream shop' : 'is the best defender'}: <b>${top.score} 🪙</b>!</div>`;
  }
  if ((md === 'fish' || md === 'land') && game.status === 'ended') {
    const top = playersOf(game).sort((a, b) => b.score - a.score)[0];
    if (top && top.score > 0) return `<div class="banner win">${md === 'fish' ? `🎣 ${top.avatar} ${esc(top.name)} caught the most: <b>${top.score} lb</b>!` : `🗺️ ${top.avatar} ${esc(top.name)} owns the biggest land: <b>${top.score}</b> squares!`}${me === top.id ? ' 🎉' : ''}</div>`;
  }
  if (md === 'king' && r) { const k = playersOf(game).find(p => p.id === r.king); return k ? `<div class="banner win">👑 ${k.avatar} ${esc(k.name)} ended the game as King!</div>` : ''; }
  if (md === 'lava' && r) return r.win ? `<div class="banner win">🏆 The tower survived! The class built <b>${r.h}</b> blocks 🧱${r.h ? '' : ''}</div>`
    : `<div class="banner lose">🌋 The lava got the tower at <b>${r.h}</b> blocks… Try again!</div>`;
  if (md === 'tug' && r) {
    if (!(r.team === 0 || r.team === 1)) return '<div class="banner">🤝 It’s a draw!</div>';
    const t = TEAMS[r.team], mine = me ? game.players?.[me]?.team : null;
    return `<div class="banner win" style="background:${t.c}">${t.e} ${t.name} wins!${mine === 0 || mine === 1 ? (mine === r.team ? ' 🎉 Your team won!' : ' 😅 Good try!') : ''}</div>`;
  }
  return '';
}
const SCORE_LBL = { shop: '🪙 Coins', defend: '🪙 Coins', boss: '⚔️ Damage', tug: '💪 Pulls', race: '🚢 Steps', lava: '🧱 Blocks', land: '🚩 Squares', fish: '🐟 Pounds (lb)' };
const nameTag = (game, p) => (game.mode === 'tug' && TEAMS[p.team] ? TEAMS[p.team].e + ' ' : '') + `${p.avatar} ${esc(p.name)}` + (game.mode === 'bomb' && p.booms ? ` <small>💥×${p.booms}</small>` : '');

// ---------- 🏅 Meme cho từng em ở màn kết quả (hình ChatGPT art/meme-*.webp) ----------
function memeAwards(game, list) {
  const out = new Map(), used = new Set(), n = list.length;
  const acc = p => (p.right + p.wrong ? p.right / (p.right + p.wrong) : 0);
  const free = () => list.filter(p => !out.has(p.id));
  const give = (p, k, top, bot) => { if (!p || out.has(p.id) || used.has(k)) return false; out.set(p.id, { k, top, bot }); used.add(k); return true; };
  if (list[0]?.score > 0) give(list[0], 'doge', 'TOO EASY', '#1 😎');
  if (game.mode === 'bomb') free().filter(p => p.booms).sort((a, b) => b.score - a.score).slice(0, 1).forEach(p => give(p, 'fine', 'THIS IS FINE', 'BOOM 💥 → 👻'));
  const best = free().filter(p => p.right >= 3).sort((a, b) => acc(b) - acc(a))[0];
  if (best && acc(best) >= 0.8) give(best, 'stonks', 'STONKS', Math.round(acc(best) * 100) + '% RIGHT');
  const most = free().sort((a, b) => b.right - a.right)[0];
  if (most && most.right >= 5) give(most, 'buff', 'BIG BRAIN', most.right + ' RIGHT ANSWERS');
  if (n >= 3) give(free().includes(list[n - 1]) ? list[n - 1] : null, 'cry', 'I TRIED', 'NEXT TIME! 👍');
  const wr = free().sort((a, b) => b.wrong - a.wrong)[0];
  if (wr && wr.wrong >= 3) give(wr, 'dizzy', 'BRAIN LOADING…', wr.wrong + ' WRONG');
  const rest = [['shock', r => (r === 1 ? 'WAIT… #2?!' : 'WAIT, WHAT?!')], ['hamster', () => 'SO CLOSE…'], ['buff', () => 'BIG BRAIN'], ['stonks', () => 'STONKS'], ['cry', () => 'I TRIED'], ['dizzy', () => 'BRAIN LOADING…'], ['fine', () => 'THIS IS FINE']];
  free().forEach(p => { const r = list.indexOf(p); if (!rest.some(([k, t]) => give(p, k, t(r), '#' + (r + 1)))) out.set(p.id, { k: 'hamster', top: 'SO CLOSE…', bot: '#' + (r + 1) }); });
  return out;
}
function memeCard(p, rank, m, big = false) {
  return `<div class="meme ${big ? 'big' : ''}" style="--r:${big ? 0 : ((rank * 37) % 7) - 3}deg;--d:${rank * 0.12}s">
    <div class="mimg mk-${m.k}"><img src="${artUrl('meme-' + m.k)}" alt=""><div class="mt">${esc(m.top)}</div><div class="mb">${esc(m.bot)}</div></div>
    <div class="mwho">${medal(rank)} ${p.avatar} ${esc(p.name)} · <b>${p.score}</b></div></div>`;
}
const memesHtml = (game, list) => { const a = memeAwards(game, list); return `<div class="memes">${list.map((p, i) => memeCard(p, i, a.get(p.id))).join('')}</div>`; };

function podiumHtml(list) {
  const slots = [list[1], list[0], list[2]];
  return `<div class="podium">${slots.map((p, k) => p ? `
    <div class="pod pod${[2, 1, 3][k]}">
      <div class="pav">${p.avatar}</div><div class="pnm">${esc(p.name)}</div><div class="psc">${p.score}</div>
      <div class="pblock">${medal([1, 0, 2][k])}</div>
    </div>` : '<div class="pod"></div>').join('')}</div>`;
}

// =================== GIÁO VIÊN ===================
function hostSetup() {
  stopAll();
  SS.del('hostPin');
  const sets = LS.get('sets', []);
  let mins = LS.get('mins', 5);
  let deckTypes = LS.get('deckTypes', Object.keys(QTYPES));
  let deckCats = LS.get('deckCats', null);
  const qMode = new URLSearchParams(location.search).get('mode');
  let mode = MODES[qMode] ? qMode : MODES[LS.get('mode', 'treasure')] ? LS.get('mode', 'treasure') : 'treasure';
  let deck = null, bTeams = LS.get('bTeams', 2), bBoxes = LS.get('bBoxes', 16);
  SS.del('board');
  music(null); controls(true);
  $app.innerHTML = `
    <div class="card setup">
      <h1>🎓 New game</h1>
      <div class="lbl">🎮 Game mode</div>
      <div id="modes">${MODE_GROUPS.map(([g, sub, ks]) => `<div class="mgroup gfont">${g} <small>· ${sub}</small></div><div class="mcards">${ks.filter(k => MODES[k]).map(modeCard).join('')}</div>`).join('')}
        ${Object.keys(MODES).some(k => !MODE_GROUPS.some(g => g[2].includes(k))) ? `<div class="mcards">${Object.keys(MODES).filter(k => !MODE_GROUPS.some(g => g[2].includes(k))).map(modeCard).join('')}</div>` : ''}</div>
      <div id="modeHint" class="hint"></div>
      <label class="lbl">📚 Questions <select id="sel"></select></label>
      <div id="pasteBox">
        <input id="title" placeholder="Set name (e.g. Unit 2 – Present Simple)">
        <textarea id="qs" rows="12" spellcheck="false"></textarea>
        <div class="hint">One question per line: <code>Question | RIGHT answer | wrong | wrong | wrong</code> (2–4 answers). Lines starting with # are skipped. Answers are shuffled.</div>
        <div id="info" class="info"></div>
        <div class="row"><button id="save" class="ghost">💾 Save set</button><button id="del" class="ghost">🗑️ Delete set</button></div>
      </div>
      <div id="deckBox" hidden>
        <div id="deckPrev" class="deckprev"></div>
        <div class="lbl">❓ Question types (mixed)</div>
        <div class="chips" id="dTypes"></div>
        <div class="lbl">🏷️ Topics</div>
        <div class="chips" id="dCats"></div>
        <div id="dInfo" class="info"></div>
      </div>
      <div id="boardOpts" hidden>
        <div class="lbl">👥 Teams</div>
        <div class="chips" id="bTeams">${[2, 3, 4].map(n => `<button data-n="${n}" class="chip">${BTEAMS.slice(0, n).map(t => t.e).join('')} ${n} teams</button>`).join('')}</div>
        <div class="lbl">🎁 Boxes</div>
        <div class="chips" id="bBoxes">${[12, 16, 20, 24].map(n => `<button data-n="${n}" class="chip">${n} boxes</button>`).join('')}</div>
      </div>
      <div class="lbl" id="minsLbl">⏱️ Game time</div>
      <div class="chips" id="mins">${[3, 5, 7, 10, 15].map(m => `<button data-m="${m}" class="chip">${m} min</button>`).join('')}</div>
      <button id="create" class="big">🚀 Create game</button>
    </div>`;
  const sel = $('#sel'), title = $('#title'), ta = $('#qs'), info = $('#info');
  const fillSel = id => {
    sel.innerHTML = `<optgroup label="Picture word sets">${Object.entries(DECKS).map(([k, d]) => `<option value="deck:${k}">🖼️ ${esc(d.title)}</option>`).join('')}</optgroup>` +
      `<optgroup label="My question sets"><option value="">📘 Sample set</option>` +
      sets.map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('') +
      `<option value="__new">➕ New set (empty)</option></optgroup>`;
    sel.value = id && (sets.some(s => s.id === id) || DECKS[id.slice(5)]) ? id : '';
  };
  const activeTypes = () => deck ? deckTypes.filter(t => (DECKS[deck.id]?.types || []).includes(t)) : [];
  const deckWords = () => deck ? deckPool(deck, deckCats, activeTypes()) : [];
  const showDeck = () => {
    $('#dTypes').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', deckTypes.includes(b.dataset.t)));
    $('#dCats').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', deckCats.includes(b.dataset.c)));
    const n = deckWords().length, nt = activeTypes().length;
    $('#dInfo').innerHTML = n >= 4 && nt ? `✅ <b>${n}</b> questions · ${nt} question type${nt > 1 ? 's' : ''}` : '⚠️ Pick at least 1 question type and 4 words';
  };
  const setMode = m => {
    mode = m; LS.set('mode', m);
    $('#modes').querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    $('#modeHint').textContent = MODE_HINT[m];
    $('#boardOpts').hidden = m !== 'board'; $('#mins').hidden = $('#minsLbl').hidden = m === 'board';
  };
  const setB = () => {
    $('#bTeams').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', +b.dataset.n === bTeams));
    $('#bBoxes').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', +b.dataset.n === bBoxes));
  };
  setB();
  $('#bTeams').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { bTeams = +b.dataset.n; LS.set('bTeams', bTeams); setB(); } };
  $('#bBoxes').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { bBoxes = +b.dataset.n; LS.set('bBoxes', bBoxes); setB(); } };
  const load = async () => {
    const isDeck = sel.value.startsWith('deck:');
    $('#pasteBox').hidden = isDeck; $('#deckBox').hidden = !isDeck;
    LS.set('lastSet', sel.value);
    if (isDeck) {
      deck = await loadDeck(sel.value.slice(5));
      if (!deckCats || !deckCats.some(c => deck.cats[c])) deckCats = Object.keys(deck.cats);
      const dt = DECKS[deck.id].types;
      if (!deckTypes.some(t => dt.includes(t))) deckTypes = [...dt];
      $('#dTypes').innerHTML = dt.map(k => `<button data-t="${k}" class="chip">${QTYPES[k]}</button>`).join('');
      $('#dCats').innerHTML = Object.entries(deck.cats).map(([k, v]) => `<button data-c="${k}" class="chip">${esc(v)} <small>${deck.words.filter(w => w.c === k).length + (deck.qs || []).filter(q => q.c === k).length}</small></button>`).join('');
      $('#deckPrev').innerHTML = deck.words[0]?.img
        ? shuffle(deck.words).slice(0, 8).map(w => `<img src="${w.img}" alt="" title="${esc(w.w)}">`).join('')
        : deck.qs?.length ? `<div class="wordprev">${shuffle(deck.qs.slice()).slice(0, 6).map(q => `<span>${uEsc(q.s.replace('___', '…'))}</span>`).join('')}</div>`
        : `<div class="wordprev">${shuffle(deck.words).slice(0, 10).map(w => `<span>${esc(w.w)}</span>`).join('')}</div>`;
      showDeck();
      return;
    }
    const s = sets.find(s => s.id === sel.value);
    if (sel.value === '__new') { title.value = ''; ta.value = ''; }
    else if (s) { title.value = s.title; ta.value = s.text; }
    else { title.value = 'Sample – Present Simple'; ta.value = SAMPLE; }
    LS.set('lastSet', sel.value);
    showInfo();
  };
  const showInfo = () => {
    const { qs, errors } = parseQuestions(ta.value);
    info.innerHTML = `✅ <b>${qs.length}</b> questions` + (errors.length ? ` · ⚠️ line ${errors.join(', ')}: wrong format (need at least: question | right | wrong)` : '');
  };
  const setMins = m => { mins = m; LS.set('mins', m); $('#mins').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', +b.dataset.m === m)); };
  fillSel(LS.get('lastSet', 'deck:gs10')); load(); setMins(mins); setMode(mode);
  sel.onchange = load;
  $('#modes').onclick = e => { const b = e.target.closest('[data-mode]'); if (!b) return; setMode(b.dataset.mode); if (['shop', 'defend'].includes(b.dataset.mode) && mins < 12) setMins(15); }; // 2 game kinh tế cần ~15 phút
  ta.oninput = showInfo;
  $('#dTypes').onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    deckTypes = deckTypes.includes(b.dataset.t) ? deckTypes.filter(t => t !== b.dataset.t) : [...deckTypes, b.dataset.t];
    LS.set('deckTypes', deckTypes); showDeck();
  };
  $('#dCats').onclick = e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    deckCats = deckCats.includes(b.dataset.c) ? deckCats.filter(c => c !== b.dataset.c) : [...deckCats, b.dataset.c];
    LS.set('deckCats', deckCats); showDeck();
  };
  $('#mins').onclick = e => { const b = e.target.closest('[data-m]'); if (b) setMins(+b.dataset.m); };
  $('#save').onclick = () => {
    const t = title.value.trim() || 'Untitled set';
    let s = sets.find(s => s.id === sel.value);
    if (!s) { s = { id: 's' + Date.now().toString(36) }; sets.push(s); }
    s.title = t; s.text = ta.value;
    LS.set('sets', sets); fillSel(s.id); LS.set('lastSet', s.id);
    toast('💾 Saved');
  };
  $('#del').onclick = () => {
    const i = sets.findIndex(s => s.id === sel.value);
    if (i < 0) return toast('This set can’t be deleted');
    if (!confirm('Delete "' + sets[i].title + '"?')) return;
    sets.splice(i, 1); LS.set('sets', sets); fillSel(''); load();
  };
  $('#create').onclick = async () => {
    let room;
    if (sel.value.startsWith('deck:')) {
      const n = deckWords().length;
      if (n < 4 || !activeTypes().length) return toast('⚠️ Pick at least 1 question type and 4 words');
      room = { title: deck.title, deck: deck.id, types: activeTypes(), cats: deckCats, qcount: n };
    } else {
      const { qs } = parseQuestions(ta.value);
      if (qs.length < 2) return toast('⚠️ Need at least 2 questions');
      room = { title: title.value.trim() || 'Treasure Quiz', questions: qs, qcount: qs.length };
    }
    room.mode = mode;
    if (mode === 'draw' && room.deck && !deck?.words?.length) return toast('🎨 Draw & guess needs a word set with words (not sentences)');
    if (mode === 'draw' && !room.deck) return toast('🎨 Draw & guess needs a word set (🖼️ Picture word sets)');
    if (mode === 'board') return boardGame({ ...room, nTeams: bTeams, nBoxes: bBoxes });
    const btn = $('#create'); btn.disabled = true;
    try {
      let pin;
      for (let i = 0; i < 10; i++) {
        pin = String(100000 + Math.floor(Math.random() * 900000));
        if (!(await api.get(`games/${pin}/host`))) break;
      }
      await api.set(`games/${pin}`, { ...room, host: api.uid, status: 'lobby', duration: mins * 60, createdAt: api.now() });
      hostGame(pin);
    } catch (e) { console.error(e); toast('❌ Could not create the game: ' + esc(e.message)); btn.disabled = false; }
  };
}

// =================== 🎁 BẢNG Ô BÍ ẨN: chơi theo đội trên 1 màn chiếu, không cần điện thoại (lưu trong sessionStorage) ===================
const BTEAMS = [{ name: 'Red Foxes', e: '🦊', c: '#e0364f' }, { name: 'Blue Sharks', e: '🦈', c: '#3563e9' }, { name: 'Green Frogs', e: '🐸', c: '#16a34a' }, { name: 'Yellow Bees', e: '🐝', c: '#d99a00' }];
const BOX_PRIZES = [
  { t: 'add', n: 10, w: 22, img: 'mys-coins', label: '+10' },
  { t: 'add', n: 20, w: 18, img: 'mys-coins', label: '+20' },
  { t: 'add', n: 30, w: 12, img: 'mys-bag', label: '+30' },
  { t: 'add', n: 50, w: 5, img: 'mys-gem', label: '+50' },
  { t: 'mul', n: 2, w: 7, img: 'mys-x2', label: 'Double your points!' },
  { t: 'steal', n: 20, w: 11, img: 'mys-thief', label: 'Steal 20 points!' },
  { t: 'swap', w: 5, img: 'mys-swap', label: 'Swap points!' },
  { t: 'bomb', n: 20, w: 10, img: 'mys-bomb', label: 'BOOM! −20' },
  { t: 'give', n: 10, w: 5, img: 'mys-give', label: 'Give 10 to a team' },
];
const rollBox = () => { let r = Math.random() * BOX_PRIZES.reduce((s, p) => s + p.w, 0); for (let i = 0; i < BOX_PRIZES.length; i++) if ((r -= BOX_PRIZES[i].w) < 0) return i; return 0; };
function boardGame(room) {
  stopAll();
  let B = room.tiles ? room : {
    ...room, turn: 0, qi: 0, order: null,
    teams: BTEAMS.slice(0, room.nTeams || 2).map(t => ({ ...t, score: 0 })),
    tiles: Array.from({ length: room.nBoxes || 16 }, () => ({ p: rollBox(), st: 0 })), // st: 0 đóng, 1 mở (đúng), 2 hỏng (sai)
  };
  const save = () => SS.set('board', B);
  save();
  let deck = null, Q = null, busy = false;
  music('game'); controls(true);
  const cols = { 12: 6, 16: 8, 20: 10, 24: 8 }[B.tiles.length] || 8;
  $app.innerHTML = `
    <div class="bwrap">
      <div class="btop"><div class="htitle">🎁 ${esc(B.title)}</div><button id="bend" class="ghost small">🏁 Finish</button></div>
      <div id="bteams" class="bteams"></div>
      <div id="bgrid" class="bgrid" style="--cols:${cols}"></div>
      <div id="bmodal" class="bmodal" hidden></div>
    </div>`;
  setTheme('board');
  const pool = () => game0.deck ? deckPool(deck, B.cats || [], B.types || []) : textPool(B.questions);
  const game0 = B;
  const nextQ = () => {
    const P = pool();
    if (!B.order || B.qi >= B.order.length) { B.order = shuffle(P.map((_, i) => i)); B.qi = 0; }
    const e = P[B.order[B.qi++]];
    const q = B.deck ? makeDeckQ(deck, e, B.types || [], B.cats || [], true) : textQuestion(e.item);
    return q;
  };
  const teamsHtml = () => B.teams.map((t, i) => `<div class="bteam ${i === B.turn ? 'turn' : ''}" style="--tc:${t.c}"><span class="be">${t.e}</span><span class="bn">${esc(t.name)}</span><b class="bs" data-k="${i}">${t.score}</b>${i === B.turn ? '<i class="bturn">🎯 Your turn!</i>' : ''}</div>`).join('');
  const draw = () => {
    $('#bteams').innerHTML = teamsHtml();
    $('#bgrid').innerHTML = B.tiles.map((t, i) => `<button class="btile st${t.st}" data-i="${i}" ${t.st ? 'disabled' : ''}>
      ${t.st === 1 ? `<img src="${artUrl(BOX_PRIZES[t.p].img)}" alt=""><small>${esc(BOX_PRIZES[t.p].label)}</small>` : t.st === 2 ? '<span class="bx">✗</span>' : `<img src="${artUrl('mys-box' + (i % 3))}" alt=""><span class="bnum">${i + 1}</span>`}</button>`).join('');
    if (B.tiles.every(t => t.st)) setTimeout(finish, 900);
  };
  const bump = k => { const el = $(`#bteams [data-k="${k}"]`); if (el) replay(el, 'bump'); };
  const modal = html => { const m = $('#bmodal'); m.hidden = !html; m.innerHTML = html || ''; };
  const open = i => {
    if (busy) return;
    const tile = B.tiles[i], T = B.teams[B.turn];
    Q = nextQ(); save(); sfx('pop');
    modal(`<div class="bq" style="--tc:${T.c}">
      <div class="bqhead"><span>${T.e} ${esc(T.name)}</span><span>🎁 Box ${i + 1}</span><button class="bx2" id="bclose" title="Close (no answer)">✕</button></div>
      <div class="qcard">${Q.prompt}</div>
      <div class="answers ${Q.pics ? 'pics' : ''}">${Q.opts.map((o, k) => `<button class="ans ${Q.pics ? 'pic' : ''}" data-k="${k}" style="--c:${COLORS[k]}">${Q.pics ? '' : `<span class="shape">${SHAPES[k]}</span>`}<span>${o.html}</span></button>`).join('')}</div>
      <div id="bres" class="bres"></div></div>`);
    $('#bclose').onclick = () => { modal(null); };
    $('#bmodal').querySelectorAll('.ans').forEach(b => b.onclick = () => {
      if (busy || $('#bmodal').querySelector('.ans.right')) return;
      const k = +b.dataset.k, ok = Q.opts[k].ok;
      $('#bmodal').querySelectorAll('.ans').forEach((x, j) => x.classList.add(Q.opts[j].ok ? 'right' : j === k ? 'wrong' : 'dim'));
      $('#bclose').hidden = true;
      if (!ok) {
        sfx('wrong'); tile.st = 2; save();
        $('#bres').innerHTML = `<div class="msg bad">❌ The answer is: ${Q.answer}</div><button class="big" id="bnext">Next team ▶</button>`;
        return $('#bnext').onclick = endTurn;
      }
      sfx('correct'); busy = true;
      setTimeout(() => reveal(tile), 700);
    });
  };
  const reveal = tile => {
    const pr = BOX_PRIZES[tile.p], me = B.turn, T = B.teams[me], others = B.teams.map((t, k) => ({ t, k })).filter(x => x.k !== me);
    tile.st = 1; document.querySelector('.bq')?.classList.add('rev');
    $('#bres').innerHTML = `<div class="bprize"><img class="bopen" src="${artUrl('mys-open')}" alt=""><img class="bpimg" src="${artUrl(pr.img)}" alt=""><b>${esc(pr.label)}</b></div><div id="bact"></div>`;
    sfx('open');
    const done = line => { busy = false; save(); $('#bteams').innerHTML = teamsHtml(); $('#bact').innerHTML = `<div class="msg">${line}</div><button class="big" id="bnext">Next team ▶</button>`; $('#bnext').onclick = endTurn; };
    setTimeout(() => {
      if (pr.t === 'add') { T.score += pr.n; sfx(pr.n >= 50 ? 'jackpot' : 'coins'); done(`${T.e} +${pr.n} points!`); return bump(me); }
      if (pr.t === 'mul') { const d = T.score; T.score *= 2; sfx('magic'); done(d ? `✨ ${T.e} ${d} → ${T.score}!` : '✨ Double of 0 is… 0 😅'); return bump(me); }
      if (pr.t === 'bomb') { const d = Math.min(T.score, pr.n); T.score -= d; sfx('boom'); replay(document.body, 'boomshake'); done(d ? `💥 ${T.e} −${d} points…` : '💥 BOOM! …but you had 0 points 😆'); return bump(me); }
      const ask = pr.t === 'steal' ? '🦝 Steal 20 points from…' : pr.t === 'swap' ? '🔄 Swap points with…' : '🎁 Give 10 points to…';
      $('#bact').innerHTML = `<div class="msg">${ask}</div><div class="targets">${others.map(({ t, k }) => `<button class="target" data-k="${k}" style="--tc:${t.c}"><span>${t.e}</span>${esc(t.name)}<b>${t.score}</b></button>`).join('')}</div>
        ${pr.t === 'swap' ? '<button class="ghost small" id="bkeep">⏭️ Keep our points</button>' : ''}`;
      sfx(pr.t === 'steal' ? 'steal' : 'swap');
      const kp = $('#bkeep'); if (kp) kp.onclick = () => done('⏭️ Kept your points!');
      $('#bact').querySelectorAll('.target').forEach(b => b.onclick = () => {
        const k = +b.dataset.k, O = B.teams[k];
        if (pr.t === 'steal') { const d = Math.min(O.score, pr.n); O.score -= d; T.score += d; sfx('coins'); done(d ? `🦝 ${T.e} took ${d} from ${O.e}!` : `🦝 ${O.e} has 0 points 😆`); }
        else if (pr.t === 'swap') { [T.score, O.score] = [O.score, T.score]; sfx('swap'); done(`🔄 ${T.e} ${T.score} ⇄ ${O.e} ${O.score}`); }
        else { const d = Math.min(T.score, pr.n); T.score -= d; O.score += d; sfx('pop'); done(d ? `🎁 ${T.e} gave ${d} to ${O.e} 💝` : `🎁 ${T.e} has nothing to give 😅`); }
        bump(me); bump(k);
      });
    }, 650);
  };
  const endTurn = () => { modal(null); busy = false; B.turn = (B.turn + 1) % B.teams.length; save(); sfx('click'); draw(); };
  const finish = () => {
    if (!$('#bgrid')) return;
    SS.del('board'); music(null); sfx('win'); setTheme(null);
    const list = [...B.teams].map((t, i) => ({ id: 't' + i, name: t.name, avatar: t.e, score: t.score })).sort((a, b) => b.score - a.score);
    const top = list.filter(t => t.score === list[0].score);
    $app.innerHTML = `<div class="card center">
      <h1>🏆 Results</h1>
      <div class="banner win">${top.length > 1 ? '🤝 Draw: ' + top.map(t => t.avatar + ' ' + esc(t.name)).join(' & ') : `👑 ${list[0].avatar} ${esc(list[0].name)} win!`}</div>
      <div id="awards" class="scene awscene"></div>
      <table class="res"><tr><th>#</th><th>Team</th><th>Points</th></tr>${list.map((t, i) => `<tr><td>${medal(i)}</td><td>${t.avatar} ${esc(t.name)}</td><td><b>${t.score}</b></td></tr>`).join('')}</table>
      <button id="again" class="big">🔁 Play again (new boxes)</button>
      <button id="newroom" class="ghost">🆕 New game</button></div>`;
    sceneOf($('#awards'), AwardShow, { reserve: 360, minH: 300, maxH: 470 })?.update(list);
    $('#again').onclick = () => boardGame({ ...room, title: B.title, deck: B.deck, types: B.types, cats: B.cats, questions: B.questions, nTeams: B.teams.length, nBoxes: B.tiles.length, tiles: null });
    $('#newroom').onclick = hostSetup;
  };
  $('#bgrid').onclick = e => { const b = e.target.closest('.btile'); if (b && !b.disabled) open(+b.dataset.i); };
  $('#bend').onclick = () => { if (confirm('Finish the game now?')) finish(); };
  if (B.deck) loadDeck(B.deck).then(d => { deck = d; draw(); }).catch(e => toast('❌ ' + esc(e.message)));
  else draw();
}

function hostGame(pin) {
  stopAll();
  SS.set('hostPin', pin);
  const P = `games/${pin}`;
  let endRetry = 0;
  let game = null, view = null, ending = false, lastEv = null, lastSec = null, evReady = false;
  let deckH = null, svBusy = false, svShown = '', reviewSig = null;
  let bossBusy = false, bombBusy = false, teamBusy = false, lastFuse = null;
  let drBusy = false, drShown = '', drPad = null, drUsed = new Set(), lavaH = null, lavaW = 0, lavaT = 0, lavaSaved = 0;
  let duBusy = false, kingBusy = false, kingSeen = null, kingPay = 0, fishBusy = false, landBusy = false, landSeen = null, sevBusy = false;
  const seenChips = new Set();
  const modeOf = () => game?.mode || 'treasure';
  controls(true);

  listen(P, g => {
    if (!g || g.host !== api.uid) { toast('Game closed'); return hostSetup(); }
    game = g;
    if (g.deck && !deckH) loadDeck(g.deck).then(d => { deckH = d; }).catch(e => toast('❌ ' + esc(e.message)));
    if (view !== g.status) { const from = view; view = g.status; build(from); }
    update();
  });

  // ----- Sinh tử: giáo viên ra câu, chấm, trừ tim -----
  function svQuestion() {
    const lv = deckLv(game.deck), ps = playersOf(game);
    const svLv = !lv ? null : ps.length && ps.every(p => p.lv === lv[0]) ? lv[0] : lv[1];
    const pool = reviewPool(game.deck ? deckPool(deckH, game.cats || [], game.types || [], svLv) : textPool(game.questions), game, null);
    const e = pool[Math.floor(Math.random() * pool.length)];
    const Q = game.deck ? makeDeckQ(deckH, e, game.types || [], game.cats || [], true) : textQuestion(e.item);
    Q.key = e.key;
    return Q;
  }
  async function svNewRound(n) {
    if (game.deck && !deckH) return;
    let Q = svQuestion(), tries = 0;
    while (game.round && Q.answer === game.round.answer && tries++ < 5) Q = svQuestion();
    await api.update(P, { round: { n, prompt: Q.prompt, opts: Q.opts.map(o => o.html), ok: Q.opts.findIndex(o => o.ok), answer: Q.answer, key: Q.key || null, startAt: api.now(), endsAt: api.now() + SV_TIME, state: 'q' } });
  }
  async function svResolve() {
    const R = game.round, alive = playersOf(game).filter(p => p.hearts > 0);
    const res = alive.map(p => { const a = p.ans && p.ans.n === R.n ? p.ans : null; return { p, ok: !!a && a.i === R.ok, t: a && a.i === R.ok ? a.t : Infinity }; });
    let losers = res.filter(r => !r.ok), slow = false;
    if (!losers.length && res.length > 1) { losers = [res.reduce((m, r) => (r.t > m.t ? r : m))]; slow = true; }
    const spared = res.every(r => r.p.hearts - (losers.includes(r) ? 1 : 0) <= 0);
    const u = {};
    res.forEach(r => {
      u[`players/${r.p.id}/${r.ok ? 'right' : 'wrong'}`] = (r.p[r.ok ? 'right' : 'wrong'] || 0) + 1;
      if (r.ok) u[`players/${r.p.id}/score`] = r.p.score + 10;
      else if (R.key) u[`players/${r.p.id}/miss/${R.key}`] = (r.p.miss[R.key] || 0) + 1;
      if (!spared && losers.includes(r)) u[`players/${r.p.id}/hearts`] = r.p.hearts - 1;
    });
    const names = losers.map(r => `${r.p.avatar} ${r.p.name}`).join(', ');
    u['round/state'] = 'reveal';
    u['round/revealUntil'] = api.now() + SV_REVEAL;
    u['round/lost'] = spared ? [] : losers.map(r => r.p.id);
    u['round/result'] = spared ? '😮 Nobody is safe… so nobody loses a ❤️ this time!'
      : !losers.length ? '🎉 Everyone is right!' : slow ? `🐢 Slowest: ${names} → −1 ❤️` : `💔 ${names} → −1 ❤️`;
    await api.update(P, u);
  }
  async function svAfterReveal() {
    const all = playersOf(game), alive = all.filter(p => p.hearts > 0);
    if (alive.length === 0 || (all.length > 1 && alive.length <= 1)) {
      const u = { status: 'ended' };
      if (alive[0]) u[`players/${alive[0].id}/score`] = alive[0].score + 50;
      return api.update(P, u);
    }
    return svNewRound(game.round.n + 1);
  }
  function svTick() {
    if (svBusy || modeOf() !== 'survival') return;
    const R = game.round, now = api.now();
    let job = null;
    if (!R) job = () => svNewRound(1);
    else if (R.state === 'q') {
      const alive = playersOf(game).filter(p => p.hearts > 0);
      if (now >= R.endsAt || alive.every(p => p.ans && p.ans.n === R.n)) job = svResolve;
    } else if (R.state === 'reveal' && now >= R.revealUntil) job = svAfterReveal;
    if (job) { svBusy = true; Promise.resolve(job()).catch(e => console.error(e)).finally(() => { svBusy = false; }); }
  }

  // ----- 🐙 Boss: hết máu → boss tiếp theo; boss cuối → thắng -----
  // C3 (cô 18/12): boss gồng đòn ~mỗi 1 phút – cả lớp đúng đủ N câu trong 20 s = boss choáng (−12% máu), không đủ = boss đập (hồi 8%)
  function bossCharge(bi, list) {
    const B = game.boss, C = B.ch || null, now = api.now(), all = list.reduce((s, p) => s + (p.right || 0), 0);
    if (!C || C.st === 'done') {
      if (now < (C ? C.next : game.startedAt + 40000) || game.endsAt - now < 35000) return;
      const n = list.filter(p => p.online).length || list.length;
      bossBusy = true; sfx('robbed');
      api.update(P, { 'boss/ch': { st: 'on', from: all, need: Math.max(3, Math.min(8, Math.round(n * 1.5))), until: now + 20000 } }).catch(console.error).finally(() => { bossBusy = false; });
      return;
    }
    const got = all - C.from;
    if (got < C.need && now < C.until) return;
    const ok = got >= C.need, amt = Math.max(10, Math.round((bi.max * (ok ? 0.12 : 0.08)) / 5) * 5);
    bossBusy = true;
    api.update(P, { 'boss/x': (B.x || 0) + (ok ? amt : -amt), 'boss/ch': { st: 'done', ok, amt, at: now, next: now + 55000 + Math.random() * 20000 } })
      .then(() => api.push(`${P}/events`, { t: now, text: ok ? `⭐ Blocked! ${bi.boss.name} is STUNNED! −${amt} HP` : `💥 ${bi.boss.name} SMASHED you! It healed +${amt}`, kind: ok ? 'big' : 'lose' }))
      .catch(console.error).finally(() => { bossBusy = false; });
  }
  function bossTick() {
    if (bossBusy || ending) return;
    const list = playersOf(game), bi = bossInfo(game, list);
    if (!bi || bi.done) return;
    if (bi.hp > 0) return bossCharge(bi, list);
    bossBusy = true;
    const last = bi.lvl + 1 >= bi.n;
    const u = { 'boss/lvl': bi.lvl + 1, 'boss/base': (game.boss.base || 0) + bi.max };
    if (last) { ending = true; u.result = { kind: 'boss', win: true, lvl: bi.n, n: bi.n, left: 0 }; setTimeout(() => api.update(P, { status: 'ended' }), 3500); }
    sfx('jackpot');
    Promise.all([api.update(P, u), api.push(`${P}/events`, { t: api.now(), text: `${bi.boss.e} ${bi.boss.name} is defeated! 🎉`, kind: 'boss' })])
      .catch(e => console.error(e)).finally(() => { bossBusy = false; });
  }
  // ----- 💣 Bom: giáo viên giữ bom, chuyền theo yêu cầu players/x/pass, nổ khi hết giờ bí mật -----
  const fuse = () => BOMB_FUSE[0] + Math.random() * (BOMB_FUSE[1] - BOMB_FUSE[0]);
  function bombTick() {
    if (bombBusy || game.result) return;
    const B = game.bomb, now = api.now(), list = playersOf(game), live = list.filter(isAlive), on = live.filter(p => p.online);
    const pick = not => { const c = on.filter(p => p.id !== not), pool = c.length ? c : on.length ? on : live; return pool[Math.floor(Math.random() * pool.length)]?.id || null; };
    const ev = (text, target, kind) => api.push(`${P}/events`, { t: now, text, kind, ...(target ? { target } : {}) });
    let job = null;
    if (!B) job = () => api.update(P, { bomb: { n: 1, holder: pick(null), from: null, state: 'live', explodeAt: now + fuse() } });
    else if (B.state === 'live') {
      const h = list.find(p => p.id === B.holder);
      if (!h || !h.online || !isAlive(h)) {
        const id = pick(B.holder);
        if (id && id !== B.holder) job = () => api.update(P, { 'bomb/holder': id, 'bomb/from': null, 'bomb/n': B.n + 1 });
      } else if (now >= B.explodeAt) job = async () => {
        // nổ: em cầm bom thành 👻 (booms ≥ 1); còn 1 em sống → em đó thắng
        await api.transaction(`${P}/players/${h.id}`, q => { if (q === null) return null; if (!q.name) return; q.score = Math.max(0, (q.score || 0) - BOMB_LOSS); q.booms = (q.booms || 0) + 1; q.pass = null; return q; });
        const rest = live.filter(p => p.id !== h.id);
        const u = { 'bomb/state': 'boom', 'bomb/victim': h.id, 'bomb/boomUntil': now + BOOM_SHOW };
        if (rest.length <= 1 && !ending) { ending = true; u.result = { kind: 'bomb', win: rest[0]?.id || null, alive: rest.map(p => p.id) }; }
        await api.update(P, u);
        await ev(`💥 BOOM! ${h.avatar} ${h.name} is OUT 👻`, h.id, 'boom');
        if (u.result) {
          if (rest[0]) {
            await api.transaction(`${P}/players/${rest[0].id}/score`, s => (s || 0) + BOMB_WIN);
            await ev(`🏆 ${rest[0].avatar} ${rest[0].name} is the last one standing! +${BOMB_WIN}`, rest[0].id, 'win');
          }
          setTimeout(() => api.update(P, { status: 'ended' }), BOOM_SHOW + 1500);
        }
      };
      else if (h.pass && h.pass.n === B.n) {
        const to = list.find(p => p.id === h.pass.to);
        if (to && to.id !== h.id && isAlive(to)) job = () => Promise.all([
          api.update(P, { 'bomb/holder': to.id, 'bomb/from': h.id, 'bomb/n': B.n + 1, [`players/${h.id}/pass`]: null }),
          ev(`💣 ${h.avatar} ${h.name} → ${to.avatar} ${to.name}`, to.id, 'pass')]);
        else job = () => api.update(P, { [`players/${h.id}/pass`]: null });
      }
    } else if (B.state === 'boom' && now >= B.boomUntil) job = () => api.update(P, { bomb: { n: B.n + 1, holder: pick(B.victim), from: null, state: 'live', explodeAt: now + fuse() } });
    if (job) { bombBusy = true; Promise.resolve(job()).catch(e => console.error(e)).finally(() => { bombBusy = false; }); }
  }
  // ----- 🎨 Vẽ & đoán: lần lượt từng em vẽ (theo thứ tự vào phòng), máy cô chọn từ + chấm cuối lượt -----
  function drPick() {
    const pool = drawPool(deckH, game);
    let free = pool.filter(x => !drUsed.has(x.i));
    if (!free.length) { drUsed.clear(); free = pool; }
    const x = free[Math.floor(Math.random() * free.length)]; drUsed.add(x.i); return x.i;
  }
  async function drNewRound(n, prev) {
    if (!deckH) return;
    const all = byJoin(playersOf(game)), on = all.filter(p => p.online);
    if (!on.length) return;
    const k = all.findIndex(p => p.id === prev);
    const drawer = [...all.slice(k + 1), ...all.slice(0, k + 1)].find(p => p.online) || on[0];
    const u = { round: { n, drawer: drawer.id, wi: drPick(), startAt: api.now(), endsAt: api.now() + DRAW_TIME, state: 'draw' } };
    u[`players/${drawer.id}/draw`] = null; if (prev && prev !== drawer.id) u[`players/${prev}/draw`] = null;
    await api.update(P, u);
  }
  async function drResolve(why) {
    const R = game.round, list = playersOf(game), w = deckH.words[R.wi], key = 'w:' + fbKey(w.w);
    const got = list.filter(p => p.id !== R.drawer && p.gd && p.gd.n === R.n), miss = list.filter(p => p.id !== R.drawer && p.online && !(p.gd && p.gd.n === R.n));
    const d = list.find(p => p.id === R.drawer), bonus = Math.min(5, got.length) * 8, u = {};
    miss.forEach(p => { u[`players/${p.id}/wrong`] = p.wrong + 1; u[`players/${p.id}/miss/${key}`] = (p.miss[key] || 0) + 1; });
    if (d && bonus) u[`players/${d.id}/score`] = d.score + bonus;
    Object.assign(u, { 'round/state': 'reveal', 'round/revealUntil': api.now() + DRAW_REVEAL, 'round/got': got.length, 'round/of': got.length + miss.length, 'round/bonus': bonus, 'round/why': why || null });
    await api.update(P, u);
  }
  function drTick() {
    if (drBusy || modeOf() !== 'draw' || !deckH) return;
    const R = game.round, now = api.now(), list = playersOf(game);
    let job = null;
    if (!R) job = () => drNewRound(1, null);
    else if (R.state === 'draw') {
      const d = list.find(p => p.id === R.drawer), guessers = list.filter(p => p.id !== R.drawer && p.online);
      if (!d || !d.online) job = () => drResolve('left');
      else if (d.skip === R.n && !R.skipped) job = () => api.update(P, { 'round/wi': drPick(), 'round/skipped': true, 'round/startAt': now, 'round/endsAt': now + DRAW_TIME, [`players/${d.id}/draw`]: null });
      else if (now >= R.endsAt || (guessers.length && guessers.every(p => p.gd && p.gd.n === R.n))) job = () => drResolve();
    } else if (R.state === 'reveal' && now >= R.revealUntil) job = () => drNewRound(R.n + 1, R.drawer);
    if (job) { drBusy = true; Promise.resolve(job()).catch(e => console.error(e)).finally(() => { drBusy = false; }); }
  }
  function drShow(list) {
    const R = game.round, w = R && deckH?.words[R.wi], now = api.now();
    const cv = $('#dcv'); if (!cv) return;
    if (!drPad || drPad.cv !== cv) drPad = new DrawPad(cv);
    const d = R && list.find(p => p.id === R.drawer);
    drPad.show(R ? Object.fromEntries(Object.entries(d?.draw || {}).filter(([, c]) => c && c.n === R.n)) : null);
    const key = R ? R.n + R.state + R.wi : '';
    if (key !== drShown) {
      drShown = key;
      if (R?.state === 'draw') sfx('pop');
      if (R?.state === 'reveal') sfx(R.got ? 'correct' : 'empty');
      $('#dreveal').hidden = !(R?.state === 'reveal');
      if (R?.state === 'reveal' && w) $('#dreveal').innerHTML = `${w.img ? imgTag(w.img, 'dimg') : ''}<div class="dword2">${esc(w.w)}</div><div class="dvi">${esc(w.vi)}</div>
        <div class="dgot">${R.why === 'left' ? '🎨 The artist left…' : R.got ? `✅ ${R.got}/${R.of} guessed it! · 🎨 ${d ? esc(d.name) : ''} +${R.bonus}` : '😅 Nobody guessed it!'}</div>`;
    }
    const left = R?.state === 'draw' ? Math.max(0, R.endsAt - now) : 0;
    $('#dhead').innerHTML = !R ? '🎨 Get ready…' : `<span>🎨 ${d ? d.avatar + ' <b>' + esc(d.name) + '</b>' : '…'} is drawing</span><span class="dtime ${left < 10000 && left ? 'hurry' : ''}">${R.state === 'draw' ? '⏱️ ' + Math.ceil(left / 1000) : '⭐'}</span>`;
    if (w) $('#dhint').innerHTML = drawHint(w, R, now, R.state === 'reveal');
    $('#dpl').innerHTML = list.map(p => `<div class="dp ${R && p.id === R.drawer ? 'art' : ''} ${R && p.gd && p.gd.n === R.n ? 'got' : ''} ${p.online ? '' : 'off'}">${avImg(p.avatar, 'dpav')}<b>${esc(p.name)}</b><i>${R && p.id === R.drawer ? '🎨' : R && p.gd && p.gd.n === R.n ? '✅' : ''}</i><em>${p.score}</em></div>`).join('');
  }
  // ----- 🌋 Dung nham: máy cô tính mực dung nham (dâng nhanh dần theo số em + câu sai), lưu mỗi giây -----
  function lavaTick() {
    if (ending || game.result) return;
    const now = api.now(), list = playersOf(game);
    if (lavaH === null) { lavaH = game.lava ? game.lava.h : -LAVA_HEAD; lavaW = game.lava ? game.lava.w || 0 : list.reduce((s, p) => s + p.wrong, 0); lavaT = now; }
    const dt = Math.min(2000, now - lavaT); lavaT = now;
    const n = Math.max(1, list.filter(p => p.online).length), frac = Math.min(1, (now - (game.startedAt || now)) / (game.duration * 1000));
    lavaH += (dt / 60000) * n * (LAVA_R0 + (LAVA_R1 - LAVA_R0) * frac);
    const W = list.reduce((s, p) => s + p.wrong, 0); if (W > lavaW) { lavaH += (W - lavaW) * LAVA_WRONG; lavaW = W; }
    const tower = list.reduce((s, p) => s + p.score, 0);
    if (lavaH >= tower && now - (game.startedAt || now) > 4000) {
      ending = true; sfx('boom');
      api.update(P, { lava: { h: Math.round(lavaH * 10) / 10, w: lavaW }, result: { kind: 'lava', win: false, h: tower } });
      api.push(`${P}/events`, { t: now, text: `🌋 The lava reached the top at ${tower} blocks!`, kind: 'win' });
      return setTimeout(() => api.update(P, { status: 'ended' }), 4000);
    }
    if (now - lavaSaved >= 1000) { lavaSaved = now; api.update(P, { lava: { h: Math.round(lavaH * 10) / 10, w: lavaW } }); }
  }
  // ----- ⚔️ Đấu loại 1-1 -----
  const nmOf = (list, id) => { const p = list.find(x => x.id === id); return p ? p.avatar + ' ' + p.name : '…'; };
  function duSetup(list) {
    const ids = shuffle(list.filter(p => p.online).map(p => p.id)), pairs = [];
    for (let i = 0; i < ids.length; i += 2) pairs.push(ids[i] + '|' + (ids[i + 1] || ''));
    return { r: 1, pairs };
  }
  const duWinner = (D, [a, b], list) => {
    if (!b) return a;
    const w = D.w || {}; if ((w[a] || 0) >= DU_WIN) return a; if ((w[b] || 0) >= DU_WIN) return b;
    const on = id => list.find(p => p.id === id)?.online;
    if (!on(a) && on(b)) return b; if (!on(b) && on(a)) return a; if (!on(a) && !on(b)) return (w[b] || 0) > (w[a] || 0) ? b : a;
    return null;
  };
  async function duNewRound(n) {
    if (game.deck && !deckH) return;
    let Q = svQuestion(), tries = 0;
    while (game.round && Q.answer === game.round.answer && tries++ < 5) Q = svQuestion();
    await api.update(P, { round: { n, prompt: Q.prompt, opts: Q.opts.map(o => o.html), ok: Q.opts.findIndex(o => o.ok), answer: Q.answer, key: Q.key || null, startAt: api.now(), endsAt: api.now() + SV_TIME, state: 'q' } });
  }
  async function duResolve() {
    const R = game.round, D = game.duel, list = playersOf(game), u = {}, res = {}, add = {}, lines = [];
    const w = { ...(D.w || {}) }, out = { ...(D.out || {}) };
    const A = id => { const p = list.find(x => x.id === id), a = p && p.ans && p.ans.n === R.n ? p.ans : null; return { ok: !!a && a.i === R.ok, t: a && a.i === R.ok ? a.t : Infinity }; };
    list.forEach(p => {
      const a = A(p.id); if (!p.online && !(p.ans && p.ans.n === R.n)) return;
      u[`players/${p.id}/${a.ok ? 'right' : 'wrong'}`] = p[a.ok ? 'right' : 'wrong'] + 1;
      if (a.ok) add[p.id] = 10; else if (R.key) u[`players/${p.id}/miss/${R.key}`] = (p.miss[R.key] || 0) + 1;
    });
    duPairs(D).forEach(([a, b]) => {
      if (duWinner({ w, out }, [a, b], list)) return;
      const x = A(a), y = A(b);
      const win = x.ok && !y.ok ? a : y.ok && !x.ok ? b : x.ok && y.ok ? (x.t <= y.t ? a : b) : null;
      if (!win) { res[a] = res[b] = 'tie'; return; }
      const lose = win === a ? b : a;
      w[win] = (w[win] || 0) + 1; add[win] = (add[win] || 0) + DU_BOUT;
      if (w[win] >= DU_WIN) { out[lose] = true; add[win] += DU_MATCH; res[win] = 'match'; res[lose] = 'out'; lines.push(`${nmOf(list, win)} beat ${nmOf(list, lose)}`); }
      else { res[win] = 'win'; res[lose] = 'lose'; }
    });
    Object.entries(add).forEach(([id, d]) => { const p = list.find(x => x.id === id); if (p) u[`players/${id}/score`] = p.score + d; });
    Object.assign(u, { 'duel/w': w, 'duel/out': out, 'round/state': 'reveal', 'round/revealUntil': api.now() + SV_REVEAL, 'round/res': res, 'round/result': lines.length ? '⚔️ ' + lines.join(' · ') : '' });
    await api.update(P, u);
  }
  async function duAfter() {
    const D = game.duel, list = playersOf(game), win = duPairs(D).map(pr => duWinner(D, pr, list));
    if (win.every(Boolean)) {
      if (win.length <= 1) {
        const c = list.find(p => p.id === win[0]); ending = true;
        const u = { result: { kind: 'duel', champ: win[0] || null } }; if (c) u[`players/${c.id}/score`] = c.score + DU_CHAMP;
        await api.update(P, u);
        if (c) await api.push(`${P}/events`, { t: api.now(), text: `🏆 ${c.avatar} ${c.name} is the CHAMPION! +${DU_CHAMP}`, kind: 'win' });
        setTimeout(() => api.update(P, { status: 'ended' }), 3500); return;
      }
      const pairs = []; for (let i = 0; i < win.length; i += 2) pairs.push(win[i] + '|' + (win[i + 1] || ''));
      await api.update(P, { duel: { r: (D.r || 1) + 1, pairs, out: D.out || null } });
      await api.push(`${P}/events`, { t: api.now(), text: `${duStage(win.length)}! ${win.length} players left`, kind: 'boss' });
    }
    return duNewRound(game.round.n + 1);
  }
  function duTick() {
    if (duBusy || ending || modeOf() !== 'duel') return;
    const R = game.round, now = api.now(); let job = null;
    if (!game.duel) job = () => api.update(P, { duel: duSetup(playersOf(game)) });
    else if (!R) job = () => duNewRound(1);
    else if (R.state === 'q') { const on = playersOf(game).filter(p => p.online); if (now >= R.endsAt || on.every(p => p.ans && p.ans.n === R.n)) job = duResolve; }
    else if (R.state === 'reveal' && now >= R.revealUntil) job = duAfter;
    if (job) { duBusy = true; Promise.resolve(job()).catch(e => console.error(e)).finally(() => { duBusy = false; }); }
  }
  function duShow(list) {
    const R = game.round, D = game.duel, box = $('#svq'); if (!box) return;
    const key = R ? R.n + R.state : '';
    if (key !== svShown) {
      svShown = key;
      box.innerHTML = !R ? '<div class="msg">Get ready… ⚔️</div>' : `
        <div class="svhead">Question ${R.n} <span id="svtime" class="svtime"></span></div>
        <div class="qcard">${R.prompt}</div>
        <div class="answers">${R.opts.map((o, i) => `<div class="ans ${R.state === 'reveal' ? (i === R.ok ? 'right' : 'dim') : ''}" style="--c:${COLORS[i]}"><span class="shape">${SHAPES[i]}</span><span>${o}</span></div>`).join('')}</div>
        ${R.state === 'reveal' && R.result ? `<div class="msg good">${esc(R.result)}</div>` : ''}`;
      if (R?.state === 'reveal') sfx(R.result ? 'jackpot' : 'correct'); else if (R) sfx('pop');
    }
    const prs = duPairs(D), left = prs.flat().filter(Boolean).length, w = D?.w || {}, res = R?.state === 'reveal' ? R.res || {} : {};
    const side = id => {
      const p = list.find(x => x.id === id); if (!p) return '<div class="dside empty">—</div>';
      const dec = duWinner(D, prs.find(pr => pr.includes(id)), list), st = res[id] || '';
      const mark = R?.state === 'q' ? (p.ans && p.ans.n === R.n ? '🔒' : '⏳') : { win: '✅', match: '🏅', lose: '❌', out: '💥', tie: '🤝' }[st] || '';
      return `<div class="dside ${dec === id ? 'won' : dec ? 'lost' : ''} ${st}"><span class="dav">${p.avatar}</span><b>${esc(p.name)}</b><i>${'●'.repeat(Math.min(DU_WIN, w[id] || 0))}${'○'.repeat(Math.max(0, DU_WIN - (w[id] || 0)))}</i><em>${mark}</em></div>`;
    };
    if ($('#dstage')) $('#dstage').textContent = D ? `${duStage(left)} · ${left} players` : '⚔️ Get ready…';
    if ($('#darena')) sceneOf($('#darena'), DuelArena, { reserve: 300, minH: 260, maxH: 560 })?.update(list, D ? { pairs: prs, w, need: DU_WIN, res, state: R?.state || '', n: R?.n || 0, dec: prs.map(pr => duWinner(D, pr, list)), fans: list.filter(p => D.out?.[p.id]).map(p => p.id) } : null);
    if ($('#dmatches')) $('#dmatches').innerHTML = prs.map(([a, b]) => b ? `<div class="dmatch ${prs.length === 1 ? 'final' : ''}">${side(a)}<div class="dvs">VS</div>${side(b)}</div>` : `<div class="dmatch bye">${side(a)}<div class="dvs">BYE ✅</div></div>`).join('');
    const fans = list.filter(p => D?.out?.[p.id]);
    if ($('#dfans')) $('#dfans').innerHTML = fans.length ? `👀 Fans: ${fans.map(p => p.avatar + ' ' + esc(p.name)).join(' · ')}` : '';
  }
  // ----- 👑 Vua của ngọn đồi -----
  function kingTick() {
    if (kingBusy || ending || game.result) return;
    const list = playersOf(game), K = game.king || null, now = api.now(), on = list.filter(p => p.online);
    if (!kingSeen) { kingSeen = {}; list.forEach(p => { kingSeen[p.id] = p.act; }); }
    const maxHp = Math.max(3, Math.min(12, 2 + Math.round(on.length * 0.75)));
    let k = K ? { ...K } : null, changed = false;
    const evs = [];
    if (k && !on.some(p => p.id === k.id)) { k = null; changed = true; evs.push('👑 The King left the hill!'); }
    list.forEach(p => {
      const d = p.act - (kingSeen[p.id] ?? 0); kingSeen[p.id] = p.act;
      for (let i = 0; i < d; i++) {
        if (!k) { k = { id: p.id, hp: maxHp, max: maxHp, since: now, hits: 0, heals: 0, by: null, crowns: 1 }; changed = true; evs.push(`👑 ${p.avatar} ${p.name} is the first King!`); continue; }
        if (p.id === k.id) { k.heals = (k.heals || 0) + 1; if (k.hp < k.max) k.hp++; changed = true; continue; }
        k.hp--; k.hits = (k.hits || 0) + 1; k.by = p.id; changed = true;
        if (k.hp <= 0) { evs.push({ text: `👑 ${p.avatar} ${p.name} took the crown!`, target: k.id }); k = { id: p.id, hp: maxHp, max: maxHp, since: now, hits: 0, heals: 0, by: null, crowns: (K?.crowns || 0) + 1 }; }
      }
    });
    const jobs = [];
    if (changed) jobs.push(api.update(P, { king: k }));
    evs.forEach(e => jobs.push(api.push(`${P}/events`, typeof e === 'string' ? { t: now, text: e, kind: 'king' } : { t: now, text: e.text, target: e.target, kind: 'king' })));
    if (k && now - kingPay >= 1000) { kingPay = now; jobs.push(api.transaction(`${P}/players/${k.id}/score`, sc => (sc || 0) + KING_PTS)); }
    if (jobs.length) { kingBusy = true; Promise.all(jobs).catch(e => console.error(e)).finally(() => { kingBusy = false; }); }
  }
  // ----- 🍨 Tiệm kem: máy cô bật sự kiện chung (cô 20/12): ☀️ nắng nóng · 🚌 xe du lịch · 📝 giám khảo · 🌟 giờ vàng -----
  function sevTick() {
    if (sevBusy || ending || !game.startedAt) return;
    const S = game.sev, now = api.now(), gap = () => SEV_GAP[0] + Math.random() * (SEV_GAP[1] - SEV_GAP[0]);
    let job = null;
    if (!S) job = () => api.update(P, { sev: { n: 0, k: null, next: game.startedAt + 100000 } });
    else if (now >= S.next && game.endsAt - now > 45000) {
      const ks = Object.keys(SEV).filter(k => k !== S.k), k = ks[Math.floor(Math.random() * ks.length)], X = SEV[k];
      job = () => Promise.all([api.update(P, { sev: { n: (S.n || 0) + 1, k, at: now, until: now + X.ms, next: now + X.ms + gap() } }), api.push(`${P}/events`, { t: now, text: `${X.e} ${X.name}! ${X.txt}`, kind: 'big' })]);
    }
    if (job) { sevBusy = true; Promise.resolve(job()).catch(e => console.error(e)).finally(() => { sevBusy = false; }); }
  }
  // ----- 🎣 Câu cá: máy cô bật FRENZY (×2) thỉnh thoảng -----
  function fishTick() {
    if (fishBusy || ending) return;
    const F = game.fish, now = api.now(), rnd = () => FRENZY[0] + Math.random() * (FRENZY[1] - FRENZY[0]);
    let job = null;
    if (!F) job = () => api.update(P, { fish: { next: now + rnd(), until: 0 } });
    else if (now >= F.next) job = () => Promise.all([api.update(P, { fish: { until: now + FRENZY_LEN, next: now + FRENZY_LEN + rnd() } }), api.push(`${P}/events`, { t: now, text: '🌟 FISH FRENZY! Every catch ×2 for 15 seconds!', kind: 'big' })]);
    if (job) { fishBusy = true; Promise.resolve(job()).catch(e => console.error(e)).finally(() => { fishBusy = false; }); }
  }
  // ----- 🗺️ Chiếm đất: duyệt yêu cầu players/x/claim, điểm = số ô -----
  function landTick() {
    if (landBusy || ending) return;
    const L = game.land, list = playersOf(game), now = api.now();
    if (!L) {
      const tgt = Math.max(48, Math.min(160, list.length * 8)), cw = Math.round(Math.sqrt(tgt * 1.7)), ch = Math.ceil(tgt / cw);
      landBusy = true; api.update(P, { land: { cw, ch } }).finally(() => { landBusy = false; }); return;
    }
    if (!landSeen) { landSeen = {}; if (now - (game.startedAt || now) > 3000) list.forEach(p => { if (p.claim) landSeen[p.id] = p.claim.n; }); }
    const C = landCells(L), u = {}, evs = [];
    let any = false;
    list.forEach(p => {
      const c = p.claim; if (!c || landSeen[p.id] === c.n) return; landSeen[p.id] = c.n;
      const i = +c.i; if (!(i >= 0 && i < L.cw * L.ch)) return;
      const cur = C[i]; if (cur && (cur.o === p.id || now - (cur.t || 0) < LAND_SHIELD)) return;
      C[i] = { o: p.id, t: now }; u[`land/c/${i}`] = C[i]; any = true;
      if (cur) evs.push({ text: `⚔️ ${p.avatar} ${p.name} took a square from ${nmOf(list, cur.o)}!`, target: cur.o });
    });
    if (!any) return;
    const cnt = {}; list.forEach(p => { cnt[p.id] = 0; }); Object.values(C).forEach(v => { if (cnt[v.o] !== undefined) cnt[v.o]++; });
    list.forEach(p => { if (p.score !== cnt[p.id]) u[`players/${p.id}/score`] = cnt[p.id]; });
    landBusy = true;
    api.update(P, u).then(() => Promise.all(evs.slice(0, 2).map(e => api.push(`${P}/events`, { t: now, text: e.text, target: e.target, kind: 'steal' })))).catch(e => console.error(e)).finally(() => { landBusy = false; });
  }
  function resultOf() {
    const md = modeOf(), list = playersOf(game);
    if (md === 'duel') { const D = game.duel, a = list.filter(p => !D?.out?.[p.id]).sort((x, y) => y.score - x.score); return { kind: 'duel', champ: a[0]?.id || null, time: true }; }
    if (md === 'king') return { kind: 'king', king: game.king?.id || null };
    if (md === 'lava') { const L = lavaInfo(game, list); return { kind: 'lava', win: L.tower > L.lava, h: L.tower }; }
    if (md === 'boss') { const bi = bossInfo(game, list); return bi && { kind: 'boss', win: bi.done, lvl: Math.min(bi.lvl, bi.n), n: bi.n, left: bi.hp }; }
    if (md === 'tug') { const T = tugInfo(game, list); return { kind: 'tug', team: T.rope > 0 ? 0 : T.rope < 0 ? 1 : -1 }; }
    if (md === 'bomb') { const a = list.filter(isAlive); return { kind: 'bomb', win: a.length === 1 ? a[0].id : null, alive: a.map(p => p.id), bonus: BOMB_SURVIVE }; }
    return null;
  }
  const endNow = () => {
    const u = { status: 'ended' }, r = game.result ? null : resultOf();
    if (r) u.result = r;
    // 💣 hết giờ: mỗi em còn sống +50
    if (r?.kind === 'bomb') playersOf(game).filter(isAlive).forEach(p => { u[`players/${p.id}/score`] = p.score + BOMB_SURVIVE; });
    return api.update(P, u);
  };

  every(250, () => {
    if (!game || game.status !== 'playing') { final30(0, false); return; }
    if (game.startedAt && api.now() < game.startedAt) { const t = $('#htimer'); if (t) t.textContent = '⏱️ ' + fmtTime(game.duration * 1000); return; } // đang 3-2-1: chưa chạy gì
    svTick();
    if (modeOf() === 'bomb') {
      bombTick();
      const B = game.bomb;
      const l = B?.state === 'live' ? B.explodeAt - api.now() : Infinity;
      const f = Math.ceil(l / 500);
      if (l > 0 && l < 5000 && f !== lastFuse) { lastFuse = f; sfx('tick'); }
    }
    if (modeOf() === 'boss') bossTick();
    if (modeOf() === 'draw') { drTick(); drShow(playersOf(game)); }
    if (modeOf() === 'lava') lavaTick();
    if (modeOf() === 'duel') duTick();
    if (modeOf() === 'king') kingTick();
    if (modeOf() === 'fish') fishTick();
    if (modeOf() === 'shop') sevTick();
    if (modeOf() === 'land') landTick();
    if ((modeOf() === 'survival' || modeOf() === 'duel') && game.round) {
      const r = $('#svtime');
      if (r) { const l = game.round.state === 'q' ? game.round.endsAt - api.now() : 0; r.textContent = game.round.state === 'q' ? Math.max(0, Math.ceil(l / 1000)) : ''; r.classList.toggle('hurry', l < 4000); }
    }
    const left = game.endsAt - api.now();
    const t = $('#htimer'); if (t) { t.textContent = '⏱️ ' + fmtTime(left); t.classList.toggle('hurry', left < 30000); }
    musicSpeed(left < 30000 ? 1.15 : 1);
    final30(left, modeOf() !== 'board', game.startedAt);
    const sec = Math.ceil(left / 1000);
    if (sec !== lastSec) { if (sec > 0 && sec <= 10 && lastSec !== null) sfx('tick'); lastSec = sec; }
    if (left <= 0 && !ending) { ending = true; endNow(); }
    else if (left <= -4000 && api.now() - endRetry > 4000) { endRetry = api.now(); endNow(); } // QA 20/12: lệnh 'ended' bị mất (chế độ thử: nhiều tab ghi cùng lúc) → host kẹt ở 0:00 → ghi lại
  });

  function build(from) {
    setTheme(null);
    if (view === 'lobby') {
      ending = false; closeIntro();
      music('lobby');
      if (from) wipe();
      $app.innerHTML = `
        <div class="card center">
          <div class="htitle">${esc(game.title)}</div>
          <div class="joinbox">
            ${qrImg(joinUrl(pin)) ? `<button id="qr" class="qrlob" title="Click = bigger QR">${qrImg(joinUrl(pin))}</button>` : ''}
            <div>
              <div>Scan the QR code, or open the link and type the game PIN:</div>
              <div class="pin">${fmtPin(pin)}</div>
              <div class="linkrow"><code id="link">${esc(joinUrl(pin))}</code><button id="copy" class="ghost small">📋 Copy</button></div>
            </div>
          </div>
          <div class="modebadge">${MODES[modeOf()]}</div> <a class="howto" href="guide.html#${{ defend: 7, shop: 12 }[modeOf()] || 1}" target="_blank" title="Rules + how to play (slides)">❓ How to play</a>
          ${rulesHtml(modeOf(), 'lob')}
          ${game.review ? `<div class="modebadge rv">🔁 Review round: missed words only (${toArr(game.reviewAll).length})</div>` : ''}
          <div class="sub">${game.deck ? `📚 ${game.qcount} questions · ${game.types.map(t => QTYPES[t]?.split(' ')[0] || '').join(' ')}` : `${game.qcount || game.questions?.length || 0} questions`} · ${Math.round(game.duration / 60)} min</div>
          <div id="isle" class="isle"></div>
          <div id="lobby" class="lobby"></div>
          <button id="start" class="big">▶️ Start!</button>
          <button id="cancel" class="ghost">Cancel game</button>
        </div>`;
      $('#copy').onclick = () => navigator.clipboard?.writeText(joinUrl(pin)).then(() => toast('📋 Link copied'));
      if ($('#qr')) $('#qr').onclick = () => $('#qr').classList.toggle('big'); // bấm QR = phóng to / thu nhỏ
      $('#start').onclick = () => {
        const ps = playersOf(game), md = modeOf();
        if (!ps.length) return toast('No players yet');
        if (NEED2.includes(md) && ps.length < 2) return toast(`${MODES[md]} needs at least 2 players`);
        if (game.deck && !deckH) return toast('Loading questions… try again');
        const t0 = api.now() + INTRO_MS; // ✨ mở màn: thẻ chế độ + 3-2-1-GO, game thật bắt đầu lúc t0
        const u = { status: 'playing', endsAt: t0 + game.duration * 1000, startedAt: t0, round: null, boss: null, bomb: null, result: null, tugWin: null, lava: null, duel: null, king: null, fish: null, land: null, sev: null };
        ps.forEach(p => { u[`players/${p.id}/act`] = 0; u[`players/${p.id}/claim`] = null; u[`players/${p.id}/fishc`] = null; u[`players/${p.id}/fdex`] = null; u[`players/${p.id}/accb`] = null; u[`players/${p.id}/bc`] = null; u[`players/${p.id}/eco`] = null; u[`players/${p.id}/hearts`] = HEARTS; u[`players/${p.id}/ans`] = null; u[`players/${p.id}/booms`] = 0; u[`players/${p.id}/pass`] = null; u[`players/${p.id}/gd`] = null; u[`players/${p.id}/skip`] = null; u[`players/${p.id}/draw`] = null; });
        lavaH = null; drUsed = new Set(); kingSeen = null; landSeen = null;
        if (md === 'boss') {
          const tot = ps.length * (game.duration / 60) * BOSS_RATE;
          u.boss = { lvl: 0, base: 0, hps: [0.25, 0.33, 0.42].map(f => Math.max(50, Math.round((tot * f) / 10) * 10)) };
        }
        if (md === 'tug') {
          const { t, n } = teamPlan(ps);
          ps.forEach(p => { u[`players/${p.id}/team`] = t[p.id]; });
          u.tugWin = 4 + 3 * Math.max(n[0], n[1]);
        }
        api.update(P, u);
      };
      $('#cancel').onclick = () => { if (confirm('Cancel this game?')) api.remove(P); };
      $('#lobby').onclick = e => {
        const b = e.target.closest('[data-kick]');
        if (b) { if (confirm('Remove this player?')) api.remove(`${P}/players/${b.dataset.kick}`); return; }
        const lb = e.target.closest('[data-lv]');
        if (lb) { const lo = deckLv(game.deck)?.[0] || 4, p = playersOf(game).find(x => x.id === lb.dataset.lv); if (p) api.update(P, { [`players/${p.id}/lv`]: p.lv === lo ? null : lo }); sfx('click'); return; }
        const sw = e.target.closest('[data-sw]');
        if (sw) { const p = playersOf(game).find(x => x.id === sw.dataset.sw); if (p) api.update(P, { [`players/${p.id}/team`]: p.team === 0 ? 1 : 0 }); sfx('click'); return; }
        if (e.target.closest('[data-mix]')) {
          const u = {};
          shuffle(playersOf(game)).forEach((p, i) => { u[`players/${p.id}/team`] = i % 2; });
          api.update(P, u); sfx('swap');
        }
      };
    } else if (view === 'playing') {
      lastEv = null; lastSec = null; evReady = false;
      music(['boss', 'bomb', 'tug', 'lava', 'draw', 'duel', 'king', 'fish', 'land'].includes(modeOf()) ? modeOf() : 'game');
      svShown = ''; drShown = ''; drPad = null;
      const md = modeOf();
      setTheme(md);
      if (!intro({ mode: md, title: introTitle(md), goal: introGoal(md), startAt: game.startedAt })) { if (from === 'lobby') sfx('start'); if (from) wipe(); }
      $app.innerHTML = `
        <div class="hplay wide">
          <div class="htop"><div class="htitle">${MODES[md].split(' ')[0]} ${esc(game.title)}</div><div class="hpin">PIN ${fmtPin(pin)}</div><div id="htimer" class="htimer"></div></div>
          ${md === 'treasure' ? '<div id="tcove" class="scene"></div><div class="sub">Right answer = open a chest 🧰 · 🟫 wood = safe · ⬜ silver = steal · 🟨 gold = 💎 or 💣</div>'
            : md === 'race' ? `<div id="race" class="race"></div><div class="sub">First to <b>${GOAL}</b> steps reaches the treasure 🏴‍☠️</div>`
            : md === 'survival' ? `<div class="svwrap sv2"><div id="svq" class="svq"></div><div id="svs" class="scene"></div></div>`
            : md === 'boss' ? '<div id="boss" class="scene"></div><div class="sub">Right answer = hit the boss ⚔️ · 3 in a row = CRIT · Wrong = the boss heals 💚</div>'
            : md === 'bomb' ? '<div id="bomb" class="scene"></div><div class="sub">Got the 💣? Answer right to pass it! Nobody knows when it goes BOOM…</div>'
            : md === 'tug' ? '<div id="tug" class="scene"></div><div class="sub">Pull the 🚩 past your team’s line to win!</div>'
            : md === 'duel' ? '<div class="duelhost"><div id="dstage" class="dstage"></div><div class="duelgrid"><div id="svq" class="svq"></div><div id="darena" class="scene"></div></div></div>'
            : md === 'king' ? '<div id="king" class="scene"></div><div class="sub">Right answer = hit the King ⚔️ · Last hit takes the crown 👑 · The King gets +3 every second</div>'
            : md === 'fish' ? '<div id="fish" class="scene"></div><div class="sub">Right answer = cast your rod 🎣 · Biggest total weight wins · 🌟 FRENZY = ×2</div>'
            : md === 'animal' ? `<div id="arace" class="scene"></div><div class="sub">Right answer = run 1 step · 3 in a row = 🥕 +2 · First to <b>${GOAL}</b> wins!</div>`
            : md === 'shop' ? '<div id="shopst" class="scene"></div><div class="sub">Right answer = scoops 🍨 · Serve fast = 🪙 + ⭐ · Angry customer = −5 🪙 · Buy things for your shop 🛒</div>'
            : md === 'defend' ? '<div id="defend" class="scene"></div><div class="sub">Right answer = +10 🪙 · Tap a spot 🔨 · Towers at the bends shoot 2 roads · Fences stop monsters · More monsters every 2 minutes 👾 · Last wave = 👑 BOSS</div>'
            : md === 'cream' ? '<div id="cream" class="scene"></div><div class="sub">Right answer = +1 scoop 🍨 · 3 in a row = +2 · Wrong = 🐸 a frog eats 1 scoop!</div>'
            : md === 'land' ? '<div id="land" class="scene"></div><div class="sub">Right answer = take 1 square next to your land 🚩 · New squares have a 🛡️ for 10 s</div>'
            : md === 'lava' ? '<div id="lava" class="scene"></div><div class="sub">Right answer = +1 🧱 · 3 in a row = +2 · Wrong = the lava jumps 🌋</div>'
            : md === 'draw' ? `<div class="drawhost"><div class="dmain"><div id="dhead" class="dhead"></div><div id="dhint" class="dhint"></div><div class="easel"><canvas id="dcv"></canvas><div id="dreveal" class="dreveal" hidden></div></div></div><div id="dpl" class="dpl"></div></div>`
            : '<div id="board" class="board"></div>'}
          <div id="feed" class="feed"></div>
          <div class="row"><button id="plus" class="ghost">➕ 1 min</button><button id="stop" class="ghost">⏹ End now</button></div>
        </div>`;
      $('#plus').onclick = () => api.update(P, { endsAt: Math.max(game.endsAt, api.now()) + 60000 });
      $('#stop').onclick = () => { if (confirm('End the game now?')) { ending = true; endNow(); } };
    } else if (view === 'ended') {
      const list = playersOf(game);
      music(null); musicSpeed(1); closeIntro(); final30(0, false);
      if (from) wipe();
      const titles = titleAwards(list, p => learnedOf(p).length), late = from ? 'jlate' : '';
      $app.innerHTML = `
        <div class="card center">
          <h1>🏆 Results</h1>
          ${resultBanner(game, null)}
          <div id="awards" class="scene awscene"></div>
          <div class="${late}">
          ${titles.length ? `<h2 class="memeh">🌟 Special titles</h2>${titlesHtml(titles, esc)}` : ''}
          <h2 class="memeh">🏅 Awards</h2>
          ${memesHtml(game, list)}
          <table class="res"><tr><th>#</th><th>Name</th><th>${SCORE_LBL[modeOf()] || 'Points'}</th><th>✅ Right</th><th>❌ Wrong</th><th>Score</th></tr>
          ${list.map((p, i) => `<tr><td>${medal(i)}</td><td>${nameTag(game, p)}</td><td><b>${p.score}</b></td><td>${p.right}</td><td>${p.wrong}</td><td>${p.right + p.wrong ? Math.round(p.right * 100 / (p.right + p.wrong)) + '%' : '–'}</td></tr>`).join('')}
          </table>
          <div id="review" class="review"></div>
          <div class="lbl">🎮 Next round mode</div>
          <div class="chips" id="nextMode">${Object.entries(MODES).filter(([k]) => k !== 'board' && (k !== 'draw' || (game.deck && !DECKS[game.deck]?.levels))).map(([k, v]) => `<button data-mode="${k}" class="chip ${k === modeOf() ? 'on' : ''}">${v}</button>`).join('')}</div>
          <button id="redo" class="big" hidden>📝 Play again: ONLY missed words</button>
          <button id="again" class="big ghost2">🔁 Play again: all words</button>
          <button id="newroom" class="ghost">🆕 New game</button>
          </div>
        </div>`;
      sceneOf($('#awards'), AwardShow, { reserve: 360, minH: 300, maxH: 470, reveal: !!from })?.update(list);
      let nextMode = modeOf();
      $('#nextMode').onclick = e => {
        const b = e.target.closest('[data-mode]'); if (!b) return;
        nextMode = b.dataset.mode;
        $('#nextMode').querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
      };
      const restart = review => {
        const ps = playersOf(game), all = classMiss(ps).map(([k]) => k);
        const u = { status: 'lobby', endsAt: null, startedAt: null, events: null, round: null, mode: nextMode, review: review || null, reviewAll: review ? all : null, boss: null, bomb: null, result: null, tugWin: null, lava: null, duel: null, king: null, fish: null, land: null, sev: null };
        ps.forEach(p => {
          u[`players/${p.id}/act`] = 0; u[`players/${p.id}/claim`] = null; u[`players/${p.id}/fishc`] = null; u[`players/${p.id}/fdex`] = null; u[`players/${p.id}/accb`] = null; u[`players/${p.id}/eco`] = null;
          u[`players/${p.id}/booms`] = 0; u[`players/${p.id}/pass`] = null; u[`players/${p.id}/gd`] = null; u[`players/${p.id}/skip`] = null; u[`players/${p.id}/draw`] = null;
          u[`players/${p.id}/score`] = 0; u[`players/${p.id}/bc`] = null; u[`players/${p.id}/right`] = 0; u[`players/${p.id}/wrong`] = 0; u[`players/${p.id}/hearts`] = HEARTS; u[`players/${p.id}/ans`] = null;
          u[`players/${p.id}/redo`] = review && missKeys(p).length ? missKeys(p) : null; u[`players/${p.id}/miss`] = null; u[`players/${p.id}/hist`] = null; u[`players/${p.id}/fixed`] = null;
        });
        histSent.clear(); api.update(P, u);
      };
      $('#again').onclick = () => restart(false);
      $('#redo').onclick = () => restart(true);
      $('#newroom').onclick = hostSetup;
      reviewSig = null;
    }
  }

  // ----- Từ sai: cả lớp + từng em, sau khi kết thúc -----
  async function fillReview(list) {
    const sig = JSON.stringify(list.map(p => [p.id, p.miss, p.fixed, p.hist]));
    if (sig === reviewSig || !$('#review')) return;
    reviewSig = sig;
    const d = game.deck ? await loadDeck(game.deck).catch(() => null) : null;
    const box = $('#review'); if (!box) return;
    const top = classMiss(list);
    $('#redo').hidden = !top.length;
    if (!top.length) { box.innerHTML = '<div class="msg good">🎉 No mistakes — nothing to review!</div>'; return; }
    box.innerHTML = `
      <h2>📝 Words to review</h2>
      <div class="lbl">Whole class · most missed first</div>
      <ol class="misslist">${top.map(([k, n]) => `<li>${missHtml(d, game, k)}${n > 1 ? ` <span class="mcount">×${n}</span>` : ''}</li>`).join('')}</ol>
      <div class="missgrid">${list.map(p => { const ks = missKeys(p), old = new Set(histList(p)), lr = learnedOf(p); return `<div class="missbox"><div class="mhead">${p.avatar} ${esc(p.name)} <small>${ks.length}</small></div>${ks.length ? `<ul>${ks.map(k => `<li>${missHtml(d, game, k)}${old.has(k) ? ' <span class="again">📌 again</span>' : ''}</li>`).join('')}</ul>` : '<div class="sub">🎉 No mistakes</div>'}${lr.length ? `<div class="learned">✅ Learned: ${lr.map(k => htmlText(missHtml(d, game, k)).split(' – ')[0].split(' → ').pop()).map(esc).join(', ')}</div>` : ''}</div>`; }).join('')}</div>
      <div class="lbl">📒 Saved on this computer: next game with this deck, each student gets their missed words back.</div>
      <button id="copyMiss" class="ghost small">📋 Copy the list</button>`;
    $('#copyMiss').onclick = () => {
      const txt = ['Words to review – ' + game.title, ...top.map(([k], i) => `${i + 1}. ${htmlText(missHtml(d, game, k))}`), '',
        ...list.map(p => `${p.name}: ${missKeys(p).map(k => htmlText(missHtml(d, game, k))).join('; ') || '-'}`)].join('\n');
      navigator.clipboard?.writeText(txt).then(() => toast('📋 Copied'));
    };
  }

  const histSent = new Set();
  function update() {
    const list = playersOf(game);
    if (view === 'ended') { $('#awards')?._scene?.update(list); histMerge(game, list); return fillReview(list); }
    if (game.deck) { // mỗi em vào phòng: gửi các từ em từng sai ở bộ câu này (để quay lại trong trận)
      const u = {};
      list.forEach(p => { if (p.hist == null && !histSent.has(p.id + game.startedAt)) { histSent.add(p.id + game.startedAt); u[`players/${p.id}/hist`] = histTop(game.deck, p.name).join('|') || '-'; } });
      if (Object.keys(u).length) api.update(P, u).catch(() => {});
    }
    if (view === 'lobby') {
      const lv = deckLv(game.deck), lo = lv?.[0], lvLbl = lo === 4 ? '🐣 G4' : lo ? `8️⃣ G${lo}` : '';
      const chip = p => `<div class="pchip ${p.online ? '' : 'off'} ${seenChips.has(p.id) ? '' : 'new'}" ${modeOf() === 'tug' ? `data-sw="${esc(p.id)}" title="Click = change team"` : ''}><span>${p.avatar}</span>${esc(p.name)}${histList(p).length ? ` <small class="pin" title="Words missed in earlier games">📌${histList(p).length}</small>` : ''}${lv ? `<button data-lv="${esc(p.id)}" class="lvb ${p.lv === lo ? 'on' : ''}" title="Grade ${lo} questions (off = Grade ${lv[1]})">${lvLbl}</button>` : ''}<button data-kick="${esc(p.id)}" title="Remove">×</button></div>`;
      const lvHint = lv && lo !== 4 && list.length ? `<div class="hint">Click <b>${lvLbl}</b> next to Grade ${lo} students (others get Grade ${lv[1]}).</div>` : '';
      if (modeOf() === 'tug' && list.length) {
        const { t } = teamPlan(list), fix = {};
        list.forEach(p => { if (p.team !== t[p.id]) fix[`players/${p.id}/team`] = t[p.id]; });
        if (Object.keys(fix).length && !teamBusy) { teamBusy = true; api.update(P, fix).finally(() => { teamBusy = false; }); }
        $('#lobby').innerHTML = `<div class="tlobby">${TEAMS.map((tm, k) => `<div class="tcol" style="--tc:${tm.c}"><div class="thead" style="background:${tm.c}">${tm.e} ${tm.name}</div>${list.filter(p => t[p.id] === k).map(chip).join('')}</div>`).join('')}</div>
          <div class="hint">Click a name to change team · <button data-mix class="ghost small">🔀 Mix teams</button></div>${lvHint}`;
      } else $('#lobby').innerHTML = list.length ? list.map(chip).join('') + lvHint : '';
      sceneOf($('#isle'), LobbyIsland, { reserve: 560, minH: 230, maxH: 380 })?.update(list);
      if (list.some(p => !seenChips.has(p.id))) sfx('pop');
      list.forEach(p => seenChips.add(p.id));
    } else if (view === 'playing') {
      const md = modeOf();
      if (md === 'race') {
        renderRace($('#race'), list);
        const win = list.find(p => p.score >= GOAL);
        if (win && !ending) { ending = true; sfx('jackpot'); setTimeout(() => api.update(P, { status: 'ended' }), 3200); }
      } else if (md === 'survival') {
        const R = game.round;
        const key = R ? R.n + R.state : '';
        if (key !== svShown && $('#svq')) {
          svShown = key;
          $('#svq').innerHTML = !R ? '<div class="msg">Get ready… ⚡</div>' : `
            <div class="svhead">Round ${R.n} <span id="svtime" class="svtime"></span></div>
            <div class="qcard">${R.prompt}</div>
            <div class="answers">${R.opts.map((o, i) => `<div class="ans ${R.state === 'reveal' ? (i === R.ok ? 'right' : 'dim') : ''}" style="--c:${COLORS[i]}"><span class="shape">${SHAPES[i]}</span><span>${o}</span></div>`).join('')}</div>
            ${R.state === 'reveal' ? `<div class="msg ${R.lost?.length ? 'bad' : 'good'}">${esc(R.result || '')}</div>` : ''}`;
          if (R?.state === 'reveal') sfx(R.lost?.length ? 'robbed' : 'correct');
          else if (R) sfx('pop');
        }
        sceneOf($('#svs'), SurvivalStage, { reserve: 470, minH: 220, maxH: 460 })?.update(list, R);
        if ($('#svp')) $('#svp').innerHTML = list.map(p => `<div class="svpl ${p.hearts > 0 ? '' : 'out'} ${R && R.state === 'reveal' && (R.lost || []).includes(p.id) ? 'hit' : ''}">
          <span class="av">${p.hearts > 0 ? p.avatar : '💀'}</span><span class="nm">${esc(p.name)}</span><span class="hs">${heartsHtml(p.hearts)}</span>
          <span class="ok">${R && R.state === 'q' && p.hearts > 0 ? (p.ans && p.ans.n === R.n ? '✅' : '⏳') : ''}</span></div>`).join('');
      } else if (md === 'boss') {
        renderBoss($('#boss'), game, list);
      } else if (md === 'bomb') renderBomb($('#bomb'), game, list);
      else if (md === 'lava') renderLava($('#lava'), game, list);
      else if (md === 'duel') duShow(list);
      else if (md === 'king') sceneOf($('#king'), KingHill)?.update(list, game.king, game.result);
      else if (md === 'fish') sceneOf($('#fish'), FishLake)?.update(list, game.fish, api.now());
      else if (md === 'animal') {
        sceneOf($('#arace'), AnimalRace)?.update(list, GOAL);
        const win = list.find(p => p.score >= GOAL);
        if (win && !ending) { ending = true; setTimeout(() => api.update(P, { status: 'ended' }), 3500); }
      } else if (md === 'cream') sceneOf($('#cream'), CreamShop)?.update(list);
      else if (md === 'shop') sceneOf($('#shopst'), ShopStreet)?.update(list, game.sev);
      else if (md === 'defend') sceneOf($('#defend'), DefendField)?.update(list, game.startedAt, game.duration);
      else if (md === 'land') sceneOf($('#land'), LandMap)?.update(list, game.land, api.now());
      else if (md === 'draw') drShow(list);
      else if (md === 'tug') {
        renderTug($('#tug'), game, list);
        const T = tugInfo(game, list);
        if (Math.abs(T.rope) >= T.win && !ending) {
          ending = true; sfx('jackpot');
          const team = T.rope > 0 ? 0 : 1;
          api.update(P, { result: { kind: 'tug', team } });
          api.push(`${P}/events`, { t: api.now(), text: `${TEAMS[team].e} ${TEAMS[team].name} pulled the flag home! 🏆`, kind: 'win' });
          setTimeout(() => api.update(P, { status: 'ended' }), 3200);
        }
      } else if (md === 'treasure') sceneOf($('#tcove'), TreasureCove)?.update(list);
      else renderBoard($('#board'), list, null, 66);
      const evs = Object.entries(game.events || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-6).reverse();
      const top = evs[0]?.[0] || null;
      if (top !== lastEv) {
        $('#feed').innerHTML = evs.map(([k, e], i) => `<div class="ev ${i === 0 && k !== lastEv ? 'new' : ''}">${esc(e.text)}</div>`).join('');
        const kind = evs[0]?.[1].kind;
        if (evReady && evs[0] && !['boom', 'pass', 'boss', 'win'].includes(kind)) sfx({ steal: 'steal', swap: 'swap', big: 'coins', mul: 'magic', lose: 'lose', got: 'coin', guess: 'click' }[kind] || 'pop');
        lastEv = top;
      }
      evReady = true;
    }
  }
}

// =================== HỌC SINH ===================
function joinView(prefill = '', msg = '') {
  stopAll();
  SS.del('playerPin');
  const me = LS.get('me', { name: '', avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)] });
  let avatar = me.avatar;
  music(null); controls(false);
  $app.innerHTML = `
    <div class="card join center">
      <div class="logo">🏴‍☠️💰</div>
      <div class="brand"><img class="bchest" src="art/ui-chest.webp?v=1" alt="" onerror="this.remove()"><img class="bparrot" src="art/ui-parrot.webp?v=1" alt="" onerror="this.remove()"></div>
      <h1><small>YUMI</small>Treasure Quiz</h1>
      ${msg ? `<div class="msg bad">${esc(msg)}</div>` : ''}
      <input id="pin" inputmode="numeric" maxlength="7" placeholder="Game PIN" value="${esc(prefill)}">
      <input id="name" maxlength="14" placeholder="Your name" value="${esc(me.name)}">
      <div class="lbl">Pick your animal</div>
      <div class="avatars">${AVATARS.map(a => `<button class="avb" data-a="${a}">${a}</button>`).join('')}</div>
      <button id="join" class="big">Join! 🚀</button>
      <div id="err" class="err"></div>
      <a href="#host" class="teacher">🎓 For teachers</a>
    </div>`;
  const mark = () => $app.querySelectorAll('.avb').forEach(b => b.classList.toggle('on', b.dataset.a === avatar));
  mark();
  $app.querySelector('.avatars').onclick = e => { const b = e.target.closest('.avb'); if (b) { avatar = b.dataset.a; mark(); sfx('click'); } };
  const err = t => { $('#err').textContent = t; $('#join').disabled = false; sfx('wrong'); };
  $('#name').onkeydown = $('#pin').onkeydown = e => { if (e.key === 'Enter') $('#join').click(); };
  $('#join').onclick = async () => {
    const pin = $('#pin').value.replace(/\D/g, '');
    const name = $('#name').value.trim().replace(/\s+/g, ' ');
    if (pin.length !== 6) return err('The PIN has 6 numbers');
    if (!name) return err('Type your name');
    $('#join').disabled = true;
    try {
      const g = await api.get(`games/${pin}`);
      if (!g || !g.host) return err('No game with PIN ' + fmtPin(pin));
      if (g.status === 'ended') return err('This game is over');
      if (playersOf(g).some(p => p.id !== api.uid && p.name.toLowerCase() === name.toLowerCase())) return err('Someone has this name. Try another name!');
      const P = `games/${pin}/players/${api.uid}`;
      if (g.players?.[api.uid]?.name) await api.update(P, { name, avatar });
      else await api.set(P, { name, avatar, score: 0, right: 0, wrong: 0, joinedAt: api.now(), online: true });
      LS.set('me', { name, avatar });
      sfx('pop');
      playerGame(pin);
    } catch (e) { console.error(e); err('Connection problem: ' + e.message); }
  };
}

function playerGame(pin) {
  stopAll();
  SS.set('playerPin', pin);
  const me = api.uid, G = `games/${pin}`, MY = `${G}/players/${me}`;
  unsubs.push(api.presence(`${MY}/online`));
  let game = null, view = null, seenEv = null, order = [], qi = 0, phase = null, deck = null, preloaded = null;
  // 🎯 cô 18/12 (nhóm tiểu học): sai chờ lâu hơn, câu sai quay lại sau 3 câu (câu điền từ thì tự xếp chữ), % đúng + kỷ lục của chính mình
  let autoScrolled = false, retry = [], qn = 0, curItem = null, curRetry = false, curOld = false, oldDone = new Set(), wrongRun = 0, combo = 0, gainMult = 1, accDone = false, run = 0;
  // combo: đúng liền 3 câu = x2, 6 câu = x3 (sai về x1); hết giờ đúng ≥80% = +20% điểm (không áp cho đua – điểm là số bước)
  // 20/12 cô (QA hỏi 26 = a): combo chỉ nhân ĐIỂM. 🦄 animal / 🚢 race: điểm = số bước → combo không nhân bước (em giỏi về đích ~35 s làm trận dừng sớm); thưởng 3 câu liền (🥕 +2 / +1 bước) giữ.
  const NO_MULT = ['treasure', 'race', 'animal'];
  const multOf = () => careful() && !NO_MULT.includes(modeOf()) ? (combo >= 6 ? 3 : combo >= 3 ? 2 : 1) : 1;
  const careful = () => MODE_GROUPS[0][2].includes(modeOf());
  const retryOn = () => careful() || !!DECKS[game?.deck]?.retry;
  let eco = null, ecoTab = 'q', ecoSaveT = null, ecoSel = null, ecoSpot = null, ecoWarn = 0, ecoSig = '', ecoPh = null, ecoFlash = null;
  const isEco = () => ['shop', 'defend'].includes(modeOf());
  let creamWrong = 0, svKey = '', streak = 0, stripKey = '', bossLvlSeen = null;
  let drKey = '', dState = null, vPad = null, lastGuessFeed = 0, lastPts = 0;
  const seenChips = new Set();
  const modeOf = () => game?.mode || 'treasure';
  // tải trước toàn bộ tranh ngay khi vào phòng để lúc chơi hiện tức thì
  const preload = id => {
    if (preloaded === id) return;
    preloaded = id;
    loadDeck(id).then(d => { deck = d; [...d.words, ...(d.cols || [])].forEach(w => { if (w.img) { const im = new Image(); im.src = w.img; } }); }).catch(() => {});
  };

  const leave = msg => { stopAll(); joinView(pin, msg); };
  const myInfo = () => playersOf(game).find(p => p.id === me) || { name: '', avatar: '🙂', score: 0, right: 0, wrong: 0, miss: {} };
  const who = p => `${p.avatar} ${p.name}`;

  controls(false);
  listen(G, g => {
    if (!g) return leave('The game is closed 👋');
    if (!g.players?.[me]?.name) return leave('You left the game');
    game = g;
    if (g.deck) preload(g.deck);
    checkEvents();
    const st = status();
    if (view !== st) { const from = view; view = st; build(from); }
    update();
  });
  every(250, () => {
    if (!game) return;
    const st = status();
    if (st !== view) { const from = view; view = st; build(from); update(); }
    const t = $('#ptimer'), pre = game.startedAt && api.now() < game.startedAt; // pre = đang 3-2-1
    if (t && ['survival', 'duel'].includes(modeOf()) && game.round) {
      const l = game.round.state === 'q' ? game.round.endsAt - api.now() : 0;
      ring(t, game.round.state === 'q' ? Math.max(0, Math.ceil(l / 1000)) + 's' : '⚡', l / SV_TIME); t.classList.toggle('hurry', l > 0 && l < 4000);
    } else if (t && modeOf() === 'draw' && game.round) {
      const l = game.round.state === 'draw' ? game.round.endsAt - api.now() : 0;
      ring(t, l > 0 ? Math.ceil(l / 1000) + 's' : '🎨', l / DRAW_TIME); t.classList.toggle('hurry', l > 0 && l < 10000);
    } else if (t && game.endsAt) { const D = game.duration * 1000, left = Math.min(D, game.endsAt - api.now()); ring(t, fmtTime(left), left / D); t.classList.toggle('hurry', left < 30000); }
    if (game.endsAt) final30(game.endsAt - api.now(), view === 'playing' && !pre, game.startedAt);
    if (pre) return;
    if (view === 'playing' && modeOf() === 'fish') stripRender(playersOf(game));
    if (view === 'playing' && isEco() && eco) ecoTick();
    if (view === 'playing' && modeOf() === 'draw') {
      if (dState?.cur) dState.flush(dState.cur);
      const R = game.round, w = R && deck?.words[R.wi], h = $('#dhint');
      if (h && w && R.state === 'draw') { const x = drawHint(w, R, api.now()); if (h._k !== x) { h._k = x; h.innerHTML = x; } }
    }
  });

  function status() {
    if (game.status === 'playing' && game.endsAt && api.now() >= game.endsAt) return 'timeup';
    return game.status;
  }

  function checkEvents() {
    const keys = Object.keys(game.events || {}).sort();
    if (seenEv === null) { seenEv = new Set(keys); return; }
    keys.forEach(k => {
      if (seenEv.has(k)) return;
      seenEv.add(k);
      const e = game.events[k];
      if (e.target === me) {
        if (e.kind === 'pass') { toast('💣 ' + esc(e.text) + '<br>You have the bomb! Answer right to pass it!', 3500); sfx('robbed'); }
        else if (e.kind === 'boom') {
          toast(`💥 BOOM! You are OUT… −${BOMB_LOSS}<br>👻 You are a ghost now. Keep answering for points!`, 5000); sfx('boom'); replay(document.body, 'boomshake');
          if (phase === 'target') nextQuestion();
        } else if (e.kind === 'win') { toast(`🏆 You are the last one standing! +${BOMB_WIN}`, 5000); sfx('jackpot'); }
        else { toast(esc(e.text), 4000); sfx('robbed'); }
      }
    });
  }

  function build(from) {
    const m = myInfo();
    setTheme(null);
    controls(false);
    if (view === 'lobby') {
      phase = null; order = []; qi = 0; closeIntro(); final30(0, false);
      if (from) wipe();
      $app.innerHTML = `
        <div class="card center">
          <div class="bigav jav" id="myav">${avImg(m.avatar)}</div>
          <h2>Hi ${esc(m.name)}! 👋</h2>
          <div class="sub">You are in game <b>${fmtPin(pin)}</b>. Wait for your teacher…</div>
          <div class="emos" id="emos">${[['wave', '👋', 'Wave'], ['jump', '⭐', 'Jump'], ['dance', '💃', 'Dance'], ['love', '❤️', 'Love']].map(([k, e, t]) => `<button data-emo="${k}">${e}<span>${t}</span></button>`).join('')}</div>
          <div class="hint">Tap: your animal does it on the big screen!</div>
          <div class="lbl">How to play</div>${rulesHtml(modeOf(), 'lob')}
          ${game.review ? `<div class="modebadge rv">📝 Review round: ${toArr(game.players?.[me]?.redo).length >= 3 ? 'YOUR missed words' : 'the class’s missed words'}</div>` : ''}
          <div class="dots"><span></span><span></span><span></span></div>
          <div id="myteam"></div>
          <div id="myold"></div>
          <div id="lobby" class="lobby"></div>
          <button id="quit" class="ghost small">Leave</button>
        </div>`;
      $('#quit').onclick = async () => { await api.remove(MY); };
      let emoT = 0; // D1: động tác ở sảnh chờ (tối đa ~1 lần / giây)
      $('#emos').onclick = e => {
        const b = e.target.closest('[data-emo]'); if (!b || Date.now() - emoT < 900) return;
        emoT = Date.now(); const k = b.dataset.emo, av = $('#myav');
        api.update(MY, { emo: { k, t: api.now() } }).catch(() => {});
        av.className = 'bigav jav'; void av.offsetWidth; av.classList.add('e-' + k); sfx('pop');
      };
    } else if (view === 'playing') {
      if (!intro({ mode: modeOf(), title: introTitle(modeOf()), goal: introGoal(modeOf()), startAt: game.startedAt })) { if (from === 'lobby') sfx('start'); if (from) wipe(); }
      retry = []; qn = 0; wrongRun = 0; combo = 0; run = 0; gainMult = 1; accDone = false; svKey = ''; streak = 0; stripKey = ''; bossLvlSeen = null; drKey = ''; dState = null; vPad = null;
      const md0 = modeOf(), race = md0 === 'race', split = !NOSPLIT.includes(md0), psc = PSOLO.includes(md0) || PGROUP.includes(md0);
      setTheme(md0); document.body.classList.toggle('splitplay', split);
      $app.innerHTML = `<div class="pplay ${split ? 'split' : ''}">
        <div class="pbar"><span class="pme">${avImg(m.avatar)}<span class="nm">${esc(m.name)}</span></span><span id="prank" class="prank"></span>${careful() ? '<span id="pacc" class="pacc"></span>' : ''}<span id="pscore" class="pscore"></span><span id="ptimer" class="ptimer"></span></div>
        <div class="ptop ${split && (psc || race || isEco()) ? 'tall' : ''}">
        ${race ? '<div id="ptrack" class="ptrack"></div>' : ''}
        ${psc && split ? '<div id="pscene" class="pscene"></div>' : ''}
        ${STRIP.includes(md0) && !(split && md0 === 'cream') ? '<div id="pstrip" class="pstrip"></div>' : ''}
        ${isEco() ? '<div id="ecotop" class="ecotop"></div>' : ''}
        </div>
        ${isEco() ? '<div id="ecotabs" class="ecotabs"></div><div id="ecopane" class="ecopane" style="display:none"></div>' : ''}
        <div class="pq"><div id="stage" class="stage"></div>
        <div class="mini"><div id="board" class="board"></div></div></div></div>`;
      controls(false, $('.pbar'));
      if (isEco()) ecoStart();
      if (!['survival', 'draw', 'duel'].includes(modeOf())) nextQuestion();
    } else if (view === 'timeup') {
      setTheme(null); final30(0, false);
      if (from === 'playing') { sfx('timeup'); wipe(); }
      $app.innerHTML = `
        <div class="card center">
          <div class="bigav">⏰</div><h2>Time’s up!</h2>
          <div class="sub">Wait for the results…</div>
          <div id="board" class="board"></div>
        </div>`;
    } else if (view === 'ended') {
      closeIntro(); final30(0, false);
      // A5: vừa chơi xong → chờ màn chiếu lật hạng 3-2-1 (~5 s) rồi mới cho xem hạng của mình
      if (from) {
        $app.innerHTML = '<div class="card center jwait"><div class="drum">🥁</div><h2>Look at the big screen!</h2><div class="sub">Who is number 1…?</div></div>';
        setTimeout(() => { if (view === 'ended' && $('.jwait')) { endedView(from); update(); } }, 5400);
      } else endedView(from);
    }
  }
  function endedView(from) {
    {
      const list = playersOf(game), rank = list.findIndex(p => p.id === me), m = myInfo();
      if (from) sfx(rank < 3 ? 'win' : 'coins');
      $app.innerHTML = `
        <div class="card center">
          ${resultBanner(game, me)}
          <h2>You are #${rank + 1} of ${list.length}</h2>
          ${rank >= 0 ? memeCard(list[rank], rank, memeAwards(game, list).get(me), true) : ''}
          ${titlesHtml(titleAwards(list, p => learnedOf(p).length), esc, me).replace('jtitles', 'jtitles mine')}
          <div class="sub">${SCORE_LBL[modeOf()] || '💰 Points'}: <b>${m.score}</b> · ✅ ${m.right} right · ❌ ${m.wrong} wrong</div>
          ${careful() && game.players?.[me]?.accb ? `<div class="pbest rec">🎯 Careful player bonus: <b>+${game.players[me].accb}</b> (80%+ right)</div>` : ''}
          ${careful() ? bestHtml(m, from) : ''}
          <div id="mymiss"></div>
          ${podiumHtml(list)}
          <div class="sub">Wait for the next game, or</div>
          <button id="quit" class="ghost small">Leave</button>
        </div>`;
      $('#quit').onclick = async () => { try { await api.remove(MY); } catch (_) {} leave(''); };
      myMissSig = null;
    }
  }
  async function accBonus() {
    let add = 0;
    await api.transaction(MY, p => { if (p === null) return null; if (!p.name || p.accb) return p; add = Math.round((p.score || 0) * 0.2); p.score = (p.score || 0) + add; p.accb = add; return p; });
    if (add) { toast(`🎯 80%+ right! Careful player bonus +${add}`, 3500); sfx('jackpot'); }
  }
  // 🎯 thi với chính mình: % đúng so với kỷ lục cũ của em (lưu theo tên + bộ câu, trên máy này)
  function bestHtml(m, from) {
    const tot = m.right + m.wrong; if (tot < 5) return '';
    const acc = Math.round((m.right * 100) / tot), key = `best:${m.name.toLowerCase()}:${game.deck || 'q'}`, prev = LS.get(key, null);
    const rec = !prev || acc > prev.acc || (acc === prev.acc && m.right > prev.right);
    if (rec && from) LS.set(key, { acc, right: m.right });
    return `<div class="pbest ${rec && prev ? 'rec' : ''}">🎯 You were right <b>${acc}%</b> of the time (${m.right}/${tot})
      ${prev ? `<br>Your best before: <b>${prev.acc}%</b>` : ''}${rec && prev ? '<br>🎉 NEW PERSONAL RECORD! You beat yourself!' : prev ? '<br>💪 Next time, beat your record!' : '<br>⭐ Your first record – beat it next time!'}</div>`;
  }
  let myMissSig = null;
  async function fillMyMiss() {
    const mi = myInfo(), ks = missKeys(mi), lr = learnedOf(mi), sig = ks.join('|') + '#' + lr.join('|');
    if (sig === myMissSig || !$('#mymiss')) return;
    myMissSig = sig;
    const d = game.deck ? await loadDeck(game.deck).catch(() => null) : null;
    const box = $('#mymiss'); if (!box) return;
    box.innerHTML = ks.length ? `<div class="missbox mine"><div class="mhead">📝 Write these down (${ks.length}):</div><ul>${ks.map(k => `<li>${missHtml(d, game, k)}</li>`).join('')}</ul></div>`
      : '<div class="msg good">🎉 No mistakes!</div>';
    if (lr.length) box.innerHTML += `<div class="missbox learned"><div class="mhead">✅ You remembered ${lr.length} old word${lr.length > 1 ? 's' : ''}!</div><ul>${lr.map(k => `<li>${missHtml(d, game, k)}</li>`).join('')}</ul></div>`;
  }

  function update() {
    const list = playersOf(game);
    if (view === 'ended') return fillMyMiss();
    if (view === 'lobby') {
      const tug = modeOf() === 'tug', tm = TEAMS[myInfo().team], lo = deckLv(game.deck)?.[0];
      $('#lobby').innerHTML = list.map(p => `<div class="pchip ${p.id === me ? 'me' : ''} ${seenChips.has(p.id) ? '' : 'new'}"><span>${tug && TEAMS[p.team] ? TEAMS[p.team].e : ''}${p.avatar}</span>${esc(p.name)}${lo && p.lv === lo ? (lo === 4 ? ' 🐣' : ` · G${lo}`) : ''}</div>`).join('');
      if ($('#myteam')) $('#myteam').innerHTML = tug && tm ? `<div class="modebadge" style="background:${tm.c};color:#fff;box-shadow:none">🪢 You are in ${tm.e} ${tm.name}</div>` : tug ? '<div class="modebadge">🪢 Tug of war</div>' : '';
      if ($('#myold')) { const n = histList(myInfo()).length; $('#myold').innerHTML = n ? `<div class="modebadge rv">📌 ${n} word${n > 1 ? 's' : ''} you missed last time will come back. Try to remember!</div>` : ''; }
      if (seenChips.size && list.some(p => !seenChips.has(p.id))) sfx('pop');
      list.forEach(p => seenChips.add(p.id));
    } else if (view === 'playing' || view === 'timeup') {
      renderBoard($('#board'), list, me, view === 'playing' ? 44 : 58);
      const i = list.findIndex(p => p.id === me);
      if ($('#prank')) $('#prank').textContent = medal(i);
      const me0 = list[i], tot0 = me0 ? me0.right + me0.wrong : 0;
      if ($('#pacc')) { const h = accHtml(tot0 ? Math.round((me0.right * 100) / tot0) : null, combo, !['race', 'animal'].includes(modeOf())); if ($('#pacc')._h !== h) { $('#pacc')._h = h; $('#pacc').innerHTML = h; } $('#pacc').classList.toggle('hot', multOf() > 1); }
      if (view === 'timeup' && careful() && !accDone && me0 && tot0 >= 5 && me0.right / tot0 >= 0.8 && !['race', 'animal'].includes(modeOf())) { accDone = true; accBonus(); }
      if (view === 'playing' && ['survival', 'duel'].includes(modeOf())) svRender();
      if (view === 'playing' && modeOf() === 'draw') drawRender(list);
      if (view === 'playing' && modeOf() === 'race') renderRace($('#ptrack'), list, me, true, !!$('.pplay.split'));
      if (view === 'playing') phoneScene(list);
      if (view === 'playing' && STRIP.includes(modeOf())) stripRender(list);
      const ps = $('#pscore');
      if (ps) {
        const sc = list[i]?.score || 0;
        const t = isEco() && eco ? `🪙 ${eco.cash}` : modeOf() === 'race' ? `🚢 ${sc}/${GOAL}` : modeOf() === 'animal' ? `🏁 ${sc}/${GOAL}` : modeOf() === 'cream' ? `🍦 ${sc}` : modeOf() === 'survival' ? heartsHtml(list[i]?.hearts ?? HEARTS)
          : ({ boss: '⚔️ ', tug: '💪 ', bomb: '🪙 ', lava: '🧱 ', draw: '🎨 ', duel: '⚔️ ', king: '👑 ', fish: '🐟 ', land: '🚩 ' }[modeOf()] || '💰 ') + sc + (modeOf() === 'fish' ? ' lb' : '');
        if (modeOf() === 'survival') { if (ps.textContent !== t) { ps.textContent = t; ps.dataset.jt = t; } } else countText(ps, t);
      }
    }
  }

  // ----- câu hỏi -----
  function nextQuestion() {
    const stage = $('#stage');
    if (!stage) return;
    if (autoScrolled) { autoScrolled = false; scrollTo({ top: 0, behavior: 'smooth' }); $('.pq')?.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (game.deck && !deck) {
      stage.innerHTML = '<div class="msg">Loading pictures… 🖼️</div>';
      loadDeck(game.deck).then(d => { deck = d; nextQuestion(); }).catch(e => { stage.innerHTML = `<div class="msg bad">${esc(e.message)}</div>`; });
      return;
    }
    if (modeOf() === 'animal' && myInfo().score >= GOAL) { stage.innerHTML = '<div class="msg good">🏁 You crossed the finish line! 🏆</div>'; return; }
    if (modeOf() === 'race' && myInfo().score >= GOAL) { stage.innerHTML = '<div class="msg good">🏴‍☠️ You reached the treasure island! 💰</div>'; return; }
    const lv = deckLv(game.deck), myLv = lv ? (myInfo().lv === lv[0] ? lv[0] : lv[1]) : null;
    const pool = reviewPool(game.deck ? deckPool(deck, game.cats || [], game.types?.length ? game.types : ['pic'], myLv) : textPool(game.questions), game, me);
    if (!pool.length) { stage.innerHTML = '<div class="msg">No questions yet</div>'; return; }
    if (order.length !== pool.length) { order = []; qi = 0; } // cô vừa đổi lớp (🐣) → bộ câu khác
    if (qi >= order.length) {
      const last = order[order.length - 1];
      order = shuffle(pool.map((_, i) => i));
      if (order.length > 1 && order[0] === last) [order[0], order[1]] = [order[1], order[0]];
      qi = 0;
    }
    qn++;
    const ri = retryOn() ? retry.findIndex(r => r.due <= qn) : -1;
    let old = null;
    if (ri < 0 && qn % 3 === 2) for (const k of histList(myInfo())) { if (oldDone.has(k)) continue; oldDone.add(k); old = pool.find(e => e.key === k); if (old) break; } // 📌 từ buổi trước, cứ ~3 câu 1 từ
    const item = ri >= 0 ? retry.splice(ri, 1)[0].item : old || pool[order[qi++]];
    curItem = item; curRetry = ri >= 0; curOld = !!old;
    let Q = game.deck ? makeDeckQ(deck, item, game.types?.length ? game.types : ['pic'], game.cats || []) : textQuestion(item.item);
    if (curRetry || curOld) Q = recallQ(Q, item, curOld);
    Q.key = item.key;
    phase = 'q';
    if (Q.spell) return spellQuestion(stage, Q);
    const opts = Q.opts, cols = modeOf() === 'race' ? RACE_COLORS : COLORS;
    stage.innerHTML = `
      <div class="qcard">${Q.prompt}</div>
      <div class="answers ${Q.pics ? 'pics' : opts.every(o => htmlText(o.html).length <= 14) ? 'short' : ''}">${opts.map((o, i) => `<button class="ans ${Q.pics ? 'pic' : ''}" data-i="${i}" style="--c:${cols[i]}">${Q.pics ? '' : `<span class="shape">${SHAPES[i]}</span>`}<span>${o.html}</span></button>`).join('')}</div>
      <div id="after"></div>`;
    stage.querySelectorAll('.ans').forEach(b => b.onclick = () => answer(+b.dataset.i));

    function answer(i) {
      if (phase !== 'q') return;
      phase = 'answered';
      const ok = opts[i].ok;
      stage.querySelectorAll('.ans').forEach((b, k) => b.classList.add(opts[k].ok ? 'right' : k === i ? 'wrong' : 'dim'));
      afterAnswer(stage, ok, Q);
    }
  }

  // câu hỏi lại: phải TỰ nhớ (xếp chữ) khi được, không chỉ nhận diện
  function recallQ(Q, item, old) {
    const tag = old ? '<div class="retrytag old">📌 You missed this last time – do you remember?</div>' : '<div class="retrytag">🔁 You missed this one – try again!</div>';
    const it = item.item;
    const canTile = careful() || (it.a[0].length <= 10 && !['bomb', 'king'].includes(modeOf()));
    if (item.k === 'mc' && it.t === 'gap' && canTile && /^[a-z][a-z' -]{1,15}$/i.test(it.a[0])) return { spell: it.a[0], answer: Q.answer, prompt: `${tag}<div class="qsub">✍️ Spell the missing word:</div><div class="qtext">${gapHtml(it.s)}</div>` };
    // word form / collocation sai → hỏi lại bằng xếp chữ từ còn thiếu (cô 22/12: nhớ từ, không nhớ vị trí đáp án)
    if ((item.k === 'form' || item.k === 'col') && canTile && /^[a-z][a-z' -]{1,15}$/i.test(it.a[0])) return { spell: it.a[0], answer: Q.answer, prompt: `${tag}${it.img ? imgTag(it.img, 'qimg stk') : ''}<div class="qsub">✍️ Spell the missing word:</div><div class="qtext">${gapHtml(it.s)}</div>` };
    if (item.k === 'w' && deck && canSpell(it)) { const S = deckQuestion(deck, it, 'spell', []); return { ...S, prompt: tag + S.prompt }; }
    return { ...Q, prompt: tag + Q.prompt };
  }
  // xếp chữ: chạm từng chữ cái theo đúng thứ tự (dấu cách / gạch nối có sẵn)
  function spellQuestion(stage, Q) {
    const word = Q.spell, chars = [...word];
    const slots = chars.map(c => /[a-z]/i.test(c) ? null : c);
    const tiles = shuffle(chars.map((c, i) => ({ c: c.toLowerCase(), i })).filter(x => /[a-z]/i.test(x.c)));
    const picked = [];
    stage.innerHTML = `
      <div class="qcard">${Q.prompt}<div class="slots" id="slots"></div></div>
      <div class="tiles" id="tiles">${tiles.map((t, k) => `<button class="tile" data-k="${k}">${esc(t.c)}</button>`).join('')}</div>
      <div class="undobar"><button id="undo" class="undo">⌫ Undo</button></div>
      <div id="after"></div>`;
    const draw = () => {
      let p = 0;
      $('#slots').innerHTML = chars.map((c, i) => slots[i] !== null ? `<span class="sl fixed">${c === ' ' ? '&nbsp;' : esc(c)}</span>`
        : `<span class="sl ${picked[p] !== undefined ? 'on' : ''}">${picked[p] !== undefined ? esc(tiles[picked[p++]].c) : ''}</span>`).join('');
      stage.querySelectorAll('.tile').forEach(b => b.disabled = picked.includes(+b.dataset.k));
    };
    draw();
    stage.querySelector('#tiles').onclick = e => {
      const b = e.target.closest('.tile'); if (!b || phase !== 'q') return;
      picked.push(+b.dataset.k); sfx('click'); draw();
      if (picked.length === tiles.length) {
        phase = 'answered';
        const typed = picked.map(k => tiles[k].c).join(''), want = chars.filter(c => /[a-z]/i.test(c)).join('').toLowerCase();
        const ok = typed === want;
        $('#slots').classList.add(ok ? 'good' : 'bad');
        afterAnswer(stage, ok, Q);
      }
    };
    $('#undo').onclick = () => { if (phase === 'q' && picked.length) { picked.pop(); draw(); } };
  }

  function afterAnswer(stage, ok, Q) {
    bumpStat(ok ? 'right' : 'wrong', ok ? null : Q.key);
    run = ok ? run + 1 : 0; // A3/A5: chuỗi đúng liền (mọi chế độ) → tiếng cao dần + danh hiệu 🔥 Longest streak
    if (run >= 3 && run > (myInfo().bc || 0)) api.update(MY, { bc: run }).catch(() => {});
    feedback(ok, { run, from: ok ? stage.querySelector('.ans.right, #slots') : null, to: $('#pscore') });
    if (ok && Q.key && histList(myInfo()).includes(Q.key)) api.update(MY, { [`fixed/${Q.key}`]: 1 }).catch(() => {}); // từ cũ đã nhớ lại
    if (careful()) { const m0 = multOf(); combo = ok ? combo + 1 : 0; const m1 = multOf(); if (ok && m1 > m0) setTimeout(() => toast(`🔥 ${combo} right in a row! Points ×${m1}`, 1400), 400); if (!ok && m0 > 1) toast('💔 Combo lost – back to ×1', 1300); gainMult = ok && !['shop', 'defend'].includes(modeOf()) ? m1 : 1; }
    if (careful()) { if (ok) wrongRun = 0; else wrongRun++; }
    if (retryOn() && !ok && curItem && !retry.some(r => r.item.key === curItem.key)) retry.push({ item: curItem, due: qn + 3 });
    const md = modeOf(), race = md === 'race', fast = STRIP.includes(md);
    if (!ok) setTimeout(() => { const a = $('#after'); if (a && a.getBoundingClientRect().bottom > Math.min(innerHeight, $('.pq')?.getBoundingClientRect().bottom ?? innerHeight)) { a.scrollIntoView({ behavior: 'smooth', block: 'end' }); autoScrolled = true; } }, 250); // điện thoại nhỏ: cho thấy đáp án + thanh chờ
    if (ok) {
      const go = { shop: shopRight, defend: defRight, animal: animalRun, cream: creamAdd, race: raceStep, boss: bossHit, tug: tugPull, bomb: bombRight, lava: lavaBuild, king: kingHit, fish: fishCast, land: landClaim }[md] || showChests;
      setTimeout(() => { if (phase === 'answered' && $('#stage') === stage) go(); }, fast ? 350 : 650);
    } else {
      streak = 0;
      const after = $('#after');
      const holder = md === 'bomb' && game.bomb?.state === 'live' && game.bomb.holder === me;
      let creamFell = false;
      if (md === 'cream') { creamFell = (myInfo().score || 0) > 0; if (creamFell) changeScore(s => Math.max(0, s - 1)); } // cô 19/12: sai 1 câu = cóc ăn 1 viên
      const extra = race ? '<div class="anchor"><span>⚓</span> Anchor down! Wait…<i><b></b></i></div>'
        : md === 'animal' ? '<div class="anchor"><span>😵</span> You tripped! Wait…<i><b style="animation-duration:2s"></b></i></div>'
        : md === 'cream' ? (creamFell ? `<div class="sub"><img class="frogi" src="${artUrl('fr-chew')}" alt="🐸"> Oh no! A frog ate one scoop!</div>` : `<div class="sub"><img class="frogi" src="${artUrl('fr-sit')}" alt="🐸"> The frog is waiting… careful!</div>`)
        : md === 'boss' ? `<div class="sub">💚 The boss heals +${BOSS_HEAL}!</div>`
        : md === 'tug' ? '<div class="anchor"><span>😵</span> You slipped! Wait…<i><b style="animation-duration:2s"></b></i></div>'
        : md === 'lava' ? '<div class="sub">🌋 The lava jumps up!</div>'
        : md === 'fish' ? '<div class="sub">🐟 The fish got away…</div>'
        : md === 'shop' ? '<div class="sub">🍨 No scoops this time.</div>' : md === 'defend' ? '<div class="sub">🪙 No coins this time.</div>'
        : md === 'king' && game.king?.id === me ? '<div class="sub">👑 Careful, King! No shield this time.</div>' : md === 'land' ? '<div class="sub">🗺️ No square this time.</div>'
        : holder ? '<div class="sub">💣 Quick! Try the next one!</div>' : '';
      after.innerHTML = `<div class="msg bad">❌ Answer: <b>${Q.answer}</b></div>`; void extra; // cô 20/12: sai chỉ hiện đáp án đúng (bỏ các dòng hướng dẫn) cho đỡ phải lướt
      if (race || md === 'tug' || md === 'animal') replay(stage, 'rock');
      if (false && retryOn()) after.insertAdjacentHTML('beforeend', `<div class="sub carefuln">🔁 This question will come back.${careful() ? (wrongRun >= 2 ? ' 🐢 2 wrong in a row – read carefully!' : ' Read the answer 👀') : ''}</div>`);
      nextButton(after, careful() ? (wrongRun >= 2 ? 7000 : 4000) : race ? 3000 : md === 'tug' || md === 'animal' ? 2000 : holder ? 600 : 1500);
    }
  }

  // ----- 🐙 Boss / 🪢 Kéo co / 💣 Bom: đúng → hiệu ứng ngắn rồi tự sang câu mới -----
  const autoNext = (stage, ms) => setTimeout(() => { if (phase === 'hit' && $('#stage') === stage) nextQuestion(); }, ms);
  async function bossHit() {
    phase = 'hit'; streak++;
    const crit = streak % 3 === 0, d = crit ? BOSS_HIT * 2 : BOSS_HIT, stage = $('#stage'), bi = bossInfo(game, playersOf(game));
    const ki = Math.max(0, byJoin(playersOf(game)).findIndex(p => p.id === me)), skn = 'sk' + [1, 0, 3, 2][ki % 4];
    stage.innerHTML = `<div class="hitfx ${crit ? 'crit' : ''}"><span class="hfhit"><img class="hfsk" src="${artUrl(skn)}" alt=""><img class="hfimg" src="${artUrl('boss' + Math.min(2, bi?.lvl || 0))}" alt="${bi && !bi.done ? bi.boss.e : '⚔️'}"></span><b>⚔️ −${d}</b>${crit ? '<small>🔥 CRIT! 3 in a row</small>' : ''}</div>`;
    sfx(crit ? 'magic' : 'hit');
    await changeScore(s => s + d);
    autoNext(stage, 750);
  }
  async function tugPull() {
    phase = 'hit'; streak++;
    const bonus = streak % 3 === 0, stage = $('#stage'), t = TEAMS[myInfo().team] || TEAMS[0];
    stage.innerHTML = `<div class="hitfx pull" style="--tc:${t.c}"><span><img class="hfimg" src="${artUrl(myInfo().team === 1 ? 'tb0' : 'tr0')}" alt="💪"></span><b>PULL! +${bonus ? 2 : 1}</b>${bonus ? '<small>🔥 3 in a row: extra pull!</small>' : ''}</div>`;
    sfx('hit');
    await changeScore(s => s + (bonus ? 2 : 1));
    autoNext(stage, 650);
  }
  // ----- 🦄 Đua thú / 🍦 Tháp kem -----
  async function animalRun() {
    phase = 'hit'; streak++;
    const ps = playersOf(game), mine = myInfo().score, lead = Math.max(...ps.map(p => p.score));
    const lucky = streak % 3 !== 0 && ps.length > 1 && ps.every(p => p.id === me || p.score >= mine) && lead - mine >= 4; // 🍀 C2: em về cuối, kém ≥4 bước → +2 để đua sát nút
    const bonus = streak % 3 === 0, n = bonus || lucky ? 2 : 1, stage = $('#stage'), ai = AVATARS.indexOf(myInfo().avatar);
    stage.innerHTML = `<div class="hitfx run"><span>${ai >= 0 ? `<img class="hfimg" src="${artUrl('an-' + ai)}" alt="${myInfo().avatar}">` : myInfo().avatar}</span><b>${bonus ? '🥕 Carrot boost! +2' : lucky ? '🍀 Lucky clover! +2' : 'Run! +1'}</b>${lucky ? '<small>Catch up! 💨</small>' : ''}${bonus ? '<small>🔥 3 in a row</small>' : ''}</div>`;
    sfx(bonus ? 'magic' : 'hit');
    await changeScore(s => Math.min(GOAL, s + n));
    autoNext(stage, 650);
  }
  async function creamAdd() {
    phase = 'hit'; streak++; creamWrong = 0;
    const bonus = streak % 3 === 0, n = bonus ? 2 : 1, stage = $('#stage'), k = myInfo().score;
    stage.innerHTML = `<div class="hitfx cream"><span><img class="hfimg" src="${artUrl('ic-s' + flavourOf(me, k))}" alt="🍨"></span><b>${bonus ? '🍒 Double scoop! +2' : '+1 scoop!'}</b>${bonus ? '<small>🔥 3 in a row</small>' : ''}</div>`;
    sfx('hit');
    await changeScore(s => s + n);
    autoNext(stage, 600);
  }
  // ----- 🍨 Tiệm kem / 🛡️ Thủ thành (cô 18/12): đúng = nguyên liệu / xu; chơi ở tab Serve / Shop / Build -----
  function ecoStart() {
    eco = ecoNorm(modeOf(), game.players?.[me]?.eco, api.now());
    if (modeOf() === 'defend' && eco.lw == null) eco.lw = waveNo(game.startedAt, api.now());
    ecoTab = 'q'; ecoSel = null; ecoSpot = null; ecoSig = ''; ecoWarn = 0; ecoPh = null; ecoFlash = null;
    // 🛡️ bấm 1 ô trên bản đồ → mở tab Build cho đúng ô đó
    $('#ecotop').onclick = e => { if (modeOf() !== 'defend') return; const sp = $('#ecotop')._scene?.pick(e.clientX, e.clientY);
      // cô 19/12: chạm chỗ trống / chạm lại đúng ô đang chọn → bỏ chọn (về hàng mua nhanh)
      if (!sp || (ecoSpot && sp.t === ecoSpot.t && sp.s === ecoSpot.s)) { if (ecoSpot) { ecoSpot = null; sfx('click'); ecoRender(); } return; }
      ecoSpot = sp; sfx('click'); if (ecoTab !== 'build') { ecoTab = 'build'; ecoShow(); } else ecoRender(); };
    $('#ecotabs').onclick = e => { const b = e.target.closest('.etab'); if (!b) return; ecoTab = b.dataset.t; sfx('click'); ecoShow(); };
    $('#ecopane').onclick = ecoClick;
    ecoSave(true); ecoShow();
  }
  // 🛡️ nhịp đợt (cô 19/12): 1:30 📝 làm bài kiếm xu → 0:30 🔨 giờ xây; null = hết đợt (sau boss)
  function defPhase(now) {
    const nx = waveNo(game.startedAt, now) + 1; if (!game.startedAt || nx > bossWave(game.duration)) return null;
    const left = waveAt(game.startedAt, nx) - now; return { nx, left, build: left <= BUILD_MS };
  }
  function ecoSave(now) {
    clearTimeout(ecoSaveT);
    const go = () => api.update(MY, { eco: JSON.parse(JSON.stringify(eco)) }).catch(() => {});
    if (now) go(); else ecoSaveT = setTimeout(go, 250);
  }
  function ecoShow() {
    const st = $('#stage'), pn = $('#ecopane'); if (!st || !pn) return;
    st.style.display = ecoTab === 'q' ? '' : 'none'; pn.style.display = ecoTab === 'q' ? 'none' : '';
    ecoSig = ''; ecoRender();
  }
  // vẽ lại: tab, cảnh nhỏ trên cùng, ô đang mở (chỉ dựng lại khi nội dung đổi)
  function ecoRender() {
    if (!eco || !$('#ecotabs')) return;
    const shop = modeOf() === 'shop', now = api.now();
    const tabs = shop ? [['q', '📝 Answer', `🍨 ${eco.stock}`], ['serve', '🍦 Serve', eco.q.length ? String(eco.q.length) : ''], ['up', '🛒 Shop', `🪙 ${eco.cash}`]]
      : [['q', '📝 Answer', ''], ['build', '🔨 Build', '']];
    const ph = shop ? null : defPhase(now);
    const th = tabs.map(([k, t, b]) => `<button data-t="${k}" class="etab ${ecoTab === k ? 'on' : ''} ${k === 'serve' && eco.q.length && ecoTab !== 'serve' ? 'ping' : ''} ${k === 'build' && ph?.build ? 'hurry' : ''}">${t}${b ? `<i>${b}</i>` : ''}${ph && (k === 'build') === ph.build ? '<em class="etm"></em>' : ''}</button>`).join('');
    const te = $('#ecotabs'); if (te._h !== th) { te._h = th; te.innerHTML = th; }
    // ⏱️ đồng hồ trong tab (đổi chữ tại chỗ, không dựng lại nút → không nuốt cú bấm)
    const tm = te.querySelector('.etm'); if (tm && ph) { const x = ph.build ? `👾 ${fmtTime(ph.left)}` : `🔨 ${fmtTime(ph.left - BUILD_MS)}`; if (tm.textContent !== x) tm.textContent = x; }
    const mine = { ...myInfo(), id: me, eco }, list = playersOf(game).map(p => p.id === me ? mine : p);
    if (shop) sceneOf($('#ecotop'), ShopStreet, { solo: me, minH: 150, maxH: 170, reserve: 9999, fit: !!$('.pplay.split') })?.update(list, game.sev, ecoTab === 'serve' ? ecoSel : null);
    else sceneOf($('#ecotop'), DefendField, { solo: me, minH: 230, maxH: 230, reserve: 9999, fit: !!$('.pplay.split') })?.update(list, game.startedAt, game.duration, ecoTab === 'build' ? ecoSpot || (ecoFlash && now < ecoFlash.until ? ecoFlash : null) : null);
    const ps = $('#pscore'); if (ps && ps.textContent !== `🪙 ${eco.cash}`) ps.textContent = `🪙 ${eco.cash}`;
    const pn = $('#ecopane'); if (!pn || ecoTab === 'q') return;
    const sig = JSON.stringify([ecoTab, eco.cash, eco.stock, eco.up, (eco.q || []).map(c => [c.id, c.d.length]), eco.walls, eco.towers, eco.house, eco.res?.k, ecoSel, ecoSpot, eco.spells, eco.rep, waveNo(game.startedAt, now)]);
    if (sig !== ecoSig) { ecoSig = sig; pn.innerHTML = ecoTab === 'serve' ? serveHtml() : ecoTab === 'up' ? upHtml() : buildHtml(); }
    if (ecoTab === 'serve') pn.querySelectorAll('.pat b').forEach(b => { const c = eco.q.find(x => x.id === +b.dataset.c); if (c) { const l = Math.max(0, 1 - (now - c.t0) / c.pat); b.style.width = l * 100 + '%'; b.className = l < 0.3 ? 'low' : l < 0.6 ? 'mid' : '';
      const card = b.closest('.cust'), m = l < 0.3 ? 'mad' : l < 0.6 ? 'meh' : 'ok'; if (card && card.dataset.m !== m) { card.dataset.m = m; card.classList.toggle('mad', m === 'mad'); const f = card.querySelector('.mood'); if (f) f.textContent = m === 'mad' ? '😠' : m === 'meh' ? '😐' : '😊'; } } });
  }
  const img = (n, cls = '') => `<img class="${cls}" src="${artUrl(n)}" alt="">`;
  // khách nói câu gọi món bằng tiếng Anh (cô 20/12: cảm giác bán kem thật + luyện đọc)
  function orderSay(c) {
    const fl = c.o.filter(f => !isTop(f)), tp = c.o.filter(isTop), cnt = {}; fl.forEach(f => { cnt[f] = (cnt[f] || 0) + 1; });
    const parts = Object.entries(cnt).map(([f, n]) => `${n > 1 ? n + ' ' : ''}${FLAV_NAME[f]}`), hi = { rush: 'Quick!', party: 'Party time!', vip: 'Hello!', critic: 'Hmm…' }[c.k] || 'Hi!';
    return `${hi} ${parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts.at(-1) : parts[0] || ''}${tp.length ? ' with ' + tp.map(itemName).join(' and ') : ''}, please!`;
  }
  function serveHtml() { // cô 20/12: vừa 1 màn điện thoại, không phải lướt: 3 khách đầu (còn lại = "+N waiting"), câu gọi món ghim trên cùng, nút vị nhỏ
    // QA 21/12: khách thứ 4+ (⏱️ vội, 📝 giám khảo, xe bus 3 khách…) có thể hết kiên nhẫn mà không chọn được → 3 thẻ = 3 khách sắp hết giờ nhất
    // (người hết giờ sớm nhất luôn hiện), giữ thứ tự xếp hàng; khách đang làm dở luôn giữ lại; "+N waiting" báo 👑 nếu có VIP đang chờ
    const SHOW = 3, due = c => c.t0 + c.pat, pick = [...eco.q].sort((a, b) => due(a) - due(b)).slice(0, SHOW), cur = eco.q.find(c => c.id === ecoSel);
    if (cur && cur.d.length && !pick.includes(cur)) pick[pick.length - 1] = cur;
    const vis = eco.q.filter(c => pick.includes(c)), hid = eco.q.filter(c => !pick.includes(c)), more = hid.length;
    if (!vis.find(c => c.id === ecoSel)) ecoSel = vis[0]?.id ?? null;
    const now = api.now(), cs = vis.map((c, i) => {
      const used = [...c.d], l = Math.max(0, 1 - (now - c.t0) / c.pat), m = l < 0.3 ? 'mad' : l < 0.6 ? 'meh' : 'ok';
      return `<button class="cust ${c.id === ecoSel ? 'sel' : ''} ${c.k ? 'k-' + c.k : ''} ${m === 'mad' ? 'mad' : ''}" data-m="${m}" data-c="${c.id}">${CUST[c.k] ? `<em class="ktag">${CUST[c.k].e}</em>` : ''}<span class="cuw">${img('cu-' + (c.a % 8), 'cuimg')}<i class="mood">${m === 'mad' ? '😠' : m === 'meh' ? '😐' : '😊'}</i><s class="steam"></s></span>
        <span class="ord">${c.o.map(f => { const i = used.indexOf(f); if (i >= 0) used.splice(i, 1); return img(itemImg(f), i >= 0 ? 'done' : ''); }).join('')}</span>
        <i class="pat"><b data-c="${c.id}"></b></i></button>`;
    }).join('') + (more > 0 ? `<div class="cwait"><b>+${more}</b><small>${hid.some(c => c.k === 'vip') ? '👑 ' : ''}waiting</small></div>` : '');
    const sel = eco.q.find(c => c.id === ecoSel), d = sel ? sel.d : [], sc = d.filter(f => !isTop(f)), tp = d.filter(isTop);
    const cone = sel ? `<div class="mkcone"><div class="say">💬 ${esc(orderSay(sel))}${CUST[sel.k] ? ` <em>${CUST[sel.k].e} ${CUST[sel.k].tag}</em>` : ''}</div><div class="conebox"><span class="stack">${tp.map(f => img(itemImg(f), 'tp')).join('')}${[...sc].reverse().map(f => img('ic-s' + f, 'sc')).join('')}${img('ic-cone', 'cn')}</span></div></div>` : '';
    return `<div class="srv">
      <div class="custs">${cs || '<div class="msg">No customers yet… they are coming! 🚶</div>'}</div>
      ${cone}
      <div class="flavs">${shopFlavs(eco.up).map(f => `<button class="flav" data-f="${f}">${img('ic-s' + f)}<span>${FLAV_NAME[f]}</span></button>`).join('')}${shopTops(eco.up).map(f => `<button class="flav top" data-f="${f}">${img(itemImg(f))}<span>${itemName(f)}</span></button>`).join('')}</div>
      ${eco.stock < 3 ? `<div class="stockln low">🍨 <b>${eco.stock}</b> scoops left – go to 📝 Answer to get more!</div>` : ''}</div>`;
  }
  function upHtml() { // thẻ gọn 2 cột (cô 20/12: vừa màn điện thoại) · dòng chữ = cái nhận được khi mua cấp tiếp theo
    return `<div class="ugrid ushop">${Object.entries(SHOP.UP).map(([k, U]) => {
      const l = eco.up[k] || 0, max = l >= U.price.length, pr = U.price[l];
      return `<div class="ucard">${img(U.imgs ? U.imgs[Math.min(l, U.imgs.length - 1)] : U.img)}<b>${U.name} <span class="lv">${'★'.repeat(l)}${'☆'.repeat(U.price.length - l)}</span></b>
        <small>${max ? 'MAX level!' : (l ? 'Next: ' : '') + U.txt(['scoop', 'chair', 'sign'].includes(k) ? l + 1 : l)}</small>
        <button class="buy" data-u="${k}" ${max || eco.cash < pr ? 'disabled' : ''}>${max ? '✅ MAX' : `🪙 ${pr}`}</button></div>`;
    }).join('')}</div>`;
  }

  // 🛡️ tab Build gọn (cô 19/12 tối: bỏ chữ giải thích, thấy trọn 1 hàng đồ): 1 dòng nhà + đợt kế, mỗi loại 1 hàng 3 thẻ
  function buildHtml() {
    const now = api.now(), nx = waveNo(game.startedAt, now) + 1, boss = nx >= bossWave(game.duration), hm = hpMul({ towers: eco.towers, walls: eco.walls }, nx, eco.res?.fell);
    const sp = ecoSpot, isW = sp?.t === 'w', ts = towerList(eco.towers), ws = wallList(eco.walls);
    const here = sp ? (isW ? ws.find(w => w.s === sp.s) : ts.find(t => t.s === sp.s)) : null;
    const nm = X => X.name.split(' ')[0];
    // 1 thẻ = 1 nút (hình + tên ngắn + giá); chọn ô → mua đúng ô, chưa chọn → tự đặt gần nhà
    const card = (w, kind, X) => {
      let attr, lab, ok, cls = '';
      if (sp) { const sl = w ? wallSlot(eco, kind, sp.s) : towerSlot(eco, kind, sp.s); ok = sl.ok; attr = `data-${w ? 'w' : 't'}="${kind}"`;
        lab = sl.ok ? `🪙 ${X.c}` : sl.why === 'full' ? 'Full' : sl.cur === kind ? '✅' : '—'; if (!sl.ok && sl.cur === kind) cls = 'here'; }
      else { const s = autoSpot(eco, w, kind); ok = s != null; attr = `data-q${w ? 'w' : 't'}="${kind}"`; lab = ok ? `🪙 ${X.c}` : 'Full'; }
      return `<button class="dcard ${cls}" ${attr} ${ok && eco.cash >= X.c ? '' : 'disabled'}>${img(X.img)}<span class="nm">${nm(X)}</span><span class="pr">${lab}</span></button>`;
    };
    const row = (lab, n, cards) => `<div class="drow"><span class="dl">${lab}${n ? `<small>${n}</small>` : ''}</span>${cards}</div>`;
    const tRow = row('🏹', `${ts.length}/${DEF.MAX_TOWERS}`, Object.entries(DEF.TOWERS).map(([kk, X]) => card(false, kk, X)).join(''));
    const wRow = row('🧱', `${ws.length}/${DEF.MAX_WALLS}`, Object.entries(DEF.WALLS).map(([kk, X]) => card(true, kk, X)).join(''));
    const mRow = row('✨', '', Object.entries(SPELLS).map(([kk, X]) => { const have = eco.spells?.[kk], c = X.c(nx);
      return `<button class="dcard" data-sp="${kk}" ${!have && eco.cash >= c ? '' : 'disabled'}><span class="spe">${X.e}</span><span class="nm">${nm(X) === 'Ice' ? 'Freeze' : nm(X)}</span><span class="pr">${have ? '✅' : `🪙 ${c}`}</span></button>`; }).join(''));
    let head = '';
    if (sp) {
      const up = !isW && here ? upCost(here.k, here.l) : null;
      head = `<div class="dhead">${isW ? '🧱' : '🏹'} ${sp.s + 1}${here ? ` · ${nm(isW ? DEF.WALLS[here.k] : DEF.TOWERS[here.k])} ${isW ? `<small>❤️ ${here.hp}</small>` : `<span class="lvst">${'★'.repeat(here.l || 1)}${'☆'.repeat(LV.max - (here.l || 1))}</span>`}` : ''}
        ${up ? `<button class="buy upb" data-up="1" ${eco.cash >= up ? '' : 'disabled'}>⬆️ ${'★'.repeat((here.l || 1) + 1)} 🪙 ${up}</button>` : !isW && here ? '<span class="maxl">🏆 MAX</span>' : ''}
        <button class="spx" data-x="1">✖</button></div>`;
    }
    const hp = eco.house, rc = repairCost(eco.rep);
    return `<div class="dfb"><div class="dtop"><span>🏠</span><i class="hbar"><b style="width:${hp}%" class="${hp <= 30 ? 'low' : hp <= 60 ? 'mid' : ''}"></b></i><b>${hp}</b>
        <button class="buy rep" data-r="1" ${hp < DEF.HOUSE && eco.cash >= rc ? '' : 'disabled'}>🔧 🪙${rc}</button>
        <span class="dw ${boss ? 'boss' : ''}">${boss ? '👑 BOSS' : '👾 ' + nx} 💪×${hm}</span></div>
      ${head}${sp ? (isW ? wRow : tRow) : tRow + wRow}${mRow}</div>`;
  }
  function ecoClick(e) {
    const b = e.target.closest('button');
    if (!b && ecoSpot && modeOf() === 'defend' && !e.target.closest('.dhead')) { ecoSpot = null; sfx('click'); return ecoRender(); } // chạm chỗ trống trong khung → bỏ chọn
    if (!b || b.disabled) return;
    if (b.dataset.c) { ecoSel = +b.dataset.c; sfx('click'); return ecoRender(); }
    if (b.dataset.x) { ecoSpot = null; sfx('click'); return ecoRender(); }
    if (b.dataset.f) return serveTap(+b.dataset.f, b);
    if (b.dataset.u) {
      const k = b.dataset.u, U = SHOP.UP[k], l = eco.up[k] || 0, pr = U.price[l];
      if (pr == null || eco.cash < pr) return;
      eco.cash -= pr; eco.up[k] = l + 1; sfx('magic'); toast(`${U.e} ${U.name} ${'★'.repeat(l + 1)}!<br><small>Look at your shop ⬆️</small>`, 1600);
      if (l + 1 >= 2) feed(`🛒 ${who(myInfo())} upgraded: ${U.name} ${'★'.repeat(l + 1)}`, null, 'got');
    } else if (b.dataset.up) {
      const t = towerList(eco.towers).find(q => q.s === ecoSpot?.s), c = t && ecoSpot.t === 't' ? upCost(t.k, t.l) : null;
      if (!c || eco.cash < c) return;
      eco.cash -= c; eco.towers = towerList(eco.towers).map(q => q.s === t.s ? { ...q, l: (q.l || 1) + 1 } : q); sfx('magic');
      toast(`⬆️ ${DEF.TOWERS[t.k].name} ${'★'.repeat(t.l + 1)}!`, 1300); if (t.l + 1 >= 3) feed(`⭐ ${who(myInfo())} made a ${DEF.TOWERS[t.k].name} ★★★!`, null, 'got');
    } else if (b.dataset.sp) {
      const kk = b.dataset.sp, c = SPELLS[kk].c(waveNo(game.startedAt, api.now()) + 1); eco.spells = eco.spells || {};
      if (eco.spells[kk] || eco.cash < c) return;
      eco.cash -= c; eco.spells[kk] = 1; sfx('magic'); toast(`${SPELLS[kk].e} ${SPELLS[kk].name} ready for the next wave!`, 1500);
    } else if (b.dataset.r) {
      const rc = repairCost(eco.rep);
      if (eco.cash < rc || eco.house >= DEF.HOUSE) return;
      eco.cash -= rc; eco.rep = (eco.rep || 0) + 1; eco.house = Math.min(DEF.HOUSE, eco.house + DEF.REPAIR.hp); sfx('magic'); toast(`🔧 House repaired! 🏠 ${eco.house}`, 1300);
    } else if (b.dataset.w || b.dataset.t || b.dataset.qw || b.dataset.qt) {
      const quick = !!(b.dataset.qw || b.dataset.qt), isW = !!(b.dataset.w || b.dataset.qw), kind = b.dataset.w || b.dataset.t || b.dataset.qw || b.dataset.qt, X = isW ? DEF.WALLS[kind] : DEF.TOWERS[kind];
      const s = quick ? autoSpot(eco, isW, kind) : ecoSpot?.s;
      if (s == null || (!quick && (ecoSpot.t === 'w') !== isW)) return;
      const sl = isW ? wallSlot(eco, kind, s) : towerSlot(eco, kind, s);
      if (!sl.ok || eco.cash < X.c) return;
      eco.cash -= X.c;
      if (isW) eco.walls = [...wallList(eco.walls).filter(w => w.s !== s), { k: kind, hp: X.hp, s }];
      else eco.towers = [...towerList(eco.towers).filter(t => t.s !== s), { k: kind, s }];
      if (quick) ecoFlash = { t: isW ? 'w' : 't', s, until: api.now() + 2000 };
      sfx('magic'); toast(`🔨 ${X.name} built!`, 1300);
      if (X.c >= 150) feed(`🔨 ${who(myInfo())} built a ${X.name}!`, null, 'got');
    } else return;
    ecoSave(); ecoRender();
  }
  function serveTap(f, btn) {
    const c = eco.q.find(x => x.id === ecoSel) || eco.q[0];
    if (!c) { toast('No customers yet 🙂', 1200); return; }
    if (!isTop(f) && eco.stock <= 0) { sfx('wrong'); toast('🍨 No scoops left!<br>Go to 📝 Answer to get more!', 2200); replay(document.querySelector('.etab[data-t="q"]'), 'ping'); return; }
    const need = stillNeed(c);
    if (!need.includes(f)) { sfx('wrong'); replay(btn, 'shake'); toast(`😕 Not ${itemName(f)}! I want: ${[...new Set(need)].map(itemName).join(', ')}`, 1600); return; }
    c.d.push(f); if (!isTop(f)) eco.stock--; sfx('pop');
    if (!stillNeed(c).length) finishOrder(c);
    ecoSave(); ecoRender();
  }
  const sevOn = (k, now) => game.sev?.k === k && now < (game.sev.until || 0);
  function finishOrder(c, helper) {
    const now = api.now(), left = 1 - (now - c.t0) / c.pat, fast = left > 0.5, gold = sevOn('gold', now), pay = orderPay(c.o, fast, c.k, eco.up, eco.rate, gold);
    eco.cash += pay; eco.srv++; eco.q = eco.q.filter(x => x !== c); ecoSel = eco.q[0]?.id ?? null;
    eco.rate = Math.min(5, (eco.rate ?? 3) + (c.k === 'critic' ? 1 : fast ? 0.3 : 0.15));
    eco.out = [...(eco.out || []), { i: c.id, r: 's' }].slice(-6);
    sfx(c.k === 'vip' || c.k === 'critic' ? 'jackpot' : 'coins');
    toast(`${helper ? '🍦 Your helper served! ' : ''}${c.k === 'vip' ? '👑 VIP happy!' : c.k === 'critic' ? '📝 The critic loved it! ⭐' : c.k === 'party' ? '🎉 Party time!' : c.k === 'rush' ? '⏱️ Just in time!' : '😋 Thank you!'} +${pay} 🪙${fast ? ' (with a tip!)' : ''}${gold ? ' 🌟×2' : ''}`, 1500);
    if (c.k === 'critic') feed(`📝 ${who(myInfo())} impressed the food critic! ⭐`, null, 'got');
    changeScore(s => s + pay);
  }
  function ecoTick() {
    const now = api.now(); let ch = false;
    if (modeOf() === 'shop') {
      const S = game.sev;
      if (S?.k && S.n !== eco.evn && now < (S.at || 0) + 20000) { // sự kiện chung mới
        eco.evn = S.n; const X = SEV[S.k];
        if (S.k === 'bus') for (let i = 0; i < 3; i++) eco.q.push(newCustomer(eco.up, now, ++eco.cid, eco.rate));
        if (S.k === 'critic') eco.q.push(newCustomer(eco.up, now, ++eco.cid, eco.rate, 'critic'));
        toast(`${X.e} ${X.name}!<br><small>${X.txt}</small>`, 2800); sfx('jackpot'); try { navigator.vibrate?.([60, 40, 60]); } catch {} ch = true;
      }
      if (eco.q.length < shopMaxQ(eco.up)) { if (now >= eco.nx) { eco.q.push(newCustomer(eco.up, now, ++eco.cid, eco.rate)); eco.nx = now + shopGap(eco.up, eco.rate, sevOn('heat', now)); ch = true; if (ecoTab !== 'q') sfx('pop'); } }
      else eco.nx = Math.max(eco.nx, now + 2500);
      // khách giận bỏ đi (cô 20/12): −5 🪙 và mất sao
      const gone = eco.q.filter(c => now - c.t0 > c.pat);
      if (gone.length) {
        const pen = 5 * gone.length; eco.q = eco.q.filter(c => !gone.includes(c)); eco.lost = (eco.lost || 0) + gone.length;
        gone.forEach(c => { eco.rate = Math.max(1, (eco.rate ?? 3) - (c.k === 'critic' ? 1.2 : 0.6)); eco.out = [...(eco.out || []), { i: c.id, r: 'a' }].slice(-6); });
        eco.cash = Math.max(0, eco.cash - pen); changeScore(s => Math.max(0, s - pen));
        sfx('wrong'); toast(`😡 A customer left angry!<br><small>−${pen} 🪙 · ⭐ ${eco.rate.toFixed(1)}</small>`, 2000); ch = true;
      }
      // 🍦 người phụ việc: tự múc 1 viên (hoặc topping) cho khách đầu hàng
      const hl = eco.up.help || 0;
      if (hl && now >= (eco.hx || 0)) {
        eco.hx = now + HELP_MS[hl - 1];
        const c = eco.q.find(q => stillNeed(q).some(f => isTop(f) || eco.stock > 0));
        if (c) { const f = stillNeed(c).find(x => isTop(x) || eco.stock > 0); c.d.push(f); if (!isTop(f)) eco.stock--; eco.hn = (eco.hn || 0) + 1; if (!stillNeed(c).length) finishOrder(c, true); ch = true; }
      }
    } else {
      const k = waveNo(game.startedAt, now), nx = waveAt(game.startedAt, k + 1), ph = defPhase(now);
      // 30 s cuối: tự mở tab Build (em vẫn bấm 📝 Answer quay lại làm bài được)
      if (ph?.build && ecoPh !== ph.nx) { ecoPh = ph.nx;
        if (ecoTab === 'q' && ph.left > 5000) { ecoTab = 'build'; ecoSpot = null; ecoShow(); sfx('robbed'); toast(`🔨 BUILD TIME! ${ph.nx >= bossWave(game.duration) ? '👑' : '👾'} ${Math.ceil(ph.left / 1000)} s`, 2200); } }
      if (nx - now < 10000 && ecoWarn !== k + 1) { ecoWarn = k + 1; if (ecoTab === 'q') toast(`${k + 1 >= bossWave(game.duration) ? '👑' : '👾'} 10 s!`, 1800); sfx('robbed'); }
      // đúng giờ: chụp hàng rào / tháp / nhà → mô phỏng cả trận (cảnh trên điện thoại + màn chiếu phát lại y hệt)
      while (eco.lw < k && now >= waveAt(game.startedAt, eco.lw + 1)) {
        const kk = ++eco.lw, boss = kk >= bossWave(game.duration), pre0 = { walls: eco.walls.map(w => ({ ...w })), towers: eco.towers.map(t => ({ ...t })), house: eco.house, spells: { ...(eco.spells || {}) } }, pre = { ...pre0, hm: hpMul(pre0, kk, eco.res?.fell) };
        eco.spells = {};
        const r = new WaveSim(pre, kk, boss).run().result(), fell = r.house <= 0;
        eco.walls = r.walls; eco.house = fell ? DEF.REBUILD : r.house; eco.kills += r.kills;
        const bonus = r.dmg ? 0 : 5 * kk, gain = r.gold + bonus;
        eco.cash += gain; if (gain) changeScore(s => s + gain);
        eco.res = { k: kk, boss, pre, dur: r.dur, kills: r.kills, gold: r.gold, bonus, dmg: r.dmg, fell, n: waveInfo(kk, boss, pre.hm).n };
        // quái vừa tới → về 📝 Answer kiếm xu cho đợt sau (trận đánh vẫn chiếu trên bản đồ)
        if (ecoTab === 'build' && now - waveAt(game.startedAt, kk) < 4000 && kk < bossWave(game.duration)) { ecoTab = 'q'; ecoSpot = null; ecoShow(); toast('👾 Monsters! 📝 Answer for 🪙', 1800); }
        const wait = Math.max(0, waveAt(game.startedAt, kk) + r.dur * 1000 + 600 - now), me2 = who(myInfo());
        setTimeout(() => {
          toast(fell ? `💥 House down! 🏠 ${DEF.REBUILD} ❤️` : r.dmg ? `😬 🏠 −${r.dmg} ❤️ · +${gain} 🪙` : `🛡️ Wave ${kk} stopped! +${gain} 🪙`, 2400);
          if (!r.dmg) feed(`🛡️ ${me2} stopped ${boss ? 'the BOSS wave' : 'wave ' + kk}!`, null, 'got'); else if (fell) feed(`💥 ${me2}’s house fell down!`, null, 'lose');
        }, wait);
        ch = true;
      }
    }
    if (ch) ecoSave();
    ecoRender();
  }
  async function shopRight() {
    phase = 'hit'; streak++;
    const bonus = streak % 3 === 0, n = (shopScoops(eco.up) + (bonus ? 2 : 0)) * multOf(), stage = $('#stage');
    eco.stock += n; ecoSave(); ecoRender();
    stage.innerHTML = `<div class="hitfx cream"><span>${img('ic-s' + shopFlavs(eco.up)[streak % shopFlavs(eco.up).length], 'hfimg')}</span><b>+${n} scoops!</b><small>${bonus ? '🔥 3 in a row: +2 · ' : ''}${eco.q.length ? '🍦 Customers are waiting → Serve!' : ''}</small></div>`;
    sfx('hit'); autoNext(stage, 700);
  }
  async function defRight() {
    phase = 'hit'; streak++;
    const bonus = streak % 3 === 0, n = (bonus ? 2 * DEF.COIN : DEF.COIN) * multOf(), stage = $('#stage');
    eco.cash += n; ecoSave(); ecoRender();
    stage.innerHTML = `<div class="hitfx coin"><span><img class="hfimg" src="${artUrl('ui-coins')}" alt="🪙"></span><b>+${n} coins!</b>${bonus ? '<small>🔥 3 in a row!</small>' : ''}</div>`;
    sfx('coin'); changeScore(s => s + n); autoNext(stage, 650);
  }
  async function lavaBuild() {
    phase = 'hit'; streak++;
    const bonus = streak % 3 === 0, n = bonus ? 2 : 1, stage = $('#stage'), k = byJoin(playersOf(game)).findIndex(p => p.id === me);
    stage.innerHTML = `<div class="hitfx lava"><span><img class="hfimg" src="${artUrl('blk' + (Math.max(0, k) % 4))}" alt="🧱"></span><b>+${n} block${n > 1 ? 's' : ''}!</b>${bonus ? '<small>🔥 3 in a row: +2!</small>' : ''}</div>`;
    sfx('hit');
    await changeScore(s => s + n);
    autoNext(stage, 600);
  }
  // ----- 👑 Vua: đúng → đánh vua (vua thì hồi máu) -----
  async function kingHit() {
    phase = 'hit';
    const K = game.king, stage = $('#stage'), mine = K?.id === me, kp = K && playersOf(game).find(p => p.id === K.id);
    stage.innerHTML = mine ? `<div class="hitfx king"><span><img class="hfimg" src="${artUrl('crown')}" alt="👑"></span><b>+1 ❤️ Shield!</b><small>You are the King · +${KING_PTS}/second</small></div>`
      : !K ? `<div class="hitfx king"><span>🏃‍♂️👑</span><b>Run to the throne!</b><small>+10</small></div>`
      : `<div class="hitfx"><span><img class="hfimg" src="${artUrl('sk' + (Math.max(0, byJoin(playersOf(game)).findIndex(p => p.id === me)) % 4))}" alt="⚔️"></span><b>HIT the King! +10</b><small>${kp ? esc(who(kp)) : ''} ❤️ ${Math.max(0, (K.hp || 1) - 1)}</small></div>`;
    sfx(mine ? 'magic' : 'hit');
    await api.transaction(MY, p => { if (p === null) return null; if (!p.name) return; p.score = (p.score || 0) + 10; p.act = (p.act || 0) + 1; return p; });
    autoNext(stage, 650);
  }
  // ----- 🎣 Câu cá: đúng → quăng cần, bắt được cá ngẫu nhiên (cân nặng = điểm) -----
  const rollFish = () => { let r = Math.random() * FISH.reduce((t, x) => t + x.w, 0); for (const x of FISH) if ((r -= x.w) < 0) return x; return FISH[0]; };
  async function fishCast() {
    phase = 'hit'; streak++;
    const stage = $('#stage'), frenzy = api.now() < (game.fish?.until || 0), lucky = streak % 3 === 0;
    let fx = rollFish(); if (lucky) { const b = rollFish(); if (b.lb[1] > fx.lb[1]) fx = b; }
    let lb = fx.lb[0] + Math.floor(Math.random() * (fx.lb[1] - fx.lb[0] + 1)); if (frenzy) lb *= 2;
    stage.innerHTML = '<div class="hitfx fishcast"><span>🎣</span><b>Casting…</b></div>';
    sfx('click');
    await new Promise(r => setTimeout(r, 650));
    if ($('#stage') !== stage) return;
    const big = lb >= 60 || fx.id === 'gold', dex = new Set((myInfo().fdex || '').split(',').filter(Boolean)), isNew = !dex.has(fx.id), [rc, rl] = FISH_RAR[fx.id] || ['common', ''];
    if (isNew) dex.add(fx.id);
    const book = `<div class="fdex"><b>📖 ${dex.size}/${FISH.length}</b>${FISH.map(f => `<img class="${dex.has(f.id) ? 'got' : ''} ${isNew && f.id === fx.id ? 'nw' : ''}" src="${artUrl('fish-' + f.id)}" alt="">`).join('')}</div>`;
    stage.innerHTML = `<div class="hitfx fishgot ${big ? 'big' : ''} ${lb ? '' : 'junk'} r-${rc}">${rl ? `<i class="frar">${rl}</i>` : ''}<span><img class="hfimg" src="${artUrl('fish-' + fx.id)}" alt="🐟"></span><b>${fx.name}${lb ? ` · ${lb} lb` : ''}</b><small>${lb ? `+${lb}${frenzy ? ' 🌟 FRENZY ×2' : ''}${lucky ? ' · 🔥 Lucky cast!' : ''}` : 'Oops! 0 lb 😅'}</small>${isNew ? `<em class="fnew">📖 NEW! +${DEX_NEW} lb</em>` : ''}${book}</div>`;
    sfx(big ? 'jackpot' : lb ? 'coin' : 'wrong');
    if (isNew) setTimeout(() => sfx('magic'), 450);
    await Promise.all([changeScore(s => s + lb + (isNew ? DEX_NEW : 0)), api.update(MY, { fishc: { id: fx.id, lb, t: api.now() }, fdex: [...dex].join(',') })]);
    if (big) feed(`🎣 ${who(myInfo())} caught a ${fx.name} (${lb} lb)!`, null, 'big');
    autoNext(stage, big ? 1600 : isNew ? 1400 : 1000);
  }
  // ----- 🗺️ Chiếm đất: đúng → chọn 1 ô (3 câu liền = 2 ô) -----
  async function landClaim() {
    streak++;
    const stage = $('#stage');
    let left = streak % 3 === 0 ? 2 : 1;
    const pick = msg => {
      const L = game.land; if (!L || $('#stage') !== stage) return nextQuestion();
      phase = 'target';
      const now = api.now(), C = landCells(L), ps = playersOf(game), col = landColors(ps), av = Object.fromEntries(ps.map(p => [p.id, p.avatar])), opt = landOptions(L, me, now), N = L.cw * L.ch;
      stage.innerHTML = `<div class="msg good">${msg || '✅ Correct!'} Tap a <b>glowing</b> square${left > 1 ? ' (2 squares!)' : ''}: <b>＋</b> free · ⚔️ steal 👇</div>
        <div class="lmap lm2" style="--cw:${L.cw}">${Array.from({ length: N }, (_, i) => { const c = C[i], sh = c && now - (c.t || 0) < LAND_SHIELD, ok = opt.has(i); return `<button class="lc ${ok ? 'ok' : ''} ${c?.o === me ? 'mine' : ''} ${sh ? 'sh' : ''} ${c ? 'own' : ''}" data-i="${i}" style="${c ? `background:${col[c.o] || '#999'}` : ''}" ${ok ? '' : 'disabled'}>${c ? `<i>${av[c.o] || ''}</i>` : ''}${ok ? `<b>${c ? '⚔️' : '＋'}</b>` : ''}${sh ? '<u>🛡️</u>' : ''}</button>`; }).join('')}</div>`;
      sfx('chests');
      stage.querySelectorAll('.lc.ok').forEach(b => b.onclick = async () => {
        if (phase !== 'target') return;
        phase = 'hit';
        const i = +b.dataset.i;
        b.classList.add('pick');
        sfx('click');
        await api.update(MY, { claim: { i, n: api.now() + Math.random() } });
        const t0 = api.now();
        while (api.now() - t0 < 2500 && game.land?.c?.[i]?.o !== me) await new Promise(r => setTimeout(r, 150));
        if ($('#stage') !== stage) return;
        if (game.land?.c?.[i]?.o === me) {
          left--; sfx('coin');
          if (left > 0) return pick('🚩 Got it! One more:');
          stage.innerHTML = `<div class="hitfx land"><span><img class="hfimg" src="${artUrl('lava-flag')}" alt="🚩"></span><b>Square taken!</b></div>`;
          return autoNext(stage, 500);
        }
        pick('😮 Someone was faster!');
      });
    };
    pick();
  }
  async function bombRight() {
    const B = game.bomb, stage = $('#stage');
    if (!(B?.state === 'live' && B.holder === me)) {
      phase = 'hit';
      const ghost = !isAlive(myInfo());
      stage.innerHTML = `<div class="hitfx coin"><span>${ghost ? `<img class="hfimg" src="${artUrl('ghost')}" alt="👻">` : `<img class="hfimg" src="${artUrl('ui-coins')}" alt="🪙">`}</span><b>+10</b>${ghost ? '<small>Ghost points 👻</small>' : ''}</div>`;
      sfx('coin');
      await changeScore(s => s + 10);
      return autoNext(stage, 600);
    }
    phase = 'target';
    const others = playersOf(game).filter(p => p.id !== me && isAlive(p)), on = others.filter(p => p.online);
    let opts = on.length > 1 ? on.filter(p => p.id !== B.from) : on;
    if (!opts.length) opts = others;
    changeScore(s => s + 15);
    const send = async id => {
      if (phase !== 'target') return;
      phase = 'hit';
      const now = game.bomb;
      if (!(now?.state === 'live' && now.holder === me && now.n === B.n)) { stage.innerHTML = '<div class="msg bad">💥 Too late!</div>'; return autoNext(stage, 900); }
      await api.update(MY, { pass: { n: B.n, to: id } });
      sfx('swap');
      const t = playersOf(game).find(p => p.id === id);
      stage.innerHTML = `<div class="hitfx pass"><span class="hfpass"><img class="hfimg" src="${artUrl('bomb')}" alt="💣">➡️${t ? avImg(t.avatar, 'hfav') : ''}</span><b>${t ? esc(t.name) : ''}</b><small>Phew! +15</small></div>`;
      autoNext(stage, 900);
    };
    if (opts.length === 1) return send(opts[0].id);
    stage.innerHTML = `<div class="msg good">✅ Correct! +15 · Quick! Pass the bomb to… 👇</div>
      <div class="targets">${opts.map(o => `<button class="target" data-id="${esc(o.id)}"><span>${o.avatar}</span>${esc(o.name)}<b>🪙 ${o.score}</b></button>`).join('')}</div>`;
    sfx('chests');
    stage.querySelectorAll('.target').forEach(b => b.onclick = () => send(b.dataset.id));
  }
  // 📱 nửa trên điện thoại: PSOLO = chỉ nhân vật của em (camera phóng to vào em), PGROUP = cả lớp chung 1 cảnh
  function phoneScene(list) {
    const el = $('#pscene'); if (!el) return;
    const md = modeOf(), mine = list.filter(p => p.id === me), o = { fit: true, solo: me, sfx: () => {} };
    if (md === 'cream') sceneOf(el, CreamShop, o)?.update(list);
    else if (md === 'animal') sceneOf(el, AnimalRace, o)?.update(mine, GOAL);
    else if (md === 'boss') { const bi = bossInfo(game, list); if (bi) { const ch = game.boss?.ch || null, got = ch?.st === 'on' ? list.reduce((s, p) => s + (p.right || 0), 0) - ch.from : 0;
      sceneOf(el, BossFight, o)?.update({ ...bi, e: bi.done ? '🏆' : bi.boss.e, name: bi.boss.name, ch, got }, mine); } }
    else if (md === 'fish') sceneOf(el, FishLake, o)?.update(mine, game.fish, api.now());
    else if (md === 'treasure') sceneOf(el, TreasureCove, o)?.update(mine);
    else if (md === 'bomb') sceneOf(el, BombParty, o)?.update(list, game.bomb, game.result);
    else if (md === 'tug') sceneOf(el, TugWar, o)?.update(list, tugInfo(game, list), game.result);
    else if (md === 'lava') sceneOf(el, LavaTower, o)?.update(list, lavaInfo(game, list), game.result);
    else if (md === 'king') sceneOf(el, KingHill, o)?.update(list, game.king, game.result);
    else if (md === 'land') sceneOf(el, LandMap, o)?.update(list, game.land, api.now());
    else if (md === 'survival') sceneOf(el, SurvivalStage, o)?.update(list, game.round);
  }
  function stripRender(list) {
    const el = $('#pstrip'); if (!el) return;
    const md = modeOf();
    let h = '', hot = false;
    if (md === 'animal') {
      const sc = myInfo().score, ai = AVATARS.indexOf(myInfo().avatar), rank = byJoin(list).length > 1 ? [...list].sort((a, b) => b.score - a.score).findIndex(p => p.id === me) + 1 : 0;
      h = `<span class="sbm">${ai >= 0 ? `<img class="simg" src="${artUrl('an-' + ai)}" alt="">` : myInfo().avatar}</span><div class="shp run"><div style="width:${(sc / GOAL) * 100}%"></div></div><b>🏁 ${sc}/${GOAL}</b>${rank ? `<small>#${rank}</small>` : ''}`;
    } else if (md === 'cream') {
      const sc = myInfo().score, best = Math.max(0, ...list.map(p => p.score));
      h = `<span class="sbm">🍦</span><span class="scoops">${Array.from({ length: Math.min(sc, 12) }, (_, i) => `<img src="${artUrl('ic-s' + flavourOf(me, sc - Math.min(sc, 12) + i))}" alt="">`).join('')}</span><b>${sc}</b>${sc && sc === best ? '<small>👑 tallest!</small>' : `<small>top: ${best}</small>`}`;
    } else if (md === 'boss') {
      const bi = bossInfo(game, list); if (!bi) return;
      if (bossLvlSeen !== null && bi.lvl > bossLvlSeen) { toast(`🎉 ${BOSSES[bossLvlSeen].e} ${BOSSES[bossLvlSeen].name} is defeated!`); sfx('jackpot'); }
      bossLvlSeen = bi.lvl;
      h = `<span class="sbm">${bi.done ? '🏆' : bi.boss.e}</span><div class="shp"><div class="${bi.hp < bi.max * 0.3 ? 'low' : ''}" style="width:${bi.max ? (bi.hp / bi.max) * 100 : 0}%"></div></div><b>${bi.done ? 'Victory!' : `❤️ ${bi.hp}`}</b><small>${bi.done ? '' : `Boss ${bi.lvl + 1}/${bi.n}`}</small>`;
      const ch = game.boss?.ch; // C3: boss đang gồng → nhắc cả lớp trả lời đúng
      if (ch?.st === 'on' && !bi.done) { const got = list.reduce((s, p) => s + (p.right || 0), 0) - ch.from; h += `<div class="bch">⚠️ The boss is charging! Answer right together: <b>${Math.min(got, ch.need)}/${ch.need}</b></div>`; }
    } else if (md === 'bomb') {
      // 💣 hàng nhân vật: ai đang ôm bom (bom lắc + đèn đỏ), ai đã thành 👻
      const B = game.bomb, live = B?.state === 'live', boom = B?.state === 'boom', h0 = B && list.find(p => p.id === (boom ? B.victim : B.holder));
      const ghost = !isAlive(myInfo());
      hot = live && B.holder === me;
      document.body.classList.toggle('ghostmode', ghost);
      const toks = byJoin(list).map(p => {
        const dead = !isAlive(p), hold = live && B.holder === p.id, blast = boom && B.victim === p.id;
        return `<div class="btok ${hold ? 'hold' : ''} ${dead ? 'dead' : ''} ${blast ? 'blast' : ''} ${p.id === me ? 'me' : ''}">
          <div class="bav">${dead && !blast ? `<img src="${artUrl('ghost')}" alt="👻">` : `<span>${p.avatar}</span>`}${hold ? `<img class="bbomb" src="${artUrl('bomb')}" alt="💣">` : ''}${blast ? `<img class="bboom" src="${artUrl('boom')}" alt="💥">` : ''}</div>
          <div class="bnm">${p.id === me ? 'YOU' : esc(p.name)}</div></div>`;
      }).join('');
      const msg = game.result?.kind === 'bomb' ? (game.result.win === me ? '🏆 YOU WIN! Last one standing!' : '🏁 Game over!')
        : !B ? '💣 Get ready…' : boom ? `💥 BOOM! ${h0 ? esc(who(h0)) : ''} is OUT 👻`
        : hot ? '💣 YOU have the bomb! Answer right to pass it!' : `💣 ${h0 ? esc(who(h0)) : '…'} has the bomb`;
      h = `<div class="brow">${toks}</div><div class="bmsg">${msg}${ghost && !hot ? ' · <span class="gtag">👻 You are a ghost</span>' : ''}</div>`;
    } else if (md === 'lava') {
      const L = lavaInfo(game, list), gap = L.tower - L.lava, lv = Math.max(0, Math.floor(L.lava));
      hot = gap < 6 && !game.result;
      const pct = Math.max(4, Math.min(100, (gap / 20) * 100));
      h = `<span class="lt">🧱 <b>${L.tower}</b></span><div class="lgap ${hot ? 'danger' : ''}"><div style="width:${pct}%"></div><span>${game.result?.kind === 'lava' ? (game.result.win ? '🏆 Safe!' : '🌋 Melted!') : hot ? '⚠️ DANGER! Answer fast!' : '🧱 Tower vs 🌋 Lava'}</span></div><span class="ll">🌋 <b>${lv}</b></span>`;
    } else if (md === 'duel') {
      const D = game.duel, R = game.round, pr = duPairs(D).find(x => x.includes(me)), w = D?.w || {};
      const opp = pr && list.find(p => p.id === (pr[0] === me ? pr[1] : pr[0]));
      const dots = id => '●'.repeat(Math.min(DU_WIN, w[id] || 0)) + '○'.repeat(Math.max(0, DU_WIN - (w[id] || 0)));
      if (game.result?.kind === 'duel') h = `<b>${game.result.champ === me ? '🏆 YOU are the CHAMPION!' : '🏁 Tournament over!'}</b>`;
      else if (!D) h = '<b>⚔️ Finding your rival…</b>';
      else if (D.out?.[me]) h = '<b>💥 You’re out</b><small>Answer right = +10 fan points 👀</small>';
      else if (!pr) h = '<b>⏳ Wait for the next round…</b>';
      else if (!opp) h = '<b>✅ Lucky bye!</b><small>You go to the next round</small>';
      else { const done = (w[me] || 0) >= DU_WIN; h = `<span class="dme">YOU <i>${dots(me)}</i></span><b class="dvs">VS</b><span class="dop">${opp.avatar} ${esc(opp.name)} <i>${dots(opp.id)}</i></span><small>${done ? '✅ You won! Wait for the next round' : `${duStage(duPairs(D).flat().filter(Boolean).length)} · first to ${DU_WIN}`}</small>`; }
      hot = R?.state === 'q' && !!opp && !D.out?.[me];
    } else if (md === 'king') {
      const K = game.king, kp = K && list.find(p => p.id === K.id), mine = K?.id === me;
      const hearts = K ? '❤️'.repeat(Math.max(0, K.hp)) + '🤍'.repeat(Math.max(0, K.max - K.hp)) : '';
      h = !K ? '<b>👑 No King yet! Answer right to take the throne!</b>'
        : mine ? `<b>👑 YOU are the King!</b><span class="khp">${hearts}</span><small>+${KING_PTS}/s · answer right = +1 ❤️</small>`
        : `<span class="kav">👑 ${kp ? kp.avatar : ''}</span><b>${kp ? esc(kp.name) : '…'}</b><span class="khp">${hearts}</span><small>Answer right = hit!</small>`;
      hot = mine && K.hp <= 2;
    } else if (md === 'fish') {
      const F = game.fish, fr = api.now() < (F?.until || 0), best = list.reduce((b, p) => (p.fishc && (!b || p.fishc.lb > b.fishc.lb) ? p : b), null);
      h = fr ? '<b class="frz">🌟 FISH FRENZY! Every catch ×2!</b>' : `<b>🎣 Catch the heaviest fish!</b>${best && best.fishc.lb >= 20 ? `<small>Last big catch: ${esc(best.name)} ${best.fishc.lb} lb</small>` : ''}`;
      hot = fr;
    } else if (md === 'land') {
      const L = game.land, C = landCells(L), mine = Object.values(C).filter(c => c.o === me).length, N = L ? L.cw * L.ch : 0, free = N - Object.keys(C).length;
      h = `<span class="lsw" style="background:${landColors(list)[me] || '#999'}"></span><b>🚩 ${mine} squares</b><small>${free > 0 ? `${free} empty left` : 'Map full: steal from others!'}</small>`;
    } else if (md === 'tug') {
      const T = tugInfo(game, list), t = TEAMS[myInfo().team];
      h = `<span class="tme" style="background:${t?.c || '#999'}">${t ? t.e + ' ' + t.name : '…'}</span><div class="srope"><i class="z0"></i><i class="z1"></i><span class="sflag" style="left:${50 - T.pos * 30}%">🚩</span></div><b>${TEAMS[0].e}${T.s[0]} : ${T.s[1]}${TEAMS[1].e}</b>`;
    }
    el.classList.toggle('hot', hot);
    el.classList.toggle('bstrip', md === 'bomb');
    $('#stage')?.classList.toggle('hot', hot);
    if (h !== stripKey) { el.innerHTML = h; stripKey = h; }
  }

  // ----- 🎨 Vẽ & đoán: em tới lượt vẽ trên điện thoại, các em khác xem hình + gõ từ -----
  const lev = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
  const roundDraw = (R, obj) => Object.fromEntries(Object.entries(obj || {}).filter(([, c]) => c && c.n === R.n));
  function drawRender(list) {
    const stage = $('#stage'); if (!stage) return;
    const R = game.round;
    if (R && !deck) { if (game.deck) loadDeck(game.deck).then(d => { deck = d; drKey = ''; drawRender(playersOf(game)); }).catch(() => {}); return; }
    const w = R && deck.words[R.wi], mine = R && R.drawer === me, got = !!(R && myInfo().gd && myInfo().gd.n === R.n);
    const key = !R || !w ? 'wait' : `${R.n}|${R.state}|${R.wi}|${mine ? 1 : 0}|${got ? 1 : 0}`;
    if (key !== drKey) {
      drKey = key; dState = null; vPad = null;
      const d = R && list.find(p => p.id === R.drawer);
      if (!R || !w) stage.innerHTML = '<div class="msg">🎨 Get ready… the first artist is coming!</div>';
      else if (R.state === 'reveal') {
        const line = mine ? (R.got ? `🎉 ${R.got}/${R.of} friends guessed your drawing! +${R.bonus}` : '😅 Nobody guessed it this time…')
          : got ? `✅ You got it! +${lastPts}` : '😅 The word was…';
        stage.innerHTML = `<div class="dreveal st">${w.img ? imgTag(w.img, 'dimg') : ''}<div class="dword2">${esc(w.w)}</div><div class="dvi">${esc(w.vi)}</div><div class="dgot">${line}</div></div>`;
      } else if (mine) drawerUI(stage, R, w);
      else {
        stage.innerHTML = `<div class="dwho">🎨 ${d ? esc(who(d)) : '…'} is drawing</div><div id="dhint" class="dhint"></div><div class="dpad view"><canvas id="vcv"></canvas></div>
          ${got ? `<div class="msg good">✅ You got it! +${lastPts}<br><small>Wait for the others…</small></div>` : '<form id="gform" class="gform"><input id="guess" maxlength="30" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type the word…"><button>➤</button></form><div id="gmsg" class="gmsg"></div>'}`;
        vPad = new DrawPad($('#vcv'));
        const fm = $('#gform');
        if (fm) fm.onsubmit = e => {
          e.preventDefault();
          const inp = $('#guess'), v = inp.value.trim(); if (!v || game.round?.n !== R.n || game.round.state !== 'draw') return;
          inp.value = '';
          if (guessOk(v, w.w)) {
            lastPts = 10 + Math.round((20 * Math.max(0, R.endsAt - api.now())) / DRAW_TIME);
            sfx('correct');
            api.update(MY, { gd: { n: R.n, t: api.now() } });
            changeScore(x => x + lastPts); bumpStat('right');
            feed(`✅ ${who(myInfo())} guessed it! +${lastPts}`, null, 'got');
            return;
          }
          const close = lev(normWord(v), normWord(mainWord(w.w))) <= 1;
          sfx('wrong'); replay(inp, 'rock');
          $('#gmsg').innerHTML = close ? '🔥 So close! Check the spelling!' : `❌ <s>${esc(v)}</s> – try again!`;
          if (!close && api.now() - lastGuessFeed > 1200) { lastGuessFeed = api.now(); feed(`${myInfo().avatar} ${myInfo().name}: ${v.slice(0, 20)}`, null, 'guess'); }
          inp.focus();
        };
        setTimeout(() => $('#guess')?.focus(), 50);
      }
    }
    if (R && R.state === 'draw' && !mine && vPad) vPad.show(roundDraw(R, list.find(p => p.id === R.drawer)?.draw));
  }
  function drawerUI(stage, R, w) {
    stage.innerHTML = `
      <div class="dword"><span>🎨 Draw this:</span>${w.img ? imgTag(w.img, 'dpic') : ''}<b>${esc(w.w)}</b><small>${esc(w.vi)}</small></div>
      <div class="dpad"><canvas id="mycv"></canvas></div>
      <div class="dtools"><div class="dcols">${DRAW_COLORS.map((c, i) => `<button data-c="${i}" style="--c:${c}" class="${i ? '' : 'on'} ${i === DRAW_COLORS.length - 1 ? 'eraser' : ''}" title="${i === DRAW_COLORS.length - 1 ? 'Eraser' : ''}"></button>`).join('')}</div>
        <div class="dsz">${DRAW_SIZES.map((z, i) => `<button data-z="${i}" class="${i === 1 ? 'on' : ''}"><i style="--s:${6 + i * 7}px"></i></button>`).join('')}<button id="dundo" title="Undo">↶</button><button id="dclr" title="Clear">🗑️</button>${R.skipped ? '' : '<button id="dskip">🔄 New word</button>'}</div></div>
      <div class="sub">✋ No letters, no numbers – just pictures!</div>`;
    const cv = $('#mycv'), pad = new DrawPad(cv), strokes = [];
    const S = dState = { cur: null, col: 0, sz: 1 };
    const pos = e => { const r = cv.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * DRAW_W), Math.round(((e.clientY - r.top) / r.height) * DRAW_H)]; };
    S.flush = st => {
      if (st.sent >= st.pts.length) return;
      const pts = st.pts.slice(Math.max(0, st.sent - 2)); st.sent = st.pts.length;
      const pr = Promise.resolve(api.push(`${MY}/draw`, { n: R.n, c: st.c, w: st.w, p: pts.join(',') })).then(r => { st.keys.push(typeof r === 'string' ? r : r?.key); }).catch(() => {});
      st.pend = Promise.all([st.pend, pr]);
    };
    cv.onpointerdown = e => { e.preventDefault(); cv.setPointerCapture?.(e.pointerId); S.cur = { c: S.col, w: S.sz, pts: pos(e), sent: 0, keys: [], pend: null }; strokes.push(S.cur); pad.line(S.cur.c, S.cur.w, S.cur.pts); };
    cv.onpointermove = e => {
      const st = S.cur; if (!st) return;
      const p = pos(e), n = st.pts.length; if (Math.hypot(p[0] - st.pts[n - 2], p[1] - st.pts[n - 1]) < 4) return;
      pad.line(st.c, st.w, [st.pts[n - 2], st.pts[n - 1], ...p]); st.pts.push(...p);
    };
    cv.onpointerup = cv.onpointercancel = () => { if (S.cur) { S.flush(S.cur); S.cur = null; } };
    const redraw = () => { pad.clear(); strokes.forEach(st => pad.line(st.c, st.w, st.pts)); };
    stage.querySelector('.dcols').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; S.col = +b.dataset.c; stage.querySelectorAll('.dcols button').forEach(x => x.classList.toggle('on', x === b)); sfx('click'); };
    stage.querySelector('.dsz').onclick = async e => {
      const z = e.target.closest('[data-z]');
      if (z) { S.sz = +z.dataset.z; stage.querySelectorAll('[data-z]').forEach(x => x.classList.toggle('on', x === z)); return sfx('click'); }
      if (e.target.closest('#dundo')) { const st = strokes.pop(); if (!st) return; redraw(); await st.pend; const u = {}; st.keys.forEach(k => { if (k) u['draw/' + k] = null; }); if (Object.keys(u).length) api.update(MY, u); }
      else if (e.target.closest('#dclr')) { const pend = strokes.map(st => st.pend); strokes.length = 0; redraw(); await Promise.all(pend); api.update(MY, { draw: null }); }
      else if (e.target.closest('#dskip')) { e.target.closest('#dskip').disabled = true; api.update(MY, { skip: R.n }); sfx('swap'); }
    };
  }

  // ----- Đua thuyền: đúng → +1 bước, rồi chọn 1 trong 3 chai thư -----
  const BOTTLES = [
    { type: 'step', n: 1, w: 34, icon: '⛵', label: '+1 step' },
    { type: 'step', n: 2, w: 20, icon: '🌬️', label: 'Tailwind! +2' },
    { type: 'storm', w: 18, icon: '🌊', label: 'Storm! Push a rival back 2' },
    { type: 'step', n: -1, w: 10, icon: '🐙', label: 'Kraken! −1' },
    { type: 'step', n: 3, w: 5, icon: '🏝️', label: 'Shortcut! +3' },
    { type: 'none', w: 13, icon: '🕸️', label: 'Empty bottle' },
  ];
  const BOTTLE_SVG = `<svg viewBox="0 0 60 100" class="bsvg"><rect x="24" y="4" width="12" height="12" rx="3" fill="#a0703c"/><path d="M22 16h16v14c10 6 14 14 14 24v34a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8V54c0-10 4-18 14-24z" fill="rgba(140,220,200,.55)" stroke="#2c8f7a" stroke-width="3"/><path d="M14 50h32v30H14z" fill="#f6e3b4" transform="rotate(-8 30 65)"/><path d="M18 58h22M18 64h20M18 70h16" stroke="#b08a50" stroke-width="2" transform="rotate(-8 30 65)"/><path d="M14 40c2-4 5-7 8-8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`;
  const rollBottle = () => { let r = Math.random() * BOTTLES.reduce((s, p) => s + p.w, 0); for (const p of BOTTLES) if ((r -= p.w) < 0) return p; return BOTTLES[0]; };
  async function raceStep() {
    phase = 'chest';
    streak++;
    const bonus = streak % 3 === 0 ? 1 : 0;
    await changeScore(s => Math.min(GOAL, s + 1 + bonus));
    if (myInfo().score >= GOAL || game.status !== 'playing') return nextQuestion();
    const prizes = [rollBottle(), rollBottle(), rollBottle()];
    const stage = $('#stage');
    stage.innerHTML = `
      <div class="msg good">✅ Correct! ⛵ +1 step${bonus ? ' · 🔥 3 in a row: +1 more!' : ''}<br>Pick a message bottle 👇</div>
      <div class="chests">${[0, 1, 2].map(i => `<button class="chest bottle" data-i="${i}">${BOTTLE_SVG}</button>`).join('')}</div>
      <div id="after"></div>`;
    sfx('chests');
    stage.querySelectorAll('.chest').forEach(b => b.onclick = async () => {
      if (phase !== 'chest') return;
      phase = 'opened'; sfx('open');
      const pick = +b.dataset.i;
      stage.querySelectorAll('.chest').forEach((c, k) => { c.classList.add('open', k === pick ? 'picked' : 'other'); c.innerHTML = `<span class="pi">${prizes[k].icon}</span><small>${esc(prizes[k].label)}</small>`; });
      let p = prizes[pick];
      const after = $('#after'), others = playersOf(game).filter(x => x.id !== me && x.score > 0);
      if (p.type === 'storm' && !others.length) p = BOTTLES[0];
      if (p.type === 'step') {
        const d = await changeScore(s => Math.min(GOAL, s + p.n));
        setTimeout(() => sfx(d > 0 ? 'coins' : d < 0 ? 'lose' : 'empty'), 250);
        if (p.n >= 3) feed(`${who(myInfo())} 🏝️ found a shortcut! +3`, null, 'big');
        if (p.n < 0) feed(`${who(myInfo())} 🐙 was caught by the Kraken! −1`, null, 'lose');
        after.innerHTML = `<div class="msg">${p.icon} ${d >= 0 ? '+' + d : d} step${Math.abs(d) === 1 ? '' : 's'}!</div>`;
        return nextButton(after);
      }
      if (p.type === 'none') { setTimeout(() => sfx('empty'), 250); after.innerHTML = '<div class="msg">🕸️ Empty bottle…</div>'; return nextButton(after); }
      setTimeout(() => sfx('steal'), 250);
      phase = 'target';
      after.innerHTML = `<div class="msg">🌊 Send a storm! Who goes back 2 steps?</div>
        <div class="targets">${others.map(o => `<button class="target" data-id="${esc(o.id)}"><span>${o.avatar}</span>${esc(o.name)}<b>🚢 ${o.score}</b></button>`).join('')}</div>`;
      after.querySelectorAll('.target').forEach(t => t.onclick = async () => {
        if (phase !== 'target') return;
        phase = 'targeted';
        const tid = t.dataset.id;
        await api.transaction(`${G}/players/${tid}`, q => { if (q === null) return null; if (!q.name) return; q.score = Math.max(0, (q.score || 0) - 2); return q; });
        const tp = playersOf(game).find(x => x.id === tid) || { avatar: '', name: 'your friend' };
        feed(`${who(myInfo())} 🌊 sent a storm to ${who(tp)}! −2`, tid, 'steal');
        sfx('swap');
        after.innerHTML = `<div class="msg">🌊 ${esc(tp.name)} goes back 2 steps!</div>`;
        nextButton(after);
      });
    });
  }

  // ----- Sinh tử: câu hỏi do giáo viên phát, cả lớp cùng trả lời -----
  function svRender() {
    const stage = $('#stage'); if (!stage) return;
    const R = game.round, m = myInfo();
    const answered = R && m.ans && m.ans.n === R.n;
    const key = !R ? 'wait' : `${R.n}${R.state}${answered ? 'a' : ''}${m.hearts}`;
    if (key === svKey) return;
    const prev = svKey; svKey = key;
    if (!R) { stage.innerHTML = '<div class="msg">⚡ Get ready… the first question is coming!</div>'; return; }
    const duel = modeOf() === 'duel', out = !duel && m.hearts <= 0;
    if (R.state === 'q') {
      if (out) { stage.innerHTML = `<div class="msg bad">💀 You’re out! Watch the screen and answer in your head 😉</div><div class="qcard">${R.prompt}</div>`; return; }
      if (answered) { stage.innerHTML = `<div class="msg good">🔒 Locked in! Wait for the others…</div><div class="qcard">${R.prompt}</div>`; return; }
      stage.innerHTML = `
        <div class="qcard">${R.prompt}</div>
        <div class="answers">${R.opts.map((o, i) => `<button class="ans" data-i="${i}" style="--c:${COLORS[i]}"><span class="shape">${SHAPES[i]}</span><span>${o}</span></button>`).join('')}</div>`;
      stage.querySelectorAll('.ans').forEach(b => b.onclick = () => {
        if (svKey !== key) return;
        stage.querySelectorAll('.ans').forEach(x => x.disabled = true);
        b.classList.add('picked');
        sfx('click');
        api.update(MY, { ans: { n: R.n, i: +b.dataset.i, t: api.now() - (R.startAt || R.endsAt - SV_TIME) } });
      });
    } else {
      const mine = m.ans && m.ans.n === R.n ? m.ans.i : -1, lost = (R.lost || []).includes(me);
      if (duel) {
        const r = (R.res || {})[me], good = mine === R.ok;
        const t = { win: '✅ You won this bout! +5', match: `🏅 You won the match! +${DU_MATCH}`, lose: good ? '⚡ Correct, but your rival was faster!' : '❌ Your rival won this bout!', out: '💥 You’re out! Keep answering for fan points (+10)', tie: '🤝 Tie! Next question decides…' }[r] || (good ? '✅ Correct! +10' : mine < 0 ? '⏰ Too slow!' : '❌ Wrong!');
        stage.innerHTML = `
        <div class="qcard">${R.prompt}</div>
        <div class="answers">${R.opts.map((o, i) => `<div class="ans ${i === R.ok ? 'right' : i === mine ? 'wrong' : 'dim'}" style="--c:${COLORS[i]}"><span class="shape">${SHAPES[i]}</span><span>${o}</span></div>`).join('')}</div>
        <div class="msg ${['lose', 'out'].includes(r) || (!r && !good) ? 'bad' : 'good'}">${t}</div>`;
        if (!prev.startsWith(R.n + 'reveal')) sfx(r === 'match' ? 'jackpot' : ['lose', 'out'].includes(r) ? 'robbed' : good ? 'correct' : 'wrong');
        return;
      }
      stage.innerHTML = `
        <div class="qcard">${R.prompt}</div>
        <div class="answers">${R.opts.map((o, i) => `<div class="ans ${i === R.ok ? 'right' : i === mine ? 'wrong' : 'dim'}" style="--c:${COLORS[i]}"><span class="shape">${SHAPES[i]}</span><span>${o}</span></div>`).join('')}</div>
        <div class="msg ${lost ? 'bad' : 'good'}">${lost ? '💔 You lost a heart!' : mine === R.ok ? '✅ Correct!' : out ? '' : '😅 Safe this time!'}<br><small>${esc(R.result || '')}</small></div>`;
      if (!prev.startsWith(R.n + 'reveal')) sfx(lost ? 'robbed' : mine === R.ok ? 'correct' : 'wrong');
    }
  }

  function nextButton(box, delay = 0) {
    const b = document.createElement('button');
    b.className = 'big next' + (delay ? ' wait' : ''); b.textContent = 'Next ›'; b.disabled = delay > 0; if (delay) b.style.setProperty('--wd', delay + 'ms');
    b.onclick = () => nextQuestion();
    box.appendChild(b);
    if (delay) setTimeout(() => { b.disabled = false; }, delay);
  }

  function showChests() {
    phase = 'chest';
    const tiers = [rollTier(), rollTier(), rollTier()].sort((a, b) => a - b), prizes = tiers.map(rollFrom);
    const stage = $('#stage');
    stage.innerHTML = `
      <div class="msg good">✅ Correct! Pick a chest 👇</div>
      <div class="chests tc">${tiers.map((t, i) => `<button class="chest tier${t}" data-i="${i}">${chestSvg(t)}<span class="tname">${TIERS[t].name}</span><span class="thint">${TIERS[t].hint.map(h => `<img src="${artUrl(h)}" alt="">`).join('')}</span></button>`).join('')}</div>
      <div id="after"></div>`;
    sfx('chests');
    stage.querySelectorAll('.chest').forEach(b => b.onclick = () => {
      if (phase !== 'chest') return;
      phase = 'opened';
      const pick = +b.dataset.i;
      api.update(MY, { ck: { r: tiers[pick], t: api.now() } }).catch(() => {});
      b.classList.add('shaking');
      stage.querySelectorAll('.chest').forEach((c, k) => { if (k !== pick) c.classList.add('other'); });
      setTimeout(() => {
        sfx('open');
        stage.querySelectorAll('.chest').forEach((c, k) => {
          const p = prizes[k], [rc, rl] = RARITY(p), im = PRIZE_ART[p.label];
          c.classList.remove('shaking'); c.classList.add('open', k === pick ? 'picked' : 'other', 'r-' + rc);
          c.innerHTML = `${k === pick ? `<span class="rays"></span><b class="rlab">${rl}</b>` : ''}${im ? `<img class="pim" src="${artUrl(im)}" alt="">` : `<span class="pi">${p.icon}</span>`}${p.n === 3 ? '<b class="x3">×3</b>' : ''}<small>${esc(p.label)}</small>`;
        });
        applyPrize(prizes[pick]);
      }, 750);
    });
  }

  async function applyPrize(p) {
    const after = $('#after');
    const others = playersOf(game).filter(x => x.id !== me);
    if ((p.type === 'steal' || p.type === 'swap') && !others.length) p = { type: 'add', icon: '🪙', n: 20, label: '+20' };
    const m = myInfo();
    let line = '';
    const play = s => setTimeout(() => sfx(s), 250);
    if (p.type === 'add') {
      play(p.n >= 100 ? 'jackpot' : p.n >= 50 ? 'coins' : 'coin');
      await changeScore(s => s + p.n);
      line = `${p.icon} +${p.n} points!`;
      if (p.n >= 50) feed(`${who(m)} got ${p.n === 100 ? '💎' : '💰'} +${p.n}`, null, 'big');
    } else if (p.type === 'mul') {
      play('magic');
      const d = await changeScore(s => s * p.n);
      line = `${p.icon} ×${p.n}! +${d} points!`;
      if (d) feed(`${who(m)} ${p.icon} ×${p.n} (+${d})`, null, 'mul');
    } else if (p.type === 'lose') {
      play('lose');
      const d = await changeScore(s => s * 0.9);
      line = d ? `💸 Oh no! You lost ${-d} points` : '💸 Oh no! …but you have no points to lose 😅';
      if (d) feed(`${who(m)} 💸 lost ${-d} points`, null, 'lose');
    } else if (p.type === 'none') {
      play('empty');
      line = '🕸️ Empty! Nothing here…';
    } else {
      play(p.type === 'steal' ? 'steal' : 'swap');
      return after ? chooseTarget(p, after) : null; // QA 20/12: rương mở (750 ms) đúng lúc hết giờ → màn Kết quả đã thay, không còn #after
    }
    if (!after) return;
    after.innerHTML = `<div class="msg">${line}</div>`;
    nextButton(after);
  }

  function chooseTarget(p, after) {
    phase = 'target';
    const others = playersOf(game).filter(x => x.id !== me);
    after.innerHTML = `
      <div class="msg">${p.type === 'steal' ? '🦝 Steal points! Who?' : '🔄 Swap points! With who?'}</div>
      <div class="targets">${others.map(o => `<button class="target" data-id="${esc(o.id)}"><span>${o.avatar}</span>${esc(o.name)}<b>${o.score}</b></button>`).join('')}</div>
      ${p.type === 'swap' ? '<div style="margin-top:8px;text-align:center"><button type="button" class="ghost small" id="skipSwap">⏭️ Skip (keep my points)</button></div>' : ''}`;
    const sk = $('#skipSwap');
    if (sk) sk.onclick = () => {
      if (phase !== 'target') return;
      phase = 'targeted';
      after.innerHTML = '<div class="msg">⏭️ Kept your points!</div>';
      nextButton(after);
    };
    after.querySelectorAll('.target').forEach(b => b.onclick = async () => {
      if (phase !== 'target') return;
      phase = 'targeted';
      const tid = b.dataset.id;
      let mine = 0, theirs = 0, amt = 0, ok = false;
      await api.transaction(`${G}/players`, ps => {
        if (ps === null) return null;
        const a = ps[me], t = ps[tid];
        if (!a?.name || !t?.name) { ok = false; return; }
        ok = true; mine = a.score || 0; theirs = t.score || 0;
        if (p.type === 'steal') { amt = Math.floor(theirs * 0.25); t.score = theirs - amt; a.score = mine + amt; }
        else { a.score = theirs; t.score = mine; }
        return ps;
      });
      const m = myInfo(), t = playersOf(game).find(x => x.id === tid) || { avatar: '', name: 'your friend' };
      let line;
      if (!ok) line = 'That player left 😅';
      else if (p.type === 'steal') {
        line = amt ? `🦝 You took ${amt} points from ${esc(t.name)}!` : `🦝 ${esc(t.name)} has no points yet 😆`;
        if (amt) { sfx('coins'); feed(`${who(m)} 🦝 took ${amt} points from ${who(t)}`, tid, 'steal'); }
      } else {
        line = `🔄 Swapped with ${esc(t.name)}: ${mine} ⇄ ${theirs}`;
        sfx(theirs > mine ? 'coins' : 'empty');
        feed(`${who(m)} 🔄 swapped with ${who(t)} (${mine} ⇄ ${theirs})`, tid, 'swap');
      }
      after.innerHTML = `<div class="msg">${line}</div>`;
      nextButton(after);
    });
  }

  function bumpStat(k, missKey) {
    return api.transaction(MY, p => {
      if (p === null) return null; if (!p.name) return;
      p[k] = (p[k] || 0) + 1;
      if (missKey) { p.miss = p.miss || {}; p.miss[missKey] = (p.miss[missKey] || 0) + 1; }
      return p;
    });
  }
  async function changeScore(fn) {
    let before = 0, after = 0;
    const gm = gainMult; gainMult = 1;
    await api.transaction(MY, p => {
      if (p === null) return null;
      if (!p.name) return;
      before = p.score || 0; after = Math.max(0, Math.round(fn(before)));
      if (gm > 1 && after > before) { after = before + (after - before) * gm; if (['race', 'animal'].includes(modeOf())) after = Math.min(GOAL, after); }
      p.score = after; return p;
    });
    return after - before;
  }
  function feed(text, target, kind) {
    const e = { t: api.now(), by: me, text };
    if (target) e.target = target;
    if (kind) e.kind = kind;
    api.push(`${G}/events`, e);
  }
}

// =================== KHỞI ĐỘNG ===================
function $(s) { return document.querySelector(s); }

function route() {
  stopAll();
  if (location.hash === '#host') {
    const bd = SS.get('board', null);
    if (bd && bd.tiles) return boardGame(bd);
    const pin = SS.get('hostPin', null);
    if (pin) return api.get(`games/${pin}/host`).then(h => (h === api.uid ? hostGame(pin) : hostSetup()));
    return hostSetup();
  }
  const pin = SS.get('playerPin', null);
  if (pin) return api.get(`games/${pin}/players/${api.uid}/name`).then(n => (n ? playerGame(pin) : joinView(pin)));
  joinView(new URLSearchParams(location.search).get('pin') || '');
}

(async function main() {
  try {
    api = await connect();
  } catch (e) {
    console.error(e);
    const code = e.code || '';
    $app.innerHTML = `<div class="card center"><h2>😵 Can’t connect</h2><div class="sub">${
      code.includes('operation-not-allowed') || code.includes('admin-restricted')
        ? 'Firebase <b>Anonymous</b> sign-in is off (see HUONG-DAN.md, step 3).'
        : esc(e.message)}</div><button class="big" onclick="location.reload()">Try again</button></div>`;
    return;
  }
  if (api.local) {
    const b = document.createElement('div');
    b.className = 'demo-banner';
    b.textContent = '🧪 Demo mode — only works with tabs on this computer';
    document.body.prepend(b);
  }
  window.addEventListener('hashchange', route);
  route();
})();
