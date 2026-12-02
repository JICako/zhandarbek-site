(function () {
  const { $, esc, Auth, reveal } = Portal;
  const TEACHER_ONLY = false;                       // true болса, жоспарларды тек оқытушы көреді
  const me = Auth.require(TEACHER_ONLY ? ['teacher'] : undefined); if (!me) return;
  const LP = window.LessonPlans;
  const plans = (LP ? LP.list() : []).concat((window.PORTAL_PLANS || []).map(p => Object.assign({ title: p.topic || 'Сабақ жоспарының бос үлгісі', subj: p.subject || '—' }, p)));
  const GROUPS = (window.PORTAL_GROUPS_INFO || []).map(g => g.id);
  const key = c => String(c || '').toUpperCase().replace(/\s+/g, '').replace(/Қ/g, 'К').replace(/Ә/g, 'А').replace(/І/g, 'И');
  const ALIAS = { 'И-205': 'ИФ-205' };
  const groupId = c => { const k = key(ALIAS[String(c).replace(/\s+/g, '').toUpperCase()] || c); return GROUPS.find(g => key(g) === k) || null; };
  const MOD = [[/ОН\s?2\.1/i, 'akt', 'ОН 2.1'], [/ОН\s?2\.2/i, 'web', 'ОН 2.2 Веб'], [/ОН\s?1\.2/i, 'komp', 'ОН 1.2'], [/ОН\s?3\.4/i, 'scratch', 'ОН 3.4']];
  const modOf = s => (MOD.find(([re]) => re.test(s)) || [])[1];
  const subjLabel = p => { const s = p.subj; if (/ОН2\.1/.test(s.replace(/\s/g, ''))) return 'ОН 2.1 · АКТ'; if (/ОН2\.2/.test(s.replace(/\s/g, ''))) return 'ОН 2.2 · Веб-портал'; if (/ОН\s?1\.2/.test(s)) return 'ОН 1.2 · Дербес компьютер'; if (/ОН\s?3\.4/.test(s)) return 'ОН 3.4 · Scratch'; return s.length > 40 ? s.slice(0, 38) + '…' : s; };
  const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ';
  const q = new URLSearchParams(location.search);

  /* ---------- Тізім ---------- */
  const subjects = [...new Set(plans.map(subjLabel))].sort(), grps = [...new Set(plans.map(p => p.group).filter(Boolean))].sort();
  $('#fSubj').innerHTML = '<option value="">Барлық пән</option>' + subjects.map(s => `<option>${esc(s)}</option>`).join('');
  $('#fGroup').innerHTML = '<option value="">Барлық топ</option>' + grps.map(s => `<option>${esc(s)}</option>`).join('');
  function list() {
    const t = $('#q').value.trim().toLowerCase(), s = $('#fSubj').value, g = $('#fGroup').value;
    const rows = plans.filter(p => (!s || subjLabel(p) === s) && (!g || p.group === g) && (!t || (p.title + ' ' + p.subj + ' ' + p.group + ' ' + p.preview).toLowerCase().includes(t)));
    $('#plans').innerHTML = rows.map(p => `<article class="card plan-card"><div class="plan-ic"><i class="fa-solid fa-clipboard-list"></i></div>
      <div><span class="pill b">${esc(subjLabel(p))}</span>${p.group ? ` <span class="pill">${esc(p.group)}</span>` : ''}</div>
      <h3>${esc(p.title.length > 130 ? p.title.slice(0, 128) + '…' : p.title)}</h3>
      <p class="plan-aim">${esc((p.aim || p.preview || '').slice(0, 150))}${(p.aim || '').length > 150 ? '…' : ''}</p>
      <div class="plan-meta">${p.date ? `<span><i class="fa-regular fa-calendar"></i> ${esc(p.date)}</span>` : ''}${p.teacher ? `<span><i class="fa-solid fa-user"></i> ${esc(p.teacher)}</span>` : ''}${p.kind ? `<span><i class="fa-solid fa-shapes"></i> ${esc(p.kind)}</span>` : ''}<span><i class="fa-regular fa-file-word"></i> ${fmtSize(p.size)}</span></div>
      <div class="plan-act"><a class="btn sm" href="?id=${p.id}" data-open="${p.id}"><i class="fa-solid fa-book-open-reader"></i> Ашу</a>${p.custom ? `<button class="btn ghost sm" data-lpdl="${esc(p.id)}"><i class="fa-solid fa-download"></i> Word</button>${LP && LP.isT() ? `<button class="btn ghost sm" data-lpedit="${esc(p.id)}" title="Өзгерту"><i class="fa-solid fa-pen"></i></button><button class="btn ghost sm" data-lpdel="${esc(p.id)}" title="Өшіру"><i class="fa-solid fa-trash"></i></button>` : ''}` : `<a class="btn ghost sm" href="${p.docx}" download="${esc(p.file)}"><i class="fa-solid fa-download"></i> docx</a>`}</div></article>`).join('');
    $('#empty').classList.toggle('hidden', rows.length > 0);
  }
  ['q', 'fSubj', 'fGroup'].forEach(id => $('#' + id).addEventListener(id === 'q' ? 'input' : 'change', list));
  $('#plans').addEventListener('click', e => { const a = e.target.closest('[data-open]'); if (a) { e.preventDefault(); open(a.dataset.open); } });

  /* ---------- Оқу ---------- */
  let cur = null;
  const loaded = {};
  function loadHtml(id) {
    return new Promise(res => {
      if (window.PLAN_HTML && window.PLAN_HTML[id]) return res(window.PLAN_HTML[id]);
      const s = document.createElement('script'); s.src = `assets/plans/data/${id}.js`; s.onload = () => res((window.PLAN_HTML || {})[id] || ''); s.onerror = () => res(''); document.body.appendChild(s);
    });
  }
  async function open(id, push) {
    const p = plans.find(x => x.id === id); if (!p) return;
    cur = p; $('#listView').classList.add('hidden'); $('#readView').classList.remove('hidden');
    $('#doc').innerHTML = '<p style="color:var(--muted)">Жүктелуде…</p>';
    const html = p.custom && LP ? LP.html(p) : await loadHtml(id);
    $('#doc').innerHTML = html || '<div class="empty"><i class="fa-solid fa-circle-exclamation"></i>Мазмұн жүктелмеді. Түпнұсқа docx файлын жүктеп алыңыз.</div>';
    $('#dl').href = p.docx; $('#dl').setAttribute('download', p.file); $('#dl').onclick = null; $('#dl').innerHTML = '<i class="fa-solid fa-file-word"></i> docx жүктеу';
    const gid = p.group && groupId(p.group), mod = modOf(p.subj);
    $('#docLinks').innerHTML = [gid ? `<a class="btn ghost sm" href="journal.html?g=${encodeURIComponent(gid)}"><i class="fa-solid fa-table-list"></i> ${esc(gid)} журналы</a>` : '', gid ? `<a class="btn ghost sm" href="toptar.html"><i class="fa-solid fa-people-group"></i> Топтар</a>` : '', mod ? `<a class="btn ghost sm" href="module.html?m=${mod}"><i class="fa-solid fa-book-open"></i> Теория: ${esc(subjLabel(p))}</a><a class="btn ghost sm" href="oyyndar.html?pack=${mod}"><i class="fa-solid fa-gamepad"></i> Ойындар</a>` : ''].join('');
    if (p.custom && LP) LP.decorate(p);
    const i = plans.indexOf(p); $('#prev').disabled = i <= 0; $('#next').disabled = i >= plans.length - 1;
    document.title = p.title.slice(0, 60) + ' — Сабақ жоспарлары';
    try { history.replaceState(null, '', '?id=' + id); } catch (e) { }
    window.scrollTo({ top: 0 }); if (window.I18N) I18N.set(I18N.lang);
  }
  function back() { cur = null; $('#readView').classList.add('hidden'); $('#listView').classList.remove('hidden'); try { history.replaceState(null, '', location.pathname); } catch (e) { } document.title = 'Сабақ жоспарлары — Информатика порталы'; }
  $('#back').onclick = back;
  $('#prev').onclick = () => { const i = plans.indexOf(cur); if (i > 0) open(plans[i - 1].id); };
  $('#next').onclick = () => { const i = plans.indexOf(cur); if (i < plans.length - 1) open(plans[i + 1].id); };
  $('#print').onclick = () => { document.body.classList.add('print-plan'); window.print(); setTimeout(() => document.body.classList.remove('print-plan'), 500); };
  $('#paper').onclick = () => $('#doc').classList.toggle('paper');

  list(); reveal();
  if (q.get('id') && plans.find(p => p.id === q.get('id'))) open(q.get('id'));
})();
