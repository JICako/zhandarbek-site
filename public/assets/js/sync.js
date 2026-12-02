/* Оқытушы ↔ білім алушы деректер алмасуы.
   Әдепкіде деректер осы құрылғының localStorage жадында тұрады (бір компьютерде жұмыс істейді).
   Құрылғылар арасында алмасу үшін assets/js/data/sync-config.js ішіне Firebase Realtime Database URL-ін жазыңыз (README қараңыз). */
(function () {
  if (window.PortalSync) return;
  const KEYS = ['portal_tgrades_v1', 'portal_msgs_v1', 'portal_ratings_v2', 'portal_tests_v1', 'portal_tresults_v1', 'portal_jedits_v1', 'portal_creds_v1', 'portal_files_v1', 'portal_extra_students_v1', 'portal_qbank_v1', 'portal_weak_v1', 'portal_lb_v1',
    /* теория өңдеулері, кері байланыс, жаңа топтар/журналдар, жылдық жоспарлар, тапсырмалар, ЖИ тексеру нәтижелері */
    'portal_theory_v1', 'portal_fb_v1', 'portal_groups_x_v1', 'portal_journals_x_v1', 'portal_yplans_v1', 'portal_tasks_x_v1', 'portal_subs_x_v1', 'portal_aichecks_v1', 'portal_sched_v1', 'portal_tarif_x_v1', 'portal_events_v1', 'portal_lplans_v1', 'portal_author_v1', 'portal_gamesx_v1'];
  const META = 'portal_sync_meta';
  const POLL = 15000;
  const st = { ok: null, last: 0, err: '' };
  let timer = null, busy = false;

  const rd = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  let warned = 0;
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { if (Date.now() - warned > 5000) { warned = Date.now(); try { window.Portal && Portal.toast('Браузер жады толы — соңғы өзгеріс сақталмады. Ескі файлдарды/деректерді өшіріңіз немесе «Бағалау → Байланыс режимі» арқылы экспорттаңыз.', 'fa-triangle-exclamation'); } catch (x) { } } return false; } };
  const safe = s => String(s).replace(/[^A-Za-z0-9_-]/g, '_');
  const stamp = r => r.upd || r.ts || 0;
  const emit = key => { try { window.dispatchEvent(new CustomEvent('portal-sync', { detail: { key } })); } catch (e) { } };

  function url() {
    if (window.PORTAL_SYNC_SERVER) return rd('portal_current_user_v1', null) ? window.PORTAL_SYNC_SERVER : '';
    const loc = rd('portal_sync_url', '');
    let u = (typeof loc === 'string' && loc) || (window.PORTAL_SYNC && window.PORTAL_SYNC.url) || '';
    u = String(u).trim().replace(/\.json$/i, '').replace(/\/+$/, '');
    return /^(https:\/\/|http:\/\/localhost)/i.test(u) ? u + '/portal' : '';
  }

  function all(key) {
    const a = rd(key, []);
    let dirty = false;
    a.forEach(r => { if (!r.uid) { r.uid = safe('f_' + (r.id || 'g') + '_' + (r.ts || Math.random().toString(36).slice(2))); r.upd = r.upd || r.ts || Date.now(); dirty = true; } });
    if (dirty) wr(key, a);
    return a;
  }
  const list = key => all(key).filter(r => !r.del);
  const meta = () => rd(META, {});

  function upsert(key, rec) {
    const a = all(key);
    rec.uid = safe(rec.uid || ('r_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)));
    rec.upd = Date.now(); rec.ts = rec.ts || rec.upd; delete rec.del;
    const i = a.findIndex(x => x.uid === rec.uid);
    if (i >= 0) a[i] = rec; else a.push(rec);
    wr(key, a); emit(key); push(key);
    return rec;
  }
  /* Өшіргенде жазбаның тек белгісі қалады (uid, del, upd) — мазмұны мен файлдары жадтан шынымен тазаланады */
  const tomb = r => ({ uid: r.uid, del: 1, upd: Date.now(), ts: r.ts || 0 });
  function remove(key, uid) {
    const a = all(key), i = a.findIndex(x => x.uid === uid); if (i < 0) return;
    a[i] = tomb(a[i]); wr(key, a); emit(key); push(key);
  }
  function removeMany(key, uids) {
    const set = new Set(uids), a = all(key); let n = 0;
    a.forEach((r, i) => { if (set.has(r.uid) && !r.del) { a[i] = tomb(r); n++; } });
    if (n) { wr(key, a); emit(key); push(key); }
    return n;
  }

  const fb = (key, method, body) => fetch(url() + '/' + key + '.json', { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });

  async function push(key) {
    if (!url()) return;
    try {
      const m = meta(), since = (m[key] && m[key].pushed) || 0, a = all(key).filter(r => stamp(r) > since);
      if (!a.length) return;
      const map = {}; a.forEach(r => map[r.uid] = r);
      const res = await fb(key, 'PATCH', map);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      m[key] = Object.assign(m[key] || {}, { pushed: Math.max(...a.map(stamp)) }); wr(META, m);
      st.ok = true; st.err = '';
    } catch (e) { st.ok = false; st.err = String(e.message || e); }
  }
  async function pull(key) {
    if (!url()) return false;
    try {
      const res = await fetch(url() + '/' + key + '.json');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const remote = await res.json(); st.ok = true; st.err = ''; st.last = Date.now();
      if (!remote) return false;
      const a = all(key), by = new Map(a.map(r => [r.uid, r])); let changed = false;
      Object.values(remote).forEach(r => {
        if (!r || !r.uid) return;
        if (!r.tags) r.tags = []; if (!r.crit) r.crit = {};
        const l = by.get(r.uid);
        if (!l) { a.push(r); by.set(r.uid, r); changed = true; } else if (stamp(r) > stamp(l)) { a[a.indexOf(l)] = r; changed = true; }
      });
      if (changed) { wr(key, a); emit(key); }
      return changed;
    } catch (e) { st.ok = false; st.err = String(e.message || e); return false; }
  }
  async function sync() {
    if (!url() || busy) return; busy = true;
    try { for (const k of KEYS) { await pull(k); } for (const k of KEYS) { const m = meta(); const a = all(k); if (a.some(r => stamp(r) > ((m[k] && m[k].pushed) || 0))) await push(k); } }
    finally { busy = false; }
  }
  function start() {
    if (timer || !url()) return;
    sync(); timer = setInterval(() => { if (!document.hidden) sync(); }, POLL);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  }
  async function test(u) {
    u = String(u || '').trim().replace(/\.json$/i, '').replace(/\/+$/, '');
    if (!/^(https:\/\/|http:\/\/localhost)/i.test(u)) return { ok: false, msg: 'URL https:// деп басталуы керек.' };
    try {
      const put = await fetch(u + '/portal/ping.json', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: Date.now() }) });
      if (!put.ok) return { ok: false, msg: 'Жазу мүмкін емес (HTTP ' + put.status + '). Firebase ережелерін (Rules) тексеріңіз.' };
      const get = await fetch(u + '/portal/ping.json');
      return get.ok ? { ok: true, msg: 'Байланыс орнады: оқу және жазу жұмыс істейді.' } : { ok: false, msg: 'Оқу мүмкін емес (HTTP ' + get.status + ').' };
    } catch (e) { return { ok: false, msg: 'Желі қатесі: ' + (e.message || e) }; }
  }

  /* ---------- Оқылмаған хабарламалар / бағалар ---------- */
  const seenAll = () => rd('portal_seen_v1', {});
  function seenOf(u) { const s = seenAll()[u.id] || {}; return { g: s.g || {}, m: s.m || {} }; }
  function markSeen(u, kind, id, ts) { const s = seenAll(); const x = s[u.id] = s[u.id] || { g: {}, m: {} }; x[kind] = x[kind] || {}; x[kind][id] = ts || Date.now(); wr('portal_seen_v1', s); }
  function unread(u) {
    if (!u) return { grades: 0, msgs: 0, total: 0 };
    const sn = seenOf(u), msgs = list('portal_msgs_v1');
    if (u.role === 'student') {
      const grades = list('portal_tgrades_v1').filter(g => g.sid === u.id && !(sn.g[g.uid] >= stamp(g))).length;
      const last = sn.m[u.id] || 0, m = msgs.filter(x => x.sid === u.id && x.from === 'teacher' && x.ts > last).length;
      const done = new Set(list('portal_tresults_v1').filter(r => r.sid === u.id).map(r => r.tid)), now = Date.now();
      const tests = list('portal_tests_v1').filter(t => t.open !== false && (t.groups || []).includes(u.group) && !done.has(t.uid) && !(t.deadline && t.deadline < now) && !(t.start && t.start > now)).length;
      const fb = fbUnread(u);
      return { grades, msgs: m, tests, fb, total: grades + m + tests + fb };
    }
    const bySid = {}; msgs.filter(x => x.from === 'student').forEach(x => { if (x.ts > (sn.m[x.sid] || 0)) bySid[x.sid] = (bySid[x.sid] || 0) + 1; });
    const m = Object.values(bySid).reduce((a, b) => a + b, 0), fb = fbUnread(u);
    return { grades: 0, msgs: m, bySid, fb, total: m + fb };
  }
  /* Кері байланыс (keri.html): жауабы оқылмаған өтініштер саны */
  function fbUnread(u) {
    const seen = rd('portal_fb_seen_v1', {})[u.id] || {}, isT = u.role === 'teacher';
    return list('portal_fb_v1').filter(t => t.kind === 'th' && (isT || t.sid === u.id) && t.lastFrom && t.lastFrom !== (isT ? 'teacher' : 'student') && (t.lastTs || 0) > (seen[t.uid] || 0)).length;
  }

  /* Файл арқылы алмасу */
  const exportAll = () => { const o = { app: 'portal', v: 1, at: Date.now() }; KEYS.forEach(k => o[k] = all(k)); return o; };
  function importAll(o) {
    let n = 0; if (!o || o.app !== 'portal') return -1;
    KEYS.forEach(k => {
      if (!Array.isArray(o[k])) return;
      const a = all(k), by = new Map(a.map(r => [r.uid, r]));
      o[k].forEach(r => { if (!r || !r.uid) return; const l = by.get(r.uid); if (!l) { a.push(r); n++; } else if (stamp(r) > stamp(l)) { a[a.indexOf(l)] = r; n++; } });
      wr(k, a); emit(k);
    });
    return n;
  }

  window.addEventListener('storage', e => { if (KEYS.includes(e.key) || e.key === 'portal_seen_v1' || e.key === 'portal_fb_seen_v1') emit(e.key); });
  window.PortalSync = { KEYS, list, all, upsert, remove, removeMany, sync, start, test, url, exportAll, importAll, status: () => Object.assign({ mode: url() ? 'online' : 'local' }, st), unread, markSeen, seenOf };
  start();
})();
