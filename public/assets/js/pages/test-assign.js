/* Топқа тағайындалатын тесттер: оқытушы тест құрып, топ таңдайды — сол топтың білім алушылары тестті көріп, тапсырады;
   нәтижелер оқытушыға түседі. Деректер PortalSync арқылы сақталады (құрылғылар арасындағы алмасу sync-config.js ішінде). */
(function () {
  const { $, $$, esc, toast, Auth } = Portal;
  const me = Auth.user(), PT = window.PortalTest, S = window.PortalSync;
  if (!me || !PT || !S) return;
  const isT = me.role === 'teacher', TS = 'portal_tests_v1', RS = 'portal_tresults_v1', shuffle = PT.shuffle;
  const STU = ((window.PORTAL_ACCOUNTS || {}).students || []);
  const GR = (window.PORTAL_GROUPS_INFO || []).filter(g => STU.some(s => s.group === g.id));
  const cnt = g => STU.filter(s => s.group === g).length;
  const fmtDT = ts => new Date(ts).toLocaleString('kk-KZ', { dateStyle: 'short', timeStyle: 'short' });
  const safe = s => String(s).replace(/[^A-Za-z0-9_-]/g, '_');
  const tests = () => S.list(TS).sort((a, b) => (b.ts || 0) - (a.ts || 0)), results = () => S.list(RS);
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const levelCls = p => p >= 70 ? 'g' : p >= 50 ? 'y' : 'r';
  /* 5 балдық баға: 90–100 → 5, 75–89 → 4, 50–74 → 3, 0–49 → 2 */
  const grade5 = p => p >= 90 ? 5 : p >= 75 ? 4 : p >= 50 ? 3 : 2;
  const gCls = g => g >= 4 ? 'g' : g === 3 ? 'y' : 'r';
  /* Нәтиже білім алушыға қашан көрінеді: now — бірден, deadline — мерзім біткен соң, manual — оқытушы жариялағанда */
  const SHOW = { now: 'Бірден', deadline: 'Мерзім біткен соң', manual: 'Оқытушы жариялағанда' };
  const visible = t => { const m = t.show || 'now'; return m === 'now' || !!t.pub || (m === 'deadline' && !!t.deadline && t.deadline < Date.now()); };
  const whenTxt = t => (t.show === 'deadline' && t.deadline) ? 'мерзім біткен соң (' + fmtDT(t.deadline) + ') көрінеді' : 'оқытушы жариялағанда көрінеді';

  /* ---------- Беттер (қойындылар) ---------- */
  const TABS = isT ? [['build', 'fa-wand-magic-sparkles', 'Тест құрастыру'], ['manage', 'fa-list-check', 'Тағайындалған тесттер'], ['practice', 'fa-dumbbell', 'Жаттығу тесті']]
    : [['assigned', 'fa-clipboard-check', 'Маған тағайындалған'], ['practice', 'fa-dumbbell', 'Жаттығу тесті']];
  let tab = '';
  const PANEL = { build: '#pBuild', manage: '#pManage', assigned: '#pAssigned', practice: '#start' };
  function show(t) {
    if (!TABS.find(x => x[0] === t)) t = TABS[0][0]; tab = t;
    Object.values(PANEL).forEach(s => $(s).classList.add('hidden')); $(PANEL[t]).classList.remove('hidden');
    $('#tTabs').innerHTML = TABS.map(([id, ic, n]) => `<button class="tab ${id === t ? 'on' : ''}" data-t="${id}" role="tab"><i class="fa-solid ${ic}"></i> ${n}${id === 'assigned' && pendingCount() ? ` <span class="tb">${pendingCount()}</span>` : ''}</button>`).join('');
    if (t === 'build') paintBuild(); if (t === 'manage') renderManage(); if (t === 'assigned') renderAssigned();
    $('#tLead').textContent = t === 'practice' ? 'Пәнді таңдаңыз, сұрақ санын белгілеңіз — жаттығу тесті бірден дайындалады. Нәтиже оқытушыға жіберілмейді.' : t === 'build' ? 'Сұрақтарды таңдаңыз (не өз сұрағыңызды қосыңыз), топты белгілеңіз — тест сол топтың білім алушыларына көрінеді.' : t === 'manage' ? 'Тағайындалған тесттер мен әр білім алушының нәтижесі.' : 'Оқытушы тобыңызға тағайындаған тесттер. Тестті бастар алдында уақыт пен әрекет санын тексеріңіз.';
    try { history.replaceState(null, '', '#' + t); } catch (e) { }
  }
  $('#tTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) show(b.dataset.t); });
  /* Тест жүріп жатқанда қойындыларды жасыру */
  const busyObs = new MutationObserver(() => {
    const busy = !$('#area').classList.contains('hidden') || !$('#result').classList.contains('hidden');
    $('#tTabs').classList.toggle('hidden', busy); if (busy) Object.values(PANEL).forEach(s => $(s).classList.add('hidden'));
  });
  ['#area', '#result'].forEach(s => busyObs.observe($(s), { attributes: true, attributeFilter: ['class'] }));
  window.addEventListener('test-back', () => { $('#tTabs').classList.remove('hidden'); show(tab); });

  /* =====================================================
     БІЛІМ АЛУШЫ: тағайындалған тесттер
     ===================================================== */
  const myTests = () => tests().filter(t => (t.groups || []).includes(me.group));
  const myRes = tid => results().filter(r => r.sid === me.id && r.tid === tid);
  function statusOf(t) {
    const now = Date.now(), used = myRes(t.uid).length, max = t.attempts || 0;
    if (t.open === false) return ['closed', 'Жабық'];
    if (t.start && t.start > now) return ['soon', 'Әлі ашылмаған'];
    if (t.deadline && t.deadline < now) return ['late', 'Мерзімі өтті'];
    if (max && used >= max) return ['done', 'Әрекет бітті'];
    return ['open', 'Ашық'];
  }
  const pendingCount = () => isT ? 0 : myTests().filter(t => statusOf(t)[0] === 'open' && !myRes(t.uid).length).length;
  function renderAssigned() {
    const my = myTests();
    $('#pAssigned').innerHTML = my.length ? `<div class="grid" style="gap:16px">${my.map(t => {
      const rs = myRes(t.uid), [st, stT] = statusOf(t), best = rs.length ? Math.max(...rs.map(r => r.pct)) : null, max = t.attempts || 0;
      return `<article class="card ta-card ${st}"><div class="ta-head"><div class="ta-ic"><i class="fa-solid fa-clipboard-check"></i></div><div style="flex:1;min-width:0"><h3>${esc(t.title)}</h3><div class="ta-pills"><span class="pill b">${esc(t.subjName || '')}</span><span class="pill">${t.qs.length} сұрақ</span><span class="pill">${t.limit} мин</span><span class="pill ${st === 'open' ? 'g' : st === 'soon' ? 'y' : 'r'}">${stT}</span></div></div>
        ${best !== null ? (visible(t) ? `<div class="ta-best ${levelCls(best)}"><b>${best}%</b><small>үздік · баға ${grade5(best)}</small></div>` : '<div class="ta-best"><b><i class="fa-solid fa-check"></i></b><small>тапсырылды</small></div>') : ''}</div>
        <div class="ta-meta"><span><i class="fa-solid fa-rotate"></i> Әрекет: ${rs.length} / ${max || '∞'}</span>${t.deadline ? `<span><i class="fa-regular fa-clock"></i> Мерзімі: ${fmtDT(t.deadline)}</span>` : ''}${t.start && t.start > Date.now() ? `<span><i class="fa-regular fa-calendar"></i> Басталуы: ${fmtDT(t.start)}</span>` : ''}<span><i class="fa-solid fa-user"></i> ${esc((t.by || '').split(' ').slice(0, 2).join(' '))}</span></div>
        ${rs.length ? (visible(t) ? `<div class="ta-hist">${rs.slice().sort((a, b) => b.ts - a.ts).slice(0, 4).map(r => `<span class="pill ${levelCls(r.pct)}">${r.score}/${r.total} · ${r.pct}% · баға ${grade5(r.pct)} · ${fmtDT(r.ts)}</span>`).join('')}</div>` : `<div class="ta-hist"><span class="pill"><i class="fa-solid fa-eye-slash"></i> Жауабыңыз жіберілді. Нәтиже ${whenTxt(t)}</span></div>`) : ''}
        <div class="ta-act"><button class="btn" data-start="${t.uid}" ${st === 'open' ? '' : 'disabled'}><i class="fa-solid fa-play"></i> ${rs.length ? 'Қайта тапсыру' : 'Тестті бастау'}</button></div></article>`;
    }).join('')}</div>` : '<div class="card empty"><i class="fa-regular fa-clipboard"></i><h3>Әзірге тағайындалған тест жоқ</h3><p>Оқытушы тобыңызға тест тағайындағанда, ол осында көрінеді және мәзірде белгі шығады. Қазір «Жаттығу тесті» арқылы дайындала аласыз.</p></div>';
  }
  $('#pAssigned').addEventListener('click', e => {
    const b = e.target.closest('[data-start]'); if (!b) return; const t = tests().find(x => x.uid === b.dataset.start); if (!t) return;
    if (statusOf(t)[0] !== 'open') return toast('Тест қазір қолжетімсіз', 'fa-circle-exclamation');
    if (!confirm(`«${t.title}» тестін бастайсыз ба?\nСұрақ: ${t.take && t.take < t.qs.length ? t.take : t.qs.length}, уақыт: ${t.limit} минут. Басталған соң тоқтатуға болмайды.`)) return;
    let qs = t.qs.map(q => { let o = q.o.slice(), a = q.a; const c = o[a]; if (t.shuffle !== false) { o = shuffle(o); a = o.indexOf(c); } return { t: q.t, o, a, c, w: q.o.filter((_, i) => i !== q.a), s: q.s }; });
    if (t.shuffle !== false) qs = shuffle(qs);
    if (t.take && t.take < qs.length) qs = (t.shuffle !== false ? qs : shuffle(qs)).slice(0, t.take);   // сұрақ көлемі: қордан кездейсоқ N сұрақ
    PT.begin(qs, { title: t.title, subject: t.title, assign: t, limit: t.limit, instant: false });
  });
  window.addEventListener('test-finished', e => {
    const d = e.detail, t = d.meta && d.meta.assign;
    $('#toggleRev').classList.remove('hidden'); $('#ring').classList.remove('hidden');
    if (!t) return;
    S.upsert(RS, { uid: safe(`r_${t.uid}_${me.id}_${Date.now().toString(36)}`), tid: t.uid, sid: me.id, sname: me.fullname, group: me.group || '', score: d.score, total: d.total, pct: d.pct, time: d.spent, ans: d.current.map((q, i) => d.answers[i] === undefined ? null : q.o[d.answers[i]]), ts: Date.now() });
    $('#rText').textContent += ' Баға: ' + grade5(d.pct) + '. Нәтиже оқытушыға жіберілді ✔';
    if (!visible(t)) {
      /* Нәтиже әзірге жасырын: балл, жауаптар және профильдегі жазба көрсетілмейді */
      $('#ring').classList.add('hidden'); $('#rTitle').textContent = 'Тест аяқталды ✔';
      $('#rText').textContent = 'Жауаптарыңыз оқытушыға жіберілді. Нәтиже ' + whenTxt(t) + '.';
      ['#toggleRev', '#retryWrong', '#review', '#certBtn', '#toGame'].forEach(s => $(s).classList.add('hidden'));
      try { const K = 'portal_grades_v1', g = JSON.parse(localStorage.getItem(K)) || []; localStorage.setItem(K, JSON.stringify(g.filter(x => !(d.entry && x.ts === d.entry.ts && x.user === d.entry.user)))); } catch (er) { }
      return;
    }
    if (t.review === false) { $('#toggleRev').classList.add('hidden'); $('#retryWrong').classList.add('hidden'); $('#review').classList.add('hidden'); }
    $('#toGame').classList.add('hidden');
  });

  /* =====================================================
     ОҚЫТУШЫ: тест құрастыру
     ===================================================== */
  const B = { title: '', subject: 'akt', groups: new Set(), picked: [], limit: 15, limitTouched: false, take: 0, attempts: 1, shuffle: true, review: true, show: 'now', start: '', deadline: '', bankQ: '' };
  const bank = () => PT.pool(B.subject);
  const qKey = t => t;
  function buildHTML() {
    $('#pBuild').innerHTML = `<div class="card glass-border" style="padding:28px">
      <h3 style="margin-bottom:16px"><span class="num-badge">1</span> Тест туралы</h3>
      <div class="form-grid"><div><label class="lbl" for="bTitle" style="margin-top:0">Тест атауы</label><input class="field" id="bTitle" maxlength="90" placeholder="Мысалы: АКТ — аралық бақылау"></div><div><label class="lbl" for="bSubj" style="margin-top:0">Сұрақ банкі (пән)</label><select class="field" id="bSubj">${PT.subjects.map(s => `<option value="${s.id}">${esc(s.short)} (${PT.pool(s.id).length})</option>`).join('')}</select></div></div>
      <h3 style="margin:28px 0 12px"><span class="num-badge">2</span> Қай топқа арналған?</h3>
      <div class="chips" id="bGroups"></div><p id="bGInfo" style="font-size:.85rem;color:var(--muted);margin:10px 0 0"></p>
      <h3 style="margin:28px 0 12px"><span class="num-badge">3</span> Сұрақтар</h3>
      <details class="tb-ai" id="aiGenBox"><summary><i class="fa-solid fa-wand-magic-sparkles"></i> ЖИ арқылы тақырып бойынша сұрақ құру</summary>
        <div class="tb-ai-grid"><div><label class="lbl" for="agMod" style="margin-top:0">Пән (Теория бөлімі)</label><select class="field" id="agMod"></select></div>
          <div><label class="lbl" for="agN" style="margin-top:0">Сұрақ саны</label><select class="field" id="agN">${[5, 10, 15, 20].map(n => `<option ${n === 10 ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
          <div><label class="lbl" for="agLvl" style="margin-top:0">Қиындығы</label><select class="field" id="agLvl"><option value="mix">Аралас</option><option value="easy">Жеңіл (еске түсіру)</option><option value="mid">Орташа (түсіну, қолдану)</option><option value="hard">Қиын (талдау, есеп)</option></select></div></div>
        <label class="lbl">Тақырыптар (бір немесе бірнешеуін белгілеңіз)</label>
        <div class="br-search" style="margin-bottom:8px"><i class="fa-solid fa-magnifying-glass"></i><input id="agQ" placeholder="Тақырыпты іздеу…" aria-label="Тақырыпты іздеу"></div>
        <div class="tb-ai-topics" id="agTopics"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px"><button class="btn sm" id="agRun"><i class="fa-solid fa-wand-magic-sparkles"></i> Сұрақтарды құру</button><span id="agSt" style="font-size:.85rem;color:var(--muted)"></span></div>
        <p style="font-size:.78rem;color:var(--faint);margin:10px 0 0">ЖИ тақырып атауы мен порталдағы дәріс мазмұнына сүйеніп, 4 нұсқалы сұрақтар жасайды. Олар «Таңдалған сұрақтар» тізіміне <em>ЖИ</em> белгісімен қосылады — тағайындамас бұрын тексеріп, қажет емесін өшіріңіз. Интернет қажет; ЖИ баптауы: Тапсырмалар → «ЖИ арқылы тексеру» → ⚙.</p>
      </details>
      <div class="tb-wrap"><div class="tb-col"><div class="tb-top"><div class="br-search" style="flex:1"><i class="fa-solid fa-magnifying-glass"></i><input id="bSearch" placeholder="Банктен іздеу…" aria-label="Банктен іздеу"></div></div>
        <div class="tb-rand"><span class="tb-qn">${[5, 10, 15, 20, 30].map(n => `<button type="button" class="chip" data-qn="${n}">+${n}</button>`).join('')}</span><label for="bN" style="font-size:.82rem;color:var(--muted)">Кездейсоқ қосу:</label><input class="field" id="bN" type="number" min="1" max="60" value="10" style="width:84px"><button class="btn ghost sm" id="bAddRand"><i class="fa-solid fa-shuffle"></i> Қосу</button><button class="btn ghost sm" id="bAddAll">Барлығын</button></div>
        <div class="tb-bank" id="bBank"></div></div>
        <div class="tb-col"><h4 class="tb-h">Таңдалған сұрақтар <span class="pill b" id="bCount">0</span><button class="btn ghost sm" id="bClear" style="margin-left:auto">Тазалау</button></h4><div class="tb-picked" id="bPicked"></div></div></div>
      <details class="tb-custom"><summary><i class="fa-solid fa-plus"></i> Өз сұрағымды қосу</summary>
        <label class="lbl" for="cqT">Сұрақ мәтіні</label><textarea class="field" id="cqT" rows="2" maxlength="300" placeholder="Сұрақты жазыңыз…"></textarea>
        <label class="lbl">Жауап нұсқалары (дұрыс жауапты белгілеңіз)</label>
        <div class="tb-opts">${[0, 1, 2, 3].map(i => `<label class="tb-opt"><input type="radio" name="cqC" value="${i}" ${i === 0 ? 'checked' : ''}><input class="field" id="cqO${i}" maxlength="160" placeholder="${'ABCD'[i]} нұсқасы${i < 2 ? ' (міндетті)' : ''}"></label>`).join('')}</div>
        <button class="btn sm" id="cqAdd" style="margin-top:12px"><i class="fa-solid fa-plus"></i> Тізімге қосу</button></details>
      <h3 style="margin:28px 0 12px"><span class="num-badge">4</span> Параметрлер</h3>
      <div class="tb-params"><div><label class="lbl" for="bTake" style="margin-top:0">Сұрақ көлемі (әр білім алушыға)</label><select class="field" id="bTake"></select></div><div><label class="lbl" for="bLimit" style="margin-top:0">Уақыт (минут)</label><input class="field" id="bLimit" type="number" min="1" max="240"></div>
        <div><label class="lbl" for="bAtt" style="margin-top:0">Әрекет саны</label><select class="field" id="bAtt"><option value="1">1 рет</option><option value="2">2 рет</option><option value="3">3 рет</option><option value="0">Шектеусіз</option></select></div>
        <div><label class="lbl" for="bStart" style="margin-top:0">Басталуы (міндетті емес)</label><input class="field" id="bStart" type="datetime-local"></div>
        <div><label class="lbl" for="bDead" style="margin-top:0">Аяқталу мерзімі (міндетті емес)</label><input class="field" id="bDead" type="datetime-local"></div>
        <div><label class="lbl" for="bShow" style="margin-top:0">Нәтижені білім алушыға көрсету</label><select class="field" id="bShow">${Object.entries(SHOW).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div></div>
      <p style="font-size:.8rem;color:var(--faint);margin:8px 0 0">Нәтиже жасырын болса, білім алушы тест біткенде тек «жауабыңыз жіберілді» деген хабарды көреді. Балл мен 5 балдық баға (90–100 → 5, 75–89 → 4, 50–74 → 3, 0–49 → 2) оқытушыға әрқашан көрінеді.</p>
      <div style="display:flex;gap:26px;flex-wrap:wrap;margin-top:16px"><label class="switch"><input type="checkbox" id="bShuf" checked><span class="tr"></span><span>Жауап нұсқаларын әр студентке араластыру</span></label><label class="switch"><input type="checkbox" id="bRev" checked><span class="tr"></span><span>Аяқтаған соң дұрыс жауаптарды көрсету</span></label></div>
      <div class="msg err" id="bMsg" role="status"></div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:8px"><button class="btn" id="bPublish"><i class="fa-solid fa-paper-plane"></i> Тестті тағайындау</button><button class="btn ghost" id="bReset">Тазалау</button><span id="bSummary" style="font-size:.88rem;color:var(--muted)"></span></div></div>`;
    wireBuild();
  }
  function paintGroups() {
    $('#bGroups').innerHTML = GR.map(g => `<button class="chip ${B.groups.has(g.id) ? 'on' : ''}" data-g="${esc(g.id)}">${esc(g.id)} · ${cnt(g.id)}</button>`).join('') + `<button class="chip" data-all>Барлық топ</button><button class="chip" data-none>Белгіні алу</button>`;
    const n = [...B.groups].reduce((a, g) => a + cnt(g), 0);
    $('#bGInfo').textContent = B.groups.size ? `Таңдалған топ: ${B.groups.size} · тесттің көрінетін білім алушылары: ${n}` : 'Кемінде бір топты таңдаңыз — тест тек сол топтың білім алушыларына көрінеді.';
  }
  function paintBank() {
    const q = B.bankQ.toLowerCase(), have = new Set(B.picked.map(p => qKey(p.t))), list = bank().filter(b => !q || b.t.toLowerCase().includes(q));
    $('#bBank').innerHTML = list.slice(0, 200).map((b, i) => `<label class="tb-item"><input type="checkbox" data-bk="${esc(b.t)}" ${have.has(qKey(b.t)) ? 'checked' : ''}><span>${esc(b.t)}</span></label>`).join('') || '<p style="margin:10px;font-size:.88rem;color:var(--muted)">Сұрақ табылмады.</p>';
  }
  function paintPicked() {
    $('#bCount').textContent = B.picked.length;
    $('#bPicked').innerHTML = B.picked.map((p, i) => `<div class="tb-p"><span class="n">${i + 1}</span><span class="t">${esc(p.t)}${p.s === 'ai' ? ' <em>ЖИ</em>' : p.custom ? ' <em>өз сұрағым</em>' : ''}<small>✔ ${esc(p.o[p.a])}</small></span><button class="icon-btn" data-rm="${i}" aria-label="Жою"><i class="fa-solid fa-xmark"></i></button></div>`).join('') || '<p style="margin:10px;font-size:.88rem;color:var(--muted)">Сұрақ таңдалмаған. Сол жақтан белгілеңіз немесе «Кездейсоқ қосу» батырмасын басыңыз.</p>';
    if (!B.limitTouched) { B.limit = Math.max(5, Math.round((B.take && B.take < B.picked.length ? B.take : B.picked.length) * 1)); const l = $('#bLimit'); if (l) l.value = B.limit; }
    paintSummary();
  }
  /* Сұрақ көлемі: таңдалған сұрақтар қорынан әр білім алушыға кездейсоқ N сұрақ */
  function paintTake() {
    const el = $('#bTake'); if (!el) return; const P = B.picked.length; if (B.take && B.take >= P) B.take = 0;
    const opts = [5, 10, 15, 20, 25, 30, 40, 50].filter(n => n < P);
    el.innerHTML = `<option value="0">Барлығы (${P} сұрақ)</option>` + opts.map(n => `<option value="${n}" ${B.take === n ? 'selected' : ''}>${n} сұрақ (қордан кездейсоқ)</option>`).join('') + (B.take && !opts.includes(B.take) ? `<option value="${B.take}" selected>${B.take} сұрақ</option>` : '');
    el.value = String(B.take || 0);
  }
  function paintSummary() { paintTake(); const n = [...B.groups].reduce((a, g) => a + cnt(g), 0), q = B.take && B.take < B.picked.length ? `${B.take} сұрақ (${B.picked.length} сұрақ қорынан)` : `${B.picked.length} сұрақ`; $('#bSummary').textContent = `${q} · ${B.limit} мин · ${B.groups.size} топ (${n} студент)`; }
  const addFromBank = b => { if (B.picked.some(p => qKey(p.t) === qKey(b.t))) return; const o = shuffle([b.c, ...b.w]); B.picked.push({ t: b.t, o, a: o.indexOf(b.c), s: b.s }); };
  function wireBuild() {
    const root = $('#pBuild');
    $('#bTitle').oninput = e => B.title = e.target.value;
    $('#bSubj').onchange = e => { B.subject = e.target.value; paintBank(); };
    $('#bSearch').oninput = e => { B.bankQ = e.target.value; paintBank(); };
    $('#bGroups').onclick = e => { const g = e.target.closest('[data-g]'); if (g) { B.groups.has(g.dataset.g) ? B.groups.delete(g.dataset.g) : B.groups.add(g.dataset.g); } else if (e.target.closest('[data-all]')) GR.forEach(x => B.groups.add(x.id)); else if (e.target.closest('[data-none]')) B.groups.clear(); else return; paintGroups(); paintSummary(); };
    $('#bBank').onchange = e => { const c = e.target.closest('[data-bk]'); if (!c) return; const b = bank().find(x => x.t === c.dataset.bk); if (!b) return; if (c.checked) addFromBank(b); else B.picked = B.picked.filter(p => qKey(p.t) !== qKey(b.t)); paintPicked(); };
    $('#bAddRand').onclick = () => { const n = Math.max(1, +$('#bN').value || 10), have = new Set(B.picked.map(p => qKey(p.t))); shuffle(bank().filter(b => !have.has(qKey(b.t)))).slice(0, n).forEach(addFromBank); paintBank(); paintPicked(); };
    root.querySelectorAll('[data-qn]').forEach(b => b.onclick = () => { $('#bN').value = b.dataset.qn; $('#bAddRand').click(); toast(b.dataset.qn + ' сұрақ қосылды', 'fa-dice'); });
    $('#bTake').onchange = e => { B.take = +e.target.value || 0; if (!B.limitTouched) { B.limit = Math.max(5, B.take || B.picked.length); $('#bLimit').value = B.limit; } paintSummary(); };
    $('#bAddAll').onclick = () => { bank().forEach(addFromBank); paintBank(); paintPicked(); };
    $('#bClear').onclick = () => { B.picked = []; paintBank(); paintPicked(); };
    $('#bPicked').onclick = e => { const r = e.target.closest('[data-rm]'); if (r) { B.picked.splice(+r.dataset.rm, 1); paintBank(); paintPicked(); } };
    $('#cqAdd').onclick = e => {
      e.preventDefault(); const t = $('#cqT').value.trim(), opts = [0, 1, 2, 3].map(i => $('#cqO' + i).value.trim()), ci = +(root.querySelector('input[name=cqC]:checked') || {}).value;
      if (!t) return toast('Сұрақ мәтінін жазыңыз', 'fa-circle-exclamation');
      if (opts.filter(Boolean).length < 2 || !opts[ci]) return toast('Кемінде 2 нұсқа жазып, дұрысын белгілеңіз', 'fa-circle-exclamation');
      const o = opts.filter(Boolean), a = o.indexOf(opts[ci]);
      B.picked.push({ t, o, a, s: 'custom', custom: true }); $('#cqT').value = ''; [0, 1, 2, 3].forEach(i => $('#cqO' + i).value = ''); paintPicked(); toast('Сұрақ қосылды', 'fa-check');
    };
    $('#bLimit').oninput = e => { B.limit = Math.max(1, +e.target.value || 1); B.limitTouched = true; paintSummary(); };
    $('#bAtt').onchange = e => B.attempts = +e.target.value;
    $('#bShuf').onchange = e => B.shuffle = e.target.checked; $('#bRev').onchange = e => B.review = e.target.checked; $('#bShow').onchange = e => B.show = e.target.value;
    $('#bStart').onchange = e => B.start = e.target.value; $('#bDead').onchange = e => B.deadline = e.target.value;
    $('#bReset').onclick = () => { resetB(); buildHTML(); paintBuild(); };
    $('#bPublish').onclick = publish;
    wireAI();
  }

  /* ---------- ЖИ арқылы тақырып бойынша сұрақ құру ---------- */
  const AG = { mod: '', sel: new Set(), q: '', busy: false };
  const agMods = () => (window.PORTAL_MODULES || []).map(m => window.getModule ? window.getModule(m.id) : m).filter(Boolean);
  const agTopics = () => { const m = agMods().find(x => x.id === AG.mod); return m && window.visibleTopics ? window.visibleTopics(m).map(x => ({ key: x.t.key || (x.i + '-' + x.j), title: x.t.title, sec: x.s.title || '' })) : []; };
  function wireAI() {
    const mods = agMods(); if (!$('#agMod')) return;
    if (!AG.mod || !mods.some(m => m.id === AG.mod)) AG.mod = (mods.find(m => m.id === B.subject) || mods[0] || {}).id || '';
    $('#agMod').innerHTML = mods.map(m => `<option value="${esc(m.id)}">${esc(m.short || m.title || m.id)}</option>`).join('');
    $('#agMod').value = AG.mod;
    const paint = () => {
      const q = AG.q.toLowerCase(), list = agTopics().filter(t => !q || t.title.toLowerCase().includes(q));
      $('#agTopics').innerHTML = list.map(t => `<label class="tb-item"><input type="checkbox" data-ak="${esc(t.key)}" ${AG.sel.has(t.key) ? 'checked' : ''}><span>${esc(t.title)}</span></label>`).join('') || '<p style="margin:8px;font-size:.85rem;color:var(--muted)">Тақырып табылмады.</p>';
      $('#agSt').textContent = AG.sel.size ? 'Таңдалған тақырып: ' + AG.sel.size : '';
    };
    $('#agMod').onchange = e => { AG.mod = e.target.value; AG.sel.clear(); paint(); };
    $('#agQ').oninput = e => { AG.q = e.target.value; paint(); };
    $('#agTopics').onchange = e => { const c = e.target.closest('[data-ak]'); if (!c) return; c.checked ? AG.sel.add(c.dataset.ak) : AG.sel.delete(c.dataset.ak); $('#agSt').textContent = AG.sel.size ? 'Таңдалған тақырып: ' + AG.sel.size : ''; };
    $('#agRun').onclick = e => { e.preventDefault(); runAI(); };
    paint();
  }
  /* Дәріс мазмұны (assets/js/data/lectures/*) — ЖИ-ге контекст ретінде */
  function lectureCtx(mod, key) {
    const L = (window.LECTURES || {})[mod], x = L && L.t && L.t[key]; if (!x) return '';
    const parts = [x.sum || '', (x.pts || []).join('; '), (x.q || []).map(p => p[0] + ' — ' + p[1]).join('; ')].filter(Boolean);
    return parts.join('\n').slice(0, 1400);
  }
  async function runAI() {
    if (AG.busy) return;
    if (!window.PortalAI) return toast('ЖИ модулі жүктелмеді', 'fa-circle-exclamation');
    const all = agTopics(), chosen = all.filter(t => AG.sel.has(t.key));
    if (!chosen.length) return toast('Кемінде бір тақырыпты белгілеңіз', 'fa-circle-exclamation');
    const n = +$('#agN').value || 10, lvl = $('#agLvl').value, mod = agMods().find(m => m.id === AG.mod) || {};
    const LV = { mix: 'аралас (жеңіл, орташа және қиын сұрақтар араласып келсін)', easy: 'жеңіл — анықтамалар мен фактілерді еске түсіру', mid: 'орташа — түсіну және қолдану', hard: 'қиын — талдау, салыстыру, шағын есеп/код үзіндісі' };
    let ctx = chosen.map((t, i) => `${i + 1}) ${t.title}${lectureCtx(AG.mod, t.key) ? '\nДәріс мазмұны: ' + lectureCtx(AG.mod, t.key) : ''}`).join('\n\n');
    if (ctx.length > 9000) ctx = ctx.slice(0, 9000);
    const have = B.picked.map(p => p.t).slice(-40);
    const prompt = `Пән: ${mod.short || mod.title || ''} (колледж, техникалық және кәсіптік білім беру).\nТақырыптар:\n${ctx}\n\n` +
      `Осы тақырыптар бойынша қазақ тілінде ${n} тест сұрағын құрастыр. Деңгейі: ${LV[lvl]}. Әр сұрақта дәл 4 жауап нұсқасы, тек біреуі дұрыс. ` +
      `Сұрақтар тақырыптарға біркелкі бөлінсін, нақты әрі бір мағыналы болсын; «барлығы дұрыс / ешқайсысы» нұсқаларын қолданба; дұрыс жауаптың орны әр түрлі болсын.` +
      (have.length ? `\nМына сұрақтарды қайталама: ${have.join(' | ').slice(0, 1500)}` : '') +
      `\nТек JSON қайтар: {"questions":[{"q":"сұрақ мәтіні","o":["A","B","C","D"],"a":0}]} — мұндағы a — дұрыс нұсқаның индексі (0–3).`;
    AG.busy = true; const btn = $('#agRun'); btn.disabled = true; $('#agSt').innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> ЖИ сұрақтарды құрастырып жатыр… (30–90 секунд)';
    try {
      const txt = await PortalAI.call([{ role: 'user', content: prompt }], { system: 'Сен — колледж оқытушысына тест құрастыратын тәжірибелі әдіскерсің. Фактілік қатесіз, қазақ тілінде жазасың. Тек JSON қайтар.', maxTokens: 4000, temperature: 0.5, json: true, timeout: 150000 });
      const o = PortalAI.json(txt), arr = Array.isArray(o.questions) ? o.questions : Array.isArray(o) ? o : [];
      const seen = new Set(B.picked.map(p => p.t.trim().toLowerCase())); let added = 0, bad = 0;
      arr.forEach(x => {
        const t = String(x.q || x.t || x.question || '').trim(), opts = (Array.isArray(x.o) ? x.o : x.options || []).map(v => String(v).trim()).filter(Boolean), a = +x.a;
        if (!t || opts.length < 2 || opts.length > 6 || !(a >= 0 && a < opts.length) || new Set(opts.map(v => v.toLowerCase())).size !== opts.length || seen.has(t.toLowerCase())) { bad++; return; }
        seen.add(t.toLowerCase()); B.picked.push({ t: t.slice(0, 400), o: opts.map(v => v.slice(0, 200)), a, s: 'ai', custom: true }); added++;
      });
      if (!added) throw new Error('ЖИ жарамды сұрақ қайтармады. Қайта байқап көріңіз.');
      if (!B.title.trim()) { B.title = (chosen.length === 1 ? chosen[0].title.replace(/^[\d.]+\s*/, '') : (mod.short || 'Тест') + ' — ' + chosen.length + ' тақырып').slice(0, 90); $('#bTitle').value = B.title; }
      paintBank(); paintPicked();
      $('#agSt').textContent = `Қосылды: ${added} сұрақ${bad ? ` (${bad} жарамсызы алынып тасталды)` : ''}. Тізімнен тексеріңіз.`;
      toast(`ЖИ: ${added} сұрақ қосылды`, 'fa-wand-magic-sparkles'); $('#bPicked').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (er) { $('#agSt').textContent = 'Қате: ' + er.message; }
    AG.busy = false; btn.disabled = false;
  }
  function resetB() { Object.assign(B, { title: '', groups: new Set(), picked: [], limit: 15, limitTouched: false, take: 0, attempts: 1, shuffle: true, review: true, show: 'now', start: '', deadline: '', bankQ: '' }); }
  function paintBuild() {
    if (!$('#bTitle')) buildHTML();
    $('#bTitle').value = B.title; $('#bSubj').value = B.subject; $('#bLimit').value = B.limit; $('#bAtt').value = String(B.attempts); $('#bShuf').checked = B.shuffle; $('#bRev').checked = B.review; $('#bShow').value = B.show || 'now'; $('#bStart').value = B.start; $('#bDead').value = B.deadline;
    paintGroups(); paintBank(); paintPicked();
  }
  function publish() {
    const msg = t => { const m = $('#bMsg'); m.textContent = t; m.className = 'msg err'; };
    if (!B.title.trim()) return msg('Тест атауын жазыңыз.');
    if (!B.groups.size) return msg('Тест қай топқа арналғанын таңдаңыз.');
    if (!B.picked.length) return msg('Кемінде бір сұрақ таңдаңыз.');
    const start = B.start ? new Date(B.start).getTime() : 0, deadline = B.deadline ? new Date(B.deadline).getTime() : 0;
    if (deadline && deadline < Date.now()) return msg('Аяқталу мерзімі өткен уақытта болмауы керек.');
    if (start && deadline && deadline <= start) return msg('Аяқталу мерзімі басталудан кейін болуы керек.');
    if (B.show === 'deadline' && !deadline) return msg('«Мерзім біткен соң» таңдалды — аяқталу мерзімін көрсетіңіз.');
    const subj = PT.subj(B.subject);
    S.upsert(TS, { uid: safe('t_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)), title: B.title.trim(), subject: B.subject, subjName: subj ? subj.short : '', groups: [...B.groups], qs: B.picked.map(({ t, o, a, s }) => ({ t, o, a, s })), take: B.take && B.take < B.picked.length ? B.take : 0, limit: B.limit, attempts: B.attempts, shuffle: B.shuffle, review: B.review, show: B.show || 'now', pub: false, start, deadline, open: true, by: me.fullname, ts: Date.now() });
    $('#bMsg').textContent = ''; toast('Тест тағайындалды: ' + [...B.groups].join(', '), 'fa-paper-plane'); resetB(); buildHTML(); show('manage');
  }

  /* =====================================================
     ОҚЫТУШЫ: тағайындалған тесттер және нәтижелер
     ===================================================== */
  const expanded = new Set();
  function resultsFor(t) {
    const rs = results().filter(r => r.tid === t.uid), people = STU.filter(s => (t.groups || []).includes(s.group)).sort((a, b) => a.group.localeCompare(b.group, 'kk') || a.name.localeCompare(b.name, 'kk'));
    return people.map(p => { const mine = rs.filter(r => r.sid === p.id).sort((a, b) => b.ts - a.ts), best = mine.length ? Math.max(...mine.map(r => r.pct)) : null; return { p, mine, best, last: mine[0] }; });
  }
  function renderManage() {
    const list = tests();
    $('#pManage').innerHTML = list.length ? `<div class="grid" style="gap:16px">${list.map(t => {
      const rows = resultsFor(t), done = rows.filter(r => r.mine.length).length, avg = done ? Math.round(rows.filter(r => r.best !== null).reduce((a, r) => a + r.best, 0) / done) : null, now = Date.now();
      const st = t.open === false ? ['r', 'Жабық'] : t.deadline && t.deadline < now ? ['r', 'Мерзімі өтті'] : t.start && t.start > now ? ['y', 'Күтуде'] : ['g', 'Ашық'];
      return `<article class="card ta-card"><div class="ta-head"><div class="ta-ic"><i class="fa-solid fa-clipboard-list"></i></div><div style="flex:1;min-width:0"><h3>${esc(t.title)}</h3><div class="ta-pills"><span class="pill ${st[0]}">${st[1]}</span><span class="pill b">${esc(t.subjName || '')}</span><span class="pill">${t.qs.length} сұрақ</span><span class="pill">${t.limit} мин</span><span class="pill">әрекет: ${t.attempts || '∞'}</span><span class="pill ${visible(t) ? 'g' : 'y'}" title="Нәтижені білім алушыға көрсету"><i class="fa-solid ${visible(t) ? 'fa-eye' : 'fa-eye-slash'}"></i> ${visible(t) ? 'нәтиже көрінеді' : 'нәтиже жасырын'}</span>${(t.groups || []).map(g => `<span class="pill y">${esc(g)}</span>`).join('')}</div></div>
        <div class="ta-best ${avg === null ? '' : levelCls(avg)}"><b>${done}/${rows.length}</b><small>тапсырды</small></div></div>
        <div class="progress" style="margin:4px 0 6px"><i style="width:${rows.length ? done / rows.length * 100 : 0}%"></i></div>
        <div class="ta-meta"><span><i class="fa-regular fa-calendar"></i> ${fmtDT(t.ts)}</span>${t.deadline ? `<span><i class="fa-regular fa-clock"></i> Мерзімі: ${fmtDT(t.deadline)}</span>` : ''}${avg !== null ? `<span><i class="fa-solid fa-chart-simple"></i> Орташа: ${avg}%</span>` : ''}</div>
        <div class="ta-act"><button class="btn sm" data-exp="${t.uid}"><i class="fa-solid fa-table"></i> ${expanded.has(t.uid) ? 'Нәтижені жасыру' : 'Нәтижелер'}</button>${(t.show || 'now') !== 'now' ? `<button class="btn ${t.pub ? 'ghost' : ''} sm" data-pub="${t.uid}"><i class="fa-solid ${t.pub ? 'fa-eye-slash' : 'fa-bullhorn'}"></i> ${t.pub ? 'Нәтижені жасыру' : 'Нәтижені жариялау'}</button>` : ''}<button class="btn ghost sm" data-tog="${t.uid}">${t.open === false ? 'Ашу' : 'Жабу'}</button><button class="btn ghost sm" data-dup="${t.uid}" title="Осы тест негізінде жаңасын құру"><i class="fa-regular fa-copy"></i> Көшіру</button><button class="btn ghost sm" data-csv="${t.uid}"><i class="fa-solid fa-file-csv"></i> CSV</button><button class="btn ghost sm" data-clr="${t.uid}" title="Осы тесттің барлық нәтижесін өшіру"><i class="fa-solid fa-eraser"></i> Нәтижелерді тазалау</button><button class="btn ghost sm" data-del="${t.uid}" title="Тестті жою"><i class="fa-solid fa-trash"></i></button></div>
        ${expanded.has(t.uid) ? `<div class="table-wrap" style="margin-top:12px;max-height:420px;overflow:auto"><table class="tbl" style="min-width:520px"><thead><tr><th>Білім алушы</th><th>Топ</th><th>Әрекет</th><th>Үздік</th><th>Баға</th><th>Уақыт</th><th>Соңғы</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.p.name)}</td><td>${esc(r.p.group)}</td><td>${r.mine.length}</td><td>${r.best === null ? '<span class="pill r">тапсырмаған</span>' : `<span class="pill ${levelCls(r.best)}">${r.best}%</span>`}</td><td>${r.best === null ? '—' : `<span class="pill ${gCls(grade5(r.best))}">${grade5(r.best)}</span>`}</td><td>${r.last ? mmss(r.last.time || 0) : '—'}</td><td>${r.last ? fmtDT(r.last.ts) : '—'}</td><td>${r.mine.length ? `<button class="icon-btn" data-rres="${t.uid}|${esc(r.p.id)}" title="Осы білім алушының нәтижесін өшіру (қайта тапсыруға рұқсат)" aria-label="Нәтижені өшіру"><i class="fa-solid fa-rotate-left"></i></button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}</article>`;
    }).join('')}</div>` : '<div class="card empty"><i class="fa-regular fa-clipboard"></i><h3>Әлі тест тағайындалмаған</h3><p>«Тест құрастыру» бөлімінде сұрақтарды таңдап, топты белгілеңіз.</p><button class="btn" data-go="build">Тест құрастыру</button></div>';
  }
  $('#pManage').addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (g) return show(g.dataset.go);
    const rr = e.target.closest('[data-rres]');
    if (rr) { const [tid, sid] = rr.dataset.rres.split('|'), p = STU.find(s => s.id === sid); if (confirm(`${p ? p.name : sid}: осы тест нәтижесін өшіресіз бе? Білім алушы тестті қайта тапсыра алады.`)) { const n = S.removeMany(RS, results().filter(r => r.tid === tid && r.sid === sid).map(r => r.uid)); toast('Өшірілді: ' + n + ' нәтиже', 'fa-eraser'); renderManage(); } return; }
    const id = ['exp', 'tog', 'dup', 'csv', 'del', 'pub', 'clr'].map(k => [k, e.target.closest('[data-' + k + ']')]).find(x => x[1]); if (!id) return;
    const t = tests().find(x => x.uid === id[1].dataset[id[0]]); if (!t) return;
    if (id[0] === 'pub') { S.upsert(TS, Object.assign({}, t, { pub: !t.pub })); toast(t.pub ? 'Нәтиже жасырылды' : 'Нәтиже білім алушыларға жарияланды', 'fa-bullhorn'); renderManage(); }
    if (id[0] === 'clr') { const ids = results().filter(r => r.tid === t.uid).map(r => r.uid); if (!ids.length) return toast('Бұл тестте нәтиже жоқ', 'fa-circle-info'); if (confirm(`«${t.title}» тестінің барлық ${ids.length} нәтижесін өшіресіз бе? Қайтару мүмкін емес. Алдымен CSV жүктеп алуды ұсынамыз.`)) { S.removeMany(RS, ids); toast('Нәтижелер тазаланды', 'fa-eraser'); renderManage(); } }
    if (id[0] === 'exp') { expanded.has(t.uid) ? expanded.delete(t.uid) : expanded.add(t.uid); renderManage(); }
    if (id[0] === 'tog') { S.upsert(TS, Object.assign({}, t, { open: t.open === false })); renderManage(); }
    if (id[0] === 'del') { if (confirm(`«${t.title}» тестін жою керек пе? Оның нәтижелері де өшіріледі.`)) { S.removeMany(RS, results().filter(r => r.tid === t.uid).map(r => r.uid)); S.remove(TS, t.uid); renderManage(); } }
    if (id[0] === 'dup') { resetB(); Object.assign(B, { title: t.title + ' (көшірме)', subject: t.subject, groups: new Set(t.groups), picked: t.qs.map(q => Object.assign({}, q, { custom: q.s === 'custom' })), limit: t.limit, limitTouched: true, attempts: t.attempts || 0, shuffle: t.shuffle !== false, review: t.review !== false, show: t.show || 'now' }); buildHTML(); show('build'); }
    if (id[0] === 'csv') {
      const rows = resultsFor(t), head = ['Топ', 'Білім алушы', 'Әрекет', 'Үздік %', 'Баға (5 балдық)', 'Соңғы балл', 'Барлығы', 'Уақыт', 'Күні'];
      const body = rows.map(r => [r.p.group, r.p.name, r.mine.length, r.best === null ? '' : r.best, r.best === null ? '' : grade5(r.best), r.last ? r.last.score : '', r.last ? r.last.total : '', r.last ? mmss(r.last.time || 0) : '', r.last ? fmtDT(r.last.ts) : '']);
      const csv = '﻿' + [head, ...body].map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(';')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'test-nәtije.csv'.replace('ә', 'a'); a.click(); URL.revokeObjectURL(a.href);
    }
  });

  window.addEventListener('portal-sync', e => { if (e.detail && e.detail.key === 'badge') return; if (tab === 'assigned') renderAssigned(); if (tab === 'manage') renderManage(); });
  const first = location.hash.slice(1) || (isT ? (tests().length ? 'manage' : 'build') : (myTests().length ? 'assigned' : 'practice'));
  show(first);
})();
