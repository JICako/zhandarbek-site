(function () {
  const { $, esc, store, toast, Auth, reveal } = Portal;
  const me = Auth.require(); if (!me) return;

  const mods = window.PORTAL_MODULES.map(m => window.getModule(m.id));
  const totalTopics = mods.reduce((n, m) => n + ModuleProgress.total(m.id), 0);
  const doneTopics = mods.reduce((n, m) => n + ModuleProgress.done(m.id), 0);
  const grades = store.get('portal_grades_v1', []).filter(g => g.user === me.fullname);
  const avg = grades.length ? Math.round(grades.reduce((a, g) => a + g.pct, 0) / grades.length) : 0;
  const best = grades.length ? Math.max(...grades.map(g => g.pct)) : 0;
  const favNames = store.get('portal_ai_fav_v1', []);
  const practice = store.get('portal_practice_v1_' + me.fullname, null);
  const practiceDone = practice ? practice.items.filter(i => i.done).length : 0;

  const ini = (me.fullname || '?').trim().charAt(0).toUpperCase();
  $('#who').innerHTML = `<div class="user-chip" style="padding:0;border:0;background:none"><span class="av" style="width:84px;height:84px;font-size:2.2rem;border-radius:26px;background:var(--grad);display:grid;place-items:center;color:#06101a;font-weight:800">${esc(ini)}</span></div>
    <div><h1 style="font-size:clamp(1.6rem,3.6vw,2.6rem);margin-bottom:6px">${esc(me.fullname)}</h1><span class="pill b">${me.role === 'teacher' ? 'Оқытушы' : 'Білім алушы'}</span> ${me.group ? `<span class="pill">${esc(me.group)}</span>` : ''} ${me.specialty ? `<span style="color:var(--muted);font-size:.86rem;margin-left:6px">${esc(me.specialty)}</span>` : ''} ${me.email ? `<span style="color:var(--muted);font-size:.85rem;margin-left:6px">${esc(me.email)}</span>` : ''}</div>`;

  $('#kpi').innerHTML = [
    [doneTopics + '/' + totalTopics, 'оқылған тақырып'], [grades.length, 'тапсырылған тест'], [avg + '%', 'орташа нәтиже'], [best + '%', 'ең жоғары нәтиже']
  ].map(([v, l]) => `<div class="card stat"><b class="grad-text">${v}</b><span>${l}</span></div>`).join('');

  $('#mods').innerHTML = mods.map(m => {
    const t = ModuleProgress.total(m.id), d = ModuleProgress.done(m.id), p = t ? Math.round(d / t * 100) : 0;
    return `<a href="module.html?m=${m.id}" style="color:inherit"><div style="display:flex;justify-content:space-between;font-size:.88rem;margin-bottom:6px"><b>${esc(m.short)}</b><span style="color:var(--muted)">${d}/${t} · ${p}%</span></div><div class="progress"><i style="width:${p}%"></i></div></a>`;
  }).join('');

  /* Тест диаграммасы */
  const last = grades.slice(-10);
  if (window.Chart && last.length) {
    new Chart($('#chart'), { type: 'line', data: { labels: last.map((g, i) => i + 1), datasets: [{ data: last.map(g => g.pct), borderColor: '#22d3ee', backgroundColor: 'rgba(34,211,238,.15)', fill: true, tension: .35, pointBackgroundColor: '#7c5cff', pointRadius: 5 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { title: i => last[i[0].dataIndex].test, label: c => c.parsed.y + '%' } } }, scales: { y: { min: 0, max: 100, ticks: { color: '#9aa4c4' }, grid: { color: 'rgba(150,160,200,.15)' } }, x: { ticks: { color: '#9aa4c4' }, grid: { display: false } } } } });
  } else $('#chart').parentElement.innerHTML = '<div class="empty" style="padding:30px 10px"><i class="fa-regular fa-chart-bar"></i>Әзірге тест нәтижесі жоқ. <a href="test.html">Тест тапсырып көріңіз</a></div>';
  $('#tests').innerHTML = grades.slice(-6).reverse().map(g => `<div style="display:flex;justify-content:space-between;gap:10px;font-size:.84rem"><span>${esc(g.test)} <span style="color:var(--faint)">· ${esc(g.date)}</span></span><span class="pill ${g.pct >= 70 ? 'g' : g.pct >= 50 ? 'y' : 'r'}">${g.score}/${g.total} · ${g.pct}%</span></div>`).join('');

  /* Жетістіктер */
  const B = [
    ['fa-shoe-prints', '#34d399', 'Алғашқы қадам', 'Бірінші тақырыпты оқылды деп белгіле', doneTopics >= 1],
    ['fa-book-open-reader', '#7c5cff', 'Оқырман', '10 тақырыпты оқы', doneTopics >= 10],
    ['fa-graduation-cap', '#22d3ee', 'Білімпаз', '30 тақырыпты оқы', doneTopics >= 30],
    ['fa-flag-checkered', '#fb923c', 'Тест тапсырушы', 'Алғашқы тестті тапсыр', grades.length >= 1],
    ['fa-medal', '#facc15', 'Тест шебері', 'Тестте 90%-дан жоғары нәтиже ал', best >= 90],
    ['fa-repeat', '#f472b6', 'Тұрақтылық', '5 тест тапсыр', grades.length >= 5],
    ['fa-robot', '#a78bfa', 'AI зерттеушісі', '3 AI құралын таңдаулыға қос', favNames.length >= 3],
    ['fa-gamepad', '#f472b6', 'Ойыншы', 'Ойындар орталығында 3 ойын аяқта', GameCore.state().plays >= 3],
    ['fa-list-check', '#38bdf8', 'Практик', 'Генератордан алған тапсырмалардың барлығын орында', !!practice && practice.items.length > 0 && practiceDone === practice.items.length]
  ];
  $('#badges').innerHTML = B.map(([ic, c, t, d, ok]) => `<div class="card feature" style="${ok ? '' : 'opacity:.5;filter:grayscale(.8)'}"><div class="ico sm" style="--c:${c};margin-bottom:12px"><i class="fa-solid ${ic}"></i></div><h3 style="font-size:1rem">${t}</h3><p style="font-size:.84rem">${d}</p>${ok ? '<span class="pill g">Алынды</span>' : '<span class="pill">Жабық</span>'}</div>`).join('');

  $('#favs').innerHTML = favNames.length ? favNames.map(n => { const t = window.AI_TOOLS.find(x => x.n === n); return t ? `<a class="chip" href="${esc(t.u)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-heart" style="color:var(--pink)"></i>${esc(t.n)}</a>` : ''; }).join('') : '<p style="margin:0;font-size:.9rem">Таңдаулы жоқ. <a href="ai-tools.html">AI құралдары</a> бетінде жүрекшені басыңыз.</p>';

  /* Ойын статистикасы */
  const gs = GameCore.state(), gl = GameCore.level(gs.xp);
  $('#gameStat').innerHTML = `<div class="g-lvl"><b>${gl.level}</b><small>деңгей</small></div>
    <div style="flex:1;min-width:220px"><div style="display:flex;justify-content:space-between;font-size:.84rem;color:var(--muted);margin-bottom:8px"><span><b style="color:var(--text)">${gs.xp}</b> XP</span><span>келесі деңгейге: ${gl.need - gl.into} XP</span></div><div class="progress"><i style="width:${gl.into / gl.need * 100}%"></i></div></div>
    <div class="g-chips" style="margin:0"><span class="pill">🎮 ${gs.plays} ойын</span><span class="pill ${GameCore.streak(gs) >= 2 ? 'y' : ''}">🔥 ${GameCore.streak(gs)} күн</span><span class="pill">🏆 ${Object.keys(gs.badges).length}/${GameCore.BADGES.length}</span></div>`;

  if (me.role === 'teacher' && $('#cabLink')) $('#cabLink').classList.remove('hidden');
  /* Көшірме / қалпына келтіру */
  $('#exp').onclick = () => {
    const out = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('portal_') && k !== Auth.SESSION) out[k] = localStorage.getItem(k); } } catch (e) { }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' })); a.download = 'portal-backup.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  $('#imp').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text()); let n = 0;
      Object.entries(data).forEach(([k, v]) => { if (k.startsWith('portal_') && k !== Auth.SESSION && typeof v === 'string') { try { localStorage.setItem(k, v); n++; } catch (er) { } } });
      toast(`Қалпына келтірілді: ${n} жазба`); setTimeout(() => location.reload(), 900);
    } catch (er) { toast('Файл дұрыс емес', 'fa-circle-exclamation'); }
  });
  /* Толық көшірме/қалпына келтіру — тек оқытушыға (ортақ компьютерде басқалардың деректерін қайта жазбау үшін) */
  if (me.role !== 'teacher') { const c = $('#exp') && $('#exp').closest('.card'); if (c) c.remove(); }
  reveal();
})();
