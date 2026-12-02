/* Бейімделу: білім алушының қате жауаптарын жинау және «қателермен жұмыс» мазмұнын құру.
   Деректер PortalSync 'portal_weak_v1' ішінде (бір студентке бір жазба: wk_<id>); оқытушы да көре алады (Firebase қосылса).
   Элемент: id → [қате саны, дұрыс саны, соңғы уақыт, пән]. «Әлсіз» — қате саны дұрыс санынан кем емес. */
(function () {
  'use strict';
  const KEY = 'portal_weak_v1';
  const me = () => { try { return Portal.Auth.user(); } catch (e) { return null; } };
  const uidOf = u => 'wk_' + String(u.id).replace(/[^A-Za-z0-9]/g, '');
  const QB = () => window.QBank;
  const qid = (s, t) => (QB() ? QB().qid(s, t) : s + '|' + t);

  function mine(u) { u = u || me(); if (!u || !window.PortalSync) return { items: {} }; return PortalSync.list(KEY).find(r => r.uid === uidOf(u)) || { items: {} }; }
  let timer = 0, pending = null;
  function flush() { const u = me(); if (!u || !pending) return; const rec = Object.assign({ items: {} }, mine(u), { uid: uidOf(u), sid: u.id, name: u.fullname, group: u.group || '' }); rec.items = pending; pending = null; PortalSync.upsert(KEY, rec); }
  function note(subj, text, ok, id) {
    const u = me(); if (!u || u.role !== 'student' || !window.PortalSync) return;
    id = id || qid(subj, text); pending = pending || Object.assign({}, mine(u).items || {});
    const it = pending[id] ? pending[id].slice() : [0, 0, 0, subj]; if (ok) it[1]++; else it[0]++; it[2] = Date.now(); it[3] = subj; pending[id] = it;
    clearTimeout(timer); timer = setTimeout(flush, 1200);
  }
  const noteQ = (q, ok) => { if (q && q.qid && q.subj) note(q.subj, q.q, ok, q.qid); };
  addEventListener('beforeunload', flush);

  /* Барлық сұрақ индексі: id → {subj, q, c, w, ex} (түзетілген мәтіннің id-і де тіркеледі) */
  let idx = null;
  function index() {
    if (idx) return idx; idx = {}; const add = (s, q, c, w, ex) => { idx[qid(s, q)] = { subj: s, q, c, w, ex }; };
    Object.entries(window.GAME_TERMS || {}).forEach(([s, arr]) => arr.forEach((t, i) => { const others = arr.filter((_, j) => j !== i).sort(() => Math.random() - .5).slice(0, 3).map(x => x[1]); if (others.length >= 3) idx[qid(s, 'T:' + t[0])] = { subj: s, q: `«${t[0]}» термині нені білдіреді?`, c: t[1], w: others, vq: 'T:' + t[0] }; }));
    (window.TEST_QUESTIONS || []).forEach(x => add('akt', x.text, x.options[x.answer], x.options.filter((_, i) => i !== x.answer)));
    Object.entries(window.TEST_BANKS_EXTRA || {}).forEach(([s, arr]) => arr.forEach(r => add(s, r[0], r[1], r.slice(2))));
    if (QB()) { const st = QB().state(); Object.entries(st.items).forEach(([id, r]) => { if (r.ed && idx[id]) idx[qid(r.subj, r.ed.q)] = Object.assign({}, idx[id], { q: r.ed.q, c: r.ed.c || idx[id].c, w: (r.ed.w && r.ed.w.length ? r.ed.w : idx[id].w) }); }); }
    return idx;
  }
  const isWeak = it => it[0] > 0 && it[0] >= it[1];
  function list(u) {
    const ix = index(), items = mine(u).items || {};
    return Object.entries(items).filter(([id, it]) => isWeak(it) && ix[id] && (!QB() || QB().visible(ix[id].subj, ix[id].vq || ix[id].q))).map(([id, it]) => Object.assign({ id, wrong: it[0], right: it[1], ts: it[2] }, ix[id])).sort((a, b) => (b.wrong - b.right) - (a.wrong - a.right) || b.ts - a.ts);
  }
  function bySubject(u) {
    const out = {}; Object.values(mine(u).items || {}).forEach(it => { const s = it[3]; if (!s) return; const o = out[s] = out[s] || { right: 0, wrong: 0, weak: 0, asked: 0 }; o.right += it[1]; o.wrong += it[0]; o.asked += 1; if (isWeak(it)) o.weak++; });
    Object.values(out).forEach(o => { const n = o.right + o.wrong; o.pct = n ? Math.round(o.right / n * 100) : null; }); return out;
  }
  /* Ойын пакеті түрінде («Менің қателерім») */
  function pack() {
    const l = list(); if (l.length < 4) return null;
    return { id: 'weak', kind: 'weak', title: 'Менің қателерім: қайта жаттығу', short: 'Менің қателерім', icon: 'fa-bug', color: '#f87171', terms: [], art: '', bank: l.slice(0, 40).map(x => ({ q: x.q, c: x.c, w: x.w, ex: 'Бұрын қате жібергенсіз — есте сақтаңыз: ' + x.c, qid: x.id, subj: x.subj })) };
  }
  /* test.js үшін: {t, c, w[], s} */
  const testItems = () => list().map(x => ({ t: x.q, c: x.c, w: x.w, s: x.subj, qid: x.id }));
  window.Weak = { note, noteQ, list, bySubject, pack, testItems, mine, flush, KEY };
})();
