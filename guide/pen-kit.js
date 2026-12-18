/* pen kit (cô 14/12) for scrolling pages: 🟡 highlighter (multiply → letters stay dark) + 🔴 red pen + ↶ undo + 🧽 clear.
   Keys: H highlighter · R red pen · U / Ctrl+Z undo · E clear · Esc pen off. Each line sticks to the box it was drawn on
   (follows its scroll, clipped to it). While a pen is on, the wheel still scrolls the box under the mouse.
   penKit(hostElement, {before: element}) → {clear()}; call clear() when the question / slide changes. */
function penKit(host, opt) {
  opt = opt || {};
  const css = document.createElement('style');
  css.textContent = 'canvas.ink{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:' + (opt.z || 40) + ';pointer-events:none;mix-blend-mode:multiply;touch-action:none}' +
    'body.pen canvas.ink{pointer-events:auto;cursor:crosshair}' +
    '.pk{display:inline-flex;gap:3px;align-items:center;background:#fff;border:2px solid #e4ded3;border-radius:999px;padding:2px 5px;flex:none}' +
    '.pk button{all:unset;box-sizing:border-box;width:2.1em;height:1.85em;border-radius:999px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:1em;color:#1f2937}' +
    '.pk button:hover{background:#f1ede3}.pk button.on{background:#1f2937;color:#fff}' +
    '.pk i{width:1em;height:1em;border-radius:50%;display:block;border:2px solid #0002}';
  document.head.appendChild(css);
  const cv = document.createElement('canvas'); cv.className = 'ink'; document.body.appendChild(cv);
  const cx = cv.getContext('2d');
  const PENS = { h: { col: '#ffe14d', w: 26 }, r: { col: '#e11d2a', w: 4 } };
  let pen = null, drawing = null, strokes = [], undoSt = [], raf = 0;
  const bar = document.createElement('span'); bar.className = 'pk';
  bar.innerHTML = '<button data-p="h" title="Highlighter (H)"><i style="background:#ffe14d"></i></button>' +
    '<button data-p="r" title="Red pen (R)"><i style="background:#e11d2a"></i></button>' +
    '<button data-p="u" title="Undo last line (Ctrl+Z / U)">↶</button><button data-p="c" title="Clear the drawing (E)">🧽</button>';
  opt.before ? host.insertBefore(bar, opt.before) : host.appendChild(bar);
  const root = document.scrollingElement || document.documentElement;
  function scroller(el) {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowY + ' ' + s.overflowX) && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) return el;
    }
    return root;
  }
  function under(x, y) { cv.style.pointerEvents = 'none'; const el = document.elementFromPoint(x, y); cv.style.pointerEvents = ''; return el; }
  function draw() {
    raf = 0; cx.clearRect(0, 0, innerWidth, innerHeight);
    for (const s of strokes) {
      const P = PENS[s.p], dx = s.x0 - s.el.scrollLeft, dy = s.y0 - s.el.scrollTop;
      cx.save();
      if (s.el !== root) { const r = s.el.getBoundingClientRect(); cx.beginPath(); cx.rect(r.left, r.top, r.width, r.height); cx.clip(); }
      cx.strokeStyle = P.col; cx.lineWidth = P.w; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.beginPath();
      cx.moveTo(s.pts[0][0] + dx, s.pts[0][1] + dy);
      if (s.pts.length < 2) cx.lineTo(s.pts[0][0] + dx + .1, s.pts[0][1] + dy); else for (const q of s.pts.slice(1)) cx.lineTo(q[0] + dx, q[1] + dy);
      cx.stroke(); cx.restore();
    }
  }
  const later = () => { if (!raf) raf = requestAnimationFrame(draw); };
  function size() { const r = devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; cx.setTransform(r, 0, 0, r, 0, 0); draw(); }
  function clear(user) { if (user && strokes.length) undoSt.push({ t: 'c', prev: strokes }); else if (!user) undoSt = []; strokes = []; draw(); }
  function undo() { const u = undoSt.pop(); if (!u) return; if (u.t === 'c') strokes = u.prev; else strokes.pop(); draw(); }
  function setPen(p) { pen = pen === p ? null : p; document.body.classList.toggle('pen', !!pen); bar.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === pen)); }
  cv.addEventListener('pointerdown', e => {
    if (!pen) return; e.preventDefault(); e.stopPropagation(); cv.setPointerCapture(e.pointerId);
    const el = scroller(under(e.clientX, e.clientY));
    drawing = { p: pen, el, x0: el.scrollLeft, y0: el.scrollTop, pts: [[e.clientX, e.clientY]] };
    strokes.push(drawing); undoSt.push({ t: 's' }); later();
  });
  cv.addEventListener('pointermove', e => { if (!drawing) return; drawing.pts.push([e.clientX + drawing.el.scrollLeft - drawing.x0, e.clientY + drawing.el.scrollTop - drawing.y0]); later(); });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { drawing = null; }));
  cv.addEventListener('click', e => e.stopPropagation());
  cv.addEventListener('wheel', e => { e.preventDefault(); scroller(under(e.clientX, e.clientY)).scrollBy(e.deltaX, e.deltaY); }, { passive: false });
  document.addEventListener('scroll', later, true);
  addEventListener('resize', size);
  bar.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; e.stopPropagation(); const p = b.dataset.p;
    if (p === 'h' || p === 'r') setPen(p); else if (p === 'u') undo(); else clear(true); });
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,[contenteditable="true"]')) return;
    const k = e.key.toLowerCase(), z = k === 'z' && (e.ctrlKey || e.metaKey);
    if (e.ctrlKey && !z || e.altKey || e.metaKey && !z) return;
    if (k === 'h' || k === 'r') setPen(k); else if (k === 'e') clear(true); else if (k === 'u' || z) undo();
    else if (k === 'escape' && pen) setPen(pen); else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  size();
  return { clear: () => clear(false), off: () => { if (pen) setPen(pen); } };
}

/* pen-off add-on (cô 18/12: "không nhấn hủy bút được, nhấn chỗ nào cũng ra nét"). Works with both pen versions:
   engine.src.html (#bar [data-k=ph|pr|pu], canvas#ink) and pen-kit.js (.pk [data-p=h|r|u], canvas.ink).
   Adds: a Mouse button before the pens (= pen off, lit when no pen is on) · right-click = pen off · Esc = pen off ·
   a short tap (no drag) while a pen is on = the dot is undone and the thing under it is clicked as normal.
   Safe to include twice (guard). Inserted before </body> of every built deck; builders inline it too. */
(function () {
  if (window.__penOff) return; window.__penOff = 1;
  var PSEL = '[data-k="ph"],[data-k="pr"],.pk [data-p="h"],.pk [data-p="r"]';
  var USEL = '[data-k="pu"],.pk [data-p="u"]';
  var SVG = '<svg width="18" height="22" viewBox="0 0 20 24" style="display:block"><path d="M2 2v18l5-5 3.5 7 3-1.5-3.5-7H17z" fill="currentColor" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  function pens() { return Array.prototype.slice.call(document.querySelectorAll(PSEL)); }
  function active() { var p = pens(); for (var i = 0; i < p.length; i++) if (p[i].classList.contains('on')) return p[i]; return null; }
  function off() { var a = active(); if (a) a.click(); }
  var mouse = null;
  function sync() { if (mouse) mouse.classList.toggle('on', !active()); }
  function addButton() {
    if (mouse) return true;
    var first = pens()[0]; if (!first) return false;
    mouse = first.cloneNode(false);
    mouse.removeAttribute('data-k'); mouse.removeAttribute('data-p'); mouse.removeAttribute('id');
    mouse.className = (first.className || '').replace(/\bon\b/g, '').trim() + ' pen-mouse';
    mouse.title = 'Mouse – pen off (Esc / right-click)'; mouse.innerHTML = SVG;
    mouse.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); off(); sync(); });
    first.parentNode.insertBefore(mouse, first);
    var mo = new MutationObserver(sync);
    pens().forEach(function (b) { mo.observe(b, { attributes: true, attributeFilter: ['class'] }); });
    sync(); return true;
  }
  if (!addButton()) {
    var tries = 0, iv = setInterval(function () { if (addButton() || ++tries > 40) clearInterval(iv); }, 250);
  }
  document.addEventListener('contextmenu', function (e) { if (active()) { e.preventDefault(); off(); } }, true);
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && active()) { off(); } }, true);
  /* tap = normal click (also reaches toolbar buttons that sit under a full-page ink canvas, e.g. pen-kit pages) */
  var t = null;
  function isInk(el) { return el && el.tagName === 'CANVAS' && (el.id === 'ink' || el.classList.contains('ink')); }
  window.addEventListener('pointerdown', function (e) {
    t = null; if (e.button !== 0 || !active() || !isInk(e.target)) return;
    t = { x: e.clientX, y: e.clientY, at: Date.now(), m: 0, c: e.target };
  }, true);
  window.addEventListener('pointermove', function (e) { if (t) t.m = Math.max(t.m, Math.abs(e.clientX - t.x) + Math.abs(e.clientY - t.y)); }, true);
  window.addEventListener('pointerup', function (e) {
    if (!t) return; var tap = t.m < 7 && Date.now() - t.at < 350, c = t.c, x = e.clientX, y = e.clientY; t = null;
    if (!tap) return;
    setTimeout(function () {
      var u = document.querySelector(USEL); if (u) u.click();
      c.style.pointerEvents = 'none'; var el = document.elementFromPoint(x, y); c.style.pointerEvents = '';
      /* only things meant to be clicked (buttons, gaps, cards = hand cursor); a tap on empty slide space does nothing */
      for (var n = el; n && n.nodeType === 1 && !/^(HTML|BODY)$/.test(n.tagName) && n.id !== 'stage'; n = n.parentElement) {
        if (n.matches('button,a,input,select,label,[onclick],[role="button"]') || getComputedStyle(n).cursor === 'pointer') {
          if (typeof n.click === 'function') n.click(); else n.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
          break;
        }
      }
    }, 0);
  }, true);
})();

/* audio-seek add-on (D:/Web Homework/yumi-art/audio-seek.js) */
/* audio-seek add-on (cô 18/12: "muốn lùi lại vài giây ko được, bắt buộc phải quay lại từ đầu đoạn" → mọi trang dạy có file nghe).
   −3s / +3s for the audio that played last (only audio longer than 4 s, so game sound effects never show it).
   Playing: −3s / +3s jump and keep playing. Paused: −3s replays the last 3 s and stops again where it was (press twice = 6 s);
   +3s moves on 3 s and plays. Keys: ,  = −3s  ·  .  = +3s.
   Pages with a bottom bar play button (#pp, #play) get the two buttons right after it; other pages get a small
   draggable pill (bottom right) that appears after the first long audio plays. Safe to include twice (guard).
   A page with its own −3s/+3s sets window.__audioSeek = 1 before this script. */
(function () {
  if (window.__audioSeek) return; window.__audioSeek = 1;
  var cur = null, stopAt = null, selfPause = false, ui = null, MIN = 4;
  var isAudio = function (m) { return m && typeof HTMLAudioElement !== 'undefined' && m instanceof HTMLAudioElement; };
  var longEnough = function (m) { return !(m.duration > 0) || !isFinite(m.duration) || m.duration > MIN; };
  function track(m) {
    if (!isAudio(m)) return;
    var go = function () { if (!longEnough(m)) return; cur = m; show(); };
    if (m.readyState >= 1) go(); else m.addEventListener('loadedmetadata', go, { once: true });
    if (!m.__asHooked) {
      m.__asHooked = 1;
      m.addEventListener('pause', function () { if (selfPause) { selfPause = false; return; } stopAt = null; });
    }
  }
  var P = HTMLMediaElement.prototype, op = P.play;
  P.play = function () { try { track(this); } catch (e) {} return op.apply(this, arguments); };
  document.addEventListener('play', function (e) { track(e.target); }, true);
  (function loop() {
    if (cur && stopAt != null && !cur.paused && cur.currentTime >= stopAt - 0.03) { selfPause = true; cur.pause(); stopAt = null; }
    requestAnimationFrame(loop);
  })();
  function back() {
    var m = cur; if (!m) return;
    if (!m.paused) { m.currentTime = Math.max(0, m.currentTime - 3); return; }
    var here = m.currentTime; if (here <= 0.05) return;
    m.currentTime = Math.max(0, here - 3); stopAt = here;
    var p = op.call(m); if (p && p.catch) p.catch(function () {});
  }
  function fwd() {
    var m = cur; if (!m) return; stopAt = null;
    var end = isFinite(m.duration) ? m.duration - 0.15 : m.currentTime + 3;
    m.currentTime = Math.min(end, m.currentTime + 3);
    if (m.paused) { var p = op.call(m); if (p && p.catch) p.catch(function () {}); }
  }
  document.addEventListener('keydown', function (e) {
    if (!cur || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.key === ',') { e.preventDefault(); e.stopImmediatePropagation(); back(); }
    else if (e.key === '.') { e.preventDefault(); e.stopImmediatePropagation(); fwd(); }
  }, true);
  function mkBtn(txt, title, fn, cls) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.title = title; if (cls) b.className = cls;
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
    b.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    return b;
  }
  function show() {
    if (ui) { ui.style.display = ''; return; }
    var host = document.querySelector('#pp') || document.querySelector('.bar #play') || document.querySelector('#play.play');
    if (host && host.parentNode) {
      var b1 = mkBtn('−3s', 'Back 3 seconds ( , )', back, 'as-btn'), b2 = mkBtn('+3s', 'Forward 3 seconds ( . )', fwd, 'as-btn');
      var css = document.createElement('style'); css.textContent = '.as-btn{font-weight:800!important;min-width:3.2em;justify-content:center;text-align:center}'; document.head.appendChild(css);
      host.parentNode.insertBefore(b2, host.nextSibling); host.parentNode.insertBefore(b1, b2);
      ui = { style: {} }; return;
    }
    var st = document.createElement('style');
    st.textContent = '#as-pill{position:fixed;z-index:2147483000;display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.96);border:2px solid #cdd7f5;border-radius:999px;padding:5px 8px 5px 4px;box-shadow:0 6px 18px rgba(40,50,90,.18);font:800 18px/1 system-ui,Segoe UI,sans-serif;user-select:none;touch-action:none}' +
      '#as-pill .as-grip{cursor:grab;color:#9aa6c8;padding:6px 4px;font-size:16px;letter-spacing:-2px}' +
      '#as-pill button{all:unset;box-sizing:border-box;cursor:pointer;min-width:58px;height:40px;border-radius:999px;background:#eef2ff;color:#2f3d8f;display:flex;align-items:center;justify-content:center;font:800 18px/1 system-ui,Segoe UI,sans-serif}' +
      '#as-pill button:hover{background:#dfe6ff}';
    document.head.appendChild(st);
    var pill = document.createElement('div'); pill.id = 'as-pill';
    var grip = document.createElement('span'); grip.className = 'as-grip'; grip.textContent = '⋮⋮'; grip.title = 'Drag to move';
    pill.appendChild(grip); pill.appendChild(mkBtn('−3s', 'Back 3 seconds ( , )', back)); pill.appendChild(mkBtn('+3s', 'Forward 3 seconds ( . )', fwd));
    var KEY = 'as-pos:' + location.pathname, pos = null; try { pos = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    function place(x, y) { x = Math.max(4, Math.min(innerWidth - pill.offsetWidth - 4, x)); y = Math.max(4, Math.min(innerHeight - pill.offsetHeight - 4, y)); pill.style.left = x + 'px'; pill.style.top = y + 'px'; return [x, y]; }
    document.body.appendChild(pill);
    if (pos) place(pos[0], pos[1]); else place(innerWidth - pill.offsetWidth - 18, innerHeight - pill.offsetHeight - 96);
    var drag = null;
    grip.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); var r = pill.getBoundingClientRect(); drag = [e.clientX - r.left, e.clientY - r.top]; grip.setPointerCapture(e.pointerId); });
    grip.addEventListener('pointermove', function (e) { if (drag) place(e.clientX - drag[0], e.clientY - drag[1]); });
    grip.addEventListener('pointerup', function () { if (!drag) return; drag = null; var r = pill.getBoundingClientRect(); try { localStorage.setItem(KEY, JSON.stringify([r.left, r.top])); } catch (e) {} });
    addEventListener('resize', function () { var r = pill.getBoundingClientRect(); place(r.left, r.top); });
    ui = pill;
  }
  function early() { if (!ui && (document.querySelector('#pp') || document.querySelector('.bar #play') || document.querySelector('#play.play'))) show(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', early); else early();
})();
