/* Апталық рейтинг: студент XP-сі (ойындар + тірі жарыс) апта бойынша PortalSync 'portal_lb_v1' ішіне жазылады.
   Топтар арасындағы турнир — топтағы белсенді студенттердің орташа XP-і. Firebase қосылмаса, рейтинг тек осы құрылғыдағы деректен тұрады. */
(function () {
  'use strict';
  const KEY = 'portal_lb_v1';
  const week = (d = new Date()) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - y0) / 864e5 + 1) / 7)).padStart(2, '0'); };
  const me = () => { try { return Portal.Auth.user(); } catch (e) { return null; } };
  const S = () => window.PortalSync;
  function add(xp, kind) {
    const u = me(); if (!u || u.role !== 'student' || !S() || !(xp > 0)) return;
    const w = week(), uid = 'lb_' + String(u.id).replace(/[^A-Za-z0-9]/g, '') + '_' + w.replace('-', ''), cur = S().list(KEY).find(r => r.uid === uid) || { xp: 0, games: 0, live: 0 };
    S().upsert(KEY, { uid, sid: u.id, name: u.fullname, group: u.group || '', week: w, xp: cur.xp + Math.round(xp), games: cur.games + 1, live: (cur.live || 0) + (kind === 'live' ? Math.round(xp) : 0) });
  }
  const rows = w => (S() ? S().list(KEY) : []).filter(r => r.week === (w || week()));
  const top = (w, n) => rows(w).sort((a, b) => b.xp - a.xp).slice(0, n || 10);
  function groups(w) {
    const m = {}; rows(w).forEach(r => { const g = r.group || '—'; const o = m[g] = m[g] || { group: g, xp: 0, n: 0 }; o.xp += r.xp; o.n++; });
    return Object.values(m).map(o => Object.assign(o, { avg: Math.round(o.xp / o.n) })).sort((a, b) => b.avg - a.avg);
  }
  window.LB = { KEY, week, add, rows, top, groups };
})();
