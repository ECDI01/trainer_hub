/* Batch 8: admin "App to-do": the checklist of what has to happen next to ship the iOS and Android apps. */
{
const TH = window.TH, { esc } = TH;
const ui = () => TH.ui, A = () => TH.api;

/* Suggested list. The site stores the admin's own copy once they change anything. who: 'you' = site owner, 'dev' = developer. */
const PHASES = [['try', '1. Try it on your phone (free)'], ['screens', '2. Build the main screens (free)'], ['testsite', '3. Connect to a free test website'], ['backend', '4. Website work for the apps (free)'], ['paid', '5. Paid accounts and going live (last)'], ['after', '6. After launch']];
let n = 0; const T = (phase, who, title, detail) => ({ id: 'f' + (++n), phase, who, title, detail, done: false });
/* Quickest free path first: the app runs in demo mode on your phone before any domain, host or paid store account. */
TH.APP_TODO_DEFAULT = () => { n = 0; return [
  T('try', 'you', 'OK a free private GitHub repository', 'Holds the app and the plugin code. Free. The developer creates it once you say yes; you never install anything on your computer.'),
  T('try', 'dev', 'Start the Expo app', 'React Native with TypeScript and Expo Router: one codebase for iPhone and Android, set up and built entirely in the cloud.'),
  T('try', 'dev', 'Demo mode inside the app', 'The app carries the same demo data as the clickable preview, saved on the phone, so it works with no website, domain or host.'),
  T('try', 'you', 'Install Expo Go and make a free Expo account', 'Expo Go is a free app from the App Store and Google Play that runs apps still in development. The Expo account is free too.'),
  T('try', 'dev', 'Send the app to your phone', 'Published from the cloud with EAS Update. You open a link or scan a QR code in Expo Go, on iPhone or Android. Each change shows up the next time you open it.'),
  T('try', 'dev', 'Android test build you can install', 'A real Android app file (APK) from EAS Build\'s free plan, installed straight from a link. No Google Play account needed. (iPhone needs the paid Apple account for this, so iPhone stays in Expo Go for now.)'),
  T('try', 'you', 'Try it and send feedback', 'Use it like a member and like a trainer, then list what to change.'),
  T('screens', 'dev', 'Today, calendar and the workout logger', 'Includes offline logging and rest timers, using the same colours as the website calendar.'),
  T('screens', 'dev', 'AI planner', 'Reuses the website\'s planner rules so workouts match on both.'),
  T('screens', 'dev', 'Food log with barcode scanning', 'Camera barcode scanner (works in Expo Go), recipes, meal plan and shopping list.'),
  T('screens', 'dev', 'Coach: chat, check-ins, form-check videos', 'Record or pick a video on the phone and send it to the trainer.'),
  T('screens', 'dev', 'Classes, challenges, feed, buddies and profile', 'Book classes and join waitlists, challenges and leaderboards, the social feed and profiles.'),
  T('screens', 'dev', 'Trainer screens', 'Clients, inbox, programs and classes for trainers on the go.'),
  T('testsite', 'dev', 'Set up a free test WordPress site', 'A free or temporary WordPress site with the plugin installed, so the app can sign in and save real data. Not your real domain yet.'),
  T('testsite', 'dev', 'Sign in and sync with the test site', 'Switch the app from demo mode to the site: sign in with app passwords (/auth/token), kept in the phone\'s secure storage, and sync offline workouts.'),
  T('testsite', 'you', 'Try it with real accounts', 'Sign in as a trainer and a client on two phones and check everything lines up with the website.'),
  T('backend', 'dev', 'Import the Australian Food Composition Database', 'About 1,500 foods in kJ from data.gov.au. Packaged foods keep using barcodes from Open Food Facts.'),
  T('backend', 'dev', 'Let members delete their account from the app', 'Apple requires in-app account deletion. Also add a privacy policy page and terms of use.'),
  T('backend', 'dev', 'Push notification support on the website', 'Save each phone\'s push token and send alerts for chat, bookings and waitlist spots, check-ins and challenge results.'),
  T('backend', 'dev', 'Connect RevenueCat to Premium', 'A webhook that switches a solo member\'s Premium on or off when they subscribe, renew or cancel in the app.'),
  T('backend', 'dev', 'Pay trainers for program sales with Stripe Connect', 'Trainers link a Stripe account and get their share of each sale automatically.'),
  T('backend', 'dev', 'Store photos and videos outside the server', 'Form-check videos and photos get big. Move them to cloud storage with upload limits.'),
  T('paid', 'you', 'Real domain and WordPress hosting', 'Move from the test site to your live site with HTTPS. Hosting costs vary; the plugin itself is free.'),
  T('paid', 'you', 'Join the Apple Developer Program', 'US$99 a year. Needed for an iPhone test build outside Expo Go, TestFlight and the App Store. Enrolling as an organisation needs an ABN and a free D-U-N-S number, which can take a week or two.'),
  T('paid', 'you', 'Open a Google Play Console account', 'US$25 once. New personal accounts must run a closed test with at least 12 testers for 14 days before going public; an organisation account avoids that.'),
  T('paid', 'you', 'Stripe live keys and a RevenueCat account', 'Stripe for trainer billing, program sales and gym listings. RevenueCat for the solo Premium subscription in the app stores.'),
  T('paid', 'dev', 'Phone-only features that need a full build', 'Push notifications, Apple Health and Android Health Connect, and the Premium purchase. These don\'t run in Expo Go, so they come with the paid builds.'),
  T('paid', 'dev', 'TestFlight and Play testing', 'EAS Build makes the store builds; testers get them through TestFlight (iPhone) and Play testing (Android).'),
  T('paid', 'you', 'Store listings', 'App name, icon, screenshots, description, support email, privacy labels (Apple) and the data safety form (Google).'),
  T('paid', 'dev', 'Submit to the App Store and Google Play', 'EAS Submit sends the builds; answer any reviewer questions.'),
  T('after', 'dev', 'Crash reports and analytics', 'See crashes and which features people use, without collecting personal health details.'),
  T('after', 'dev', 'Quick fixes without a store update', 'EAS Update pushes small fixes straight to phones; bigger changes go through the stores again.'),
]; };

/* ---------- demo backend ---------- */
const baseMock = TH.MockAPI;
TH.MockAPI = function () {
  const api = baseMock();
  const X = () => api._ctx(), R = fn => X().run(fn);
  Object.assign(api, {
    appTodo: () => R(() => { const { db, need } = X(); need('admin'); return db.apptodo || null; }),
    saveAppTodo: list => R(() => { const { db, need } = X(); need('admin'); db.apptodo = clean(list); return db.apptodo; }),
  });
  return api;
};
const clean = list => (Array.isArray(list) ? list : []).slice(0, 200).map(x => ({ id: String(x.id || '').slice(0, 20), phase: PHASES.some(p => p[0] === x.phase) ? x.phase : 'after', who: x.who === 'you' ? 'you' : 'dev', title: String(x.title || '').slice(0, 140), detail: String(x.detail || '').slice(0, 600), done: !!x.done })).filter(x => x.id && x.title);
const baseRest = TH.RestAPI;
TH.RestAPI = function (cfg) {
  const api = baseRest(cfg);
  const call = async (method, path, body) => { const res = await fetch(cfg.root + path, { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || 'Something went wrong.'); return data; };
  Object.assign(api, { appTodo: async () => (await call('GET', '/admin/app-todo')).items, saveAppTodo: async list => (await call('PUT', '/admin/app-todo', { items: list })).items });
  return api;
};

/* ---------- page ---------- */
const st = () => ui().st;
const load = async () => { const s = st(); if (!s.todo) { const saved = await A().appTodo(); s.todo = saved && saved.length && !saved.every(x => /^d\d+$/.test(x.id) || /^u/.test(x.id)) ? saved : TH.APP_TODO_DEFAULT(); } return s.todo; };
const save = async () => { st().todo = await A().saveAppTodo(st().todo); };
const WHO = { you: ['You', 'hot'], dev: ['Developer', ''] };
TH.appTodoView = async () => { const list = await load(), done = list.filter(x => x.done).length, pct = list.length ? Math.round(done / list.length * 100) : 0, hide = !!st().todoHide;
  const yours = list.filter(x => !x.done && x.who === 'you').length;
  return `<div class="head"><div><h1>App to-do</h1><p>What has to happen next to put Trainer Hub on the App Store and Google Play. Tick things off as they're done.</p></div></div>
  <div class="stats">${ui().stat(`${done}/${list.length}`, 'Done', `${pct}%`, true)}${ui().stat(yours, 'Waiting on you')}${ui().stat(list.filter(x => !x.done && x.who === 'dev').length, 'For the developer')}</div>
  <div class="card"><div class="todobar"><i style="width:${pct}%"></i></div><div class="row" style="justify-content:space-between;margin-top:10px;flex-wrap:wrap;gap:8px"><label class="chk"><input type="checkbox" data-todohide ${hide ? 'checked' : ''}> Hide finished items</label><button class="btn s ghost" data-act="todoreset">Restore the suggested list</button></div></div>
  ${PHASES.map(([k, label]) => { const items = list.filter(x => x.phase === k), show = items.filter(x => !hide || !x.done); if (!items.length) return '';
    return `<div class="card"><div class="ch" style="margin:0 0 6px"><h3 style="margin:0">${esc(label)}</h3><span class="pill ${items.every(x => x.done) ? 'ok' : ''}">${items.filter(x => x.done).length} of ${items.length}</span></div>
    ${show.length ? `<ul class="todolist">${show.map(x => `<li class="${x.done ? 'done' : ''}"><label class="todock"><input type="checkbox" data-todo="${esc(x.id)}" ${x.done ? 'checked' : ''} aria-label="Done: ${esc(x.title)}"></label><div style="flex:1"><b>${esc(x.title)}</b> <span class="pill ${WHO[x.who][1]}">${WHO[x.who][0]}</span>${x.detail ? `<p class="mut sm" style="margin:2px 0 0">${esc(x.detail)}</p>` : ''}</div><button class="btn s ghost" data-act="tododel" data-id="${esc(x.id)}" aria-label="Delete ${esc(x.title)}">Delete</button></li>`).join('')}</ul>` : '<p class="mut sm" style="margin:0">All done here.</p>'}</div>`; }).join('')}
  <form class="card" data-form="todoadd"><h3>Add an item</h3><div class="g2"><label class="f">Step<select name="phase">${PHASES.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label><label class="f">Who<select name="who"><option value="you">You</option><option value="dev">Developer</option></select></label></div>
    <label class="f">What needs doing<input name="title" required maxlength="140"></label><label class="f">Details <span class="mut sm">(optional)</span><input name="detail" maxlength="600"></label><button class="btn p" style="margin-top:8px">Add</button></form>`; };
document.addEventListener('change', async e => { const t = e.target; if (!t.dataset) return;
  if (t.dataset.todo != null) { const x = (st().todo || []).find(i => i.id === t.dataset.todo); if (!x) return; x.done = t.checked; await save(); ui().toast(x.done ? 'Ticked off' : 'Marked as not done'); return ui().render(); }
  if (t.dataset.todohide != null) { st().todoHide = t.checked; return ui().render(); } });
TH.ACTIONS.tododel = async d => { const x = st().todo.find(i => i.id === d.id); if (!x || !(await ui().dialog('Delete this item?', x.title, 'Delete', true))) return; st().todo = st().todo.filter(i => i.id !== d.id); await save(); ui().toast('Item deleted'); return ui().render(); };
TH.ACTIONS.todoreset = async () => { if (!(await ui().dialog('Restore the suggested list?', 'Your ticks, edits and added items will be replaced by the original list.', 'Restore', true))) return; st().todo = TH.APP_TODO_DEFAULT(); await save(); ui().toast('Suggested list restored'); return ui().render(); };
TH.FORMS.todoadd = async fd => { const list = st().todo; list.push({ id: 'u' + Date.now().toString(36), phase: fd.phase, who: fd.who, title: String(fd.title).trim(), detail: String(fd.detail || '').trim(), done: false }); await save(); ui().toast('Added'); return ui().render(); };
}
