/* Тарификация: сағат есебі. Журналға енгізілген әр күн = 1 сабақ = 2 сағат.
   journal.js (журнал карточкасы) және tarif.js (Тарификация беті) ортақ пайдаланады. */
(function () {
  'use strict';
  const PER = 2, CK = 'portal_tarif_v1', EK = 'portal_journal_edits_v3', SK = 'portal_jedits_v1';
  /* Оқытушы берген пән сағаттары (оқу жұмыс бағдарламасы бойынша) */
  const SUBJECTS = [
    { id: 'scratch', short: 'ОН 3.4 Scratch', title: 'ОН 3.4 Scratch программалау ортасында ойынды жобалау', hours: 36, plan: 'rp-on-3-4-scratch', color: '#fb923c' },
    { id: 'dk', short: 'ОН 2.2 Дербес компьютер', title: 'ОН 2.2 Дербес компьютер құралдарының жұмыс жасау принципін, программалық қамсыздандыру қызметін жүзеге асыру', hours: 36, plan: 'rp-on-2-2-dk', color: '#34d399' },
    { id: 'akt', short: 'ОН 2.1 АКТ', title: 'ОН 2.1 Ақпараттық коммуникациялық технологиялар негіздерін меңгеру', hours: 72, plan: 'akt-veb-portal-rp', color: '#22d3ee' },
    { id: 'web', short: 'ОН 2.2 Веб-порталдар', title: 'ОН 2.2 Ақпараттық-анықтамалық және интерактивті веб-порталдардың қызметтерін пайдалану', hours: 48, plan: 'akt-veb-portal-rp', color: '#7c5cff' },
    { id: 'inf', short: 'Информатика', title: 'Информатика', hours: 36, plan: 'rp-informatika', color: '#f472b6' },
    /* ИФ-415 тобының пәндері */
    { id: 'cpp', short: 'ОН 3.6 C++, HTML', title: 'ОН 3.6 C++, HTML тілдерінде программалар құру', hours: 24, plan: '', color: '#38bdf8' },
    { id: 'net', short: 'ОН 5.1 Желілік технологиялар', title: 'ОН 5.1 Желілік технологиялар және жүйелік басқаруды ұйымдастыру', hours: 24, plan: '', color: '#f59e0b' },
    { id: 'webdev', short: 'ОН 5.4 Web технологиялары', title: 'ОН 5.4 Web (веб) технологияларды қолдану', hours: 48, plan: '', color: '#10b981' },
    /* ИФ-320 тобының пәні */
    { id: 'python', short: 'Python', title: 'Python программалау тілі', hours: 48, plan: '', color: '#facc15' }
  ];
  /* Тарификация пәні → теория модулі (журналда күн қойғанда тақырып тізімі осы модульден алынады) */
  const MOD = { scratch: 'scratch', dk: 'komp', akt: 'akt', web: 'web', inf: 'inf', cpp: 'cpp', net: 'net', webdev: 'webdev' };
  /* Оқытушы Теория бөлімінде қосқан пәндер де тарификацияға қосылады (id: 'm:<модуль>') */
  try { (window.TheoryEdits ? window.TheoryEdits.of(null, 'mod') : []).forEach(r => { if (r.hidden || !r.mid || r.builtin || (window.PORTAL_BUILTIN_MODULE_IDS || []).includes(r.mid)) return; const id = 'm:' + r.mid; if (SUBJECTS.some(s => s.id === id)) return; SUBJECTS.push({ id, short: ((r.code && r.code !== 'Пән' ? r.code + ' ' : '') + (r.short || r.title)).slice(0, 60), title: r.title, hours: +r.hours || 36, sem: r.sem || '', plan: '', color: r.color || '#a78bfa', custom: true }); MOD[id] = r.mid; }); } catch (e) { }
  /* Теорияда өзгертілген сағат/семестр (бар пәндер үшін) және өшірілген пәндер */
  try {
    const HM = window.PORTAL_HIDDEN_MODULES || new Set(), mods = window.PORTAL_MODULES_ALL || [];
    for (let i = SUBJECTS.length - 1; i >= 0; i--) { const s = SUBJECTS[i], mid = MOD[s.id]; if (mid && HM.has(mid)) { SUBJECTS.splice(i, 1); continue; } const m = mid && mods.find(x => x.id === mid); if (m) { if (+m.hours > 0) s.hours = +m.hours; if (m.sem) s.sem = m.sem; } }
  } catch (e) { }
  /* Тарификацияға оқытушы енгізген өзгерістер (portal_tarif_x_v1):
     subj — жаңа пән; subjedit — пән атауы/семестрі; subjhide — пәнді тарификациядан алу;
     row — қолмен қосылған қатар (топ × пән, сағат); adj — қатардың сағатын түзету (±); rowhide — қатарды алу */
  const XK = 'portal_tarif_x_v1';
  const xrecs = () => { try { return window.PortalSync ? PortalSync.list(XK) : (JSON.parse(localStorage.getItem(XK)) || []).filter(r => r && !r.del); } catch (e) { return []; } };
  try {
    const X = xrecs();
    X.filter(r => r.kind === 'subj' && r.sid && !SUBJECTS.some(s => s.id === r.sid)).forEach(r => SUBJECTS.push({ id: r.sid, short: r.short, title: r.title || r.short, hours: +r.hours || 36, sem: r.sem || '', plan: '', color: r.color || '#94a3b8', custom: true, tarif: r.uid }));
    X.filter(r => r.kind === 'subjedit').forEach(r => { const s = SUBJECTS.find(x => x.id === r.sid); if (s) { if (r.short) s.short = r.short; if (r.title) s.title = r.title; if (r.sem !== undefined) s.sem = r.sem; s.edited = r.uid; } });
    const HS = new Set(X.filter(r => r.kind === 'subjhide').map(r => r.sid));
    for (let i = SUBJECTS.length - 1; i >= 0; i--) if (HS.has(SUBJECTS[i].id)) SUBJECTS.splice(i, 1);
  } catch (e) { }
  const xsave = rec => window.PortalSync ? PortalSync.upsert(XK, rec) : null;
  const xremove = uid => window.PortalSync && PortalSync.remove(XK, uid);
  const moduleOf = sid => MOD[sid] || (String(sid || '').startsWith('m:') ? sid.slice(2) : '');
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const cfg = () => Object.assign({ hours: {}, map: {} }, rd(CK, {}));
  const saveCfg = c => { try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) { } };
  const hoursOf = id => { const c = cfg(), s = SUBJECTS.find(x => x.id === id); return s ? (+c.hours[id] > 0 ? +c.hours[id] : s.hours) : 0; };
  const jkey = j => j.group + '|' + j.code;

  /* Журнал → пән: код/атау бойынша автоматты, қолмен таңдау басым */
  function auto(j) {
    const t = (j.code + ' ' + j.subject).toLowerCase().replace(/\s+/g, ' ');
    if (/python|питон/.test(t)) return 'python';
    if (/он\s?5\.4|web \(веб\)/.test(t)) return 'webdev';
    if (/он\s?5\.1|желілік технологиялар/.test(t)) return 'net';
    if (/он\s?3\.6|c\+\+/.test(t)) return 'cpp';
    if (/он\s?3\.4|scratch/.test(t)) return 'scratch';
    if (/он\s?2\.1/.test(t)) return 'akt';
    if (/он\s?2\.2/.test(t) && /веб|анықтамалық|интерактивті/.test(t)) return 'web';
    if (/он\s?2\.2|он\s?1\.2|дербес/.test(t)) return 'dk';
    if (/информатика/.test(t)) return 'inf';
    return '';
  }
  const subjectOf = j => { const m = cfg().map[jkey(j)]; return m === '-' ? '' : (m || j.sid || auto(j)); };

  /* Оқытушы түзетулері (қосылған күндер) — journal.js-пен бірдей көз */
  function edits() {
    const out = Object.assign({}, rd(EK, {}));
    try { if (window.PortalSync) PortalSync.list(SK).forEach(r => { if (r.j && !out[r.j]) out[r.j] = { cells: r.cells || {}, cols: r.cols || [], topics: r.topics || {}, slots: r.slots || {}, hide: r.hide || [] }; }); } catch (e) { }
    return out;
  }
  /* Журналдағы сабақ күндері (бастапқы + қосылған), реттелген */
  function dates(j, ed) {
    const e = (ed || edits())[jkey(j)] || { cols: [] }, tp = e.topics || {}, sl = e.slots || {};
    const cols = [...j.cols.map((c, i) => ({ k: 'c' + i, d: c.d || null, n: c.n || 1, l: c.l || '', t: tp['c' + i] || '', slot: sl['c' + i] || null })), ...(e.cols || []).map(c => ({ k: c.id, d: c.d, n: 1, l: '', t: tp[c.id] || c.t || '', slot: sl[c.id] || null, added: 1 }))];
    cols.sort((a, b) => (a.d || '9999').localeCompare(b.d || '9999') || a.n - b.n);
    const hid = new Set(e.hide || []);
    return hid.size ? cols.filter(c => !hid.has(c.k)) : cols;
  }
  const lessons = (j, ed) => dates(j, ed).length;
  const done = (j, ed) => lessons(j, ed) * PER;

  /* Бір журнал бойынша есеп (журнал беті үшін) */
  function forJournal(j) {
    const sid = subjectOf(j), plan = sid ? hoursOf(sid) : 0, n = lessons(j), d = n * PER;
    return { sid, subject: SUBJECTS.find(s => s.id === sid) || null, plan, lessons: n, done: d, left: Math.max(0, plan - d), over: plan && d > plan ? d - plan : 0, need: plan / PER, pct: plan ? Math.min(100, Math.round(d / plan * 100)) : 0 };
  }

  /* Тарификация кестесі: топ × пән қатарлары */
  const NORM = s => String(s || '').toLowerCase().replace(/\s+/g, ' ');
  function subjFromText(s) {
    const t = NORM(s), ex = SUBJECTS.find(x => NORM(x.short) === t || NORM(x.title) === t); if (ex) return ex.id;
    if (/python|питон/.test(t)) return 'python';
    if (/он\s?5\.4|web \(веб\)|web технологиялары/.test(t)) return 'webdev';
    if (/он\s?5\.1|желілік технологиялар/.test(t)) return 'net';
    if (/он\s?3\.6|c\+\+/.test(t)) return 'cpp';
    if (/scratch/.test(t)) return 'scratch';
    if (/дербес/.test(t)) return 'dk';
    if (/веб/.test(t)) return 'web';
    if (/он\s?2\.1|акт/.test(t)) return 'akt';
    if (/информатика/.test(t)) return 'inf';
    return '';
  }
  function rows() {
    const J = window.PORTAL_JOURNALS || [], G = window.PORTAL_GROUPS_INFO || [], ed = edits(), out = [], seen = new Set();
    const X = xrecs(), hiddenRows = new Set(X.filter(r => r.kind === 'rowhide').map(r => r.key)), adj = {};
    X.filter(r => r.kind === 'adj').forEach(r => { adj[r.key] = r; });
    const add = (group, sid, j, man) => {
      const k = group + '|' + sid + '|' + (j ? jkey(j) : man ? 'm:' + man.uid : '');
      if (seen.has(k) || hiddenRows.has(k)) return;
      if (!j && !man && [...hiddenRows].some(h => h.startsWith(group + '|' + sid + '|'))) return;   // журнал қатары өшірілсе, оның орнына бос жоспар қатары шықпайды
      seen.add(k);
      if (sid && !SUBJECTS.some(s => s.id === sid)) return;   // тарификациядан алынған пән
      const a = adj[k], plan = sid ? hoursOf(sid) : 0, n = j ? lessons(j, ed) : man ? Math.round((+man.done || 0) / PER) : 0, d = (j ? n * PER : man ? +man.done || 0 : 0) + (a ? +a.hours || 0 : 0);
      out.push({ key: k, manual: man || null, adj: a || null, group, sid, subject: SUBJECTS.find(s => s.id === sid) || null, j, jk: j ? jkey(j) : '', jcode: j ? j.code : '', plan, lessons: n, done: d, left: Math.max(0, plan - d), over: plan && d > plan ? d - plan : 0, need: plan / PER, pct: plan ? Math.min(100, Math.round(d / plan * 100)) : 0, dates: j ? dates(j, ed) : [] });
    };
    /* 1) журналдар */
    J.forEach(j => add(j.group, subjectOf(j), j));
    /* 2) топтың жоспарланған пәндері (журнал әлі жоқ) */
    G.forEach(g => (g.subjects || []).forEach(s => { const sid = subjFromText(s); if (sid && !out.some(r => r.group === g.id && r.sid === sid)) add(g.id, sid, null); }));
    /* 3) қолмен қосылған қатарлар */
    X.filter(r => r.kind === 'row').forEach(r => add(r.group, r.sid, null, r));
    const order = SUBJECTS.map(s => s.id);
    return out.sort((a, b) => a.group.localeCompare(b.group, 'kk') || (order.indexOf(a.sid) + 1 || 99) - (order.indexOf(b.sid) + 1 || 99));
  }
  const totals = rs => rs.reduce((t, r) => { if (r.plan) { t.plan += r.plan; t.done += Math.min(r.done, r.plan); } t.all += r.done; t.lessons += r.lessons; t.left += r.left; return t; }, { plan: 0, done: 0, all: 0, lessons: 0, left: 0 });

  /* Журналдағы соңғы сабақтар (тарификация беті үшін): [{ j, d, t, group, sid }] */
  function recent(limit) {
    const J = window.PORTAL_JOURNALS || [], ed = edits(), out = [];
    J.forEach(j => dates(j, ed).forEach(c => { if (c.d) out.push({ j, d: c.d, t: c.t, added: c.added, group: j.group, sid: subjectOf(j) }); }));
    return out.sort((a, b) => b.d.localeCompare(a.d)).slice(0, limit || 30);
  }
  /* Пән бойынша тақырып тізімі: алдымен жылдық жоспар (топқа сай), болмаса Теория модулі */
  function topicsFor(sid, group) {
    const out = [];
    try {
      const yp = window.PortalSync ? PortalSync.list('portal_yplans_v1').filter(p => p.kind === 'yp' && p.sid === sid && (!group || !(p.groups || []).length || p.groups.includes(group))) : [];
      if (yp.length) { const p = yp.sort((a, b) => (b.upd || 0) - (a.upd || 0))[0]; let sec = ''; (p.rows || []).forEach(r => { if (r.type === 'sec') sec = r.title; else if (r.title) out.push({ t: r.title, sec, src: 'plan', date: r.date || '' }); }); if (out.length) return { src: 'Жылдық жоспар: ' + p.title, list: out }; }
    } catch (e) { }
    const mid = moduleOf(sid), m = mid && window.getModule ? window.getModule(mid) : null;
    if (m) window.visibleTopics(m).forEach(x => out.push({ t: x.t.title, sec: x.s.title, src: 'theory' }));
    return { src: m ? 'Теория: ' + m.short : '', list: out };
  }
  window.PortalHours = { XK, xrecs, xsave, xremove, PER, SUBJECTS, cfg, saveCfg, hoursOf, auto, subjectOf, jkey, dates, lessons, done, forJournal, rows, totals, subjFromText, moduleOf, recent, topicsFor, edits };
})();
