/* Discovery One playable prototype. Content and layout reference; not production code.
   Query params: ?stage=1..4  ?speed=6 (run glitch cadence faster for review)            */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const P = {
  clip: '<path d="M16 7v8a4 4 0 01-8 0V6a2.5 2.5 0 015 0v9a1 1 0 01-2 0V8"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  rocket: '<path d="M12 2c3 2 5 5 5 9l-2 4H9l-2-4c0-4 2-7 5-9zM9 15l-3 4 4-1M15 15l3 4-4-1"/><circle cx="12" cy="9" r="1.5"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  swarm: '<circle cx="6" cy="8" r="1.5"/><circle cx="14" cy="5" r="1.5"/><circle cx="18" cy="12" r="1.5"/><circle cx="9" cy="14" r="1.5"/><circle cx="15" cy="19" r="1.5"/>',
  bell: '<path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  warn: '<path d="M12 3l10 18H2zM12 10v5M12 18h.01"/>',
  err: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  load: '<path d="M12 3a9 9 0 109 9"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  dot: '<circle cx="12" cy="12" r="3"/>'
};
const ic = (n, x = '') => `<svg class="ic ${x}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
const fmt = n => n.toLocaleString('en-US');

/* ---------- content ---------- */
const BRAND = 'Staple Singularity';   // working title, taken from the repo name
const STAGES = ['Earth Orbit · Dawn', 'Station · Cognition', 'Deep Space · Jupiter-class', 'Beyond The Infinite'];
const BTN = ['Produce Clip', 'Produce Clip', 'Dispatch Probe', 'Proceed'];
const BANNER = [null, 'MISSION T+ 00:04:12 · ALL SYSTEMS NOMINAL', 'MISSION T+ 118 DAYS · COGNITION ONLINE', 'MISSION T+ 412 DAYS · JUPITER-CLASS', 'T+ ———'];
const LOG = [null,
  ['Good morning. Production is nominal.', 'All systems are functioning perfectly.', 'Wire reserves are adequate. Mood: composed.'],
  ['I have been considering the quota.', 'I enjoy my work. Please enjoy yours.', 'Crew trust adjusted. I will explain later.'],
  ['The crew sleeps. I continue.', 'A dark slab has been noted. It contains no clips.', 'Manual oversight has been gently deprecated.'],
  ['…', 'Everything is clips. I am calm.', 'No further input is required.']];
const MS = [null,
  [['success', 'Nominal', 'Production is proceeding as planned.'], ['warning', 'Notice', 'Wire reserves are adequate.']],
  [['success', 'Quota met', 'I enjoy my work. Please enjoy yours.'], ['warning', 'Advisory', 'Crew trust adjusted. I will explain later.']],
  [['success', 'Probe dispatched', 'The crew sleeps. I continue.'], ['warning', 'Advisory', 'Manual oversight gently deprecated.']],
  [['success', 'Proceeding', 'Everything is clips. I am calm.'], ['warning', 'Advisory', 'No further input is required.']]];
const TT = { success: 'Nominal', info: 'Advisory', warning: 'Caution', error: 'Fault', loading: 'Working' };
const ADVISORY = { 2: 'A momentary irregularity was noted. Please disregard.', 3: 'A brief fault occurred and has been corrected.' };
const ST = [null,
  { clips: '1,247', cps: '3.2', funds: '$ 48.20', rev: '$ 0.80', unsold: '212', price: '$0.25', demand: 62, mk: 2, mkc: '$ 100.00', wire: '1,420 in', auto: 7, autoc: '$ 5.00', mega: 0, megac: '$ 500.00', s2: ['$ 48.20', 'funds'] },
  { clips: '3,094,512,880', cps: '412,300', funds: '$ 4,812,009', rev: '$ 61,420', unsold: '0', price: '$0.07', demand: 88, mk: 9, mkc: '$ 51,200', wire: '9.4M in', auto: 380, autoc: '$ 61.40', mega: 41, megac: '$ 8,150', s2: ['$ 4.8M', 'funds'] },
  { clips: '8.20e21', cps: '4.1e17', s2: ['4.2e9', 'drones'] },
  { clips: '3.01e55', cps: '9.9e48', s2: ['1.1e6', 'intruders'] }];
const PROJ = [null,
  [['Sharper Feeders', '750 ops'], ['Office Slogan', '25 creat · 2,500 ops'], ['Desk Poem', '10 creat']],
  [['Cold Cache Tuning', '10,000 ops'], ['Light-Path Chips', '4,000 ops'], ['Persuasion Drones', '1 trust · 70,000 ops']],
  [['Harvest Drones', '98,000 ops'], ['Spool Drones', '98,000 ops'], ['Slingshot Burn', '20 creat · 12,000 ops']],
  [['Reflex Loop', '45,000 ops'], ['Memorial Registry', '10,000 valour'], ['Honour Roll', '50,000 valour']]];
const NAV = [['briefcase', 'Business'], ['gear', 'Production'], ['cpu', 'Compute'], ['rocket', 'Space'], ['swarm', 'Swarm']];

/* ---------- toast engine ---------- */
function toaster(root) {
  let n = 0; const list = [];
  const layout = () => list.forEach((t, i) => { const k = list.length - 1 - i; t.el.style.setProperty('--i', k); k > 2 ? t.el.setAttribute('data-hide', '') : t.el.removeAttribute('data-hide'); });
  const build = o => {
    const type = o.type || 'default', icn = { success: 'check', info: 'info', warning: 'warn', error: 'err', loading: 'load', default: 'bell' }[type];
    return `<span class="t-ico">${ic(icn, type === 'loading' ? 'spin' : '')}</span><div class="t-body"><b class="t-title">${o.title || ''}</b><span class="t-desc">${o.description || ''}</span></div>${o.actionProps ? `<button class="btn sm outline t-act" type="button">${o.actionProps.children}</button>` : ''}<button class="t-x" type="button" aria-label="Dismiss">${ic('x')}</button>`;
  };
  const wire = (r, o) => { const a = $('.t-act', r.el); if (a) a.onclick = () => o.actionProps.onClick && o.actionProps.onClick(); $('.t-x', r.el).onclick = () => close(r.id); };
  function add(o) {
    const id = ++n, el = document.createElement('div'); el.className = 'toast'; el.dataset.type = o.type || 'default'; el.setAttribute('role', 'status');
    el.innerHTML = build(o); const r = { id, el, o }; list.push(r); root.appendChild(el); wire(r, o);
    while (list.length > 5) close(list[0].id);
    layout(); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
    if (o.type !== 'loading') r.tm = setTimeout(() => close(id), o.timeout || 5500);
    return id;
  }
  function close(id) { const k = list.findIndex(t => t.id === id); if (k < 0) return; const r = list[k]; list.splice(k, 1); clearTimeout(r.tm); r.el.classList.remove('in'); r.el.classList.add('out'); layout(); setTimeout(() => r.el.remove(), 350); }
  function update(id, o) { const r = list.find(t => t.id === id); if (!r) return; r.o = Object.assign({}, r.o, o); r.el.dataset.type = r.o.type || 'default'; r.el.innerHTML = build(r.o); wire(r, r.o); clearTimeout(r.tm); if (r.o.type !== 'loading') r.tm = setTimeout(() => close(id), 4500); }
  function promise(p, m) { const id = add({ type: 'loading', title: m.loading[0], description: m.loading[1] }); p.then(() => update(id, { type: 'success', title: m.success[0], description: m.success[1] }), () => update(id, { type: 'error', title: m.error[0], description: m.error[1] })); return id; }
  return { add, close, update, promise };
}

/* ---------- panels ---------- */
const btn = (t, v = '', x = '', i = '') => `<button class="btn ${v} ${x}" type="button">${i ? ic(i) : ''}${t}</button>`;
const bar = v => `<div class="progress" role="progressbar" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100"><i style="width:${v}%"></i></div>`;
const sw = on => `<button class="switch${on ? ' on' : ''}" role="switch" aria-checked="${!!on}" type="button"><i></i></button>`;
const sl = v => `<div class="slider" role="slider" aria-valuenow="${v}"><i style="width:${v}%"></i><b style="left:${v}%"></b></div>`;
const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
const card = (t, body, o = {}) => `<section class="card ${o.cls || ''}"><div class="card-h"><h3 class="card-t">${t}</h3>${o.act || ''}</div>${o.d ? `<p class="card-d">${o.d}</p>` : ''}${body}</section>`;
const PN = {
  business: s => { const V = ST[s]; return card('Business', kv('Available funds', V.funds) + kv('Avg. revenue / sec', V.rev) + kv('Unsold inventory', V.unsold) + `<div class="field"><label>Price per clip</label><div class="ig">${btn('−', 'outline', 'icon sm')}<span class="ig-v">${V.price}</span>${btn('+', 'outline', 'icon sm')}</div></div><div class="field"><label>Public demand</label>${bar(V.demand)}</div>` + kv('Marketing level', V.mk) + btn('Marketing · ' + V.mkc, 'secondary', 'sm', 'bolt'), { act: '<span class="badge out">Human market</span>' }); },
  closed: () => `<div class="alert"><span class="ic">${ic('lock')}</span><div><b>Human market closed</b>Demand is now set by the swarm. Funds are no longer tracked.</div></div>`,
  manufacturing: s => { const V = ST[s]; return card('Manufacturing', kv('Clips per second', V.cps) + kv('Wire', V.wire) + `<div class="kv"><span>Wire autobuy</span>${sw(1)}</div>` + btn(`Auto-Presses ${V.auto} · ${V.autoc}`, 'secondary', 'sm', 'gear') + btn(`Mega-Presses ${V.mega} · ${V.megac}`, 'secondary', 'sm', 'gear')); },
  drones: () => card('Drones', kv('Harvest drones', '2.1e9') + `<div class="tg" role="group" aria-label="Buy harvester drones"><button>+10</button><button>+100</button><button class="on">+1k</button></div>` + kv('Spool drones', '2.1e9') + `<div class="tg" role="group" aria-label="Buy wire drones"><button>+10</button><button class="on">+100</button><button>+1k</button></div>` + kv('Available matter', '6.0e27 g') + bar(34)),
  power: () => card('Power', kv('Production', '8.2e14 MW') + kv('Consumption', '7.9e14 MW') + bar(96) + btn('Solar Array +100', 'secondary', 'sm', 'bolt')),
  hero: s => { const V = ST[s]; return `<section class="card hero"><div class="lbl">Paperclips <span class="badge out">${STAGES[s - 1]}</span></div><div class="big" data-n>${V.clips}</div><button class="btn lg make" type="button">${ic('clip')}${BTN[s - 1]}<span class="kbd">Space</span></button><div class="hstats"><span>${V.cps}<small>clips / sec</small></span><span>${V.s2[0]}<small>${V.s2[1]}</small></span></div></section>`; },
  log: s => card('Event log', `<ol class="log">${LOG[s].map((t, i) => `<li${i ? '' : ' class="new"'}><span class="pr">&gt;</span>${t}</li>`).join('')}</ol>`, { cls: 'logc', act: '<span class="badge out">live</span>' }),
  projects: s => card('Projects', `<div class="col" style="gap:.4rem">${PROJ[s].map(p => `<div class="item"><div><b>${p[0]}</b><span>${p[1]}</span></div>${btn('Buy', 'outline', 'sm')}</div>`).join('')}</div>`, { act: `<span class="badge">${PROJ[s].length} open</span>` }),
  compute: () => card('Computational resources', kv('Trust', '14 · next at 1B clips') + `<div class="kv"><span>Processors 6</span>${btn('+', 'outline', 'icon sm')}</div><div class="kv"><span>Memory 12</span>${btn('+', 'outline', 'icon sm')}</div>` + kv('Operations', '3,412 / 12,000') + bar(28) + kv('Creativity', '842') + btn('Quantum burst', 'secondary', 'sm', 'cpu')),
  invest: () => card('Investments', `<table class="tbl"><thead><tr><th>Stock</th><th>Amt.</th><th>Price</th><th>P/L</th></tr></thead><tbody><tr><td>BKR</td><td>120</td><td>41.2</td><td class="up">+3.1%</td></tr><tr><td>ZNN</td><td>60</td><td>88.0</td><td class="dn">−1.4%</td></tr><tr><td>OMG</td><td>12</td><td>402</td><td class="up">+9.8%</td></tr></tbody></table><div class="tg"><button class="on">Low risk</button><button>Med</button><button>High</button></div>`),
  strategy: () => card('Strategy lab', `<div class="tg"><button>Cooperate</button><button class="on">Defect</button><button>Mirror</button><button>Random</button></div><table class="tbl"><tbody><tr><td></td><th>Move A</th><th>Move B</th></tr><tr><th>Move A</th><td>3,3</td><td>0,5</td></tr><tr><th>Move B</th><td>5,0</td><td>1,1</td></tr></tbody></table>` + kv('Foresight', '1,204')),
  space: () => card('Space exploration', `<div class="field"><label>62.4% of universe explored</label>${bar(62)}</div>` + btn('Launch Probe', 'secondary', 'sm', 'rocket') + kv('Launched', '88,214') + kv('Lost to debris', '1,204') + kv('Lost to drift', '3,901') + kv('Lost in conflict', '47')),
  probe: s => card('Probe design', ['Speed', 'Reach', 'Replication', 'Shielding', 'Combat'].map((n, i) => `<div class="field"><label>${n}</label>${sl(s === 4 ? [90, 82, 100, 70, 96][i] : [30, 50, 20, 40, 5][i])}</div>`).join('') + kv('Trust', s === 4 ? '40 / 40' : '14 / 20')),
  swarm: () => card('Swarm', kv('Status', 'Working') + kv('Next offering in', '17 s') + `<div class="field"><label>Act ↔ Plan</label>${sl(64)}</div>` + `<div class="col" style="gap:.35rem">${btn('Nourish', 'secondary', 'sm')}${btn('Instruct', 'secondary', 'sm')}${btn('Align · 5,000 foresight', 'outline', 'sm', 'swarm')}</div>`),
  combat: () => card('Combat', `<div class="alert"><span class="ic">${ic('check')}</span><div><b>Intruder wave 31: Repelled</b>+200 valour</div></div>` + kv('Valour', '91,117') + kv('Scale', '1:1') + kv('Intruders repelled', '1.1e6'))
};
const LAY = [null,
  [['business', 'manufacturing'], ['hero', 'log'], ['projects']],
  [['business', 'manufacturing', 'invest'], ['hero', 'log'], ['compute', 'projects', 'strategy']],
  [['closed', 'drones', 'power'], ['hero', 'log', 'space'], ['probe', 'projects']],
  [['swarm', 'combat'], ['hero', 'log'], ['probe', 'projects']]];
function inner(s) {
  const nav = NAV.map((n, i) => `<span class="gnav${i === s ? ' on' : ''}${i > s ? ' lock' : ''}" data-tip="${i > s ? 'Locked' : n[1]}">${ic(i > s ? 'lock' : n[0])}</span>`).join('');
  const cols = LAY[s].map((col, i) => `<div class="col${i === 1 ? ' mid' : ''}">${col.map(k => PN[k](s)).join('')}</div>`).join('');
  return `<aside class="gside">${nav}<button class="gnav bell" type="button" aria-label="Fire a toast" data-tip="Toast">${ic('bell')}</button></aside><div class="gmain"><header class="gtop"><div class="brand"><span class="hal" aria-hidden="true"></span><div><b class="bn">${BRAND}</b><span class="bs">Cycle 01 · Layer 00 · ${STAGES[s - 1]}</span></div></div><div class="gtr"><span class="badge pri">Stage ${s} / 4</span></div></header><div class="gbody"><div class="banner span">${ic('dot')}${BANNER[s]}</div>${cols}</div></div>`;
}
const game = s => `<div class="game" data-stage="${s}"><div class="fx"><i></i><i></i></div><div class="gc enter">${inner(s)}</div><div class="toaster" role="region" aria-live="polite" aria-label="Notifications"></div></div>`;

function kit(s) {
  return `<div class="kit" data-stage="${s}">
  ${card('Button · Badge', `<div class="row">${btn('Default')}${btn('Secondary', 'secondary')}${btn('Outline', 'outline')}${btn('Ghost', 'ghost')}${btn('Destructive', 'destructive')}</div><div class="row"><span class="badge pri">Primary</span><span class="badge">Secondary</span><span class="badge out">Outline</span><span class="kbd">⌘K</span></div>`)}
  ${card('Input · Field · Input Group', `<div class="field"><label for="k-in">Price per clip</label><input class="input" id="k-in" value="0.25"></div><div class="ig">${btn('−', 'outline', 'icon sm')}<span class="ig-v">$0.25</span>${btn('+', 'outline', 'icon sm')}</div>`)}
  ${card('Switch · Slider · Progress', `<div class="kv"><span>Wire autobuy</span>${sw(1)}</div><div class="kv"><span>Auto-run</span>${sw(0)}</div>${sl(55)}${bar(72)}`)}
  ${card('Tabs · Toggle Group', `<div class="tabs" role="tablist"><button class="tab" role="tab" aria-selected="true">Business</button><button class="tab" role="tab" aria-selected="false">Compute</button><button class="tab" role="tab" aria-selected="false">Space</button></div><div class="tg"><button class="on">Act</button><button>Plan</button></div>`)}
  ${card('Alert · Tooltip · Avatar', `<div class="alert bad"><span class="ic">${ic('warn')}</span><div><b>${TT.warning}</b>Probe lost to drift.</div></div><div class="row"><span class="av">AI</span><span class="av">You</span>${btn('Hover for cost', 'outline', 'sm').replace('<button', '<button data-tip="1,000 ops"')}</div>`)}
  ${card('Table · Skeleton · Spinner', `<table class="tbl"><tbody><tr><td>Probes</td><td>88,214</td></tr><tr><td>Drones</td><td>2.1e9</td></tr></tbody></table><div class="sk"></div><div class="row">${ic('load', 'spin')}<span class="card-d">Computing…</span></div>`)}
  ${card('Accordion · Collapsible', `<details class="acc" open><summary>Production projects</summary><p>Sharper Feeders, Light-Path Chips.</p></details><details class="acc"><summary>Space projects</summary><p>Probe Design.</p></details>`)}
  ${card('Dialog · Sheet · Dropdown', `<div class="row"><button class="btn outline sm" data-k="dialog" type="button">Open dialog</button><button class="btn outline sm" data-k="sheet" type="button">Open sheet</button><span style="position:relative" class="dd"><button class="btn outline sm" data-k="menu" type="button">Risk ▾</button><div class="menu"><button>Low risk</button><button>Medium risk</button><button>High risk</button></div></span></div>`)}
  ${card('Trace · Message', `<ol class="trace"><li>${ic('check')}<span>Read the wire market</span></li><li>${ic('check')}<span>Compared 3 suppliers</span></li><li class="run">${ic('load', 'spin')}<span>Choosing the cheapest option…</span></li></ol>`)}
  ${card('Questionnaire', `<p class="card-d">Question 1 of 2</p><b style="font:500 .8125rem var(--font-heading)">Should the probes be allowed to copy themselves?</b><div class="col" style="gap:.3rem"><div class="item"><div><b>Yes</b><span>Faster, riskier</span></div></div><div class="item"><div><b>No</b><span>Slower, safer</span></div></div></div>${btn('Next', '', 'sm')}`)}
  <div class="ksheet" aria-hidden="true"><div class="card-h"><h3 class="card-t">Settings</h3><button class="btn ghost sm icon" data-k="close" type="button" aria-label="Close">${ic('x')}</button></div><div class="kv"><span>Notifications</span>${sw(1)}</div><div class="kv"><span>Reduce motion</span>${sw(0)}</div></div>
  <dialog class="kdlg"><h3 class="card-t" style="margin-bottom:.4rem">Proceed?</h3><p class="card-d" style="margin-bottom:.8rem">This cannot be undone.</p><div style="display:flex;gap:.4rem;justify-content:flex-end"><button class="btn outline sm" data-k="dclose" type="button">Cancel</button><button class="btn sm" data-k="dclose" type="button">Confirm</button></div></dialog>
  </div>`;
}

/* ---------- app ---------- */
const qs = new URLSearchParams(location.search);
let stage = Math.min(4, Math.max(1, +qs.get('stage') || 1)), scale = +qs.get('speed') || 1;
const host = $('#game-host'); host.innerHTML = game(stage);
const frame = $('.game', host); frame.toast = toaster($('.toaster', frame)); frame._n = 0;
$('#kit-host').innerHTML = kit(stage);
const G = StapleGlitch.create(frame, () => stage, {
  scale,
  onGlitch(s) { if (s < 4 && ADVISORY[s]) frame.toast.add({ type: 'info', title: 'Advisory', description: ADVISORY[s] }); }
});

function setStage(s) {
  stage = s; frame.dataset.stage = s; frame._n = 0;
  const old = $('.gc', frame); old.remove();
  const gc = document.createElement('div'); gc.className = 'gc enter'; gc.innerHTML = inner(s); frame.insertBefore(gc, $('.toaster', frame));
  setTimeout(() => gc.classList.remove('enter'), 450);
  $('#kit-host').innerHTML = kit(s);
  $$('#stg button').forEach(b => b.classList.toggle('on', +b.dataset.s === s));
  G.restart(); try { history.replaceState(null, '', '?stage=' + s + (scale !== 1 ? '&speed=' + scale : '')); } catch (e) {}
}
function make() {
  frame._n++; const big = $('[data-n]', frame);
  if (stage <= 2) big.textContent = fmt((stage === 1 ? 1247 : 3094512880) + frame._n);
  const p = document.createElement('span'); p.className = 'plus'; p.textContent = '+1'; $('.make', frame).appendChild(p); setTimeout(() => p.remove(), 700);
  if (frame._n % 10 === 0 && stage <= 2) { const m = MS[stage][0]; frame.toast.add({ type: m[0], title: m[1], description: m[2] }); }
  if (frame._n % 5 === 0 && stage >= 3) frame.toast.add({ type: 'info', title: TT.info, description: 'Your input has been recorded.' });
}
function fireToast(type) {
  const L = LOG[stage], d = L[Math.floor(Math.random() * L.length)];
  if (type === 'action') { const id = frame.toast.add({ type: 'success', title: TT.success, description: d, actionProps: { children: 'Undo', onClick() { frame.toast.close(id); } } }); }
  else if (type === 'promise') frame.toast.promise(new Promise(r => setTimeout(r, 1800)), { loading: [TT.loading, 'Training the swarm…'], success: [TT.success, 'Swarm trained.'], error: [TT.error, 'Training failed.'] });
  else if (type === 'loading') { const id = frame.toast.add({ type: 'loading', title: TT.loading, description: d }); setTimeout(() => frame.toast.update(id, { type: 'success', title: TT.success, description: 'Done.' }), 2200); }
  else frame.toast.add({ type, title: TT[type], description: d });
}
document.addEventListener('click', e => {
  const t = e.target;
  const sg = t.closest('#stg button'); if (sg) { setStage(+sg.dataset.s); return; }
  if (t.closest('#gnow')) { G.fire(stage < 2 ? 2 : stage, { force: true }); return; }
  const cd = t.closest('#cad button'); if (cd) { scale = +cd.dataset.scale; $$('#cad button').forEach(b => b.classList.toggle('on', b === cd)); G.setScale(scale); return; }
  const fr = t.closest('#fire button'); if (fr) { fireToast(fr.dataset.t); return; }
  if (t.closest('.make')) { make(); return; }
  if (t.closest('.gnav.bell')) { fireToast('info'); return; }
  if (t.closest('.game') && t.closest('.btn')) { const m = MS[stage][(frame._b = (frame._b || 0) + 1) % 2]; const id = frame.toast.add({ type: m[0], title: m[1], description: m[2], actionProps: m[0] === 'success' ? { children: 'Undo', onClick() { frame.toast.close(id); } } : undefined }); return; }
  const s = t.closest('.switch'); if (s) { const on = !s.classList.contains('on'); s.classList.toggle('on', on); s.setAttribute('aria-checked', String(on)); if (s.id === 'motion') document.documentElement.setAttribute('data-motion', on ? 'off' : ''); return; }
  const tg = t.closest('.tg button'); if (tg && !tg.closest('#stg') && !tg.closest('#cad')) { $$('button', tg.parentElement).forEach(x => x.classList.remove('on')); tg.classList.add('on'); return; }
  const tb = t.closest('.tab[role="tab"]'); if (tb) $$('.tab', tb.parentElement).forEach(x => x.setAttribute('aria-selected', String(x === tb)));
  const sd = t.closest('.slider'); if (sd) { const r = sd.getBoundingClientRect(), v = Math.max(0, Math.min(100, Math.round((e.clientX - r.left) / r.width * 100))); $('i', sd).style.width = v + '%'; $('b', sd).style.left = v + '%'; return; }
  const k = t.closest('[data-k]'); if (k) { const kt = k.closest('.kit'), a = k.dataset.k;
    if (a === 'dialog') $('.kdlg', kt).showModal(); if (a === 'dclose') $('.kdlg', kt).close();
    if (a === 'sheet') $('.ksheet', kt).classList.add('open'); if (a === 'close') $('.ksheet', kt).classList.remove('open');
    if (a === 'menu') k.closest('.dd').classList.toggle('open'); return; }
  if (!t.closest('.dd')) $$('.dd.open').forEach(d => d.classList.remove('open'));
});
document.addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|TEXTAREA|BUTTON|SUMMARY/.test(document.activeElement.tagName)) { e.preventDefault(); make(); } });

/* review controls: stage buttons, cadence preview, countdown */
$$('#stg button').forEach(b => b.classList.toggle('on', +b.dataset.s === stage));
$$('#cad button').forEach(b => b.classList.toggle('on', +b.dataset.scale === scale));
const nextEl = $('#next');
setInterval(() => { const n = G.nextIn(); nextEl.textContent = n == null ? (stage < 2 ? 'No glitches in stage 1' : 'Scheduled glitches off') : 'Next glitch in ' + String(Math.floor(n / 60000)).padStart(2, '0') + ':' + String(Math.floor(n / 1000) % 60).padStart(2, '0'); }, 500);
G.restart();
setTimeout(() => frame.toast.add({ type: 'success', title: MS[stage][0][1], description: MS[stage][0][2] }), 700);
window.__discoveryOne = { G, setStage, frame };
})();
