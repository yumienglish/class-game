// ✨ juice.js – "độ ngon tay" chung cho mọi chế độ (cô 18/12: gói A + D1)
// A1 mở màn 3-2-1-GO · A2 chuyển cảnh · A3 phản hồi đúng/sai trên ĐT · A4 30 giây cuối · A5 danh hiệu cuối game · A6 HUD
// Không import app/scenes để khỏi lệch ?v= – app.js gọi juiceInit({ sfx, sfxAt, artUrl, now }) một lần.
const J = { sfx: () => {}, sfxAt: null, artUrl: n => `art/${n}.webp`, now: () => Date.now() };
export function juiceInit(o) { Object.assign(J, o); }
export const INTRO_MS = 6500; // thẻ chế độ + 3 bước luật 3.5 s, rồi 3-2-1
const calm = () => matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const replay = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };

// ---------- A1: thẻ chế độ + 3-2-1-GO, đồng bộ máy chiếu + điện thoại theo startAt (giờ server) ----------
let introT = null;
export function closeIntro() { clearInterval(introT); introT = null; document.getElementById('jintro')?.remove(); }
// trả về true nếu đang mở màn (lúc đó app không cần phát 'start' / chuyển cảnh)
export function intro({ mode, title, goal, startAt }) {
  const left0 = startAt - J.now();
  if (!(left0 > 250)) return false;
  closeIntro();
  const el = document.createElement('div');
  el.id = 'jintro';
  el.innerHTML = `<div class="jrays"></div>
    <div class="jcard"><img class="jm" src="${J.artUrl('mode-' + mode)}" alt=""><div class="jmode">${title}</div><div class="jgoal">${goal}</div>${rulesHtml(mode, 'big')}</div>
    <div class="jnum"></div>`;
  document.body.appendChild(el);
  const num = el.querySelector('.jnum');
  let shown = null;
  const tick = () => {
    const l = startAt - J.now(), k = l > 3000 ? 'card' : l > 0 ? String(Math.ceil(l / 1000)) : 'go';
    if (k === shown) return;
    shown = k;
    if (k === 'card') { replay(el, 'card'); return; }
    el.classList.add('count');
    if (k === 'go') {
      num.textContent = 'GO!'; num.className = 'jnum go'; replay(num, 'pop');
      J.sfx('start'); el.classList.add('done');
      clearInterval(introT); introT = null;
      setTimeout(() => el.remove(), 900);
    } else { num.textContent = k; num.className = 'jnum n' + k; replay(num, 'pop'); J.sfx('tick'); }
  };
  introT = setInterval(tick, 50); tick();
  return true;
}
export const introOn = () => !!document.querySelector('#jintro:not(.done)');

// ---------- A2: chuyển cảnh = 2 cánh cửa gỗ mở ra (màn mới đã dựng sẵn phía sau) ----------
export function wipe() {
  if (calm() || introOn()) return;
  document.getElementById('jwipe')?.remove();
  const w = document.createElement('div');
  w.id = 'jwipe';
  w.innerHTML = `<i class="l"></i><i class="r"></i><b style="background-image:url('${J.artUrl('ui-chest')}')"></b>`;
  document.body.appendChild(w);
  setTimeout(() => w.remove(), 1100);
}

// ---------- A3: phản hồi đúng / sai trên điện thoại ----------
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12]; // combo càng dài, tiếng "đúng" càng cao (nốt gam trưởng)
export function feedback(ok, { run = 0, from = null, to = null } = {}) {
  edge(ok ? 'good' : 'bad');
  try { navigator.vibrate?.(ok ? 30 : [80, 60, 80]); } catch {}
  if (!ok) { J.sfx('wrong'); replay(document.querySelector('#stage .qcard'), 'jshake'); return; }
  const st = SCALE[Math.min(Math.max(run, 1), SCALE.length) - 1];
  if (J.sfxAt) J.sfxAt('correct', 2 ** (st / 12)); else J.sfx('correct');
  if (from && to) coins(from, to, run >= 3 ? 6 : 4);
  if (run >= 3 && from) sparks(from);
}
function edge(k) {
  let e = document.getElementById('jedge');
  if (!e) { e = document.createElement('div'); e.id = 'jedge'; document.body.appendChild(e); }
  e.className = k; replay(e, 'on');
}
function coins(from, to, n) {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'), jx = (Math.random() - 0.5) * a.width * 0.6, up = 40 + Math.random() * 50;
    c.className = 'jcoin'; c.style.left = x0 + jx + 'px'; c.style.top = y0 + 'px';
    document.body.appendChild(c);
    const dx = x1 - x0 - jx, dy = y1 - y0;
    const an = c.animate([
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.15}px), calc(-50% - ${up}px)) scale(1.15)`, opacity: 1, offset: 0.3 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.55)`, opacity: 0.95 },
    ], { duration: 620 + i * 70, delay: i * 45, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'both' });
    an.onfinish = () => { c.remove(); if (i === n - 1) { replay(to, 'jhit'); J.sfx('coin'); } };
  }
}
function sparks(from) {
  const a = from.getBoundingClientRect();
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('i'), ang = (i / 10) * Math.PI * 2, d = 60 + Math.random() * 40;
    s.className = 'jspark'; s.style.left = a.left + a.width / 2 + 'px'; s.style.top = a.top + a.height / 2 + 'px';
    document.body.appendChild(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d}px)) scale(.2)`, opacity: 0 }],
      { duration: 550, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => s.remove();
  }
}

// điểm "chạy" lên: chỉ khi phần chữ quanh con số giữ nguyên và số tăng (🪙 120 → 🪙 150, 🚢 3/20 → 🚢 4/20)
export function countText(el, t) {
  if (!el) return;
  t = String(t);
  const old = el.dataset.jt ?? el.textContent;
  if (old === t) return;
  el.dataset.jt = t;
  cancelAnimationFrame(el._jraf);
  const m0 = old.match(/\d+/), m1 = t.match(/\d+/);
  const same = m0 && m1 && old.slice(0, m0.index) === t.slice(0, m1.index) && old.slice(m0.index + m0[0].length) === t.slice(m1.index + m1[0].length);
  const v0 = same ? +m0[0] : 0, v1 = same ? +m1[0] : 0;
  replay(el, 'bump');
  if (!same || v1 <= v0 || calm()) { el.textContent = t; return; }
  const pre = t.slice(0, m1.index), post = t.slice(m1.index + m1[0].length), T0 = performance.now(), D = Math.min(900, 250 + (v1 - v0) * 25);
  const f = now => {
    const k = Math.min(1, (now - T0) / D), e = 1 - (1 - k) ** 3;
    el.textContent = pre + Math.round(v0 + (v1 - v0) * e) + post;
    if (k < 1) el._jraf = requestAnimationFrame(f);
  };
  el._jraf = requestAnimationFrame(f);
}

// ---------- A6: HUD – đồng hồ vòng + 🎯 % + chấm combo ----------
export function ring(el, txt, frac) {
  if (!el) return;
  if (el._t !== txt) { el._t = txt; el.innerHTML = `<b>${txt}</b>`; }
  el.style.setProperty('--k', Math.max(0, Math.min(1, frac)).toFixed(3));
}
// combo 0–2 → x1 (đầy 3 chấm = x2), 3–5 → x2 (đầy = x3), ≥6 → x3
export function accHtml(acc, combo, careful) {
  let s = `<b>🎯 ${acc == null ? '–' : acc + '%'}</b>`;
  if (careful) {
    const m = combo >= 6 ? 3 : combo >= 3 ? 2 : 1, fill = m === 3 ? 3 : combo % 3;
    s += `<i class="pips">${[0, 1, 2].map(i => `<u class="${i < fill ? 'on' : ''}"></u>`).join('')}</i>${m > 1 ? `<em>×${m}</em>` : ''}`;
  }
  return s;
}

// ---------- A4: 30 giây cuối ----------
let f30Key = null;
export function final30(left, on, key) {
  const live = on && left > 0 && left <= 30000;
  document.body.classList.toggle('final30', live);
  if (live && f30Key !== key && left > 25000) { f30Key = key; banner('FINAL 30 SECONDS!'); J.sfx('magic'); }
  if (!on) document.body.classList.remove('final30');
}
export function banner(txt, cls = '') {
  const b = document.createElement('div');
  b.className = 'jbanner ' + cls; b.innerHTML = `<span>${txt}</span>`;
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 2600);
}

// ---------- A5: danh hiệu cuối game – thưởng sự cẩn thận, không thưởng tốc độ ----------
// list đã xếp theo điểm; learned(p) = số từ cũ nhớ lại được; esc để in tên
export function titleAwards(list, learned) {
  const acc = p => (p.right + p.wrong ? p.right / (p.right + p.wrong) : 0), out = [];
  const top = (f, ok) => { const c = list.filter(ok); return c.length ? c.reduce((m, p) => (f(p) > f(m) ? p : m)) : null; };
  const a = top(acc, p => p.right + p.wrong >= 5 && acc(p) >= 0.6);
  if (a) out.push({ k: 'careful', icon: '🎯', title: 'Most careful', p: a, v: Math.round(acc(a) * 100) + '% right' });
  const s = top(p => p.bc || 0, p => (p.bc || 0) >= 3);
  if (s) out.push({ k: 'streak', icon: '🔥', title: 'Longest streak', p: s, v: s.bc + ' in a row' });
  const f = top(learned, p => learned(p) >= 1);
  if (f) out.push({ k: 'fixed', icon: '📌', title: 'Fixed old words', p: f, v: learned(f) + ' word' + (learned(f) > 1 ? 's' : '') });
  const r = top(p => p.right, p => p.right >= 5);
  if (r) out.push({ k: 'brain', icon: '🧠', title: 'Most right answers', p: r, v: r.right + ' right' });
  return out;
}
export function titlesHtml(ts, esc, mine = null) {
  const show = mine ? ts.filter(t => t.p.id === mine) : ts;
  if (!show.length) return '';
  return `<div class="jtitles">${show.map((t, i) => `<div class="jtitle t-${t.k}" style="--d:${i * 0.15}s">
    <div class="ji">${t.icon}</div><div class="jt">${t.title}</div><div class="jw">${mine ? 'You!' : `${t.p.avatar} ${esc(t.p.name)}`}</div><div class="jv">${t.v}</div></div>`).join('')}</div>`;
}

// ---------- C1 (cô 18/12 "giao diện dễ hình dung"): luật chơi = 3 bước bằng hình, ở sảnh chờ + thẻ mở màn ----------
// bước 1 luôn là "Answer right" (thẻ câu hỏi vẽ bằng CSS); i = tên art/*.webp, e = emoji khi không có tranh
const RULES = {
  cream: [{ i: 'ic-s3', t: '+1 scoop' }, { i: 'fr-chew', t: 'Wrong = frog eats 1' }, { i: 'ic-crown', t: 'Tallest wins' }],
  animal: [{ i: 'an-9', t: 'Run 1 step' }, { i: 'trophy', t: 'First to finish' }],
  race: [{ e: '🚢', t: 'Sail 1 step' }, { i: 'ui-chest', t: 'Reach the island' }],
  boss: [{ i: 'sk0', t: 'Hit the boss' }, { i: 'boss1', t: 'Beat 3 bosses' }],
  lava: [{ i: 'blk1', t: '+1 block' }, { i: 'lava-flag', t: 'Stay above the lava' }],
  fish: [{ i: 'fish-tuna', t: 'Catch a fish' }, { i: 'trophy', t: 'Heaviest wins' }],
  treasure: [{ i: 'ui-chest', t: 'Pick a chest' }, { i: 'mys-gem', t: 'Gold: 💎 or 💣?' }, { i: 'ui-coins', t: 'Most coins wins' }],
  shop: [{ i: 'ic-s2', t: 'Get scoops' }, { i: 'cu-0', t: 'Serve = coins' }, { i: 'sh-store', t: 'Grow your shop' }],
  defend: [{ i: 'ui-coins', t: 'Get coins' }, { i: 'df-archer', t: 'Build & stop monsters' }],
  tug: [{ i: 'tr0', t: 'Pull the rope' }, { i: 'lava-flag', t: 'Flag to your side' }],
  bomb: [{ i: 'bomb', t: 'Pass the bomb' }, { i: 'ghost', t: 'BOOM = ghost' }],
  king: [{ i: 'sk2', t: 'Hit the King' }, { i: 'crown', t: 'Keep the crown' }],
  land: [{ i: 'ui-map', t: 'Take a square' }, { i: 'trophy', t: 'Most land wins' }],
  survival: [{ e: '❤️', t: 'Wrong / slowest = −1 heart' }, { i: 'trophy', t: 'Last one wins' }],
  duel: [{ i: 'sk1', t: 'Win 2 rounds' }, { i: 'trophy', t: 'Be the champion' }],
  draw: [{ e: '🎨', t: 'Draw or guess' }, { i: 'trophy', t: 'Most points wins' }],
};
export function rulesHtml(mode, cls = '') {
  const r = RULES[mode]; if (!r) return '';
  const step = s => `<div class="jr">${s.i ? `<img src="${J.artUrl(s.i)}" alt="">` : `<span class="je">${s.e}</span>`}<b>${s.t}</b></div>`;
  return `<div class="jrules ${cls}"><div class="jr"><span class="jq"><i></i><i></i><u>✔</u></span><b>Answer right</b></div><i class="ja"></i>${r.map(step).join('<i class="ja"></i>')}</div>`;
}
