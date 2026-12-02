/* Сұрақ банкі: оқытушы бекіткен сұрақтар ғана білім алушыға барады.
   Күй көздері (кейінгісі басым): 1) data/qbank-published.js (сайтпен бірге жарияланатын файл — серверсіз де жұмыс істейді),
   2) PortalSync 'portal_qbank_v1' (Firebase қосылса, барлық құрылғыға жетеді; әйтпесе — тек осы браузерде).
   Оқытушы өзі барлық (жасырылмаған) сұрақты көреді. Түзетілген сұрақ (ed) түпнұсқаны ауыстырады. */
(function () {
  'use strict';
  const KEY = 'portal_qbank_v1';
  const hash = s => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
  const qid = (subj, text) => 'q_' + String(subj).replace(/[^A-Za-z0-9]/g, '') + '_' + hash(subj + '|' + text);
  const pub = () => window.QBANK_PUBLISHED || { enforce: true, all: {}, items: {} };
  const user = () => { try { return window.Portal && Portal.Auth.user(); } catch (e) { return null; } };
  const isTeacher = () => { const u = user(); return !!u && u.role === 'teacher'; };

  function state() {
    const p = pub(), items = Object.assign({}, p.items || {}); let cfg = { enforce: p.enforce !== false, all: Object.assign({}, p.all || {}) };
    try { if (window.PortalSync) PortalSync.list(KEY).forEach(r => { if (r.uid === 'cfg') { if (typeof r.enforce === 'boolean') cfg.enforce = r.enforce; cfg.all = Object.assign(cfg.all, r.all || {}); } else items[r.uid] = r; }); } catch (e) { }
    return { cfg, items };
  }
  const status = (st, subj, id) => { const r = st.items[id]; if (r && r.st) return r.st; return st.cfg.all[subj] ? 'ok' : 'new'; };
  const gate = () => !isTeacher();            // тексеру тек білім алушыға (және қонаққа) қолданылады

  /* Бір элементті өңдеу: null — көрсетпеу; әйтпесе (түзетілген) элемент */
  function pass(st, subj, id, item, edit) {
    const s = status(st, subj, id); if (s === 'hide') return null;
    if (gate() && st.cfg.enforce && s !== 'ok') return null;
    const r = st.items[id]; return r && r.ed ? edit(item, r.ed) : item;
  }
  /* {q, c, w[], ex?} */
  function filterBank(subj, arr) {
    const st = state(); return arr.map(it => pass(st, subj, qid(subj, it.q), it, (o, e) => Object.assign({}, o, { q: e.q || o.q, c: e.c || o.c, w: (e.w && e.w.length ? e.w : o.w) }))).filter(Boolean);
  }
  /* [термин, анықтама] */
  function filterTerms(subj, arr) {
    const st = state(); return arr.map(t => pass(st, subj, qid(subj, 'T:' + t[0]), t, (o, e) => [e.q || o[0], e.c || o[1]])).filter(Boolean);
  }
  /* test.js: {t, c, w[], s} */
  function filterTest(subj, arr) {
    const st = state(); return arr.map(it => pass(st, subj, qid(subj, it.t), it, (o, e) => Object.assign({}, o, { t: e.q || o.t, c: e.c || o.c, w: (e.w && e.w.length ? e.w : o.w) }))).filter(Boolean);
  }
  const studentOk = (subj, id) => { const st = state(), s = status(st, subj, id); return s !== 'hide' && (!st.cfg.enforce || s === 'ok'); };
  const visible = (subj, text) => { const st = state(), s = status(st, subj, qid(subj, text)); return s !== 'hide' && !(gate() && st.cfg.enforce && s !== 'ok'); };

  /* ---------- Оқытушы үшін API ---------- */
  function set(subj, id, patch) {
    const st = state(), cur = st.items[id] || {}; const rec = Object.assign({}, cur, patch, { uid: id, subj, ts: Date.now() }); delete rec.upd;
    if (window.PortalSync) PortalSync.upsert(KEY, rec); return rec;
  }
  function setCfg(patch) {
    const cur = (window.PortalSync && PortalSync.list(KEY).find(r => r.uid === 'cfg')) || { uid: 'cfg', all: {} };
    const rec = Object.assign({}, cur, patch, { uid: 'cfg', all: Object.assign({}, cur.all || {}, patch.all || {}) }); if (window.PortalSync) PortalSync.upsert(KEY, rec); return rec;
  }
  function clear(id) { if (window.PortalSync) PortalSync.remove(KEY, id); }
  function exportPublished() {
    const st = state(), items = {}; Object.entries(st.items).forEach(([k, r]) => { items[k] = { st: r.st, subj: r.subj, ed: r.ed || undefined }; });
    return `/* Сұрақ банкі: оқытушы бекіткен күй. Автоматты түрде жасалды (suraktar.html → «Жариялау»), ${new Date().toISOString().slice(0, 10)}. */\nwindow.QBANK_PUBLISHED = ${JSON.stringify({ enforce: st.cfg.enforce, all: st.cfg.all, items })};\n`;
  }
  window.QBank = { KEY, qid, state, status: (subj, id) => status(state(), subj, id), filterBank, filterTerms, filterTest, visible, studentOk, set, setCfg, clear, exportPublished, gate };
})();
