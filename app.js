import { createStage, FW, FH, LAST } from './stage.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, small = Math.min(screen.width, screen.height) < 600 || innerWidth < 600;
const table = (keys, p) => { for (let i = 1; i < keys.length; i++) if (p <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], (p - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return keys[keys.length - 1][1]; };
// Scroll position -> film frame. Flat parts slow the walk where there is something to look at.
const WALK = [[0, 0], [.05, 6], [.27, 116], [.37, 160], [.53, 194], [.66, 224], [.77, 268], [.93, 346], [1, LAST]];
// On narrow screens the camera also turns its head towards the screens and the table.
const LOOK = [[0, 672], [150, 672], [162, 1090], [190, 1130], [201, 215], [220, 190], [238, 668], [LAST, 670]];

const track = await fetch('assets/track.json').then(r => r.json());
const quadAt = (k, f) => { const t = track[k], x = clamp(f - t.s, 0, t.q.length - 1), i = Math.min(Math.floor(x), t.q.length - 2), u = x - i; return t.q[i].map((v, c) => mix(v, t.q[i + 1][c], u)); };
// CSS matrix that stretches a w x h box onto four points
const pinTo = (el, w, h, q) => { const [x0, y0, x1, y1, x2, y2, x3, y3] = q, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, D = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / D, i = (dx1 * dy3 - dx3 * dy1) / D;
  el.style.transform = `matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + i * x3) / h, (y3 - y0 + i * y3) / h, 0, i / h, 0, 0, 1, 0, x0, y0, 0, 1].map(v => +v.toFixed(8)).join()})`; };

const canvas = $('#film'); let stage = null; try { stage = createStage(canvas, { small, calm }); } catch (e) { console.error(e); }
const scr = { A: [$('#scrA'), 620, 900, 156], B: [$('#scrB'), 620, 900, 158], P: [$('#art1'), 950, 600, 190], R: [$('#art2'), 950, 600, 190] };
const desk = $('#desk'), walk = $('#top'), inside = $('#search'), contact = $('#contact'), agent = $('#agent'), caps = $$('.cap').map(el => ({ el, a: +el.dataset.from, b: +el.dataset.to }));
let vw, vh, V = {}, top = {}, Q = clamp(devicePixelRatio, .75, small ? 1.5 : 1.25);
const gpu = (() => { try { const g = canvas.getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch { return ''; } })();
if (/Intel|Mali|Adreno [3-5]/i.test(gpu)) Q = Math.min(Q, 1);
// The name always fills the width exactly
function fitName() { const e = $('.hero h1'); if (innerWidth < 821) { e.style.fontSize = ''; return; } const w = e.style.getPropertyValue('--w'); e.style.fontSize = '100px'; e.style.setProperty('--w', '118%'); e.style.width = 'max-content'; const k = e.offsetWidth; e.style.width = ''; e.style.setProperty('--w', w); e.style.fontSize = Math.min((document.documentElement.clientWidth - 2 * parseFloat(getComputedStyle(e.parentNode).left)) / k * 99, innerHeight * .34) + 'px'; }
function measure() { fitName(); vw = document.documentElement.clientWidth; vh = innerHeight; const y = scrollY, t = e => e.getBoundingClientRect().top + y; top = { inside: t(inside), agent: t(agent), agentH: agent.offsetHeight, contact: t(contact), contactH: contact.offsetHeight }; V.w = Math.max(vw, vh * 1.75); V.h = Math.max(vh, vw / 1.75); desk.style.width = V.w + 'px'; desk.style.height = V.h + 'px'; stage?.resize(vw, vh, Q); chart?.size(); }

const lenis = !calm && window.Lenis ? new Lenis({ lerp: .085, wheelMultiplier: .9 }) : null;
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const id = a.getAttribute('href'), y = id === '#top' ? 0 : id === '#contact' ? top.contact + top.contactH - vh : id === '#search' ? top.inside : $(id).getBoundingClientRect().top + scrollY; e.preventDefault(); lenis ? lenis.scrollTo(y, { duration: id === '#search' && scrollY < top.inside * .8 ? 5 : 1.6, lock: false }) : scrollTo(0, y); history.replaceState(null, '', id); }));
let mx = 0, my = 0, tx = 0, ty = 0; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / vw * 2 - 1; ty = e.clientY / vh * 2 - 1; } }, { passive: true });

let frame = 0, T = 0, born = 0, flash = 0, nextFlash = 5, shown = false; const S = { mx: 0, my: 0 };
function lights(t) { if (calm) return 1; if (t < .5) return 0; if (t < .58) return .8; if (t < .72) return .05; if (t < .8) return .9; if (t < .98) return .22; return ss(.98, 1.7, t) * .78 + .22; }   // tube lamp catching
function tick(dt) {
  T += dt; const y = scrollY, end = y >= top.contact - vh, goal = end ? mix(118, 3, ss(0, 1, (y - top.contact + vh * .4) / (top.contactH - vh * .6))) : table(WALK, clamp(y / top.inside));
  if (end !== tick.end) { frame = goal; tick.end = end; } frame = calm ? goal : frame + (goal - frame) * (1 - Math.exp(-11 * dt));
  const f = frame, hidden = !end && y > top.inside + 2;
  mx += (tx - mx) * (1 - Math.exp(-5 * dt)); my += (ty - my) * (1 - Math.exp(-5 * dt));
  const s = Math.max(vw / FW, vh / FH) * 1.03, narrow = vw / vh < 1.15, fx = narrow && !end ? table(LOOK, f) : 672; const ox = clamp(vw / 2 - fx * s, vw - FW * s + 6, -6), oy = (vh - FH * s) / 2;
  if (T > nextFlash) { flash = 1; nextFlash = T + 7 + Math.random() * 9; } flash *= Math.exp(-5 * dt); if (flash > .15 && Math.random() < .07) flash = 1;
  const on = lights(born ? T - born : 0), pA = ss(156, 166, f), glows = [];
  const glow = (q, r, a, c) => { if (a > .01) glows.push({ x: (q[0] + q[2] + q[4] + q[6]) / 4, y: (q[1] + q[3] + q[5] + q[7]) / 4, r, a, c }); };
  // Screens and prints, held to the film by tracked corners
  const sway = calm ? 0 : 1, dx = -(Math.sin(T * .31) * .0012 * sway + mx * .0045 * sway) * FW * s, dy = -(Math.cos(T * .23) * .001 * sway + my * .0045 * sway) * FH * s; const toView = q => q.map((v, i) => i & 1 ? v * s + oy + dy : v * s + ox + dx);
  for (const k in scr) { const [el, w, h, from] = scr[k], t = track[k], e = t.s + t.q.length - 1, vis = !end && f > from && f < e; el.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) continue; const q = quadAt(k, f), paper = k === 'P' || k === 'R'; let o = paper ? ss(from, from + 7, f) * .96 : ss(from, from + 7, f); if (!paper && f < from + 5 && !calm) o *= .55 + .45 * Math.sin(T * 60); el.style.opacity = o; pinTo(el, w, h, toView(q)); if (!paper) glow(q, k === 'A' ? 210 : 260, o * .8, k === 'A' ? [.34, .62, .72] : [.62, .52, .36]); }
  const mOn = ss(232, 246, f); const dv = !end && f > 231 && y < top.inside + vh; desk.style.visibility = dv || y >= top.inside - 1 ? 'visible' : 'hidden';
  if (y >= top.inside - 1) { if (!desk.classList.contains('set')) { desk.classList.add('set'); desk.style.opacity = 1; desk.style.setProperty('--on', 1); desk.style.setProperty('--gl', 0); } }
  else { if (desk.classList.contains('set')) { desk.classList.remove('set'); } if (dv) { const L = (vw - V.w) / 2, O = (vh - V.h) / 2, full = [L, O, L + V.w, O, L + V.w, O + V.h, L, O + V.h], u = ss(338, 360, f), q = quadAt('M', f); pinTo(desk, V.w, V.h, toView(q).map((v, i) => mix(v, full[i], u))); desk.style.opacity = ss(232, 240, f); desk.style.setProperty('--on', mOn); desk.style.setProperty('--gl', 1 - u); glow(q, 190 + (f - 232) * 2.2, mOn * .7, [.55, .68, .76]); } }
  caps.forEach((c, i) => { const vis = !end && f > c.a - 9 && f < c.b + 9 && y < top.inside; const o = vis ? Math.min(ss(c.a - 9, c.a, f), 1 - ss(c.b, c.b + 9, f)) : 0; c.el.style.visibility = o > .01 ? 'visible' : 'hidden'; c.el.style.opacity = o; c.el.style.transform = `translate3d(0,${calm ? 0 : i === 0 ? -(1 - o) * 40 : (f < (c.a + c.b) / 2 ? 1 : -1) * (1 - o) * 46}px,0)`; });
  $('.hero h1').style.setProperty('--w', (calm ? 100 : mix(62, vw < 820 ? 100 : 118, ss(.9, 2.6, born ? T - born : 0)) - clamp(f / 30) * 40) + '%');
  const covered = hidden && y < top.contact - vh; canvas.style.visibility = covered ? 'hidden' : 'visible';
  if (stage && !covered) { const ok = stage.draw({ frame: f, T: calm ? 0 : T, rain: calm ? 0 : 1 - ss(70, 128, f), inside: calm ? 0 : ss(120, 175, f), power: on, flash: calm ? 0 : flash, still: sway, vw, vh, S: s, ox, oy, mx, my, glows: glows.slice(0, 4) }); if (ok && !born && stage.loaded > .07) { born = T; document.body.classList.add('ready'); } }
  if (!stage && !born) { born = T; document.body.classList.add('ready'); }
  agentTick(y); skillsTick(); if (!end && f > 150 && f < 260) panelsTick(dt); if (dv && !typed && f > 246) autoType(); chart.tick(dt);
  const near = y > top.agent - 60 && y < top.contact - 60; if (tick.bar !== near) { tick.bar = near; $('#bar').classList.toggle('on', near); }
}

/* Wall panels: small, busy, believable */
const people = ['Asha R.', 'Daniel K.', 'Meera S.', 'Tom W.', 'Farah A.', 'Leo P.', 'Nina G.', 'Omar H.'], firms = ['Northwind', 'Globex', 'Initech', 'Umbra', 'Hooli', 'Acme']; let pt = 0, leads = 1284, rowN = 0;
const row = fresh => { const li = document.createElement('li'), r = rowN++ % 5, st = r === 0 || r === 2 || r === 3 ? ['ok', 'Qualified'] : r === 1 ? ['wt', 'Checking'] : ['no', 'Rejected']; if (fresh) li.className = 'new'; li.innerHTML = `<b>${people[Math.random() * 8 | 0]}, ${firms[Math.random() * 6 | 0]}</b><span class="${st[0]}">${st[1]}</span>`; return li; };
const feed = $('#feed'); for (let i = 0; i < 7; i++) feed.append(row());
const waves = $$('.wave path'), bars = $$('.bars li'); const drawWave = () => waves.forEach((p, k) => { let d = ''; for (let i = 0; i <= 26; i++) { const x = i * 20, y = 80 + k * 72 + Math.sin(i * .42 + T * (1.1 - k * .22) + k * 2) * 30 + Math.sin(i * .93 - T * .7 + k) * 13 - i * 1.3; d += (i ? 'L' : 'M') + x + ' ' + y.toFixed(1); } p.setAttribute('d', d); }); drawWave();
function panelsTick(dt) { if (calm) return; pt += dt; drawWave(); if (pt > 1.5) { pt = 0; feed.prepend(row(true)); feed.lastChild.remove(); $('#leadN').textContent = (++leads).toLocaleString('en-IN'); bars.forEach(b => b.style.setProperty('--v', .35 + Math.random() * .6)); } }

/* Suppression search on 1,00,000 generated sample records (.example addresses only) */
const N1 = ['priya', 'john', 'sara', 'amit', 'lena', 'omar', 'maria', 'chen', 'ravi', 'emma', 'noah', 'fatima', 'lucas', 'anita', 'peter', 'zoya', 'ivan', 'nisha', 'david', 'grace'], D1 = ['globex', 'initech', 'umbra', 'hooli', 'acme', 'northwind', 'vandelay', 'stark', 'wayne', 'soylent']; let list = null; const build = () => { if (list) return; list = new Array(1e5); for (let i = 0; i < 1e5; i++) list[i] = `${N1[i % 20]}.${String.fromCharCode(97 + (i * 7 + (i / 20 | 0)) % 26)}${(i / 20 | 0) % 997}@${D1[(i * 3 + (i / 200 | 0)) % 10]}.example`; list[41] = 'priya.n3@globex.example'; };
const q = $('#q'), hits = $('#hits'); let deb, typed = false, touched = false;
function search() { build(); const v = q.value.trim().toLowerCase(); hits.replaceChildren(); if (!v) { $('#ms').textContent = ''; return; } const t0 = performance.now(), found = []; let n = 0; for (const e of list) if (e.includes(v)) { n++; if (found.length < 4) found.push(e); } const ms = performance.now() - t0; $('#ms').textContent = `${ms < 1 ? 'under 1' : Math.round(ms)} ms`;
  const li = (a, b, c, k) => { const e = document.createElement('li'); if (k) e.className = k; const s = document.createElement('span'); s.textContent = a; e.append(s); if (b) { const t = document.createElement('span'); t.textContent = b; t.className = c; e.append(t); } hits.append(e); };
  n ? li(n === 1 ? 'Do not email this person' : `${n.toLocaleString('en-IN')} matches on the do-not-email list`, '', '', 'sum no') : li('Not on the list. Safe to email.', '', '', 'sum ok'); found.forEach(e => li(e, 'Blocked', 'no')); }
q.addEventListener('focus', () => { touched = true; setTimeout(() => q.select()); });
q.addEventListener('input', () => { touched = true; clearTimeout(deb); deb = setTimeout(search, 120); }); $$('.tries button').forEach(b => b.onclick = () => { touched = true; q.value = b.textContent; search(); });
function autoType() { typed = true; const w = 'priya.n3@globex.example'; if (calm) { q.value = w; return search(); } let i = 0; const go = () => { if (touched) return; q.value = w.slice(0, ++i); if (i % 4 === 0 || i === w.length) search(); if (i < w.length) setTimeout(go, 70 + Math.random() * 70); }; setTimeout(go, 500); }

/* The landing page that assembles itself */
const rig = $('.rig'), ly = $$('.ly'), li = $$('.steps li');
function agentTick(y) { if (y < top.agent - vh || y > top.agent + top.agentH) return; const p = clamp((y - top.agent + vh * .35) / (top.agentH - vh * .75)), n = clamp((y - top.agent) / (top.agentH - vh)), e = ss(.12, .86, p); if (calm) { li.forEach(l => { l.classList.add('on'); l.style.setProperty('--p', 1); }); return; }
  li.forEach((l, i) => { const k = clamp(n * 4.15 - i); l.classList.toggle('on', innerWidth < 821 ? i === Math.min(3, Math.floor(n * 4)) : k > 0 || i === 0); l.style.setProperty('--p', k); });
  rig.style.transform = `rotateX(${mix(58, 4, e) - my * 3}deg) rotateY(${mix(0, -9, e) + mx * 4}deg) rotateZ(${mix(-38, 0, e)}deg) scale(${mix(.72, 1, e)})`;
  ly.forEach((l, i) => { const a = i / 5 * .5, k = ss(a, a + .5, p), wob = (1 - k) * Math.sin(T * .9 + i) * 8; l.style.transform = `translate3d(${(1 - k) * (i - 2) * 26}px,${(1 - k) * (i - 2) * -14 + (1 - e) * 60}px,${mix(i * 92 + 20 + wob, i * 7, k)}px)`; l.style.opacity = i === 4 ? ss(.82, .95, k) : 1; }); }

/* Skills light up as they are read */
const bs = $$('.lead'); function skillsTick() { for (const b of bs) { const r = b.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) continue; b.style.setProperty('--k', calm ? 1 : ss(.95, .6, r.top / vh)); } }

/* Dashboard */
const chart = (() => {
  const c = $('#chart'), x = c.getContext('2d'), tip = $('#tip'), months = ['July', 'August', 'September', 'October', 'November', 'December'], P = [['Mailchimp', '#ffc27a'], ['Benchmark', '#7fd0e6'], ['Brevo', '#8fbf8a']], M = { 'Open rate': [[31, 34, 33, 38, 37, 41], [26, 25, 29, 31, 30, 35], [22, 27, 24, 28, 33, 32]], 'Click rate': [[4.1, 5.2, 4.8, 6.9, 6.4, 8.2], [3.2, 3.6, 4.4, 4.1, 5.3, 5.9], [2.6, 3.9, 3.1, 4.8, 4.6, 6.6]], 'Bounce rate': [[3.4, 2.9, 2.6, 2.1, 1.9, 1.4], [4.2, 3.9, 3.1, 3.3, 2.5, 2.2], [3.8, 4.4, 3.6, 2.7, 2.9, 2.0]] };
  let meas = 'Open rate', on = [1, 1, 1], cur = M[meas].map(r => [...r]), al = [1, 1, 1], max = 45, grow = 0, w, h, hov = -1, live = false, dirty = true;
  P.forEach(([n, col], i) => { const b = document.createElement('button'); b.textContent = n; b.style.setProperty('--c', col); b.setAttribute('aria-pressed', 'true'); b.onclick = () => { if (on[i] && on.reduce((a, b) => a + b) === 1) return; on[i] ^= 1; b.setAttribute('aria-pressed', String(!!on[i])); dirty = true; }; $('#plat').append(b); });
  Object.keys(M).forEach(k => { const b = document.createElement('button'); b.textContent = k; b.setAttribute('aria-pressed', String(k === meas)); b.onclick = () => { meas = k; $$('#meas button').forEach(e => e.setAttribute('aria-pressed', String(e === b))); dirty = true; }; $('#meas').append(b); });
  new IntersectionObserver(e => { live = e[0].isIntersecting; if (live) dirty = true; }, { threshold: .25 }).observe(c);
  const L = 44, R = 16, TT = 20, B = 34, X = i => L + (w - L - R) * i / 5, Y = v => TT + (h - TT - B) * (1 - v / max);
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); hov = clamp(Math.round((e.clientX - r.left - L) / ((w - L - R) / 5)), 0, 5); dirty = true; tip.hidden = false; tip.innerHTML = `<b>${months[hov]}</b>` + P.map(([n], i) => on[i] ? `<div>${n} ${M[meas][i][hov]}%</div>` : '').join(''); tip.style.left = clamp(X(hov) + 14, 0, w - tip.offsetWidth) + 'px'; }); c.addEventListener('pointerleave', () => { hov = -1; tip.hidden = true; dirty = true; });
  const o = { size() { w = c.clientWidth; h = c.clientHeight; const d = Math.min(devicePixelRatio, 2); c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); dirty = true; },
    tick(dt) { if (!live || !dirty) return; const k = calm ? 1 : 1 - Math.exp(-6 * dt), goal = Math.max(...M[meas].filter((_, i) => on[i]).flat()) * 1.12; let mv = Math.abs(goal - max); max += (goal - max) * k; grow = calm ? 1 : Math.min(1, grow + dt / 1.7); M[meas].forEach((r, i) => { r.forEach((v, j) => { mv += Math.abs(v - cur[i][j]); cur[i][j] += (v - cur[i][j]) * k; }); mv += Math.abs(on[i] - al[i]); al[i] += (on[i] - al[i]) * k; });
      x.clearRect(0, 0, w, h); x.font = '14px Archivo'; x.textBaseline = 'middle'; const st = max > 20 ? 10 : max > 6 ? 2 : 1; for (let v = 0; v <= max; v += st) { x.fillStyle = '#ffffff1a'; x.fillRect(L, Y(v), w - L - R, 1); x.fillStyle = '#93a0a5'; x.textAlign = 'right'; x.fillText(v + '%', L - 10, Y(v)); } months.forEach((m, i) => { x.textAlign = i === 0 ? 'left' : i === 5 ? 'right' : 'center'; x.fillStyle = i === hov ? '#eceae6' : '#93a0a5'; x.fillText(w < 560 ? m.slice(0, 3) : m, X(i), h - 10); }); if (hov >= 0) { x.fillStyle = '#ffffff40'; x.fillRect(X(hov), TT, 1, h - TT - B); }
      const e = 1 - (1 - grow) ** 3; x.save(); x.beginPath(); x.rect(0, 0, L + (w - L) * e + 1, h); x.clip(); cur.forEach((r, i) => { if (al[i] < .02) return; const path = () => { x.beginPath(); x.moveTo(X(0), Y(r[0])); for (let j = 1; j < 6; j++) { const m = (X(j - 1) + X(j)) / 2; x.bezierCurveTo(m, Y(r[j - 1]), m, Y(r[j]), X(j), Y(r[j])); } }; x.globalAlpha = al[i] * .16; path(); x.lineTo(X(5), h - B); x.lineTo(X(0), h - B); const g = x.createLinearGradient(0, TT, 0, h - B); g.addColorStop(0, P[i][1]); g.addColorStop(1, P[i][1] + '00'); x.fillStyle = g; x.fill(); x.globalAlpha = al[i]; path(); x.strokeStyle = P[i][1]; x.lineWidth = 3.5; x.stroke(); r.forEach((v, j) => { x.beginPath(); x.arc(X(j), Y(v), j === hov ? 7 : 4, 0, 7); x.fillStyle = P[i][1]; x.fill(); }); }); x.restore(); x.globalAlpha = 1; dirty = mv > .02 || grow < 1; } }; return o;
})();
$$('details').forEach(d => d.addEventListener('toggle', () => { if (d.open) $$('details').forEach(e => { if (e !== d) e.open = false; }); measure(); }));

if (stage) stage.onProgress = v => $('#load i').style.setProperty('--v', clamp(v / .08));
measure(); addEventListener('resize', measure); document.fonts.ready.then(measure); addEventListener('load', measure); (window.requestIdleCallback || setTimeout)(build);
let last = performance.now(), n = 0, acc = 0, slow = 0;
requestAnimationFrame(function loop(t) { const raw = (t - last) / 1000; last = t; lenis?.raf(t); if (!document.hidden) tick(Math.min(raw, .05)); n++; acc += raw; if (acc > 1.5) { const fps = n / acc; if (born && fps < 40 && fps > 8 && Q > .6) { if (++slow > 1) { Q = Math.max(.6, Q - .2); slow = 0; stage?.resize(vw, vh, Q); } } else slow = 0; n = acc = 0; } requestAnimationFrame(loop); });
if (/^(localhost|127\.)/.test(location.hostname)) window.__site = { tick, stage: () => stage, get frame() { return frame; }, set frame(v) { frame = v; }, get Q() { return Q; }, set Q(v) { Q = v; measure(); }, get top() { return top; }, WALK, gpu };
