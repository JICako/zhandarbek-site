(function () {
  const { $, esc, store, toast, Auth, reveal } = Portal;
  const me = Auth.require(); if (!me) return;
  const isT = me.role === 'teacher', SUBJ = window.TEST_SUBJECTS, sub = id => SUBJ.find(s => s.id === id) || { short: id, color: '#7c5cff', icon: 'fa-book' };
  let who = me;                                  // оқытушы үшін таңдалған білім алушы

  /* ---------- Оқытушы: білім алушыны таңдау ---------- */
  if (isT) {
    const st = Auth.students(), groups = [...new Set(st.map(s => s.group))].sort((a, b) => a.localeCompare(b, 'kk')); const box = $('#tpick'); box.style.display = 'flex';
    $('#tgrp').innerHTML = groups.map(g => `<option>${esc(g)}</option>`).join('');
    const fill = () => { const l = st.filter(s => s.group === $('#tgrp').value).sort((a, b) => a.name.localeCompare(b.name, 'kk')); $('#tstu').innerHTML = l.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join(''); pick(); };
    const pick = () => { const s = st.find(x => x.id === $('#tstu').value); who = s ? { id: s.id, fullname: s.name, group: s.group, role: 'student' } : me; render(); };
    $('#tgrp').onchange = fill; $('#tstu').onchange = pick; setTimeout(fill, 0);
  }

  const done = (a, b) => a || b;
  function pendingTests(u) {
    const S = window.PortalSync; if (!S || u.role !== 'student') return [];
    const finished = new Set(S.list('portal_tresults_v1').filter(r => r.sid === u.id).map(r => r.tid)), now = Date.now();
    return S.list('portal_tests_v1').filter(t => t.open !== false && (t.groups || []).includes(u.group) && !finished.has(t.uid) && !(t.deadline && t.deadline < now) && !(t.start && t.start > now));
  }
  function nextTopic() {
    let best = null;
    window.PORTAL_MODULES.forEach(m => { const mm = window.getModule(m.id), tot = ModuleProgress.total(m.id), d = ModuleProgress.done(m.id); if (d >= tot) return; const left = tot - d; let first = null; mm.sections.forEach((s, i) => s.topics.forEach((t, j) => { if (!first && !ModuleProgress.isDone(m.id, i + '-' + j)) first = { i, j, title: t.title }; })); if (first && (!best || d / tot < best.p)) best = { m: mm, p: d / tot, first, left }; });
    return best;
  }
  const theoryPct = () => { const t = window.PORTAL_MODULES.reduce((n, m) => n + ModuleProgress.total(m.id), 0), d = window.PORTAL_MODULES.reduce((n, m) => n + ModuleProgress.done(m.id), 0); return t ? Math.round(d / t * 100) : 0; };

  function render() {
    const W = window.Weak, by = W ? W.bySubject(who) : {}, weak = W ? W.list(who) : [], g = GameCore.state(), L = GameCore.level(g.xp);
    const totalR = Object.values(by).reduce((n, o) => n + o.right, 0), totalW = Object.values(by).reduce((n, o) => n + o.wrong, 0), acc = totalR + totalW ? Math.round(totalR / (totalR + totalW) * 100) : null;
    $('#kpi').innerHTML = [[acc === null ? '—' : acc + '%', 'жауаптардың дұрыстығы'], [weak.length, 'қайталайтын сұрақ'], [theoryPct() + '%', 'теория прогресі'], [L.level, 'ойын деңгейі']].map(([v, l]) => `<div class="card stat" style="padding:18px"><b class="grad-text" style="font-size:1.9rem">${v}</b><span>${l}</span></div>`).join('');

    /* Келесі қадамдар */
    const steps = []; const pt = pendingTests(who);
    pt.slice(0, 2).forEach(t => steps.push({ c: '#f87171', ic: 'fa-clipboard-check', t: 'Тағайындалған тест: ' + (t.title || 'тест'), s: 'Оқытушы тағайындады — міндетті', href: 'test.html', go: 'Тапсыру' }));
    const ranked = Object.entries(by).filter(([, o]) => o.weak > 0).sort((a, b) => b[1].weak - a[1].weak).slice(0, 2);
    ranked.forEach(([id, o]) => steps.push({ c: '#fb923c', ic: 'fa-bug', t: `Қайталау: ${sub(id).short}`, s: `${o.weak} сұрақта қате көп · дұрыстығы ${o.pct}%`, href: 'test.html?s=weak', go: 'Қателермен тест' }));
    if (weak.length >= 4) steps.push({ c: '#a78bfa', ic: 'fa-skull-crossbones', t: 'Қателерді 3D ойында жеңу', s: 'Бұрын қате жіберген сұрақтардан тұратын бастық шайқасы', href: 'oyyndar.html?pack=weak&game=boss', go: 'Ойнау' });
    const nt = nextTopic(); if (nt) steps.push({ c: '#22d3ee', ic: 'fa-book-open', t: 'Теорияны жалғастыру', s: `${nt.m.short}: ${nt.first.title.slice(0, 80)}`, href: `module.html?m=${nt.m.id}#t-${nt.first.i}-${nt.first.j}`, go: 'Оқу' });
    const low = Object.entries(by).filter(([, o]) => o.pct !== null).sort((a, b) => a[1].pct - b[1].pct)[0];
    steps.push(low ? { c: '#34d399', ic: 'fa-gamepad', t: `Ойнап бекіту: ${sub(low[0]).short}`, s: '3D ойын арқылы тақырыпты қайталау', href: `oyyndar.html?pack=${low[0]}&game=runner`, go: 'Ойнау' } : { c: '#34d399', ic: 'fa-play', t: 'Алғашқы тестті тапсыр', s: 'Нәтижеңе қарай сенің жолың құрылады', href: 'test.html', go: 'Бастау' });
    $('#path').innerHTML = steps.map((s, i) => `<a class="jl-step" href="${esc(s.href)}" style="--c:${s.c}"><span class="dot">${i + 1}</span><span class="ic"><i class="fa-solid ${s.ic}"></i></span><span><b>${esc(s.t)}</b><small>${esc(s.s)}</small></span><span class="go">${esc(s.go)} →</span></a>`).join('');

    /* Пәндер */
    const ids = SUBJ.map(s => s.id).filter(id => by[id]);
    $('#subj').innerHTML = ids.length ? ids.map(id => { const o = by[id], s = sub(id); return `<div class="card jl-sub"><div class="top"><b><i class="fa-solid ${s.icon}" style="color:${s.color}"></i> ${esc(s.short)}</b><span class="pill ${o.pct >= 75 ? 'g' : o.pct >= 50 ? 'y' : 'r'}">${o.pct}%</span></div><div class="progress"><i style="width:${o.pct}%"></i></div><small style="color:var(--muted)">${o.right} дұрыс · ${o.wrong} қате · ${o.weak} қайталайтын</small><div class="acts"><a class="btn ghost sm" href="test.html?s=${id}">Тест</a><a class="btn ghost sm" href="oyyndar.html?pack=${id}&game=boss">3D ойын</a></div></div>`; }).join('') : '<div class="card"><p style="margin:0">Әзірге деректер жоқ: тест тапсырып не 3D ойын ойнаңыз — осында пәндер бойынша меңгеру көрсеткіші пайда болады.</p></div>';

    /* Қателер тізімі */
    $('#weak').innerHTML = weak.length ? weak.slice(0, 10).map(w => `<div class="jl-w"><span class="pill">${esc(sub(w.subj).short)}</span> <b>${esc(w.q)}</b><span>✓ ${esc(w.c)}</span> <small style="color:var(--faint)">(қате ${w.wrong}, дұрыс ${w.right})</small></div>`).join('') + `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><a class="btn sm" href="test.html?s=weak"><i class="fa-solid fa-clipboard-check"></i> Қателермен тест</a><a class="btn ghost sm" href="oyyndar.html?pack=weak&game=boss">3D бастық</a><a class="btn ghost sm" href="oyyndar.html?pack=weak&game=cards3d">3D жад кубтары</a></div>` : '<p style="margin:0">Қайталайтын сұрақ жоқ — тамаша! Қате жіберген сұрақтарың осында пайда болады, дұрыс жауап бергенде тізімнен кетеді.</p>';
  }

  if (me.role === 'student') {
    $('#pinCard').classList.remove('hidden');
  }
  render(); reveal();
  addEventListener('portal-sync', () => render());
})();
