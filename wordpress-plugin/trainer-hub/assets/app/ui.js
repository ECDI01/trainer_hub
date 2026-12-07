/* Trainer Hub front-end app: screens for admin, trainer, client and solo user. */
{
const TH = window.TH, { esc, fmtDate, ago, money, round, today } = TH;
const cfg = window.TH_CONFIG;
let api;
const root = document.getElementById('app');
const st = { view: '', me: null, p: {}, charts: {}, edit: null, log: null, tab: {} };

/* ---------- small helpers ---------- */
const COLORS = ['#ff5a1f', '#0a8f8f', '#6d4cdb', '#d23f78', '#2d7be0', '#c28a00', '#2f9e44'];
const av = (u, s = 34) => u.photo ? `<img class="av" src="${esc(u.photo)}" alt="" style="width:${s}px;height:${s}px;object-fit:cover">` : `<span class="av" style="width:${s}px;height:${s}px;background:${COLORS[(u.id || 0) % COLORS.length]}">${esc((u.name || '?').replace(/[^A-Za-z ]/g, '').split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase() || '?')}</span>`;
TH.PROFILE_LINK_VIEWS = ['feed', 'buddies', 'challenges', 'challenge', 'gym', 'trainerpage', 'users'];
const person = (u, sub) => `<div class="person">${av(u)}<div><b${u.id && TH.PROFILE_LINK_VIEWS.includes(st.view) && TH.VIEWS.user ? ` data-go="user" data-id="${u.id}" class="plink"` : ''}>${esc(u.name)}</b><span>${esc(sub ?? u.email ?? '')}</span></div></div>`;
const stat = (num, lbl, sub = '', hot = false) => `<div class="stat${hot ? ' hot' : ''}"><span class="num">${esc(num)}</span><span class="lbl">${esc(lbl)}</span>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>`;
const kg = v => v == null ? '—' : `${round(v, 1)} kg`;
const signed = v => v == null ? '—' : `${v > 0 ? '+' : ''}${round(v, 2)} kg`;
const roleLabel = r => ({ admin: 'Admin', trainer: 'Trainer', client: 'Client', solo: 'Solo user' }[r] || r);
const statusPill = s => `<span class="pill ${s === 'active' ? 'ok' : s === 'pending' ? 'warn' : 'bad'}">${esc(s[0].toUpperCase() + s.slice(1))}</span>`;
const seg = (name, opts, cur) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-seg="${name}" data-v="${v}" class="${v === cur ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
let toastT;
const toast = msg => { document.querySelector('.toast')?.remove(); const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3200); };
const dialog = (title, text, ok = 'Confirm', danger = false, input = null) => new Promise(res => {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><p>${esc(text)}</p>${input ? `<textarea id="dlg-in" placeholder="${esc(input)}"></textarea>` : ''}<div class="row end" style="margin-top:14px"><button class="btn" data-x="0">Cancel</button><button class="btn ${danger ? 'd' : 'p'}" data-x="1">${esc(ok)}</button></div></div>`;
  m.addEventListener('click', e => { const x = e.target.dataset.x; if (x === undefined && e.target !== m) return; const v = input ? m.querySelector('#dlg-in').value.trim() : true; m.remove(); res(x === '1' ? v : false); });
  document.body.appendChild(m); m.querySelector(input ? '#dlg-in' : '[data-x="1"]').focus();
});
const ICON = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.3 0 4 1.5 4.5 4"/>',
  toggle: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="3"/>', book: '<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-4a3 3 0 0 0-3 3"/><path d="M20 4v14h-6"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19"/>', dumbbell: '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M7 15l4-5 3 3 5-6"/>', scale: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8.5 10a4 4 0 0 1 7 0"/><path d="M12 10l1.5-2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6.5 8-6.5s7 2 8 6.5"/>', play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

/* ---------- charts (drawn at real pixel size) ---------- */
function drawChart(el) {
  const c = st.charts[el.dataset.c]; if (!c) return;
  const svg = el.querySelector('svg'), W = el.clientWidth, H = el.clientHeight, narrow = W < 520;
  const pts = c.lines.flatMap(l => l.points);
  if (!pts.length) { svg.innerHTML = ''; el.insertAdjacentHTML('beforeend', '<div class="empty" style="position:absolute;inset:0;display:grid;place-items:center">No data in this range yet.</div>'); return; }
  const xs = pts.map(p => TH.parseDay(p.x).getTime()), ys = pts.map(p => p.y).concat(c.goal != null ? [c.goal] : []);
  let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys); const sp = y1 - y0 || 2; y0 -= sp * 0.1; y1 += sp * 0.1;
  const L = narrow ? 34 : 46, R = 14, T = 14, B = 26;
  const sx = t => L + (t - x0) / (x1 - x0) * (W - L - R), sy = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = y0 + (y1 - y0) * i / 4, y = sy(v); g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".1"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".55">${round(v, v > 100 ? 0 : 1)}</text>`; }
  const ticks = narrow ? 3 : 5;
  for (let i = 0; i < ticks; i++) { const t = x0 + (x1 - x0) * i / (ticks - 1); g += `<text x="${sx(t)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle'}" font-size="11" fill="currentColor" fill-opacity=".55">${new Date(t).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}</text>`; }
  if (c.goal != null) { const y = sy(c.goal); g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#c4252b" stroke-dasharray="6 4" stroke-width="1.5"/><text x="${W - R}" y="${y - 6}" text-anchor="end" font-size="11.5" font-weight="600" fill="#c4252b">Goal ${round(c.goal, 1)} kg</text>`; }
  for (const l of c.lines) {
    const d = l.points.map(p => `${sx(TH.parseDay(p.x).getTime())},${sy(p.y)}`).join(' ');
    if (l.area) g += `<polygon points="${L},${H - B} ${d} ${sx(TH.parseDay(l.points[l.points.length - 1].x).getTime())},${H - B}" fill="${l.color}" fill-opacity=".1"/>`;
    g += `<polyline points="${d}" fill="none" stroke="${l.color}" stroke-width="${l.thin ? 1.5 : 2.6}" ${l.dash ? 'stroke-dasharray="3 4"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    if (l.dots) g += l.points.map(p => `<circle cx="${sx(TH.parseDay(p.x).getTime())}" cy="${sy(p.y)}" r="${narrow ? 2.5 : 3.3}" fill="${l.color}"><title>${fmtDate(p.x)}: ${p.y}${esc(c.unit || '')}</title></circle>`).join('');
  }
  svg.innerHTML = g;
}
const chartRO = new ResizeObserver(es => es.forEach(e => drawChart(e.target)));
const fig = (id, data, h = 260) => { st.charts[id] = data; return `<div class="fig" data-c="${id}" style="height:${h}px"><svg role="img" aria-label="${esc(data.label || 'Chart')}"></svg></div>${data.lines.length > 1 ? `<div class="legend">${data.lines.map(l => `<span><i style="background:${l.color}"></i>${esc(l.name)}</span>`).join('')}</div>` : ''}`; };

/* ---------- navigation ---------- */
const NAV = TH.NAV = {
  admin: [['overview', 'Overview', 'home'], ['moderation', 'Moderation', 'shield'], ['users', 'People', 'users'], ['modules', 'Modules', 'toggle'], ['library', 'Exercise library', 'book'], ['billing', 'Billing', 'card']],
  trainer: [['clients', 'Clients', 'users'], ['workouts', 'Workouts', 'dumbbell'], ['library', 'Exercise library', 'book'], ['tbilling', 'Billing', 'card'], ['profile', 'Profile', 'user']],
  client: [['today', 'Today', 'play'], ['progress', 'Progress', 'chart'], ['weight', 'Weight', 'scale'], ['profile', 'Profile', 'user']],
  solo: [['today', 'Today', 'play'], ['workouts', 'My workouts', 'dumbbell'], ['progress', 'Progress', 'chart'], ['weight', 'Weight', 'scale'], ['profile', 'Profile', 'user']],
};
TH.NAV_MOD = { weight: 'weight_loss', tbilling: 'payments' };
const navFor = me => (NAV[me.role] || []).filter(([k]) => { const m = TH.NAV_MOD[k]; return !m || (Array.isArray(m) ? m.some(x => me.modules[x]) : me.modules[m]); });

TH.VIEWS = {}; TH.ACTIONS = {}; TH.FORMS = {}; TH.CHANGES = {}; TH.SUBVIEWS = { client: 'clients', edit: 'workouts', log: 'today' };
async function go(view, p = {}) { st.view = view; st.p = p; window.scrollTo(0, 0); await render(); }

async function render() {
  st.me = await api.me();
  const nav = navFor(st.me);
  if (!st.view || (!nav.some(n => n[0] === st.view) && !(st.view in TH.SUBVIEWS))) st.view = nav[0][0];
  let pending = 0;
  if (st.me.role === 'admin') { const o = await api.adminOverview(); pending = Object.values(o.pending).reduce((a, b) => a + b, 0); }
  const navHtml = cls => nav.map(([k, l, i]) => `<button class="nav${st.view === k || TH.SUBVIEWS[st.view] === k ? ' on' : ''}" data-go="${k}">${icon(i)}<span>${esc(l)}</span>${k === 'moderation' && pending ? `<span class="cnt">${pending}</span>` : ''}</button>`).join('');
  let switcher = '';
  if (api.demo) {
    const us = await api.demoUsers();
    const grp = r => us.filter(u => u.role === r).map(u => `<option value="${u.id}" ${u.id === st.me.id ? 'selected' : ''}>${esc(u.name)}${u.status === 'suspended' ? ' (suspended)' : ''}</option>`).join('');
    switcher = `<label class="who">Viewing as <select id="switch"><optgroup label="Admin">${grp('admin')}</optgroup><optgroup label="Trainers">${grp('trainer')}</optgroup><optgroup label="Clients">${grp('client')}</optgroup><optgroup label="Solo users">${grp('solo')}</optgroup></select></label><span class="sp"></span><span class="demo">Demo data</span><button class="btn s ghost" data-act="reset">Reset demo</button>`;
  } else switcher = `<span class="sp"></span><span class="who">${esc(st.me.name)} · ${roleLabel(st.me.role)}</span><a class="btn s ghost" href="${esc(cfg.logout)}">Log out</a>`;
  if (st.me.status === 'pending') { root.innerHTML = `<div class="main"><header class="top">${switcher}</header><main class="content"><div class="card"><h2>Thanks for applying</h2><p class="mut">An admin is reviewing your trainer account. You can start adding clients as soon as it's approved.</p></div></main></div>`; return; }
  if (st.me.status === 'suspended') { root.innerHTML = `<div class="main"><header class="top">${switcher}</header><main class="content"><div class="card"><h2>Account suspended</h2><p class="mut">An admin has suspended this account, so the app is locked.</p>${api.demo ? '<p>Use the “Viewing as” menu to switch account, or reactivate it from the admin People page.</p>' : ''}</div></main></div>`; return; }
  if (TH.topChip) { try { switcher = (await TH.topChip(st.me)) + switcher; } catch (e) {} }
  let body;
  try { body = await (VIEWS[st.view] || VIEWS.overview)(); }
  catch (e) { body = `<div class="card"><h2>Not available</h2><p class="mut">${esc(e.message)}</p></div>`; }
  root.innerHTML = `<div class="shell"><aside class="side"><div class="brand"><i>T</i>Trainer Hub</div>${navHtml()}<div class="sidefoot">${esc(roleLabel(st.me.role))} area${api.demo ? '<br>Changes stay in this browser.' : ''}</div></aside>
    <div class="main"><header class="top">${switcher}</header><main class="content">${body}</main></div></div><nav class="bottomnav">${navHtml()}</nav>`;
  root.querySelectorAll('.fig').forEach(el => { drawChart(el); chartRO.observe(el); });
}

/* =================== ADMIN =================== */
const VIEWS = TH.VIEWS;
VIEWS.overview = async () => {
  const o = await api.adminOverview();
  const p = o.pending, total = Object.values(p).reduce((a, b) => a + b, 0);
  return `<div class="head"><div><h1>Overview</h1><p>Everything that needs you, then how the platform is doing.</p></div></div>
  ${total ? `<div class="hero-w"><div><h2>${total} item${total > 1 ? 's' : ''} waiting for review</h2><p>${p.trainers} trainer application${p.trainers === 1 ? '' : 's'} · ${p.exercises} exercise submission${p.exercises === 1 ? '' : 's'}${p.recipes ? ` · ${p.recipes} recipe${p.recipes === 1 ? '' : 's'}` : ''} · ${p.reports} open report${p.reports === 1 ? '' : 's'}</p></div><button class="btn p" data-go="moderation">Review now</button></div>` : `<div class="card"><b>All clear.</b> <span class="mut">Nothing waiting for review.</span></div>`}
  <div class="stats">${stat(money(o.trainer_mrr), 'Trainer billing / month', 'Stripe, per active client', true)}${stat(money(o.solo_arr), 'Solo subscriptions / year', 'App store in-app purchase')}${stat(o.trainers, 'Active trainers')}${stat(o.clients, 'Clients')}${stat(o.solo, 'Solo users')}${stat(o.sessions_30d, 'Workouts logged', 'Last 30 days')}</div>
  <div class="g2"><div class="card"><div class="ch"><h3>Newest accounts</h3><button class="btn s" data-go="users">All people</button></div><ul class="list">${o.recent.map(u => `<li>${person(u, roleLabel(u.role) + ' · joined ' + fmtDate(u.created))}${statusPill(u.status)}</li>`).join('')}</ul></div>
  <div class="card"><div class="ch"><h3>Modules</h3><button class="btn s" data-go="modules">Manage</button></div><p class="num" style="font-size:44px;margin:4px 0">${o.modules_on} <span class="mut" style="font-size:22px">of ${TH.MODULES.length} on</span></p><p class="mut sm">Core modules are always on. Turn the rest on or off for everyone; trainers can hide modules for their own clients.</p></div></div>`;
};

VIEWS.moderation = async () => {
  const m = await api.moderation(), tab = st.tab.mod || 'trainers';
  const open = m.reports.filter(r => r.status === 'open');
  const tabs = [['trainers', 'Trainer applications', m.trainers.length], ['exercises', 'Exercise submissions', m.exercises.length], ...(TH.MOD_TABS || []).map(x => [x.key, x.label, x.count(m)]), ['reports', 'Reports', open.length]];
  let list = '';
  if (tab === 'trainers') list = m.trainers.length ? m.trainers.map(u => `<div class="qitem"><div class="body">${person(u, u.email + ' · applied ' + ago(u.created).toLowerCase())}<p>${esc(u.bio)}</p></div><div class="row"><button class="btn d s" data-mod="trainer" data-id="${u.id}" data-a="reject">Decline</button><button class="btn g s" data-mod="trainer" data-id="${u.id}" data-a="approve">Approve trainer</button></div></div>`).join('') : '<div class="empty">No trainer applications waiting.</div>';
  if (tab === 'exercises') list = m.exercises.length ? m.exercises.map(e => `<div class="qitem"><div class="body"><h3>${esc(e.name)}</h3><p class="mut sm">${esc(e.muscle)} · ${esc(e.equipment)} · submitted by ${esc(e.author_name)}</p><p>${esc(e.instructions)}</p>${e.video ? `<p class="sm">Video: <a href="${esc(e.video)}" target="_blank" rel="noopener">${esc(e.video)}</a></p>` : ''}</div><div class="row"><button class="btn d s" data-mod="exercise" data-id="${e.id}" data-a="reject">Reject</button><button class="btn g s" data-mod="exercise" data-id="${e.id}" data-a="approve">Add to library</button></div></div>`).join('') : '<div class="empty">No exercise submissions waiting.</div>';
  const extra = (TH.MOD_TABS || []).find(x => x.key === tab); if (extra) list = extra.render(m);
  if (tab === 'reports') list = m.reports.length ? m.reports.sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1)).map(r => `<div class="qitem"><div class="body"><div class="row"><span class="pill hot">${esc(r.type[0].toUpperCase() + r.type.slice(1))}</span><b>${esc(r.target_name)}</b>${r.status !== 'open' ? `<span class="pill">${r.status === 'dismissed' ? 'Dismissed' : 'Action taken'}</span>` : ''}</div><p>“${esc(r.reason)}”</p><p class="mut sm">Reported by ${esc(r.reporter_name)} · ${esc(ago(r.created))}</p></div>${r.status === 'open' ? `<div class="row"><button class="btn s" data-mod="report" data-id="${r.id}" data-a="dismiss">Dismiss</button>${r.type === 'exercise' ? `<button class="btn d s" data-mod="report" data-id="${r.id}" data-a="remove">Remove exercise</button>` : ''}${r.type === 'user' ? `<button class="btn d s" data-mod="report" data-id="${r.id}" data-a="suspend">Suspend user</button>` : ''}</div>` : ''}</div>`).join('') : '<div class="empty">No reports.</div>';
  return `<div class="head"><div><h1>Moderation</h1><p>Approve new trainers and exercises before members see them, and deal with reports.</p></div></div>
  <div class="tabs">${tabs.map(([k, l, n]) => `<button class="tab${tab === k ? ' on' : ''}" data-tab="mod" data-v="${k}">${esc(l)}${n ? `<span class="cnt">${n}</span>` : ''}</button>`).join('')}</div>${list}`;
};

VIEWS.users = async () => {
  const [us, links] = await Promise.all([api.users(), api.links()]);
  const f = st.tab.uf || 'all', q = (st.tab.uq || '').toLowerCase();
  const rows = us.filter(u => (f === 'all' || u.role === f || (f === 'suspended' && u.status === 'suspended')) && (!q || (u.name + u.email).toLowerCase().includes(q)));
  const trainers = us.filter(u => u.role === 'trainer' && u.status === 'active'), linkable = us.filter(u => ['client', 'solo'].includes(u.role) && u.status === 'active');
  return `<div class="head"><div><h1>People</h1><p>Every account, their role and status. Change roles, suspend accounts and link clients to trainers.</p></div><button class="btn p" data-act="newuser">Add person</button></div>
  <div class="card"><div class="row" style="margin-bottom:10px">${seg('uf', [['all', 'All'], ['trainer', 'Trainers'], ['client', 'Clients'], ['solo', 'Solo'], ['suspended', 'Suspended']], f)}<input id="uq" type="search" placeholder="Search name or email" value="${esc(st.tab.uq || '')}" style="max-width:260px"></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Person</th><th>Role</th><th>Status</th><th>Trainer / clients</th><th>Last workout</th><th></th></tr></thead><tbody>
  ${rows.map(u => `<tr><td>${person(u)}</td><td>${u.role === 'admin' ? 'Admin' : `<select data-role="${u.id}" aria-label="Role" style="max-width:140px">${['trainer', 'client', 'solo'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${roleLabel(r)}</option>`).join('')}</select>`}</td><td>${statusPill(u.status)}</td><td>${u.role === 'trainer' ? `${u.clients} client${u.clients === 1 ? '' : 's'}` : esc(u.trainers.join(', ') || '—')}</td><td>${esc(u.role === 'trainer' || u.role === 'admin' ? '—' : ago(u.last))}</td><td class="n">${u.role === 'admin' ? '' : u.status === 'suspended' ? `<button class="btn s" data-status="${u.id}" data-v="active">Reactivate</button>` : u.status === 'pending' ? `<button class="btn s" data-go="moderation">Review</button>` : `<button class="btn d s" data-status="${u.id}" data-v="suspended">Suspend</button>`}</td></tr>`).join('') || '<tr><td colspan="6"><div class="empty">Nobody matches.</div></td></tr>'}
  </tbody></table></div></div>
  <div class="card"><h3>Trainer–client links</h3><div class="row" style="margin:10px 0 14px"><select id="lt" style="max-width:220px">${trainers.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><span>coaches</span><select id="lc" style="max-width:220px">${linkable.map(c => `<option value="${c.id}">${esc(c.name)} (${roleLabel(c.role)})</option>`).join('')}</select><button class="btn p" data-act="link">Link</button></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Trainer</th><th>Client</th><th>Since</th><th>Status</th><th></th></tr></thead><tbody>${links.sort((a, b) => a.status < b.status ? -1 : 1).map(l => `<tr><td>${esc(l.trainer_name)}</td><td>${esc(l.client_name)}</td><td>${fmtDate(l.created, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${l.status === 'active' ? '<span class="pill ok">Active</span>' : '<span class="pill">Ended</span>'}</td><td class="n">${l.status === 'active' ? `<button class="btn s" data-unlink="${l.trainer}:${l.client}">Unlink</button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
};

VIEWS.modules = async () => {
  const { switches } = await api.modules(); st.sw = { ...switches };
  return `<div class="head"><div><h1>Modules</h1><p>Switch features on or off for everyone. A module greys out while a module it needs is off. Changes reach the apps the next time they refresh.</p></div><button class="btn p" data-act="savemods">Save changes</button></div><div id="mods">${modsHtml()}</div><div class="row end"><button class="btn p" data-act="savemods">Save changes</button></div>`;
};
function modsHtml() {
  let html = '', area = '';
  for (const m of TH.MODULES) {
    if (m.area !== area) { if (area) html += '</div>'; area = m.area; html += `<div class="area">${esc(area)}</div><div class="mods">`; }
    const blocked = !m.core && m.needs.length && !(m.any ? m.needs.some(n => TH.moduleOn(n, st.sw)) : m.needs.every(n => TH.moduleOn(n, st.sw)));
    const needs = m.needs.map(n => TH.modByKey[n].name).join(m.any ? ' or ' : ' and ');
    html += `<div class="mod${blocked ? ' blocked' : ''}"><button type="button" class="sw${m.core ? ' lock' : st.sw[m.key] ? ' on' : ''}" ${m.core ? 'disabled aria-label="Always on"' : `data-sw="${m.key}" aria-pressed="${!!st.sw[m.key]}" aria-label="${esc(m.name)}"`}></button><div><b>${esc(m.name)} ${m.core ? '<span class="pill">Core</span>' : ''} ${m.built ? '' : '<span class="pill warn">Later build</span>'}</b><span class="d">${esc(m.desc)}</span>${needs ? `<span class="nd">Needs ${esc(needs)}</span>` : ''}</div></div>`;
  }
  return html + '</div>';
}

VIEWS.library = async () => {
  const ex = await api.exercises(), q = (st.tab.lq || '').toLowerCase(), mg = st.tab.lm || 'All';
  const groups = ['All', ...new Set(ex.map(e => e.muscle).filter(Boolean))];
  const rows = ex.filter(e => (mg === 'All' || e.muscle === mg) && (!q || e.name.toLowerCase().includes(q)));
  const canAdd = ['admin', 'trainer'].includes(st.me.role);
  return `<div class="head"><div><h1>Exercise library</h1><p>${st.me.role === 'trainer' ? 'Add your own exercises. An admin approves them before other trainers see them.' : st.me.role === 'admin' ? 'The shared library every trainer builds from. Exercises you add go live straight away.' : 'Every exercise in the library.'}</p></div></div>
  ${canAdd ? `<div class="card"><h3>Add an exercise</h3><form data-form="exercise" class="g3" style="margin-top:10px"><label class="f">Name<input name="name" required></label><label class="f">Muscle group<input name="muscle" placeholder="e.g. Back"></label><label class="f">Equipment<input name="equipment" placeholder="e.g. Cable"></label><label class="f" style="grid-column:1/-1">Demo video link<input name="video" type="url" placeholder="https://"></label><label class="f" style="grid-column:1/-1">Coaching cues<textarea name="instructions"></textarea></label><div><button class="btn p">${st.me.role === 'admin' ? 'Add to library' : 'Submit for approval'}</button></div></form></div>` : ''}
  <div class="card"><div class="row" style="margin-bottom:10px"><input id="lq" type="search" placeholder="Search exercises" value="${esc(st.tab.lq || '')}" style="max-width:240px"><select id="lm" style="max-width:180px">${groups.map(g => `<option ${g === mg ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select><span class="mut sm">${rows.length} exercises</span></div>
  <div class="scroll"><table class="stack"><thead><tr><th>Exercise</th><th>Muscle group</th><th>Equipment</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(e => `<tr><td><b>${esc(e.name)}</b>${e.author_name && e.status === 'pending' ? `<br><span class="mut sm">by ${esc(e.author_name)}</span>` : ''}</td><td>${esc(e.muscle)}</td><td>${esc(e.equipment)}</td><td>${e.status === 'pending' ? '<span class="pill warn">Waiting for approval</span>' : '<span class="pill ok">In library</span>'}</td><td class="n">${st.me.role === 'admin' ? `<button class="btn d s" data-delex="${e.id}">Remove</button>` : `<button class="btn s ghost" data-report="exercise:${e.id}">Report</button>`}</td></tr>`).join('')}</tbody></table></div></div>`;
};

VIEWS.billing = async () => {
  const b = await api.billingSettings();
  const mode = !b.stripe_secret || !b.stripe_price_id ? ['warn', 'Demo mode: no Stripe keys yet'] : b.stripe_secret.includes('live') ? ['ok', 'Stripe live mode'] : ['hot', 'Stripe test mode'];
  return `<div class="head"><div><h1>Billing</h1><p>Trainers pay through Stripe Billing on the website. Solo users pay yearly through Apple and Google in-app purchase.</p></div><span class="pill ${mode[0]}">${mode[1]}</span></div>
  <div class="card"><h3>Trainer subscriptions</h3><div class="scroll"><table class="stack"><thead><tr><th>Trainer</th><th class="n">Active clients</th><th class="n">Billable</th><th class="n">Monthly</th><th>Status</th></tr></thead><tbody>${b.trainers.map(t => `<tr><td>${esc(t.name)}</td><td class="n">${t.active_clients}</td><td class="n">${t.billable_clients}</td><td class="n">${money(t.monthly_total)}</td><td>${t.status === 'active' ? '<span class="pill ok">Paying</span>' : '<span class="pill">Not started</span>'}</td></tr>`).join('')}</tbody></table></div></div>
  <form class="card" data-form="billing"><h3>Pricing</h3><div class="g3" style="margin:10px 0 18px"><label class="f">Free clients per trainer<input name="free_clients" type="number" min="0" value="${b.free_clients}"></label><label class="f">Price per extra active client (A$/month)<input name="price_per_client" type="number" min="0" step="0.01" value="${b.price_per_client}"></label><label class="f">Solo user price (A$/year)<input name="solo_annual_price" type="number" min="0" step="0.01" value="${b.solo_annual_price}"></label></div>
  <h3>Stripe</h3><p class="mut sm">Leave the secret key empty to stay in demo mode. Use keys starting with sk_test_ while testing.</p><div class="g2" style="margin:10px 0 18px"><label class="f">Publishable key<input name="stripe_publishable" value="${esc(b.stripe_publishable)}" placeholder="pk_test_…"></label><label class="f">Secret key<input name="stripe_secret" type="password" value="${esc(b.stripe_secret)}" placeholder="sk_test_…" autocomplete="off"></label><label class="f">Price ID (monthly, per unit, AUD)<input name="stripe_price_id" value="${esc(b.stripe_price_id)}" placeholder="price_…"></label><label class="f">Webhook signing secret<input name="stripe_webhook" type="password" value="${esc(b.stripe_webhook)}" placeholder="whsec_…" autocomplete="off"></label></div>
  <h3>Sign-ups</h3><div style="margin:10px 0 16px;display:grid;gap:8px"><label class="chk"><input type="checkbox" name="allow_registration" ${b.settings.allow_registration ? 'checked' : ''}> Let people create accounts from the app</label><label class="chk"><input type="checkbox" name="approve_trainers" ${b.settings.approve_trainers ? 'checked' : ''}> New trainers need admin approval</label></div>
  <button class="btn p">Save billing settings</button></form>`;
};

/* =================== TRAINER =================== */
VIEWS.clients = async () => {
  const [cs, hidden] = await Promise.all([api.clients(), api.hiddenModules()]), b = st.me.billing;
  return `<div class="head"><div><h1>Clients</h1><p>Tap a client to see their workouts, charts and weight.</p></div></div>
  <div class="stats">${stat(cs.length, 'Active clients', '', true)}${stat(cs.filter(c => c.last_workout && TH.daysBetween(c.last_workout.slice(0, 10), today()) <= 7).length, 'Trained this week')}${st.me.modules.payments ? stat(money(b.monthly_total), 'Your bill this month', `${b.free_clients} free, then ${money(b.price_per_client)} each`) : ''}<div class="stat"><span class="num code" style="font-size:30px">${esc(st.me.invite_code)}</span><span class="lbl">Your invite code</span><div class="sub">Clients enter it when they sign up</div></div></div>
  <div class="card"><div class="ch"><h3>Your clients</h3></div>${cs.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Client</th><th>Last workout</th><th class="n">Workouts (4 wks)</th><th class="n">Trend weight</th><th class="n">Weekly change</th></tr></thead><tbody>${cs.map(c => `<tr class="click" data-go="client" data-id="${c.id}"><td>${person(c)}</td><td>${esc(ago(c.last_workout))}</td><td class="n">${c.sessions_4w ?? '—'}</td><td class="n">${kg(c.trend)}</td><td class="n">${signed(c.rate)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No clients yet. Share your invite code or add one below.</div>'}</div>
  <div class="g2"><form class="card" data-form="addclient"><h3>Add a client</h3><p class="mut sm">If they don't have an account yet, they get an email to set one up.</p><label class="f">Name<input name="name"></label><label class="f" style="margin-top:8px">Email<input name="email" type="email" required></label><div style="margin-top:12px"><button class="btn p">Add client</button></div></form>
  <div class="card"><h3>Features your clients see</h3><p class="mut sm">Hide features your clients don't need, like nutrition if you only coach strength.</p><div class="checkgrid" style="margin:10px 0 12px">${TH.MODULES.filter(m => !m.core && st.me.modules[m.key]).map(m => `<label class="chk"><input type="checkbox" data-hide="${m.key}" ${hidden.includes(m.key) ? '' : 'checked'}> ${esc(m.name)}</label>`).join('')}</div><button class="btn" data-act="savehidden">Save</button></div></div>`;
};

VIEWS.client = async () => { const p = await api.person(st.p.id); return `<button class="btn s ghost" data-go="clients">← All clients</button><div class="head" style="margin-top:8px"><div class="person">${av(p, 52)}<div><h1>${esc(p.name)}</h1><span class="mut">${esc(p.email)}</span></div></div></div>${await progressBody(p.id, p.modules)}`; };

VIEWS.workouts = async () => {
  const ws = await api.workouts(), solo = st.me.role === 'solo';
  const cs = solo ? [] : await api.clients(); const name = id => (cs.find(c => c.id === id) || {}).name;
  return `<div class="head"><div><h1>${solo ? 'My workouts' : 'Workouts'}</h1><p>${solo ? 'Build your own sessions, then start them from Today.' : 'Build sessions and templates, then assign them to clients.'}</p></div><button class="btn p" data-act="newworkout">Build a workout</button></div>
  ${ws.length ? ws.map(w => `<div class="card"><div class="ch"><div><h3>${esc(w.title)} ${w.is_template ? '<span class="pill">Template</span>' : ''}</h3><span class="mut sm">${w.items.length} exercises${solo ? '' : ' · ' + (w.assigned.length ? 'Assigned to ' + esc(w.assigned.map(name).filter(Boolean).join(', ')) : 'Not assigned')}</span></div><div class="row"><button class="btn s" data-edit="${w.id}">Edit</button></div></div><div class="sm mut">${w.items.map(i => `${esc(i.exercise_name)} ${i.sets}×${esc(i.reps)}${i.weight_kg ? ' @ ' + i.weight_kg + ' kg' : ''}`).join(' · ')}</div></div>`).join('') : '<div class="empty">No workouts yet.</div>'}`;
};

VIEWS.edit = async () => {
  const [ex, cs] = await Promise.all([api.exercises(), st.me.role === 'trainer' ? api.clients() : Promise.resolve([])]);
  const w = st.edit; st.exList = ex.filter(e => e.status === 'approved' || e.author === st.me.id);
  const opts = sel => `<option value="">Choose exercise…</option>${st.exList.map(e => `<option value="${e.id}" ${+sel === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}`;
  return `<button class="btn s ghost" data-go="workouts">← Workouts</button><div class="head" style="margin-top:8px"><h1>${w.id ? 'Edit workout' : 'Build a workout'}</h1></div>
  <form data-form="workout"><div class="card"><div class="g2"><label class="f">Name<input name="title" value="${esc(w.title)}" required placeholder="e.g. Upper body B"></label><label class="f">Notes for the client<input name="notes" value="${esc(w.notes)}" placeholder="e.g. Keep 1-2 reps in reserve"></label></div></div>
  <div class="card"><h3>Exercises</h3><div id="rows">${w.items.map((it, i) => `<div class="bld" data-row="${i}"><label class="f ex">Exercise<select name="exercise_id">${opts(it.exercise_id)}</select></label><label class="f">Sets<input name="sets" type="number" min="1" max="20" value="${it.sets}"></label><label class="f">Reps<input name="reps" value="${esc(it.reps)}"></label><label class="f">kg<input name="weight_kg" type="number" step="0.5" min="0" value="${it.weight_kg ?? ''}"></label><label class="f">Rest (s)<input name="rest_sec" type="number" min="0" value="${it.rest_sec}"></label><label class="f">Superset<input name="superset" value="${esc(it.superset)}" placeholder="A" maxlength="2"></label><button type="button" class="btn ghost x" data-delrow="${i}" aria-label="Remove exercise">✕</button></div>`).join('')}</div>
  <div class="row" style="margin-top:6px"><button type="button" class="btn" data-act="addrow">+ Add exercise</button><span class="mut sm">Give exercises the same superset letter to run them back to back.</span></div></div>
  ${st.me.role === 'trainer' ? `<div class="card"><h3>Assign to clients</h3><div class="checkgrid" style="margin-top:10px">${cs.map(c => `<label class="chk"><input type="checkbox" name="assigned" value="${c.id}" ${w.assigned.includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('') || '<span class="mut">No clients yet.</span>'}</div><label class="chk" style="margin-top:14px"><input type="checkbox" name="is_template" ${w.is_template ? 'checked' : ''}> Keep as a reusable template</label></div>` : ''}
  <div class="row end">${w.id ? `<button type="button" class="btn d" data-delworkout="${w.id}">Delete</button>` : ''}<button class="btn p">Save workout</button></div></form>`;
};
function readBuilder() {
  const f = root.querySelector('[data-form="workout"]'); if (!f) return;
  st.edit.title = f.title.value; st.edit.notes = f.notes.value;
  st.edit.items = [...f.querySelectorAll('[data-row]')].map(r => Object.fromEntries(['exercise_id', 'sets', 'reps', 'weight_kg', 'rest_sec', 'superset'].map(k => [k, r.querySelector(`[name="${k}"]`).value])));
  st.edit.assigned = [...f.querySelectorAll('[name="assigned"]:checked')].map(x => +x.value);
  st.edit.is_template = !!f.is_template?.checked;
}

VIEWS.tbilling = async () => {
  const b = await api.billing();
  return `<div class="head"><div><h1>Billing</h1><p>Your first ${b.free_clients} clients are free, then ${money(b.price_per_client)} per active client per month. Removing a client lowers next month's bill.</p></div>${b.mode === 'stub' ? '<span class="pill warn">Demo mode, no card charged</span>' : ''}</div>
  <div class="stats">${stat(b.active_clients, 'Active clients')}${stat(b.free_clients, 'Free')}${stat(b.billable_clients, 'Billable')}${stat(money(b.monthly_total), 'This month', '', true)}</div>
  <div class="card"><h3>Subscription</h3><p>${b.status === 'active' ? 'Your subscription is active. The amount follows your client count automatically.' : 'Start your subscription to keep coaching more than ' + b.free_clients + ' clients.'}</p>${b.status === 'active' ? '<span class="pill ok">Active</span>' : '<button class="btn p" data-act="checkout">Start subscription</button>'}</div>`;
};

/* =================== CLIENT / SOLO =================== */
VIEWS.today = async () => {
  const [ws, hist] = await Promise.all([api.workouts(), api.sessions(st.me.id, 5)]);
  const lastTitle = hist[0]?.workout, next = ws.find(w => w.title !== lastTitle) || ws[0];
  const trainer = st.me.trainers[0];
  return `<div class="head"><div><h1>Hi ${esc(st.me.name.split(' ')[0])}</h1><p>${trainer ? `Coached by ${esc(trainer.name)}` : 'Training solo'} · ${hist.length ? 'last workout ' + ago(hist[0].date).toLowerCase() : 'no workouts yet'}</p></div></div>
  ${next ? `<div class="hero-w"><div><p style="margin:0 0 4px">Up next</p><h2>${esc(next.title)}</h2><p>${next.items.length} exercises · about ${Math.round(next.items.reduce((a, i) => a + i.sets * (45 + i.rest_sec), 0) / 60)} min</p></div><button class="btn p" data-start="${next.id}">Start workout</button></div>` : `<div class="card"><p>No workouts yet. ${st.me.role === 'solo' ? 'Build one under My workouts.' : 'Your trainer will assign one soon.'}</p></div>`}
  <div class="g2"><div class="card"><h3>All your workouts</h3><ul class="list">${ws.map(w => `<li><div><b>${esc(w.title)}</b><br><span class="mut sm">${w.items.map(i => esc(i.exercise_name)).slice(0, 3).join(', ')}${w.items.length > 3 ? '…' : ''}</span></div><button class="btn s" data-start="${w.id}">Start</button></li>`).join('') || '<li class="mut">None yet</li>'}</ul></div>
  <div class="card"><h3>Recent workouts</h3><ul class="list">${hist.map(h => `<li><div><b>${esc(h.workout)}</b><br><span class="mut sm">${fmtDate(h.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${h.set_count} sets</span></div><span class="num" style="font-size:20px">${Math.round(h.volume).toLocaleString('en-AU')} kg</span></li>`).join('') || '<li class="mut">None yet</li>'}</ul></div></div>`;
};

async function startWorkout(id, add) {
  const prog = add !== undefined, inc = +add || 0; // started from a program day: use the planned (progressed) weight
  const w = (await api.workouts()).find(x => x.id === +id);
  const items = await Promise.all(w.items.map(async it => {
    const last = await api.lastSets(it.exercise_id);
    return { exercise_id: it.exercise_id, name: it.exercise_name, target: `${it.sets} × ${it.reps}${it.weight_kg ? ' @ ' + (it.weight_kg + (it.weight_kg ? inc : 0)) + ' kg' : ''}${prog && inc && it.weight_kg ? ` (+${inc} kg this week)` : ''}`, notes: it.notes, superset: it.superset,
      last: last.length ? last.map(s => `${s.kg}×${s.reps}`).join(', ') : '',
      sets: Array.from({ length: it.sets }, (_, j) => ({ reps: (last[j] || {}).reps || parseInt(it.reps, 10) || '', kg: prog && it.weight_kg ? it.weight_kg + inc : (last[j] || {}).kg ?? it.weight_kg ?? '', done: false })) };
  }));
  st.log = { workout_id: w.id, title: w.title, items }; go('log');
}
VIEWS.log = async () => {
  const L = st.log; if (!L) return VIEWS.today();
  const done = L.items.reduce((a, i) => a + i.sets.filter(s => s.done).length, 0), total = L.items.reduce((a, i) => a + i.sets.length, 0);
  return `<button class="btn s ghost" data-act="quitlog">← Leave workout</button><div class="head" style="margin-top:8px"><div><h1>${esc(L.title)}</h1><p id="logcount">${done} of ${total} sets done</p></div><button class="btn g" data-act="finish">Finish workout</button></div>
  ${L.items.map((it, i) => `<div class="exrow"><div class="t"><h3>${esc(it.name)} ${it.superset ? `<span class="pill hot">Superset ${esc(it.superset)}</span>` : ''}</h3><span class="mut sm">Target ${esc(it.target)}</span></div>${it.last ? `<div class="mut sm">Last time: ${esc(it.last)}</div>` : ''}${it.notes ? `<div class="sm">${esc(it.notes)}</div>` : ''}
  <div class="setgrid"><span class="h">Set</span><span class="h">kg</span><span class="h">Reps</span><span></span>${it.sets.map((s, j) => `<span class="num" style="font-size:18px">${j + 1}</span><input type="number" inputmode="decimal" step="0.5" min="0" data-l="${i}.${j}.kg" value="${s.kg}" aria-label="Set ${j + 1} kg"><input type="number" inputmode="numeric" min="0" data-l="${i}.${j}.reps" value="${s.reps}" aria-label="Set ${j + 1} reps"><button class="tick${s.done ? ' on' : ''}" data-tick="${i}.${j}" aria-label="Mark set ${j + 1} done">✓</button>`).join('')}</div></div>`).join('')}
  <div class="row end"><button class="btn g" data-act="finish">Finish workout</button></div>`;
};

async function progressBody(uid, mods) {
  const list = await api.progressList(uid);
  const ex = st.p.ex && list.some(l => l.exercise_id === +st.p.ex) ? +st.p.ex : list[0]?.exercise_id;
  const metric = st.tab.metric || 'e1rm', range = st.tab.range || '3m';
  let html = '';
  if (ex) {
    const s = await api.series(uid, ex, range), b = s.best;
    const lbl = { e1rm: 'Estimated 1RM', top_weight: 'Top weight', volume: 'Volume', reps: 'Total reps' }[metric];
    html += `<div class="card"><div class="ch"><label class="f" style="min-width:220px">Exercise<select id="pex">${list.map(l => `<option value="${l.exercise_id}" ${l.exercise_id === ex ? 'selected' : ''}>${esc(l.name)} (${l.sets} sets)</option>`).join('')}</select></label><div class="row">${seg('metric', [['e1rm', 'Est. 1RM'], ['top_weight', 'Top weight'], ['volume', 'Volume'], ['reps', 'Reps']], metric)}${seg('range', [['1m', '1M'], ['3m', '3M'], ['6m', '6M'], ['1y', '1Y'], ['all', 'All']], range)}</div></div>
    <div class="stats">${stat(b.e1rm + ' kg', 'Best estimated 1RM', b.e1rm_date ? fmtDate(b.e1rm_date) : '', true)}${stat(b.top_weight + ' kg', 'Heaviest set')}${stat(b.most_reps, 'Most reps in a set')}${stat(s.points.length, 'Workout days', 'In this range')}</div>
    ${fig('ex', { label: s.name + ' ' + lbl, unit: metric === 'reps' ? '' : ' kg', lines: [{ name: lbl, color: '#ff5a1f', area: true, dots: true, points: s.points.map(p => ({ x: p.date, y: p[metric] })) }] })}</div>`;
  } else html += '<div class="card"><div class="empty">No workouts logged yet. Each exercise gets its own chart after the first workout.</div></div>';
  if (mods.weight_loss) {
    const w = await api.weighins(uid, range);
    html += `<div class="card"><div class="ch"><h3>Weight</h3></div><div class="stats">${stat(kg(w.trend), 'Trend weight', 'Smoothed', true)}${stat(w.change == null ? '—' : (w.change > 0 ? '+' : '') + w.change + ' kg', 'Since start')}${stat(signed(w.rate), 'Per week', 'Last 4 weeks')}${stat(w.goal == null ? 'Not set' : w.goal + ' kg', 'Goal', w.eta ? 'On track for ' + fmtDate(w.eta) : '')}</div>
    ${fig('w', { label: 'Weight', unit: ' kg', goal: w.goal, lines: [{ name: 'Scale', color: '#9aa1b2', dots: true, thin: true, dash: true, points: w.entries.map(e => ({ x: e.date, y: e.kg })) }, { name: 'Trend', color: '#0a8f8f', points: w.entries.map(e => ({ x: e.date, y: e.trend })) }] }, 240)}</div>`;
  }
  const [bests, hist] = await Promise.all([api.bests(uid), api.sessions(uid, 8)]);
  html += `<div class="g2"><div class="card"><h3>Personal bests</h3><div class="scroll"><table><thead><tr><th>Exercise</th><th class="n">Heaviest</th><th class="n">Est. 1RM</th></tr></thead><tbody>${bests.map(b => `<tr class="click" data-pex="${b.exercise_id}"><td>${esc(b.name)}</td><td class="n">${b.top_weight} kg</td><td class="n pb">${b.e1rm} kg</td></tr>`).join('') || '<tr><td colspan="3" class="mut">None yet</td></tr>'}</tbody></table></div></div>
  <div class="card"><h3>History</h3><ul class="list">${hist.map(h => `<li><div><b>${esc(h.workout)}</b><br><span class="mut sm">${fmtDate(h.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${h.set_count} sets</span></div><span class="num" style="font-size:20px">${Math.round(h.volume).toLocaleString('en-AU')} kg</span></li>`).join('') || '<li class="mut">None yet</li>'}</ul></div></div>`;
  return html;
}
VIEWS.progress = async () => `<div class="head"><div><h1>Progress</h1><p>Every exercise you log gets its own chart.</p></div></div>${await progressBody(st.me.id, st.me.modules)}`;

VIEWS.weight = async () => {
  const w = await api.weighins(st.me.id, st.tab.range || '3m');
  return `<div class="head"><div><h1>Weight</h1><p>Daily weight jumps around. The trend line smooths it out so you can see real change.</p></div></div>
  <div class="stats">${stat(kg(w.trend), 'Trend weight', '', true)}${stat(signed(w.rate), 'Per week', 'Last 4 weeks')}${stat(w.change == null ? '—' : (w.change > 0 ? '+' : '') + w.change + ' kg', 'Since start')}${stat(w.goal == null ? 'Not set' : w.goal + ' kg', 'Goal', w.eta ? 'On track for ' + fmtDate(w.eta) : '')}</div>
  <div class="card"><div class="ch"><h3>Trend</h3>${seg('range', [['1m', '1M'], ['3m', '3M'], ['6m', '6M'], ['all', 'All']], st.tab.range || '3m')}</div>${fig('w', { label: 'Weight', unit: ' kg', goal: w.goal, lines: [{ name: 'Scale', color: '#9aa1b2', dots: true, thin: true, dash: true, points: w.entries.map(e => ({ x: e.date, y: e.kg })) }, { name: 'Trend', color: '#0a8f8f', points: w.entries.map(e => ({ x: e.date, y: e.trend })) }] })}</div>
  <div class="g2"><form class="card" data-form="weighin"><h3>Add a weigh-in</h3><div class="g2" style="margin:10px 0"><label class="f">Date<input type="date" name="date" value="${today()}" max="${today()}"></label><label class="f">Weight (kg)<input type="number" name="kg" step="0.1" min="20" max="400" required></label></div><button class="btn p">Save</button></form>
  <form class="card" data-form="goal"><h3>Goal</h3><div class="g2" style="margin:10px 0"><label class="f">Goal weight (kg)<input type="number" name="goal_weight_kg" step="0.1" value="${w.goal ?? ''}"></label><label class="f">By<input type="date" name="goal_date" value="${esc(w.goal_date || '')}"></label></div><button class="btn">Save goal</button></form></div>`;
};

VIEWS.profile = async () => {
  const me = st.me;
  return `<div class="head"><div class="person">${av(me, 52)}<div><h1>${esc(me.name)}</h1><span class="mut">${esc(me.email)} · ${roleLabel(me.role)}</span></div></div></div>
  <div class="g2"><div class="card"><h3>Energy units</h3><p class="mut sm">Used for food logging and recipes when those features are on.</p>${seg('energy', [['kj', 'Kilojoules (kJ)'], ['kcal', 'Calories (kcal)']], me.energy_unit)}</div>
  ${me.role === 'trainer' ? `<div class="card"><h3>Invite code</h3><p class="code">${esc(me.invite_code)}</p><p class="mut sm">Clients type this when they sign up in the app and are linked to you straight away.</p></div>` : `<div class="card"><h3>Trainer</h3>${me.trainers.length ? `<p>You're coached by <b>${esc(me.trainers.map(t => t.name).join(', '))}</b>. Your trainer covers your membership.</p>` : `<p class="mut sm">Got a code from a trainer? Enter it to join them.</p><form data-form="join" class="row"><input name="code" placeholder="e.g. SAM123" style="max-width:180px;text-transform:uppercase" required><button class="btn p">Join</button></form>`}</div>`}
  ${me.role === 'solo' ? `<div class="card"><h3>Membership</h3><p>${me.subscription.status === 'active' ? '<span class="pill ok">Active</span>' : '<span class="pill warn">Free trial</span>'} ${money(me.subscription.price)} a year, paid through the App Store or Google Play.</p></div>` : ''}
  ${me.role !== 'trainer' ? `<div class="card"><h3>Something wrong?</h3><p class="mut sm">Report a person or a problem to the admins.</p><button class="btn" data-report="user:0">Send a report</button></div>` : ''}</div>`;
};

/* =================== events =================== */
root.addEventListener('click', async e => {
  const t = e.target.closest('button,[data-go],[data-pex],tr.click'); if (!t) return;
  const d = t.dataset;
  try {
    if (d.go) { if (d.go === 'client') st.tab.range = st.tab.range || '3m'; return go(d.go, { id: +d.id }); }
    if (d.tab) { st.tab[d.tab] = d.v; return render(); }
    if (d.seg) {
      if (d.seg === 'energy') { await api.updateMe({ energy_unit: d.v }); toast('Saved'); return render(); }
      st.tab[d.seg] = d.v; return render();
    }
    if (d.pex) { st.p.ex = +d.pex; return render(); }
    if (d.sw) { st.sw[d.sw] = !st.sw[d.sw];
      if (!st.sw[d.sw]) { const kids = TH.MODULES.filter(m => m.needs.includes(d.sw) && st.sw[m.key] && !TH.moduleOn(m.key, st.sw)); if (kids.length && !(await dialog('Switch this off?', 'These modules also switch off because they need it: ' + kids.map(k => k.name).join(', ') + '.', 'Switch off', true))) { st.sw[d.sw] = true; } }
      document.getElementById('mods').innerHTML = modsHtml(); return; }
    if (d.mod) { await api.moderate(d.mod, +d.id, d.a); toast({ approve: 'Approved', reject: 'Declined', dismiss: 'Report dismissed', remove: 'Exercise removed from the library', suspend: 'User suspended' }[d.a]); return render(); }
    if (d.status) { if (d.v === 'suspended' && !(await dialog('Suspend this account?', 'They will be signed out of the app and cannot sign in until you reactivate them.', 'Suspend', true))) return; await api.updateUser(+d.status, { status: d.v }); toast(d.v === 'active' ? 'Reactivated' : 'Suspended'); return render(); }
    if (d.unlink) { const [tr, c] = d.unlink.split(':'); await api.unlink(+tr, +c); toast('Unlinked'); return render(); }
    if (d.delex) { if (!(await dialog('Remove this exercise?', 'It disappears from the library. Logged sets keep their history.', 'Remove', true))) return; await api.deleteExercise(+d.delex); toast('Removed'); return render(); }
    if (d.report) { const [type, id] = d.report.split(':'); const why = await dialog('Report', type === 'user' ? 'Tell the admins what happened.' : 'What is wrong with this exercise?', 'Send report', false, 'Describe the problem'); if (!why) return; await api.report(type, +id || st.me.id, why); toast('Thanks. An admin will look at it.'); return; }
    if (d.edit) { const w = (await api.workouts()).find(x => x.id === +d.edit); st.edit = JSON.parse(JSON.stringify(w)); return go('edit'); }
    if (d.delrow !== undefined) { readBuilder(); st.edit.items.splice(+d.delrow, 1); if (!st.edit.items.length) st.edit.items.push(blankRow()); return render(); }
    if (d.delworkout) { if (!(await dialog('Delete this workout?', 'Clients it is assigned to will no longer see it. Logged history stays.', 'Delete', true))) return; await api.deleteWorkout(+d.delworkout); toast('Deleted'); return go('workouts'); }
    if (d.start) return startWorkout(d.start, d.add);
    if (d.tick) { const [i, j] = d.tick.split('.').map(Number); const s = st.log.items[i].sets[j]; s.done = !s.done; t.classList.toggle('on', s.done);
      const done = st.log.items.reduce((a, x) => a + x.sets.filter(y => y.done).length, 0), total = st.log.items.reduce((a, x) => a + x.sets.length, 0); document.getElementById('logcount').textContent = `${done} of ${total} sets done`; return; }
    if (d.act && TH.ACTIONS[d.act]) return await TH.ACTIONS[d.act](d, t);
    const act = d.act;
    if (act === 'reset') { if (!(await dialog('Reset the demo?', 'All changes you made go back to the starting sample data.', 'Reset'))) return; api.reset(); st.view = ''; st.tab = {}; toast('Demo reset'); return render(); }
    if (act === 'savemods') { await api.saveModules(st.sw); toast('Modules saved'); return render(); }
    if (act === 'link') { await api.link(+document.getElementById('lt').value, +document.getElementById('lc').value); toast('Linked'); return render(); }
    if (act === 'newuser') { const email = await dialog('Add a person', 'Enter their email. They get an invite to set a password. You can change their role in the table.', 'Add', false, 'name@example.com'); if (!email) return; await api.createUser({ email, role: 'client' }); toast('Added as a client'); return render(); }
    if (act === 'savehidden') { const keys = [...root.querySelectorAll('[data-hide]')].filter(x => !x.checked).map(x => x.dataset.hide); await api.saveHiddenModules(keys); toast('Saved. Your clients see the change next time the app refreshes.'); return; }
    if (act === 'checkout') { const r = await api.checkout(); toast(r.mode === 'stub' ? 'Subscription started in demo mode. No card was charged.' : 'Opening Stripe…'); return render(); }
    if (act === 'newworkout') { st.edit = { id: 0, title: '', notes: '', items: [blankRow()], assigned: [], is_template: false }; return go('edit'); }
    if (act === 'addrow') { readBuilder(); st.edit.items.push(blankRow()); return render(); }
    if (act === 'quitlog') { if (!(await dialog('Leave this workout?', 'Sets you ticked will not be saved.', 'Leave', true))) return; st.log = null; return go('today'); }
    if (act === 'finish') {
      const sets = st.log.items.flatMap(it => it.sets.filter(s => s.done).map(s => ({ exercise_id: it.exercise_id, reps: +s.reps || 0, weight_kg: +s.kg || 0 })));
      if (!sets.length) return toast('Tick at least one set first.');
      const r = await api.logSession({ workout_id: st.log.workout_id, sets }); st.log = null;
      toast(r.pbs && r.pbs.length ? `Saved. New PB: ${r.pbs.map(p => `${p.name} ${p.e1rm} kg`).join(', ')}` : `Workout saved: ${r.sets} sets${r.volume ? ', ' + Number(r.volume).toLocaleString('en-AU') + ' kg lifted' : ''}.`);
      return go('today');
    }
  } catch (err) { toast(err.message); }
});
const blankRow = () => ({ exercise_id: '', sets: 3, reps: '10', weight_kg: '', rest_sec: 90, superset: '' });

root.addEventListener('change', async e => {
  const t = e.target;
  try {
    if (t.id === 'switch') { api.switchUser(+t.value); st.view = ''; st.tab = {}; st.p = {}; st.log = null; return render(); }
    if (t.id === 'pex') { st.p.ex = +t.value; return render(); }
    if (t.id === 'lm') { st.tab.lm = t.value; return render(); }
    if (t.id && TH.CHANGES[t.id]) return await TH.CHANGES[t.id](t);
    if (t.dataset.role) { if (!(await dialog('Change role?', 'Changing role can end trainer–client links for this person.', 'Change role'))) return render(); await api.updateUser(+t.dataset.role, { role: t.value }); toast('Role changed'); return render(); }
  } catch (err) { toast(err.message); render(); }
});
let qT;
root.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.l) { const [i, j, k] = t.dataset.l.split('.'); st.log.items[+i].sets[+j][k] = t.value; return; }
  if (['uq', 'lq', 'rq'].includes(t.id)) { st.tab[t.id] = t.value; clearTimeout(qT); qT = setTimeout(async () => { await render(); const el = document.getElementById(t.id); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }, 250); }
});
root.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, fd = Object.fromEntries(new FormData(f));
  try {
    switch (f.dataset.form) {
      case 'exercise': await api.createExercise(fd); toast(st.me.role === 'admin' ? 'Added to the library' : 'Sent for approval'); return render();
      case 'addclient': await api.addClient(fd.email, fd.name); toast('Client added'); return render();
      case 'workout': readBuilder(); await api.saveWorkout({ ...st.edit, assigned_to: st.edit.assigned }); toast('Workout saved'); return go('workouts');
      case 'weighin': await api.addWeighin(fd.kg, fd.date); toast('Weigh-in saved'); return render();
      case 'goal': await api.updateMe({ goal_weight_kg: fd.goal_weight_kg, goal_date: fd.goal_date }); toast('Goal saved'); return render();
      case 'join': { const n = await api.joinTrainer(fd.code); toast(`You're now coached by ${n}.`); return render(); }
      default: if (TH.FORMS[f.dataset.form]) return await TH.FORMS[f.dataset.form](fd, f);
        break;
      case 'billing': await api.saveBillingSettings({ ...fd, settings: { allow_registration: !!fd.allow_registration, approve_trainers: !!fd.approve_trainers } }); toast('Billing settings saved'); return render();
    }
  } catch (err) { toast(err.message); }
});

TH.ui = { st, go, render, toast, dialog, startWorkout: (...a) => startWorkout(...a), fig, stat, person, av, seg, kg, signed, icon, ICON, statusPill, roleLabel, COLORS, progressBody: (...a) => progressBody(...a) };
TH.boot = () => { api = TH.api = cfg ? TH.RestAPI(cfg) : TH.MockAPI(); render().catch(e => { root.innerHTML = `<div class="content"><div class="card"><h2>Could not load</h2><p>${esc(e.message)}</p></div></div>`; }); };
}
