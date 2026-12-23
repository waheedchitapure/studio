import { createHall } from './hall.js';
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
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stage = null; document.body.classList.remove('wet'); }); canvas.addEventListener('webglcontextrestored', () => { stage = createStage(canvas, { small, calm }); measure(); });   // recover if the graphics card resets
const scr = { A: [$('#scrA'), 620, 900, 156], B: [$('#scrB'), 620, 900, 158], P: [$('#art1'), 950, 600, 190], R: [$('#art2'), 950, 600, 190] };
const desk = $('#desk'), walk = $('#top'), inside = $('#search'), contact = $('#contact'), hallEl = $('#hall'), hallCv = $('#hall3d'), caps = $$('.cap').map(el => ({ el, a: +el.dataset.from, b: +el.dataset.to }));
let hall = null, HQ = small ? 1 : .9; const hcaps = $$('.hcap').map(el => ({ el, a: +el.dataset.from, b: +el.dataset.to }));
let vw, vh, V = {}, top = {}, Q = clamp(devicePixelRatio, .75, small ? 1.5 : 1.25);
const gpu = (() => { try { const g = canvas.getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch { return ''; } })();
if (/Intel|Mali|Adreno [3-5]/i.test(gpu)) Q = Math.min(Q, 1);
// The name always fills the width exactly
function fitName() { const e = $('.hero h1'); if (innerWidth < 821) { e.style.fontSize = ''; e.style.setProperty('--w', '100%'); return; } e.style.fontSize = '100px'; e.style.setProperty('--w', '118%'); e.style.width = 'max-content'; const k = e.offsetWidth; e.style.width = ''; e.style.fontSize = Math.min((document.documentElement.clientWidth - 2 * parseFloat(getComputedStyle(e.parentNode).left)) / k * 99, innerHeight * .34) + 'px'; }
// The two big headlines are drawn inside the film, so the rain on the lens bends them too
const outH2 = $('#contact h2'), wordBase = [1, 1];
function paintWords() {
  if (!stage) return; const hero = $('.hero'), tr = hero.style.transform; hero.style.transform = 'none';
  [[$('.hero h1'), 0], [outH2, 1]].forEach(([el, i]) => { const c = document.createElement('canvas'), k = small ? 1.5 : 1; c.width = vw * k; c.height = vh * k; const x = c.getContext('2d'), st = getComputedStyle(el), size = parseFloat(st.fontSize), box = el.getBoundingClientRect(); x.scale(k, k); x.fillStyle = '#fff'; x.font = `${st.fontWeight} ${size}px Archivo`; if ('fontStretch' in x) x.fontStretch = parseFloat(st.fontStretch) > 105 ? 'semi-expanded' : 'normal'; if ('letterSpacing' in x) x.letterSpacing = st.letterSpacing; let base = 0;
    $$('span', el).forEach(s => { const g = document.createRange(); g.selectNodeContents(s); const b = g.getBoundingClientRect(), m = x.measureText(s.textContent), dx = i ? el.offsetLeft - box.left : 0, dy = i ? el.offsetTop - box.top : 0, y = b.top + dy + b.height / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2; x.save(); x.translate(b.left + dx, y); x.scale(b.width / m.width, 1); x.fillText(s.textContent, 0, 0); x.restore(); base = Math.max(base, y); });
    wordBase[i] = (base + size * .02) / vh; stage.setWords(i, c); });
  hero.style.transform = tr; document.body.classList.add('wet');
}
function measure() { fitName(); vw = document.documentElement.clientWidth; vh = innerHeight; const y = scrollY, t = e => e.getBoundingClientRect().top + y; top = { inside: t(inside), hall: t(hallEl), skills: t($('#skills')), me: t($('#me')), contact: t(contact), contactH: contact.offsetHeight }; V.w = Math.max(vw, vh * 1.75); V.h = Math.max(vh, vw / 1.75); desk.style.width = V.w + 'px'; desk.style.height = V.h + 'px'; stage?.resize(vw, vh, Q); paintWords(); hall?.resize(vw, vh, Math.min(HQ, devicePixelRatio)); }

const lenis = !calm && window.Lenis ? new Lenis({ lerp: .085, wheelMultiplier: .9 }) : null;
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const id = a.getAttribute('href'), y = id === '#top' ? 0 : id === '#contact' ? top.contact + top.contactH - vh : id === '#search' ? top.inside + 2 : $(id).getBoundingClientRect().top + scrollY; e.preventDefault(); lenis ? lenis.scrollTo(y, { duration: id === '#search' && scrollY < top.inside * .8 ? 5 : 1.6, lock: false }) : scrollTo(0, y); history.replaceState(null, '', id); }));
let mx = 0, my = 0, tx = 0, ty = 0; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / vw * 2 - 1; ty = e.clientY / vh * 2 - 1; } }, { passive: true });

let frame = 0, T = 0, born = 0, flash = 0, nextFlash = 5, shown = false; const S = { mx: 0, my: 0 };
function lights(t) { if (calm) return 1; if (t < .5) return 0; if (t < .58) return .8; if (t < .72) return .05; if (t < .8) return .9; if (t < .98) return .22; return ss(.98, 1.7, t) * .78 + .22; }   // tube lamp catching
function tick(dt) {
  T += dt; const y = scrollY, end = y >= top.contact - vh, goal = end ? mix(118, 3, ss(0, 1, (y - top.contact + vh * .4) / (top.contactH - vh * .6))) : table(WALK, clamp(y / top.inside));
  if (end !== tick.end) { frame = goal; tick.end = end; } frame = calm ? goal : frame + (goal - frame) * (1 - Math.exp(-11 * dt));
  const f = frame, into = (y - top.inside) / vh, hidden = into > .02;
  mx += (tx - mx) * (1 - Math.exp(-5 * dt)); my += (ty - my) * (1 - Math.exp(-5 * dt));
  const s = Math.max(vw / FW, vh / FH) * 1.03, narrow = vw / vh < 1.15, fx = narrow && !end ? table(LOOK, f) : 672; const ox = clamp(vw / 2 - fx * s, vw - FW * s + 6, -6), oy = (vh - FH * s) / 2;
  if (T > nextFlash) { flash = 1; nextFlash = T + 7 + Math.random() * 9; } flash *= Math.exp(-5 * dt); if (flash > .15 && Math.random() < .07) flash = 1;
  const on = lights(born ? T - born : 0), pA = ss(156, 166, f), glows = [];
  const glow = (q, r, a, c) => { if (a > .01) glows.push({ x: (q[0] + q[2] + q[4] + q[6]) / 4, y: (q[1] + q[3] + q[5] + q[7]) / 4, r, a, c }); };
  // Screens and prints, held to the film by tracked corners
  const sway = calm ? 0 : 1, dx = -(Math.sin(T * .31) * .0012 * sway + mx * .0045 * sway) * FW * s, dy = -(Math.cos(T * .23) * .001 * sway + my * .0045 * sway) * FH * s; const toView = q => q.map((v, i) => i & 1 ? v * s + oy + dy : v * s + ox + dx);
  for (const k in scr) { const [el, w, h, from] = scr[k], t = track[k], e = t.s + t.q.length - 1, vis = !end && f > from && f < e; el.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) continue; const q = quadAt(k, f), paper = k === 'P' || k === 'R'; let o = paper ? ss(from, from + 7, f) * .96 : ss(from, from + 7, f); if (!paper && f < from + 5 && !calm) o *= .55 + .45 * Math.sin(T * 60); el.style.opacity = o; pinTo(el, w, h, toView(q)); if (!paper) glow(q, k === 'A' ? 210 : 260, o * .8, k === 'A' ? [.34, .62, .72] : [.62, .52, .36]); }
  const mOn = ss(232, 246, f); const dv = !end && f > 231 && y < top.inside + vh * 1.6; desk.style.visibility = dv || y >= top.inside - 1 ? 'visible' : 'hidden';
  if (y >= top.inside - 1) { const o = hall ? 1 - ss(.18, .55, into) : 1; desk.style.opacity = o; desk.style.visibility = o > .01 ? 'visible' : 'hidden'; desk.style.pointerEvents = o > .7 ? '' : 'none'; }
  if (y >= top.inside - 1) { if (!desk.classList.contains('set')) { desk.classList.add('set'); desk.style.setProperty('--on', 1); desk.style.setProperty('--gl', 0); } }
  else { if (desk.classList.contains('set')) { desk.classList.remove('set'); } if (dv) { const L = (vw - V.w) / 2, O = (vh - V.h) / 2, full = [L, O, L + V.w, O, L + V.w, O + V.h, L, O + V.h], u = ss(338, 360, f), q = quadAt('M', f); pinTo(desk, V.w, V.h, toView(q).map((v, i) => mix(v, full[i], u))); desk.style.opacity = ss(232, 240, f); desk.style.setProperty('--on', mOn); desk.style.setProperty('--gl', 1 - u); glow(q, 190 + (f - 232) * 2.2, mOn * .7, [.55, .68, .76]); } }
  caps.forEach((c, i) => { const vis = !end && f > c.a - 9 && f < c.b + 9 && y < top.inside; const o = vis ? Math.min(ss(c.a - 9, c.a, f), 1 - ss(c.b, c.b + 9, f)) : 0; c.el.style.visibility = o > .01 ? 'visible' : 'hidden'; c.el.style.opacity = o; c.el.style.transform = `translate3d(0,${calm ? 0 : i === 0 ? -(1 - o) * 40 : (f < (c.a + c.b) / 2 ? 1 : -1) * (1 - o) * 46}px,0)`; });
  const h2top = end ? outH2.getBoundingClientRect().top - outH2.offsetTop : 0, heroA = caps[0].el.style.opacity * (calm ? 1 : ss(.7, 1.9, born ? T - born : 0)), words = end ? { i: 1, a: 1, s: 1, base: wordBase[1], y: h2top / vh, wet: vw < 821 ? .3 : .8 } : heroA > .003 ? { i: 0, a: heroA, s: 1 + (calm ? 0 : clamp(f / 34) * .5), base: wordBase[0], y: 0, wet: vw < 821 ? .45 : 1 } : null;
  const hp = hallTick(y, into, dt), covered = hidden && y < top.contact - vh * 1.02; canvas.style.visibility = covered ? 'hidden' : 'visible';
  if (stage && !covered) { const ok = stage.draw({ frame: f, T: calm ? 0 : T, rain: calm ? 0 : 1 - ss(70, 128, f), inside: calm ? 0 : ss(120, 175, f), power: on, flash: calm ? 0 : flash, still: sway, words, vw, vh, S: s, ox, oy, mx, my, glows: glows.slice(0, 4) }); if (ok && !born && stage.loaded > .07) { born = T; document.body.classList.add('ready'); } }
  if (!stage && !born) { born = T; document.body.classList.add('ready'); }
  skillsTick(); if (!end && f > 150 && f < 260) panelsTick(dt); if (dv && !typed && f > 246) autoType(); soundTick(end ? f : hidden ? 300 : f);
  const near = y > top.me - 80 && y < top.contact - 60; if (tick.bar !== near) { tick.bar = near; $('#bar').classList.toggle('on', near); }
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

/* The 3D hall */
const labels = $('#labels'), MON = ['July', 'August', 'September', 'October', 'November', 'December'], COLS = ['#ffc27a', '#7fd0e6', '#a5d79f'], mEl = MON.map(m => { const e = document.createElement('span'); e.textContent = m; labels.append(e); return e; }), vEl = COLS.map(c => { const e = document.createElement('b'); e.style.setProperty('--c', c); labels.append(e); return e; });
let hpS = 0;
function hallTick(y, into, dt) {
  if (!hall) return 0; const start = top.inside + vh * .3, end = top.skills - vh, goal = y < end ? clamp((y - start) / (end - start)) : 1 + .25 * clamp((y - end) / (top.me - vh * .5 - end)); if (Math.abs(goal - hpS) > .3) hpS = goal; hpS = calm ? goal : hpS + (goal - hpS) * (1 - Math.exp(-9 * dt));
  const o = 1 - ss(-.95, -.25, (y - top.contact) / vh), vis = into > 0 && o > .005; hallCv.style.visibility = vis ? 'visible' : 'hidden'; hallCv.style.opacity = o; const p = hpS;
  hcaps.forEach(c => { const k = vis ? Math.min(ss(c.a - .018, c.a, p), 1 - ss(c.b, c.b + .018, p)) : 0; c.el.style.visibility = k > .01 ? 'visible' : 'hidden'; c.el.style.opacity = k; c.el.style.transform = `translate3d(${calm ? 0 : (p < (c.a + c.b) / 2 ? -1 : 1) * (1 - k) * -40}px,0,0)`; });
  if (!vis) return p; hall.draw({ p, T, dt, mx, my, flash: calm ? 0 : flash, dim: 1 - .62 * ss(-.95, -.3, (y - top.me) / vh), write: (1 - ss(-1, -.45, (y - top.me) / vh)) * (calm ? 1.4 : 1.4) * clamp((y - top.skills + vh * .72) / (vh * 1.75)) });
  const l = ss(.485, .51, p) * (1 - ss(.605, .625, p)); labels.style.opacity = l; if (l > .01) { mEl.forEach((e, j) => { const [X, Y] = hall.monthPoint(j); e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-50%)`; e.style.color = hall.st.hover === j ? '#fff' : '#b9bdbb'; }); const j = hall.st.hover; vEl.forEach((e, i) => { const s = j >= 0 && hall.st.on[i]; e.style.opacity = s ? 1 : 0; if (s) { const [X, Y] = hall.chartPoint(i, j); e.textContent = hall.DATA[hall.st.meas][i][j] + '%'; e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(14px,-120%)`; } }); }
  return p;
}
addEventListener('pointermove', e => { if (hall && hpS > 1.0 && scrollY < top.me - vh * .4) hall.wipe(e.clientX, e.clientY); }, { passive: true });
addEventListener('pointermove', e => { if (hall && hpS > .48 && hpS < .625) hall.st.hover = hall.pick(e.clientX, e.clientY); else if (hall) hall.st.hover = -1; }, { passive: true });
addEventListener('pointerdown', e => { if (hall && e.pointerType !== 'mouse' && hpS > .48 && hpS < .625 && !e.target.closest('button')) hall.st.hover = hall.pick(e.clientX, e.clientY); }, { passive: true });
['Mailchimp', 'Benchmark', 'Brevo'].forEach((n, i) => { const b = document.createElement('button'); b.textContent = n; b.style.setProperty('--c', COLS[i]); b.setAttribute('aria-pressed', 'true'); b.onclick = () => { const on = hall.st.on; if (on[i] && on[0] + on[1] + on[2] === 1) return; on[i] ^= 1; b.setAttribute('aria-pressed', String(!!on[i])); }; $('#plat').append(b); });
['Open rate', 'Click rate', 'Bounce rate'].forEach((k, i) => { const b = document.createElement('button'); b.textContent = k; b.setAttribute('aria-pressed', String(!i)); b.onclick = () => { hall.st.meas = k; $$('#meas button').forEach(e => e.setAttribute('aria-pressed', String(e === b))); }; $('#meas').append(b); });

/* Rain you can hear, made in the browser. Muffled once you are inside. */
let au = null; const snd = $('#snd');
snd.onclick = () => { if (!au) { const c = new AudioContext(), n = c.sampleRate * 4, buf = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .029; b1 = .963 * b1 + w * .075; b2 = .57 * b2 + w * .25; d[i] = (b0 + b1 + b2 + w * .1) * .5 + (Math.random() < .0009 ? (Math.random() - .5) * .9 : 0); } } const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 6000; const g = c.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(c.destination); s.start(); au = { c, f, g, buf, on: false }; } au.on = !au.on; if (au.on) au.c.resume(); snd.textContent = au.on ? 'Sound on' : 'Sound off'; snd.setAttribute('aria-pressed', String(au.on)); };
let boom = 0; function soundTick(f) { if (!au) return; const i = ss(70, 135, f), t = au.c.currentTime; au.g.gain.setTargetAtTime(au.on ? mix(.5, .3, i) : 0, t, .3); au.f.frequency.setTargetAtTime(mix(7000, 520, i), t, .25); if (au.on && flash > .9 && T > boom) { boom = T + 6; const s = au.c.createBufferSource(), l = au.c.createBiquadFilter(), g = au.c.createGain(), w = t + .7 + Math.random(); s.buffer = au.buf; s.playbackRate.value = .35; l.type = 'lowpass'; l.frequency.value = 150; g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(1.5, w + .12); g.gain.exponentialRampToValueAtTime(.001, w + 4); s.connect(l).connect(g).connect(au.c.destination); s.start(w); s.stop(w + 4.2); } }
document.addEventListener('visibilitychange', () => { if (au) document.hidden ? au.c.suspend() : au.on && au.c.resume(); });

/* Skills light up as they are read */
const bs = $$('.lead'); function skillsTick() { for (const b of bs) { const r = b.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) continue; b.style.setProperty('--k', calm ? 1 : ss(.95, .6, r.top / vh)); } }

if (stage) stage.onProgress = v => $('#load i').style.setProperty('--v', clamp(v / .08));
measure(); addEventListener('resize', measure); createHall(hallCv, { small, calm }).then(h => { hall = h; document.body.classList.add('in3d'); measure(); hall.draw({ p: 0, T: 0, dt: .016, mx: 0, my: 0, flash: 0, dim: 1 }); }, e => { console.error(e); document.body.classList.add('nohall'); measure(); }); document.fonts.ready.then(measure); addEventListener('load', measure); (window.requestIdleCallback || setTimeout)(build);
let last = performance.now(), n = 0, acc = 0, slow = 0;
requestAnimationFrame(function loop(t) { const raw = (t - last) / 1000; last = t; lenis?.raf(t); if (!document.hidden) tick(Math.min(raw, .05)); n++; acc += raw; if (acc > 1.5) { const fps = n / acc; if (born && fps < 40 && fps > 8 && Q > .6) { if (++slow > 1) { slow = 0; if (hallCv.style.visibility === 'visible') { HQ = Math.max(.5, HQ - .12); hall.resize(vw, vh, HQ); } else { Q = Math.max(.6, Q - .2); stage?.resize(vw, vh, Q); } } } else slow = 0; n = acc = 0; } requestAnimationFrame(loop); });
if (/^(localhost|127\.)/.test(location.hostname)) window.__site = { tick, stage: () => stage, get frame() { return frame; }, set frame(v) { frame = v; }, get Q() { return Q; }, set Q(v) { Q = v; measure(); }, get HQ() { return HQ; }, get p() { return hpS; }, get hall() { return hall; }, get top() { return top; }, WALK, gpu };
