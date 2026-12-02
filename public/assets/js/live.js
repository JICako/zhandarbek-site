/* Сынып жарысы (Kahoot түріндегі тірі викторина): тасымалдау қабаты + ұпай есептеу.
   Тасымал: PortalSync Firebase URL-і қосылса — Firebase REST (барлық құрылғы); әйтпесе localStorage (тек осы браузердегі қойындылар — демо).
   Бөлме құрылымы: { state:{…оқытушы}, players:{<id>:{…өз жазбасы}}, board:{…оқытушы} } */
(function () {
  'use strict';
  const LS = 'portal_live_';
  const base = () => { try { return (window.PortalSync && PortalSync.url && PortalSync.url()) || ''; } catch (e) { return ''; } };
  const online = () => !!base();
  const url = (code, path) => `${base()}/live_${code}${path ? '/' + path : ''}.json`;
  const rd = code => { try { return JSON.parse(localStorage.getItem(LS + code)) || {}; } catch (e) { return {}; } };
  const wr = (code, o) => { try { localStorage.setItem(LS + code, JSON.stringify(o)); } catch (e) { } };

  async function get(code, path) {
    if (online()) { try { const r = await fetch(url(code, path), { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
    let o = rd(code); (path ? path.split('/') : []).forEach(k => { o = o == null ? null : o[k]; }); return o === undefined ? null : o;
  }
  async function put(code, path, val) {
    if (online()) { try { await fetch(url(code, path), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val) }); return true; } catch (e) { return false; } }
    const root = rd(code), ks = path.split('/'); let o = root; ks.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; }); o[ks[ks.length - 1]] = val; wr(code, root); return true;
  }
  const del = code => { if (online()) fetch(url(code, ''), { method: 'DELETE' }).catch(() => { }); else try { localStorage.removeItem(LS + code); } catch (e) { } };
  const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join(''); };

  /* Ұпай: жылдам жауап көбірек. 500–1000; қатарынан дұрыс жауапқа бонус (макс +200) */
  const points = (ms, limitMs, streak) => Math.round(1000 - 500 * Math.min(1, Math.max(0, ms) / limitMs)) + Math.min(streak, 4) * 50;

  /* Раунд соңында: ұпай, қатар, командалар. rows: {sid→row}, answers: players, q: {a}, qi */
  function score(rows, players, qi, correct, limitMs) {
    let right = 0, n = 0;
    Object.entries(players || {}).forEach(([sid, p]) => {
      const row = rows[sid] = rows[sid] || { sid, name: p.name, group: p.group || '', team: p.team || '', score: 0, correct: 0, streak: 0 };
      row.name = p.name; row.team = p.team || row.team; row.group = p.group || row.group;
      const a = p.ans && p.ans[qi]; if (a) n++;
      if (a && a[0] === correct) { right++; row.streak++; row.correct++; row.last = points(a[1], limitMs, row.streak - 1); row.score += row.last; }
      else { row.streak = 0; row.last = 0; }
    });
    return { right, n };
  }
  function teams(rows, mode) {
    if (mode === 'solo') return null; const m = {};
    Object.values(rows).forEach(r => { const t = mode === 'groups' ? (r.group || '—') : (r.team || '—'); const o = m[t] = m[t] || { name: t, score: 0, n: 0 }; o.score += r.score; o.n++; });
    return Object.values(m).map(o => Object.assign(o, { avg: Math.round(o.score / o.n) })).sort((a, b) => b.avg - a.avg);
  }
  window.Live = { online, get, put, del, newCode, points, score, teams, base };
})();
