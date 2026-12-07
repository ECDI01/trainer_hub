/* Batch 5: public profiles for every user, and the paid gym directory (admin uploads listings, gyms claim and pay). */
{
const TH = window.TH, { esc, today, addDays, fmtDate, money } = TH;
TH.AMENITIES = ['Open 24/7', 'Free weights', 'Squat racks', 'Cardio', 'Group classes', 'Pool', 'Sauna', 'Boxing', 'Pilates', 'Parking', 'Showers', 'Childcare', 'Personal training'];
TH.MODULES.push({ key: 'gym_directory', area: 'Business', name: 'Gym directory', desc: 'Directory of gyms. Admin uploads listings; gyms claim and pay yearly to manage theirs.', needs: ['payments'], any: false, def: true, core: false, built: true });
TH.modByKey.gym_directory = TH.MODULES[TH.MODULES.length - 1];
const lc = s => String(s || '').trim().toLowerCase();

/* ---------- demo data ---------- */
TH.SEED_HOOKS.push(db => {
  const T = d => addDays(today(), d);
  db.users.push({ id: 14, name: 'Leah Grant', email: 'leah@example.com', role: 'solo', status: 'active', created: T(-200), energy: 'kj', goal: null, hidden: [], sub_status: 'active', bio: 'Owner, Newstead Strength Co.' });
  db.users.push({ id: 15, name: 'Ben Carter', email: 'ben@example.com', role: 'solo', status: 'active', created: T(-6), energy: 'kj', goal: null, hidden: [], sub_status: 'trial', bio: 'Manager at Albion Iron Works.' });
  const u = id => db.users.find(x => x.id === id);
  u(3).bio = 'Getting strong for my first powerlifting meet. Saturday bootcamp regular.'; u(7).bio = 'Summer cut in progress. Will trade burrito bowl recipes for spotters.';
  u(4).bio = 'Leg day enjoyer.'; u(9).bio = 'Runner learning to lift.';
  db.photos = {};
  Object.assign(db.profiles, { 2: { gym: 'Newstead Strength Co', public: true, show_pbs: true, leaderboards: false }, 8: { gym: 'Burleigh Beach Training', public: true, show_pbs: true, leaderboards: false },
    14: { gym: 'Newstead Strength Co', public: true, show_pbs: false, leaderboards: false }, 15: { gym: 'Albion Iron Works', public: true, show_pbs: false, leaderboards: false } });
  db.billing.gym_price = 99;
  const G = (id, name, address, suburb, state, postcode, phone, website, amenities, extra = {}) => ({ id, name, address, suburb, state, postcode, phone, website, amenities, description: '', hours: '', offer: '', owner: null, plan: null, featured: false, created: T(-30), ...extra });
  db.gyms = [
    G(1, 'Newstead Strength Co', '12 Ross St', 'Newstead', 'QLD', '4006', '07 3000 1001', 'https://example.com/newstead-strength', ['Open 24/7', 'Free weights', 'Squat racks', 'Cardio', 'Showers', 'Personal training'],
      { owner: 14, plan: { status: 'active', renews: T(310), ref: 'demo' }, featured: true, description: 'A no-nonsense strength gym with 10 power racks, calibrated plates and deadlift platforms. Staffed 6am to 8pm, member access 24/7.', hours: 'Members 24/7. Staffed Mon–Fri 6am–8pm, Sat–Sun 7am–12pm.', offer: 'Trainer Hub members: first week free and no joining fee.' }),
    G(2, 'Chermside Fitness Hub', '400 Gympie Rd', 'Chermside', 'QLD', '4032', '07 3000 1002', '', ['Cardio', 'Group classes', 'Pool', 'Sauna', 'Childcare']),
    G(3, 'Albion Iron Works', '8 Hudson Rd', 'Albion', 'QLD', '4010', '07 3000 1003', '', ['Free weights', 'Squat racks', 'Boxing']),
    G(4, 'CBD Performance Gym', '100 Eagle St', 'Brisbane City', 'QLD', '4000', '07 3000 1004', '', ['Open 24/7', 'Cardio', 'Free weights', 'Showers']),
    G(5, 'Burleigh Beach Training', '3 The Esplanade', 'Burleigh Heads', 'QLD', '4220', '07 5500 1005', '', ['Group classes', 'Cardio', 'Parking']),
    G(6, 'Valley 24/7 Fitness', '220 Brunswick St', 'Fortitude Valley', 'QLD', '4006', '', '', ['Open 24/7', 'Cardio']),
    G(7, 'West End Barbell Club', '45 Boundary St', 'West End', 'QLD', '4101', '', '', ['Free weights', 'Squat racks']),
    G(8, 'Southport Boxing and Fitness', '9 Nerang St', 'Southport', 'QLD', '4215', '', '', ['Boxing', 'Group classes']),
  ];
  db.gym_claims = [{ id: 1, gym: 3, user: 15, name: 'Ben Carter', role: 'Manager', phone: '07 3000 1003', message: 'I run the front desk and the socials. Happy to verify from the gym email.', status: 'pending', created: T(-1) }];
});

/* ---------- demo backend ---------- */
const baseMock = TH.MockAPI;
TH.MockAPI = function () {
  const api = baseMock();
  const X = () => api._ctx(), R = fn => X().run(fn);
  const prof = u => X().db.profiles[u] || { gym: '', public: true, show_pbs: true, leaderboards: true };
  const gymByName = n => (X().db.gyms || []).find(g => lc(g.name) === lc(n)) || null;
  const verified = g => !!(g.owner && g.plan && g.plan.status === 'active');
  const photo = u => (X().db.photos || {})[u] || null;
  const rel = (a, b) => { const r = (X().db.buddies || []).find(x => (x.from === a && x.to === b) || (x.from === b && x.to === a)); return r ? (r.status === 'accepted' ? 'buddy' : r.status === 'blocked' ? 'blocked' : r.from === a ? 'sent' : 'incoming') : null; };
  const members = g => X().db.users.filter(u => u.status === 'active' && ['client', 'solo'].includes(u.role) && lc(prof(u.id).gym) === lc(g.name));
  const trainersAt = g => X().db.users.filter(u => u.status === 'active' && u.role === 'trainer' && lc(prof(u.id).gym) === lc(g.name));
  const gymOut = g => { const { me } = X(); const claim = (X().db.gym_claims || []).filter(c => c.gym === g.id && c.user === me).pop();
    return { ...g, verified: verified(g), members: members(g).length, trainers: trainersAt(g).length, mine: g.owner === me, my_claim: claim ? { id: claim.id, status: claim.status } : null, claimable: !g.owner && !(X().db.gym_claims || []).some(c => c.gym === g.id && c.status === 'pending' && c.user !== me), plan: g.owner === me || X().role() === 'admin' ? g.plan : null }; };
  const needGym = (gid, owner) => { const { db, me, role, fail } = X(); const g = db.gyms.find(x => x.id === +gid); if (!g) fail('Gym not found.'); if (owner && role() !== 'admin' && g.owner !== me) fail('Only the gym owner can do this.'); return g; };
  const clean = (d, g) => { const s = (k, n) => k in d ? String(d[k] || '').trim().slice(0, n) : g[k];
    let web = s('website', 200); if (web && !/^https?:\/\//.test(web)) web = 'https://' + web;
    return { name: s('name', 80), address: s('address', 120), suburb: s('suburb', 60), state: s('state', 3).toUpperCase(), postcode: s('postcode', 4), phone: s('phone', 20), website: web, description: s('description', 2000), hours: s('hours', 300), offer: s('offer', 200), amenities: 'amenities' in d ? (d.amenities || []).filter(a => TH.AMENITIES.includes(a)) : g.amenities }; };

  Object.assign(api, {
    /* profiles */
    profile: uid => R(() => { const { db, me, user, role, clientsOf, trainersOf, fail, modsFor } = X(); uid = +uid || me; const u = user(uid);
      if (!u || u.status !== 'active' || (u.role === 'admin' && uid !== me)) fail('Profile not found.');
      const p = prof(uid), relation = rel(me, uid), close = uid === me || role() === 'admin' || relation === 'buddy' || clientsOf(me).includes(uid) || trainersOf(me).includes(uid);
      if (relation === 'blocked' && role() !== 'admin') fail('Profile not found.');
      const base = { id: uid, name: u.name, role: u.role, photo: photo(uid), mine: uid === me, relation };
      if (!p.public && !close) return { ...base, limited: true };
      const m = modsFor(uid), g = p.gym ? gymByName(p.gym) : null;
      const out = { ...base, limited: false, bio: u.bio || '', joined: u.created, gym: p.gym ? { name: p.gym, id: g ? g.id : null, verified: g ? verified(g) : false } : null,
        trainers: trainersOf(uid).map(t => ({ id: t, name: user(t).name, photo: photo(t) })) };
      if (m.points || m.streaks) { const r = TH.rewardSummary(api._rewardData(uid)); out.streaks = { level: r.level, level_name: r.name, points: r.points, week_streak: r.week_streak, day_streak: r.day_streak, best_week_streak: r.stats.best_week_streak, badges: r.badges.filter(b => b.earned).length }; }
      if (m.challenges || m.buddy_challenges) out.challenges = (db.challenges || []).filter(c => !c.deleted && c.members.includes(uid)).map(c => { const b = api._board(c); return { id: c.id, title: c.title, kind: c.kind, status: c.end < today() ? 'finished' : c.start > today() ? 'upcoming' : 'live', rank: (b.find(r => r.id === uid) || {}).rank || null, of: b.length, end: c.end }; }).sort((a, b) => (a.status === 'finished') - (b.status === 'finished') || (a.end < b.end ? 1 : -1)).slice(0, 8);
      if (m.recipes) out.saved_recipes = (db.recipes || []).filter(r => r.status === 'published' && r.saves.includes(uid)).slice(0, 12).map(r => ({ id: r.id, title: r.title, kj: Math.round(api._nutri(r).per.kj) }));
      if (p.show_pbs || close) { const best = {}; for (const s of db.sessions.filter(x => x.user === uid)) for (const x of s.sets) { const e = TH.e1rm(x.kg, x.reps), b = best[x.exercise_id] || (best[x.exercise_id] = { e1rm: 0, top: 0 }); b.e1rm = Math.max(b.e1rm, e); b.top = Math.max(b.top, x.kg); }
        out.pbs = Object.entries(best).sort((a, b) => b[1].e1rm - a[1].e1rm).slice(0, 6).map(([k, v]) => ({ exercise_id: +k, name: X().exName(k), e1rm: v.e1rm, top_weight: v.top })); }
      if (u.role === 'trainer') { const l = (db.market || {})[uid]; out.coach = { clients: clientsOf(uid).length, headline: l && l.listed ? l.headline : '', specialties: l && l.listed ? l.specialties : [], listed: !!(l && l.listed), programs: (db.programs || []).filter(x => x.trainer === uid && x.status === 'published').length }; }
      out.gyms_owned = (db.gyms || []).filter(x => x.owner === uid && verified(x)).map(x => ({ id: x.id, name: x.name }));
      return out; }),
    saveMyProfile: d => R(() => { const { db, me, user } = X(); const u = user(me); u.bio = String(d.bio || '').slice(0, 300); db.profiles[me] = { ...prof(me), gym: String(d.gym || '').trim().slice(0, 80) }; return true; }),
    setPhoto: (blob, dataUrl) => R(() => { const { db, me } = X(); db.photos = db.photos || {}; if (dataUrl) db.photos[me] = dataUrl; else delete db.photos[me]; return true; }),

    /* gym directory */
    gyms: q => R(() => { const { db } = X(); q = lc(q); const list = (db.gyms || []).filter(g => !q || lc([g.name, g.suburb, g.postcode, g.state].join(' ')).includes(q)).map(gymOut)
      .sort((a, b) => (b.featured && b.verified) - (a.featured && a.verified) || b.verified - a.verified || a.name.localeCompare(b.name)); return { price: db.billing.gym_price, gyms: list.slice(0, 100) }; }),
    gym: gid => R(() => { const g = needGym(gid), { db } = X(); return { ...gymOut(g), price: db.billing.gym_price,
      member_list: members(g).filter(u => prof(u.id).public).slice(0, 24).map(u => ({ id: u.id, name: u.name, photo: photo(u.id) })),
      trainer_list: trainersAt(g).map(u => ({ id: u.id, name: u.name, photo: photo(u.id), listed: !!((db.market || {})[u.id] || {}).listed })) }; }),
    claimGym: (gid, d) => R(() => { const { db, me, id, fail, role } = X(); const g = needGym(gid); if (role() === 'admin') fail('Admins manage listings from the directory page.');
      if (g.owner) fail('This gym has already been claimed.'); if (db.gym_claims.some(c => c.gym === g.id && c.status === 'pending')) fail('Someone has already asked to claim this gym. An admin is checking it.');
      if (!String(d.name || '').trim() || !String(d.role || '').trim() || !String(d.phone || '').trim()) fail('Fill in your name, your role at the gym and a phone number.');
      db.gym_claims.push({ id: id(), gym: g.id, user: me, name: String(d.name).slice(0, 80), role: String(d.role).slice(0, 60), phone: String(d.phone).slice(0, 20), message: String(d.message || '').slice(0, 1000), status: 'pending', created: today() }); return true; }),
    payGym: gid => R(() => { const { db, me, fail } = X(); const g = needGym(gid); const c = db.gym_claims.find(x => x.gym === g.id && x.user === me && x.status === 'approved'); if (!c && g.owner !== me) fail('Your claim has not been approved yet.');
      g.owner = me; g.plan = { status: 'active', renews: addDays(today(), 365), ref: 'demo' }; return { mode: 'stub' }; }),
    saveGym: (gid, d) => R(() => { const g = needGym(gid, true); if (X().role() !== 'admin' && !verified(g)) X().fail('Activate your listing first.'); const c = clean(d, g); if (!c.name) X().fail('The gym needs a name.'); Object.assign(g, c); return gymOut(g); }),
    setGymPhoto: (gid, blob, dataUrl) => R(() => { const g = needGym(gid, true); g.photo = dataUrl || null; return true; }),

    /* admin */
    adminGyms: () => R(() => { const { db, need, user } = X(); need('admin'); const gs = db.gyms.map(g => ({ ...gymOut(g), owner_name: g.owner ? user(g.owner).name : null }));
      const paying = gs.filter(g => g.verified).length;
      return { price: db.billing.gym_price, gyms: gs.sort((a, b) => a.name.localeCompare(b.name)), claims: db.gym_claims.filter(c => c.status === 'pending').map(c => ({ ...c, gym_name: (db.gyms.find(g => g.id === c.gym) || {}).name, email: user(c.user).email, account: user(c.user).name })),
        stats: { listings: gs.length, claimed: gs.filter(g => g.owner).length, paying, arr: paying * db.billing.gym_price } }; }),
    addGym: d => R(() => { const { db, need, id, fail } = X(); need('admin'); const c = clean(d, { amenities: [] }); if (!c.name || !c.suburb) fail('A gym needs at least a name and a suburb.');
      if (db.gyms.some(g => lc(g.name) === lc(c.name) && g.postcode === c.postcode)) fail('That gym is already listed.'); db.gyms.push({ ...c, id: id(), owner: null, plan: null, featured: false, created: today() }); return true; }),
    importGyms: rows => R(() => { const { db, need, id } = X(); need('admin'); let added = 0, skipped = 0;
      for (const r of (rows || []).slice(0, 5000)) { const c = clean({ ...r, amenities: String(r.amenities || '').split(/[;|]/).map(s => s.trim()) }, { amenities: [] });
        if (!c.name || !c.suburb || db.gyms.some(g => lc(g.name) === lc(c.name) && g.postcode === c.postcode)) { skipped++; continue; }
        db.gyms.push({ ...c, id: id(), owner: null, plan: null, featured: false, created: today() }); added++; }
      return { added, skipped }; }),
    deleteGym: gid => R(() => { const { db, need } = X(); need('admin'); db.gyms = db.gyms.filter(g => g.id !== +gid); db.gym_claims = db.gym_claims.filter(c => c.gym !== +gid); return true; }),
    featureGym: (gid, on) => R(() => { X().need('admin'); needGym(gid).featured = !!on; return true; }),
    answerClaim: (cid, approve) => R(() => { const { db, need, fail } = X(); need('admin'); const c = db.gym_claims.find(x => x.id === +cid && x.status === 'pending'); if (!c) fail('Claim not found.');
      c.status = approve ? 'approved' : 'rejected'; if (approve) { const g = db.gyms.find(x => x.id === c.gym); g.owner = c.user; g.plan = { status: 'unpaid', renews: null, ref: null }; db.gym_claims.filter(x => x.gym === c.gym && x.id !== c.id && x.status === 'pending').forEach(x => { x.status = 'rejected'; }); } return true; }),
    unclaimGym: gid => R(() => { X().need('admin'); const g = needGym(gid); g.owner = null; g.plan = null; return true; }),
    setGymPrice: p => R(() => { const { db, need, fail } = X(); need('admin'); p = Math.round(+p * 100) / 100; if (!(p >= 0 && p <= 10000)) fail('Enter a yearly price in A$.'); db.billing.gym_price = p; return true; }),
  });
  // Gym owners (verified) appear on the trainer-hub overview counts for admins.
  return api;
};

/* ---------- WordPress backend ---------- */
const baseRest = TH.RestAPI;
TH.RestAPI = function (cfg) {
  const api = baseRest(cfg);
  const call = async (method, path, body, raw) => { const sep = cfg.root.includes('?') ? '&' : '?';
    const res = await fetch(cfg.root + path.replace('?', sep), { method, credentials: 'same-origin', headers: { 'X-WP-Nonce': cfg.nonce, ...(body && !raw ? { 'Content-Type': 'application/json' } : {}) }, body: raw ? body : body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.message || 'Something went wrong.'); return data; };
  const G = p => call('GET', p), P = (p, b) => call('POST', p, b || {}), D = p => call('DELETE', p), U = (p, b) => call('PUT', p, b || {});
  const upload = (path, blob) => { if (!blob) return D(path); const f = new FormData(); f.append('file', blob, 'photo.jpg'); return call('POST', path, f, true); };
  Object.assign(api, {
    profile: uid => G('/profiles/' + (uid || 0)),
    saveMyProfile: d => U('/profile', d),
    setPhoto: blob => upload('/profile/photo', blob),
    gyms: q => G('/gyms?q=' + encodeURIComponent(q || '')),
    gym: id => G('/gyms/' + id),
    claimGym: (id, d) => P(`/gyms/${id}/claim`, d),
    payGym: async id => { const r = await P(`/gyms/${id}/pay`, { return_url: location.href.split('#')[0] }); if (r.url && r.mode !== 'stub') location.href = r.url; return r; },
    saveGym: (id, d) => U('/gyms/' + id, d),
    setGymPhoto: (id, blob) => upload(`/gyms/${id}/photo`, blob),
    adminGyms: () => G('/admin/gyms'),
    addGym: d => P('/admin/gyms', d),
    importGyms: rows => P('/admin/gyms/import', { rows }),
    deleteGym: id => D('/admin/gyms/' + id),
    featureGym: (id, on) => P(`/admin/gyms/${id}/feature`, { on: !!on }),
    answerClaim: (id, approve) => P(`/admin/gyms/claims/${id}`, { approve: !!approve }),
    unclaimGym: id => P(`/admin/gyms/${id}/unclaim`),
    setGymPrice: price => U('/admin/gyms/settings', { price }),
  });
  return api;
};

/* ======================= UI ======================= */
const ui = () => TH.ui, A = () => TH.api;
Object.assign(TH.ui ? TH.ui.ICON : {}, { gym: '<path d="M3 21h18M5 21V8l7-4 7 4v13"/><path d="M9 21v-6h6v6"/>' });
const ins = (role, after, items) => { const n = TH.NAV[role], i = n.findIndex(x => x[0] === after); n.splice(i < 0 ? n.length - 1 : i + 1, 0, ...items); };
ins('client', 'buddies', [['gyms', 'Gyms', 'gym']]); ins('solo', 'buddies', [['gyms', 'Gyms', 'gym']]); ins('trainer', 'tmarket', [['gyms', 'Gyms', 'gym']]); ins('admin', 'users', [['adirectory', 'Gym directory', 'gym']]);
Object.assign(TH.NAV_MOD, { gyms: 'gym_directory', adirectory: 'gym_directory' });
Object.assign(TH.SUBVIEWS, { user: null, gym: 'gyms', gymedit: 'gyms' });
TH.PROFILE_LINK_VIEWS.push('user');

/* Shrink a picked image to a square 320px JPEG so uploads stay small. */
const squareImage = file => new Promise((res, rej) => { if (!file || !/^image\//.test(file.type)) return rej(new Error('Pick a photo (JPG or PNG).')); if (file.size > 15e6) return rej(new Error('That photo is too big. Keep it under 15 MB.'));
  const img = new Image(); img.onload = () => { const s = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 320; c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 320, 320); URL.revokeObjectURL(img.src);
    c.toBlob(b => res({ blob: b, dataUrl: c.toDataURL('image/jpeg', 0.82) }), 'image/jpeg', 0.82); }; img.onerror = () => rej(new Error('Could not read that photo.')); img.src = URL.createObjectURL(file); });
const wideImage = file => new Promise((res, rej) => { if (!file || !/^image\//.test(file.type)) return rej(new Error('Pick a photo (JPG or PNG).'));
  const img = new Image(); img.onload = () => { const w = Math.min(1200, img.width), h = Math.round(img.height * w / img.width), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(img.src);
    c.toBlob(b => res({ blob: b, dataUrl: c.toDataURL('image/jpeg', 0.8) }), 'image/jpeg', 0.8); }; img.onerror = () => rej(new Error('Could not read that photo.')); img.src = URL.createObjectURL(file); });

/* ---------- profile ---------- */
const tick = '<span class="pill ok" title="Verified by the gym">✓ Verified</span>';
const linkTo = (view, id, label) => `<a href="#" data-go="${view}" data-id="${id}">${esc(label)}</a>`;
function profileHtml(p) {
  const { av, roleLabel, stat } = ui(), me = ui().st.me;
  const gymLine = p.gym ? (p.gym.id && me.modules.gym_directory ? `${linkTo('gym', p.gym.id, p.gym.name)} ${p.gym.verified ? tick : ''}` : esc(p.gym.name)) : '<span class="mut">No home gym yet</span>';
  const head = `<div class="card profile-hero"><div class="row" style="gap:18px;align-items:center;flex-wrap:wrap">${av(p, 96)}<div style="flex:1;min-width:220px"><h1 style="margin:0">${esc(p.name)}</h1><p class="mut" style="margin:2px 0 8px">${roleLabel(p.role)}${p.joined ? ' · joined ' + fmtDate(p.joined) : ''}</p>
    ${p.limited ? '<p class="mut sm">This profile is private.</p>' : `<div class="pfacts"><div><span class="mut sm">Gym</span><br>${gymLine}</div>${p.role !== 'trainer' ? `<div><span class="mut sm">Personal trainer</span><br>${p.trainers.length ? p.trainers.map(t => linkTo('user', t.id, t.name)).join(', ') : '<span class="mut">Self-coached</span>'}</div>` : ''}${p.gyms_owned && p.gyms_owned.length ? `<div><span class="mut sm">Runs</span><br>${p.gyms_owned.map(g => linkTo('gym', g.id, g.name)).join(', ')}</div>` : ''}</div>
    ${p.bio ? `<p style="margin:10px 0 0">${esc(p.bio)}</p>` : ''}`}</div>
    ${p.mine ? '' : `<div class="row">${me.modules.gym_buddies && ['client', 'solo'].includes(me.role) && ['client', 'solo'].includes(p.role) ? (p.relation === 'buddy' ? '<span class="pill ok">Buddies</span>' : p.relation === 'sent' ? '<span class="pill">Request sent</span>' : p.relation === 'incoming' ? `<button class="btn s" data-go="buddies">Answer buddy request</button>` : `<button class="btn p s" data-act="breq" data-id="${p.id}">Add buddy</button>`) : ''}${me.role !== 'admin' ? `<button class="btn s ghost" data-report="user:${p.id}">Report</button>` : ''}</div>`}</div></div>`;
  if (p.limited) return head;
  const s = p.streaks;
  const stats = s ? `<div class="stats">${stat('Lv ' + s.level, s.level_name, s.points.toLocaleString('en-AU') + ' points', true)}${stat(s.week_streak + ' wk', 'Training streak', 'Best ' + s.best_week_streak + ' weeks')}${stat(s.day_streak + ' day' + (s.day_streak === 1 ? '' : 's'), 'Logging streak', 'Days in a row')}${stat(s.badges, 'Badges')}</div>` : '';
  const pbs = p.pbs ? `<div class="card"><h3>Personal bests</h3>${p.pbs.length ? `<table class="stack"><thead><tr><th>Exercise</th><th class="n">Est. 1RM</th><th class="n">Top weight</th></tr></thead><tbody>${p.pbs.map(b => `<tr><td>${esc(b.name)}</td><td class="n"><b>${b.e1rm} kg</b></td><td class="n">${b.top_weight} kg</td></tr>`).join('')}</tbody></table>` : '<p class="mut">No workouts logged yet.</p>'}</div>` : `<div class="card"><h3>Personal bests</h3><p class="mut">${esc(p.name.split(' ')[0])} keeps their lifts private.</p></div>`;
  const ch = p.challenges ? `<div class="card"><h3>Challenges</h3>${p.challenges.length ? `<ul class="list">${p.challenges.map(c => `<li><span><b>${esc(c.title)}</b><br><span class="mut sm">${c.status === 'finished' ? 'Finished ' + fmtDate(c.end) : c.status === 'upcoming' ? 'Starts soon' : 'Ends ' + fmtDate(c.end)}</span></span><span class="row">${c.rank ? `<span class="pill ${c.rank === 1 ? 'hot' : ''}">#${c.rank} of ${c.of}</span>` : ''}<span class="pill ${c.status === 'live' ? 'ok' : ''}">${c.status === 'live' ? 'Live' : c.status === 'upcoming' ? 'Upcoming' : 'Done'}</span></span></li>`).join('')}</ul>` : '<p class="mut">Not in any challenges yet.</p>'}</div>` : '';
  const rec = p.saved_recipes ? `<div class="card"><h3>Saved recipes</h3>${p.saved_recipes.length ? `<ul class="list">${p.saved_recipes.map(r => `<li style="cursor:pointer" data-go="recipe" data-id="${r.id}"><span>${esc(r.title)}</span>${r.kj != null ? `<span class="mut sm">${TH.energy(r.kj, me.energy_unit)} a serve</span>` : ''}</li>`).join('')}</ul>` : '<p class="mut">No saved recipes yet.</p>'}</div>` : '';
  const coach = p.coach ? `<div class="card"><h3>Coaching</h3>${p.coach.headline ? `<p style="margin:0 0 6px"><b>${esc(p.coach.headline)}</b></p>` : ''}<div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:8px">${p.coach.specialties.map(x => `<span class="pill">${esc(x)}</span>`).join('')}</div><p class="sm" style="margin:0">${p.coach.clients} active client${p.coach.clients === 1 ? '' : 's'}${p.coach.programs ? ` · ${p.coach.programs} program${p.coach.programs === 1 ? '' : 's'} for sale` : ''}</p>${p.coach.listed && me.modules.marketplace && !p.mine ? `<button class="btn s" style="margin-top:10px" data-go="trainerpage" data-id="${p.id}">See coaching options</button>` : ''}</div>` : '';
  return head + stats + `<div class="g2" style="align-items:start"><div>${coach}${pbs}</div><div>${ch}${rec}</div></div>`;
}
TH.VIEWS.user = async () => { const p = await A().profile(ui().st.p.id); if (p.mine) { ui().st.view = 'profile'; return TH.VIEWS.profile(); } return `<button class="btn s ghost" data-act="back">← Back</button><div style="margin-top:8px">${profileHtml(p)}</div>`; };
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-go="user"]'); if (t && ui().st.view !== 'user') TH.prevNav = [ui().st.view, { ...ui().st.p }]; }, true);
TH.ACTIONS.back = () => TH.prevNav ? ui().go(...TH.prevNav) : ui().go(ui().st.me.role === 'admin' ? 'users' : 'today');
const profileBase5 = TH.VIEWS.profile;
TH.VIEWS.profile = async () => {
  const me = ui().st.me, rest = await profileBase5();
  if (me.role === 'admin') return rest;
  const p = await A().profile(me.id), gl = me.modules.gym_directory ? (await A().gyms('')).gyms : [];
  const edit = `<form class="card" data-form="myprofile"><div class="ch"><h3>Edit your profile</h3><span class="mut sm">${me.modules.gym_buddies ? 'Who can see it: change this in Buddies' : ''}</span></div>
    <div class="row" style="gap:14px;margin:6px 0 12px">${ui().av(p, 64)}<div class="row"><label class="btn s">Change photo<input type="file" id="photo-in" accept="image/*" hidden></label>${p.photo ? '<button type="button" class="btn s ghost" data-act="rmphoto">Remove</button>' : ''}</div></div>
    <label class="f">About you<textarea name="bio" rows="2" maxlength="300" placeholder="Goals, favourite lifts, what you're training for">${esc(p.bio || '')}</textarea></label>
    <label class="f">Home gym<input name="gym" list="gymlist" value="${esc(p.gym ? p.gym.name : '')}" placeholder="Start typing your gym's name" maxlength="80"></label><datalist id="gymlist">${gl.map(g => `<option value="${esc(g.name)}">${esc(g.suburb)}</option>`).join('')}</datalist>
    <p class="mut sm" style="margin:4px 0 10px">${me.modules.gym_directory ? 'Pick your gym from the list to link your profile to its page. ' : ''}Your profile shows your streaks, challenges, saved recipes and personal bests.</p><button class="btn p">Save profile</button></form>`;
  const owned = me.modules.gym_directory ? (await A().gyms('')).gyms.filter(g => g.mine || (g.my_claim && g.my_claim.status !== 'rejected')) : [];
  const ownCard = owned.length ? `<div class="card"><h3>Your gym listing</h3><ul class="list">${owned.map(g => `<li><span><b>${esc(g.name)}</b><br><span class="mut sm">${g.verified ? 'Verified · renews ' + fmtDate(g.plan.renews) : g.mine ? 'Approved. Activate it to manage the listing.' : 'Claim waiting for an admin to check'}</span></span><button class="btn s ${g.mine && !g.verified ? 'p' : ''}" data-go="gym" data-id="${g.id}">${g.verified ? 'Manage' : 'Open'}</button></li>`).join('')}</ul></div>` : '';
  return profileHtml(p) + `<div class="g2" style="align-items:start"><div>${edit}</div><div>${ownCard}</div></div><h2 style="margin:22px 0 10px">Settings</h2>` + rest.replace(/<div class="head">[\s\S]*?<\/div><\/div><\/div>/, '');
};
TH.FORMS.myprofile = async fd => { await A().saveMyProfile({ bio: fd.bio, gym: fd.gym }); ui().toast('Profile saved'); return ui().render(); };
TH.CHANGES['photo-in'] = async t => { try { const { blob, dataUrl } = await squareImage(t.files[0]); await A().setPhoto(blob, dataUrl); ui().toast('Photo updated'); } catch (e) { ui().toast(e.message); } return ui().render(); };
TH.ACTIONS.rmphoto = async () => { await A().setPhoto(null, null); ui().toast('Photo removed'); return ui().render(); };

/* ---------- gym directory ---------- */
const gymBanner = (g, h = 140) => g.photo ? `<img src="${esc(g.photo)}" alt="" style="width:100%;height:${h}px;object-fit:cover;border-radius:12px;display:block">` : `<div class="gymban" style="height:${h}px">${esc(g.name.split(' ').map(w => w[0]).join('').slice(0, 3).toUpperCase())}</div>`;
TH.VIEWS.gyms = async () => { const { st } = ui(), r = await A().gyms(st.tab.gq || ''), me = st.me;
  return `<div class="head"><div><h1>Gyms</h1><p>Find a gym, see who trains there, and link it to your profile.</p></div></div>
  <form data-form="gsearch" class="row" style="margin-bottom:12px"><input name="q" type="search" value="${esc(st.tab.gq || '')}" placeholder="Search by name, suburb or postcode" style="max-width:360px;flex:1"><button class="btn">Search</button></form>
  <div class="g3">${r.gyms.map(g => `<div class="card" style="margin:0;cursor:pointer;padding:0;overflow:hidden" data-go="gym" data-id="${g.id}">${gymBanner(g, 110).replace('border-radius:12px', 'border-radius:0')}<div style="padding:14px"><div class="ch" style="margin-bottom:4px"><h3>${esc(g.name)}</h3>${g.featured && g.verified ? '<span class="pill hot">Featured</span>' : ''}</div><p class="mut sm" style="margin:0 0 8px">${esc(g.suburb)} ${esc(g.state)} ${esc(g.postcode)}</p><div class="row" style="flex-wrap:wrap;gap:6px">${g.verified ? tick : '<span class="pill">Unclaimed</span>'}<span class="mut sm">${g.members} member${g.members === 1 ? '' : 's'}${g.trainers ? ` · ${g.trainers} trainer${g.trainers === 1 ? '' : 's'}` : ''}</span></div></div></div>`).join('') || '<div class="empty">No gyms match.</div>'}</div>
  <div class="card" style="margin-top:16px"><h3>Own or manage a gym?</h3><p class="mut sm" style="margin:4px 0 0">Find your gym above and press “Claim this gym”. Once an admin checks it, a verified listing costs ${money(r.price)} a year. You can add photos, opening hours and an offer for members, and you show first in search.${me.role === 'admin' ? '' : ''}</p></div>`; };
TH.FORMS.gsearch = fd => { ui().st.tab.gq = fd.q; return ui().render(); };
TH.VIEWS.gym = async () => { const g = await A().gym(ui().st.p.id), me = ui().st.me, { av } = ui();
  const myGym = (await A().profile(me.id).catch(() => ({}))).gym, isMine = myGym && myGym.id === g.id;
  let owner = '';
  if (g.mine && !g.verified) owner = `<div class="card" style="border:2px solid var(--hot)"><h3>Your claim is approved</h3><p>Activate the verified listing for <b>${money(g.price)} a year</b> to edit it, add photos and an offer, and show first in search.</p><button class="btn p" data-act="paygym" data-id="${g.id}">Activate for ${money(g.price)} a year</button></div>`;
  else if (g.mine) owner = `<div class="card"><div class="ch"><h3>You manage this listing</h3><span class="mut sm">Renews ${fmtDate(g.plan.renews)}</span></div><button class="btn p s" data-go="gymedit" data-id="${g.id}">Edit listing</button></div>`;
  else if (g.my_claim && g.my_claim.status === 'pending') owner = '<div class="card"><span class="pill warn">Claim sent</span> <span class="mut sm">An admin is checking it. You\'ll see it on your Profile once it\'s approved.</span></div>';
  else if (g.claimable && me.role !== 'admin') owner = `<details class="card"><summary><b>Is this your gym? Claim it</b></summary><form data-form="claim" data-id="${g.id}" style="margin-top:10px"><p class="mut sm">An admin checks every claim. After approval, a verified listing is ${money(g.price)} a year.</p><div class="g2"><label class="f">Your name<input name="name" value="${esc(me.name)}" required></label><label class="f">Your role at the gym<input name="role" placeholder="e.g. Owner, Manager" required></label></div><label class="f">Phone at the gym<input name="phone" required></label><label class="f">Anything that helps us check<textarea name="message" rows="2" placeholder="e.g. email us from the gym's address"></textarea></label><button class="btn p" style="margin-top:8px">Send claim</button></form></details>`;
  return `<button class="btn s ghost" data-go="${me.role === 'admin' ? 'adirectory' : 'gyms'}">← ${me.role === 'admin' ? 'Gym directory' : 'All gyms'}</button>
  <div style="margin:10px 0">${gymBanner(g, 200)}</div>
  <div class="head"><div><h1>${esc(g.name)}</h1><p>${esc([g.address, g.suburb, g.state, g.postcode].filter(Boolean).join(', '))}</p></div><div class="row">${g.verified ? tick : '<span class="pill">Unclaimed listing</span>'}${['client', 'solo', 'trainer'].includes(me.role) ? (isMine ? '<span class="pill ok">Your gym</span>' : `<button class="btn s" data-act="setgym" data-v="${esc(g.name)}">Set as my gym</button>`) : ''}</div></div>
  ${owner}
  <div class="g2" style="align-items:start"><div>
    ${g.verified && g.offer ? `<div class="card" style="background:var(--hot-soft,#fff3ed)"><h3>Offer for Trainer Hub members</h3><p style="margin:0">${esc(g.offer)}</p></div>` : ''}
    <div class="card"><h3>About</h3>${g.description ? `<p style="white-space:pre-wrap">${esc(g.description)}</p>` : '<p class="mut">No description yet.</p>'}${g.amenities.length ? `<div class="row" style="flex-wrap:wrap;gap:6px">${g.amenities.map(a => `<span class="pill">${esc(a)}</span>`).join('')}</div>` : ''}
    <ul class="list" style="margin-top:10px">${g.hours ? `<li><span class="mut">Hours</span><span>${esc(g.hours)}</span></li>` : ''}${g.phone ? `<li><span class="mut">Phone</span><a href="tel:${esc(g.phone.replace(/\s/g, ''))}">${esc(g.phone)}</a></li>` : ''}${g.website ? `<li><span class="mut">Website</span><a href="${esc(g.website)}" target="_blank" rel="noopener nofollow">${esc(g.website.replace(/^https?:\/\//, ''))}</a></li>` : ''}</ul>
    ${g.verified ? '' : '<p class="mut sm" style="margin:10px 0 0">Listed by Trainer Hub. Details may be out of date until the gym claims this page.</p>'}</div></div>
  <div><div class="card"><div class="ch"><h3>Members who train here</h3><span class="mut sm">${g.members}</span></div>${g.member_list.length ? `<div class="row" style="flex-wrap:wrap;gap:10px">${g.member_list.map(u => `<span data-go="user" data-id="${u.id}" style="cursor:pointer;text-align:center;width:64px" title="${esc(u.name)}">${av(u, 44)}<span class="sm" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(u.name.split(' ')[0])}</span></span>`).join('')}</div>` : '<p class="mut">Nobody yet. Set it as your gym to be the first.</p>'}</div>
  ${g.trainer_list.length ? `<div class="card"><h3>Trainers here</h3><ul class="list">${g.trainer_list.map(t => `<li>${ui().person(t, 'Personal trainer')}<button class="btn s" data-go="user" data-id="${t.id}">Profile</button></li>`).join('')}</ul></div>` : ''}</div></div>`; };
TH.ACTIONS.setgym = async d => { const p = await A().profile(ui().st.me.id); await A().saveMyProfile({ bio: p.bio || '', gym: d.v }); ui().toast('Set as your gym'); return ui().render(); };
TH.FORMS.claim = async (fd, f) => { await A().claimGym(+f.dataset.id, fd); ui().toast('Claim sent. An admin will check it.'); return ui().render(); };
TH.ACTIONS.paygym = async d => { const g = await A().gym(+d.id); if (!(await ui().dialog(`Activate ${g.name}?`, `${money(g.price)} a year, renews automatically. ${A().demo ? 'Demo mode: no card is charged.' : 'You will pay securely with Stripe.'}`, 'Activate'))) return;
  const r = await A().payGym(+d.id); if (r.mode === 'stub') { ui().toast('Listing activated'); return ui().render(); } };
TH.VIEWS.gymedit = async () => { const g = await A().gym(ui().st.p.id);
  return `<button class="btn s ghost" data-go="gym" data-id="${g.id}">← Back to listing</button><div class="head" style="margin-top:8px"><h1>Edit ${esc(g.name)}</h1></div>
  <div class="card"><h3>Cover photo</h3><div style="margin:8px 0">${gymBanner(g, 160)}</div><label class="btn s">Upload a photo<input type="file" id="gymphoto-in" data-id="${g.id}" accept="image/*" hidden></label></div>
  <form data-form="gymedit" data-id="${g.id}"><div class="card"><label class="f">Gym name<input name="name" value="${esc(g.name)}" required maxlength="80"></label><label class="f">About the gym<textarea name="description" rows="4" maxlength="2000">${esc(g.description)}</textarea></label><label class="f">Offer for Trainer Hub members<input name="offer" value="${esc(g.offer)}" maxlength="200" placeholder="e.g. First week free"></label><label class="f">Opening hours<input name="hours" value="${esc(g.hours)}" maxlength="300"></label>
  <div class="g2"><label class="f">Phone<input name="phone" value="${esc(g.phone)}"></label><label class="f">Website<input name="website" value="${esc(g.website)}"></label></div>
  <div class="g2"><label class="f">Street address<input name="address" value="${esc(g.address)}"></label><label class="f">Suburb<input name="suburb" value="${esc(g.suburb)}" required></label></div><div class="g2"><label class="f">State<input name="state" value="${esc(g.state)}" maxlength="3"></label><label class="f">Postcode<input name="postcode" value="${esc(g.postcode)}" maxlength="4"></label></div>
  <div class="sm" style="margin:10px 0 4px"><b>Facilities</b></div><div class="row" style="flex-wrap:wrap;gap:10px">${TH.AMENITIES.map(a => `<label class="chk"><input type="checkbox" name="am:${esc(a)}" ${g.amenities.includes(a) ? 'checked' : ''}> ${esc(a)}</label>`).join('')}</div></div>
  <div class="row end"><button class="btn p">Save listing</button></div></form>`; };
TH.FORMS.gymedit = async (fd, f) => { const d = { ...fd, amenities: [...f.querySelectorAll('input[name^="am:"]')].filter(x => x.checked).map(x => x.name.slice(3)) }; for (const k of Object.keys(d)) if (k.startsWith('am:')) delete d[k];
  await A().saveGym(+f.dataset.id, d); ui().toast('Listing saved'); return ui().go('gym', { id: +f.dataset.id }); };
TH.CHANGES['gymphoto-in'] = async t => { try { const { blob, dataUrl } = await wideImage(t.files[0]); await A().setGymPhoto(+t.dataset.id, blob, dataUrl); ui().toast('Photo updated'); } catch (e) { ui().toast(e.message); } return ui().render(); };

/* ---------- admin: directory ---------- */
const parseCsv = text => { const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map(h => lc(h).replace(/[^a-z]/g, ''));
  return rows.filter(r => r.some(x => x.trim())).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()]))); };
TH.VIEWS.adirectory = async () => { const d = await A().adminGyms(), { stat } = ui();
  return `<div class="head"><div><h1>Gym directory</h1><p>Upload gyms for the directory. Gyms claim their listing, you check the claim, and they pay yearly to manage it.</p></div></div>
  <div class="stats">${stat(d.stats.listings, 'Listings')}${stat(d.stats.claimed, 'Claimed')}${stat(d.stats.paying, 'Paying gyms', '', true)}${stat(money(d.stats.arr), 'Yearly revenue', money(d.price) + ' per gym')}</div>
  ${d.claims.length ? `<div class="card" style="border:2px solid var(--hot)"><div class="ch"><h3>Claims to check</h3><span class="pill hot">${d.claims.length}</span></div>${d.claims.map(c => `<div class="qitem"><div class="body"><b>${esc(c.gym_name)}</b> <span class="mut sm">claimed ${fmtDate(c.created)}</span><p class="sm" style="margin:4px 0">${esc(c.name)} (${esc(c.role)}) · ${esc(c.phone)} · account ${esc(c.account)}, ${esc(c.email)}</p>${c.message ? `<p class="sm mut" style="margin:0">${esc(c.message)}</p>` : ''}</div><div class="row"><button class="btn d s" data-act="gclaim" data-id="${c.id}" data-v="0">Decline</button><button class="btn g s" data-act="gclaim" data-id="${c.id}" data-v="1">Approve</button></div></div>`).join('')}<p class="mut sm" style="margin:8px 0 0">Call the gym's listed number, not the one in the claim, before you approve.</p></div>` : ''}
  <div class="g2" style="align-items:start">
  <form class="card" data-form="gimport"><h3>Upload gyms (CSV)</h3><p class="mut sm">Columns: name, address, suburb, state, postcode, phone, website, description, amenities (split with ;). Name and suburb are required. Gyms already listed are skipped.</p><input type="file" id="gcsv-in" accept=".csv,text/csv"><textarea name="csv" rows="5" style="margin-top:8px;font-family:monospace;font-size:12px" placeholder="name,address,suburb,state,postcode,phone,website&#10;Example Gym,1 Main St,Paddington,QLD,4064,07 3000 0000,example.com"></textarea><button class="btn p" style="margin-top:8px">Import</button></form>
  <div><form class="card" data-form="gprice"><h3>Listing price</h3><div class="row"><label class="f" style="flex:1">A$ per year<input name="price" type="number" min="0" step="1" value="${d.price}"></label><button class="btn">Save</button></div><p class="mut sm" style="margin:4px 0 0">New price applies to new activations. Billed with Stripe.</p></form>
  <details class="card"><summary><b>Add one gym</b></summary><form data-form="gadd" style="margin-top:10px"><label class="f">Name<input name="name" required></label><div class="g2"><label class="f">Street address<input name="address"></label><label class="f">Suburb<input name="suburb" required></label></div><div class="g2"><label class="f">State<input name="state" value="QLD" maxlength="3"></label><label class="f">Postcode<input name="postcode" maxlength="4"></label></div><div class="g2"><label class="f">Phone<input name="phone"></label><label class="f">Website<input name="website"></label></div><button class="btn p" style="margin-top:8px">Add gym</button></form></details></div></div>
  <div class="card"><h3>All listings</h3><div class="scroll"><table class="stack"><thead><tr><th>Gym</th><th>Suburb</th><th>Status</th><th class="n">Members</th><th></th></tr></thead><tbody>${d.gyms.map(g => `<tr><td><a href="#" data-go="gym" data-id="${g.id}"><b>${esc(g.name)}</b></a></td><td>${esc(g.suburb)} ${esc(g.postcode)}</td><td>${g.verified ? `<span class="pill ok">Paying</span> <span class="mut sm">${esc(g.owner_name)} · renews ${fmtDate(g.plan.renews)}</span>` : g.owner ? `<span class="pill warn">Approved, not paid</span> <span class="mut sm">${esc(g.owner_name)}</span>` : '<span class="pill">Unclaimed</span>'}</td><td class="n">${g.members}</td><td class="n"><div class="row end">${g.verified ? `<button class="btn s ${g.featured ? 'g' : ''}" data-act="gfeature" data-id="${g.id}" data-v="${g.featured ? 0 : 1}">${g.featured ? '★ Featured' : 'Feature'}</button>` : ''}${g.owner ? `<button class="btn s ghost" data-act="gunclaim" data-id="${g.id}">Remove owner</button>` : ''}<button class="btn d s" data-act="gdel" data-id="${g.id}">Delete</button></div></td></tr>`).join('')}</tbody></table></div></div>`; };
TH.CHANGES['gcsv-in'] = async t => { const f = t.files[0]; if (!f) return; const txt = await f.text(); document.querySelector('[data-form=gimport] textarea').value = txt; };
TH.FORMS.gimport = async fd => { const rows = parseCsv(fd.csv || ''); if (!rows.length) return ui().toast('Paste or pick a CSV with a header row first.'); if (!('name' in rows[0])) return ui().toast('The CSV needs a "name" column.');
  const r = await A().importGyms(rows); ui().toast(`Added ${r.added} gym${r.added === 1 ? '' : 's'}${r.skipped ? `, skipped ${r.skipped}` : ''}`); return ui().render(); };
TH.FORMS.gprice = async fd => { await A().setGymPrice(fd.price); ui().toast('Price saved'); return ui().render(); };
TH.FORMS.gadd = async fd => { await A().addGym(fd); ui().toast('Gym added'); return ui().render(); };
TH.ACTIONS.gclaim = async d => { await A().answerClaim(+d.id, d.v === '1'); ui().toast(d.v === '1' ? 'Approved. They can now activate the listing.' : 'Claim declined'); return ui().render(); };
TH.ACTIONS.gfeature = async d => { await A().featureGym(+d.id, d.v === '1'); return ui().render(); };
TH.ACTIONS.gunclaim = async d => { if (!(await ui().dialog('Remove the owner?', 'The listing goes back to unclaimed. Cancel their Stripe subscription in Stripe if they are still paying.', 'Remove owner', true))) return; await A().unclaimGym(+d.id); ui().toast('Owner removed'); return ui().render(); };
TH.ACTIONS.gdel = async d => { if (!(await ui().dialog('Delete this gym?', 'It disappears from the directory. Profiles that name it keep the gym name as text.', 'Delete', true))) return; await A().deleteGym(+d.id); ui().toast('Deleted'); return ui().render(); };
}
