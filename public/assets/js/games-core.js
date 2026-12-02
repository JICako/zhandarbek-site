/* Ойын ядросы: пакеттер (тақырып мазмұны), сұрақ генераторы, XP, деңгей, жетістіктер.
   Бастапқы құжаттағы ақаулар (HTML-ге экрандалмаған тақырып енгізу, тұрақсыз күй, нәтиже сақталмауы) осында түзетілген. */
(function () {
  'use strict';
  const { esc, store, toast } = Portal;
  const KEY = 'portal_game_v1', PKEY = 'portal_game_packs_v1';
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------- Күй, XP, деңгей ---------- */
  const BADGES = [
    { id: 'first', n: 'Алғашқы ойын', ic: 'fa-play', c: '#34d399', d: 'Бірінші ойынды аяқта', t: s => s.plays >= 1 },
    { id: 'ten', n: 'Ойыншы', ic: 'fa-gamepad', c: '#7c5cff', d: '10 ойын аяқта', t: s => s.plays >= 10 },
    { id: 'xp500', n: 'Тәжірибелі', ic: 'fa-star', c: '#facc15', d: '500 XP жина', t: s => s.xp >= 500 },
    { id: 'perfect', n: 'Мінсіз нәтиже', ic: 'fa-crown', c: '#f472b6', d: 'Кез келген ойында 100% ал', t: s => !!s.perfect },
    { id: 'all', n: 'Көпқырлы', ic: 'fa-dice', c: '#22d3ee', d: 'Барлық ойынды бір реттен ойна', t: s => Object.keys(s.byGame || {}).length >= ((window.PortalGames && window.PortalGames.list.length) || 7) },
    { id: 'streak3', n: 'Тұрақтылық', ic: 'fa-fire', c: '#fb923c', d: '3 күн қатарынан ойна', t: s => streak(s) >= 3 },
    { id: 'maker', n: 'Жасаушы', ic: 'fa-wand-magic-sparkles', c: '#a78bfa', d: 'Өз тақырыбыңа пакет жаса', t: s => (store.get(PKEY, []).length > 0) }
  ];
  const blank = () => ({ xp: 0, plays: 0, perfect: false, byGame: {}, byPack: {}, best: {}, days: [], badges: {} });
  const state = () => Object.assign(blank(), store.get(KEY, {}));
  const save = s => store.set(KEY, s);
  function streak(s) {
    const set = new Set(s.days || []); let n = 0; const d = new Date();
    if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
    while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function level(xp) { let l = 1, need = 100, left = xp; while (left >= need) { left -= need; l++; need = Math.round(need * 1.35); } return { level: l, into: left, need }; }

  /* Нәтижені тіркеу: {pack, game, score, max, xp} */
  function record(r) {
    const s = state(), before = level(s.xp).level, xp = Math.max(0, Math.round(r.xp));
    s.xp += xp; s.plays++; if (window.LB) LB.add(xp);
    s.byGame[r.game] = (s.byGame[r.game] || 0) + 1;
    s.byPack[r.pack] = (s.byPack[r.pack] || 0) + 1;
    const k = r.pack + ':' + r.game; if (!s.best[k] || r.score > s.best[k]) s.best[k] = r.score;
    if (r.perfect === true || (r.perfect === undefined && r.max && r.score >= r.max)) s.perfect = true;
    const t = today(); s.days = (s.days || []).filter(d => d !== t).concat(t).slice(-60);
    const fresh = [];
    BADGES.forEach(b => { if (!s.badges[b.id] && b.t(s)) { s.badges[b.id] = t; fresh.push(b); } });
    save(s);
    const after = level(s.xp).level;
    if (after > before) toast(`Жаңа деңгей: ${after}! 🎉`, 'fa-arrow-up');
    fresh.forEach(b => toast(`Жетістік: ${b.n}`, 'fa-trophy'));
    window.dispatchEvent(new Event('portal-game-record'));
    return { xp, levelUp: after > before, fresh };
  }

  /* Ойын санамайтын жеңіл XP беру (зертхана және т.б.) */
  function award(n, label) {
    const s = state(), before = level(s.xp).level; s.xp += Math.max(0, Math.round(n)); if (window.LB && !(label && /live/.test(label))) LB.add(n);
    const t = today(); s.days = (s.days || []).filter(d => d !== t).concat(t).slice(-60); save(s);
    toast(`+${Math.round(n)} XP${label ? ' · ' + label : ''}`, 'fa-star');
    if (level(s.xp).level > before) toast(`Жаңа деңгей: ${level(s.xp).level}! 🎉`, 'fa-arrow-up');
    window.dispatchEvent(new Event('portal-game-record'));
  }

  /* ---------- Пакеттер ---------- */
  const normBank = {};
  function bankOf(id) {
    if (normBank[id]) return normBank[id];
    const out = [];
    if (id === 'akt') (window.TEST_QUESTIONS || []).forEach(q => out.push({ q: q.text, c: q.options[q.answer], w: q.options.filter((_, i) => i !== q.answer) }));
    ((window.TEST_BANKS_EXTRA || {})[id] || []).forEach(r => out.push({ q: r[0], c: r[1], w: r.slice(2) }));
    return (normBank[id] = out);
  }
  function subjectPacks() {
    const QB = window.QBank;
    return (window.TEST_SUBJECTS || []).map(s => ({ id: s.id, kind: 'subject', title: s.name, short: s.short, icon: s.icon, color: s.color, terms: QB ? QB.filterTerms(s.id, (window.GAME_TERMS || {})[s.id] || []) : ((window.GAME_TERMS || {})[s.id] || []), bank: QB ? QB.filterBank(s.id, bankOf(s.id)) : bankOf(s.id), module: (window.getModule && window.getModule(s.id)) ? s.id : '' }));
  }
  function samplePacks() { return (window.GAME_SAMPLES || []).map(s => ({ id: 'sample-' + s.id, kind: 'sample', title: s.title, short: s.short, icon: s.icon, color: s.color, terms: s.terms, bank: [] })); }
  function customPacks() { return store.get(PKEY, []).map(p => ({ id: p.id, kind: 'custom', title: p.title, short: p.title.length > 26 ? p.title.slice(0, 24) + '…' : p.title, icon: 'fa-wand-magic-sparkles', color: '#a78bfa', terms: p.terms, bank: p.bank || [], art: p.art || '' })); }
  /* Оқытушы «Ойын ұйымдастыру» арқылы қарап, өзгерткен сұрақтар мен терминдер (portal_gamesx_v1, kind 'ovr') — барлық ойыншыға қолданылады */
  const OK_ = 'portal_gamesx_v1';
  const xrecs = () => { try { return window.PortalSync ? PortalSync.list(OK_) : (JSON.parse(localStorage.getItem(OK_)) || []).filter(r => r && !r.del); } catch (e) { return []; } };
  const applyOvr = p => { const o = xrecs().find(r => r.kind === 'ovr' && r.pid === p.id); if (o) { p.terms = (o.terms || []).map(t => [t[0], t[1]]); p.bank = (o.bank || []).map(b => ({ q: b.q, c: b.c, w: (b.w || []).slice() })); p.edited = o.upd || o.ts || 1; } return p; };
  const allPacks = () => { const w = window.Weak && Weak.pack(); return [...(w ? [w] : []), ...subjectPacks().map(applyOvr), ...samplePacks().map(applyOvr), ...customPacks().map(applyOvr)]; };
  const findPack = id => allPacks().find(p => p.id === id);

  /* Терминдерден сұрақтар жасау: «термин → анықтама» және «анықтама → термин» */
  function termQuestions(terms, pid) {
    if (terms.length < 4) return [];
    const out = [];
    terms.forEach((t, i) => {
      const others = shuffle(terms.filter((_, j) => j !== i));
      if (i % 2 === 0) out.push({ q: `«${t[0]}» термині нені білдіреді?`, c: t[1], w: others.slice(0, 3).map(x => x[1]), ex: `${t[0]} — ${t[1]}`, tid: pid && window.QBank ? QBank.qid(pid, 'T:' + t[0]) : '' });
      else out.push({ q: `Анықтама: «${t[1]}». Бұл қай термин?`, c: t[0], w: others.slice(0, 3).map(x => x[0]), ex: `${t[0]} — ${t[1]}`, tid: pid && window.QBank ? QBank.qid(pid, 'T:' + t[0]) : '' });
    });
    return out;
  }
  /* Ойынға берілетін сұрақтар: {q, o[4] (араласқан), a (дұрыс индекс), ex} */
  function questions(pack, n) {
    const raw = shuffle([...(pack.bank || []), ...termQuestions(pack.terms, pack.kind === 'subject' ? pack.id : '')]);
    const pool = n ? raw.slice(0, n) : raw;
    const TA = window.TopicArt;
    return pool.map(r => { const o = shuffle([r.c, ...r.w]); return { q: r.q, o, a: o.indexOf(r.c), ex: r.ex || ('Дұрыс жауап: ' + r.c), qid: r.qid || (pack.kind === 'subject' ? (r.tid || (window.QBank ? QBank.qid(pack.id, r.q) : '')) : ''), subj: r.subj || (pack.kind === 'subject' ? pack.id : ''), img: TA ? TA.forText(r.q + ' ' + r.c, pack.art || pack.id) : '' }; });
  }
  const available = pack => (pack.bank || []).length + termQuestions(pack.terms).length;

  /* ---------- Өз пакет: қолмен немесе AI JSON ---------- */
  function parseTerms(text) {
    return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => { const m = l.split(/\s+[—–-]\s+|\s*[:|]\s*/); return m.length >= 2 ? [m[0].trim(), m.slice(1).join(' — ').trim()] : null; }).filter(x => x && x[0] && x[1]);
  }
  function parseAI(text) {
    let t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) throw new Error('JSON табылмады');
    const j = JSON.parse(t.slice(a, b + 1));
    const terms = (j.terms || []).map(x => [String(x.term || '').trim(), String(x.definition || '').trim()]).filter(x => x[0] && x[1]).slice(0, 40);
    const bank = (j.questions || []).map(x => {
      const opts = (x.options || []).map(String), ai = +x.answer;
      if (!x.q || opts.length < 3 || !(ai >= 0 && ai < opts.length)) return null;
      return { q: String(x.q), c: opts[ai], w: opts.filter((_, i) => i !== ai).slice(0, 3), ex: x.explanation ? String(x.explanation) : undefined };
    }).filter(Boolean).slice(0, 40);
    if (terms.length < 4 && bank.length < 4) throw new Error('Кемінде 4 термин немесе 4 сұрақ қажет');
    return { title: String(j.topic || 'Менің тақырыбым').slice(0, 80), terms, bank };
  }
  function aiPrompt(topic, level, subject, n) {
    n = n || 10;
    return `Сен оқу ойындарына арналған мазмұн жасайтын көмекшісің. ${subject ? '«' + subject + '» пәні шеңберінде, ' : ''}«${topic}» тақырыбы бойынша (${level || 'колледж студенті'} деңгейі) қазақ тілінде тек қана JSON қайтар, басқа мәтін жазба.
Формат:
{
  "topic": "${topic}",
  "terms": [ {"term": "Термин", "definition": "Қысқа анықтама (1 сөйлем)"} ],
  "questions": [ {"q": "Сұрақ?", "options": ["A","B","C","D"], "answer": 0, "explanation": "Қысқа түсіндірме"} ]
}
Талаптар: ${n} термин, ${n} сұрақ; әр сұрақта 4 нұсқа, "answer" — дұрыс нұсқаның индексі (0–3); дұрыс жауап әр жерде болсын; фактілер нақты болсын.`;
  }
  function savePack(p) {
    const list = store.get(PKEY, []);
    p.id = 'custom-' + Date.now().toString(36); list.push(p); store.set(PKEY, list);
    const s = state(); if (!s.badges.maker) { s.badges.maker = today(); save(s); toast('Жетістік: Жасаушы', 'fa-trophy'); }
    return p.id;
  }
  function deletePack(id) { store.set(PKEY, store.get(PKEY, []).filter(p => p.id !== id)); }

  /* AI арқылы автоматты жасау (тек оқытушы: OpenRouter кілті data/voice-config.js ішінде) */
  const loadCfg = () => window.VOICE_CONFIG ? Promise.resolve(window.VOICE_CONFIG) : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/js/data/voice-config.js'; s.onload = () => res(window.VOICE_CONFIG); s.onerror = () => rej(new Error('voice-config.js табылмады')); document.body.appendChild(s); });
  async function aiGenerate(topic, o) {
    o = o || {}; const me = Portal.Auth.user(); if (!me || me.role !== 'teacher') throw new Error('Автоматты AI жасау тек оқытушыға қолжетімді');
    const c = await loadCfg(); if (!c || !c.key) throw new Error('API кілті жоқ (voice-config.js)');
    const day = today(), k = 'portal_game_ai_cnt', cnt = store.get(k, { d: day, n: 0 }); if (cnt.d !== day) { cnt.d = day; cnt.n = 0; } if (cnt.n >= 40) throw new Error('Күндік AI лимиті (40) таусылды'); cnt.n++; store.set(k, cnt);
    const ctl = new AbortController(), kill = setTimeout(() => ctl.abort(), 240000);
    const res = await fetch(c.url.replace(/\/+$/, '') + '/chat/completions', { signal: ctl.signal, method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + c.key, 'HTTP-Referer': location.origin || 'http://localhost', 'X-Title': 'IQ-IT-AI Game Studio' },
      body: JSON.stringify({ model: c.model, max_tokens: 2600, temperature: .4, messages: [{ role: 'system', content: 'Return ONLY valid minified JSON. No markdown.' }, { role: 'user', content: aiPrompt(topic, o.level, o.subject, o.n || 10) }] }) });
    clearTimeout(kill);
    if (!res.ok) { let m = ''; try { m = (await res.json()).error.message; } catch (e) { } throw new Error('API ' + res.status + (m ? ': ' + m.slice(0, 90) : '')); }
    const j = await res.json(), txt = ((j.choices || [])[0] || {}).message ? j.choices[0].message.content : ''; const r = parseAI(txt); r.art = o.art || ''; return r;
  }
  window.GameCore = { xrecs, OK_, aiGenerate, KEY, BADGES, state, save, level, streak, record, award, allPacks, findPack, questions, available, termQuestions, parseTerms, parseAI, aiPrompt, savePack, deletePack, shuffle, esc };
})();
