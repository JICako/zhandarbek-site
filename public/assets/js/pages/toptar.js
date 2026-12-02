/* Топтар беті. Оқытушыға: жаңа топ қосу (мамандық, пәндер, білім алушылар → аккаунттар, журналдар), порталда қосылған топты өзгерту/жою. */
(function () {
  const { $, $$, esc, Auth, reveal, toast } = Portal;
  const me = Auth.require(); if (!me) return;
  const isT = me.role === 'teacher', S = window.PortalSync, H = window.PortalHours;
  const norm = s => String(s || '').toLowerCase();
  const J = window.PORTAL_JOURNALS, num = v => typeof v === 'number';

  const avgOf = (group) => {
    const v = J.filter(j => j.group === group).flatMap(j => j.students.flatMap(s => s.m.filter(num)));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  let groups = window.PORTAL_GROUPS_INFO.slice();
  if (!isT) { groups = groups.filter(g => g.id === me.group); $('#lead').textContent = 'Сіздің тобыңыз. Журналда тек өз бағаларыңыз көрінеді.'; }

  $('#kpi').innerHTML = [[groups.length, 'топ'], [groups.reduce((n, g) => n + g.students, 0), 'білім алушы'], [J.filter(j => groups.some(g => g.id === j.group)).length, 'журнал']]
    .map(([v, l]) => `<div class="card stat" style="padding:18px"><b class="grad-text" style="font-size:1.9rem">${v}</b><span>${l}</span></div>`).join('');

  function render() {
    const q = norm($('#q').value), list = groups.filter(g => !q || norm(g.id + ' ' + g.specialty).includes(q));
    $('#groups').innerHTML = list.map(g => {
      const js = J.filter(x => x.group === g.id), avg = avgOf(g.id);
      return `<div style="position:relative">${isT && g.custom ? `<button class="btn ghost sm" data-edit="${esc(g.id)}" style="position:absolute;top:12px;right:12px;z-index:2" title="Топты өзгерту"><i class="fa-solid fa-pen"></i></button>` : ''}<a class="card lift tilt" href="journal.html?g=${encodeURIComponent(g.id)}" style="color:inherit;display:flex;flex-direction:column;gap:12px;height:100%">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;${isT && g.custom ? 'padding-right:44px' : ''}"><span class="grp-id">${esc(g.id)}</span><span style="display:flex;gap:6px">${g.custom ? '<span class="pill b">жаңа топ</span>' : ''}${js.length ? '<span class="pill g">журнал бар</span>' : '<span class="pill">журнал жоқ</span>'}</span></div>
        <h3 style="margin:0;font-size:1.02rem;line-height:1.4">${esc(g.specialty || 'Мамандық көрсетілмеген')}</h3>
        <div class="tool-meta">${g.subjects.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;color:var(--muted);font-size:.86rem;margin-top:auto"><span><i class="fa-solid fa-user-group"></i> ${g.students} білім алушы</span><span><i class="fa-solid fa-book"></i> ${js.length} журнал</span>${g.course ? `<span><i class="fa-solid fa-graduation-cap"></i> ${esc(g.course)}</span>` : ''}${avg !== null ? `<span><i class="fa-solid fa-chart-simple"></i> орташа ${avg.toFixed(1)}</span>` : ''}</div>
        <span style="color:var(--cyan);font-weight:700;font-size:.92rem">Тізім және журнал <i class="fa-solid fa-arrow-right"></i></span></a></div>`;
    }).join('');
    $('#empty').classList.toggle('hidden', list.length > 0); reveal();
  }
  $('#q').addEventListener('input', render); render();
  if (!isT || !S) return;

  /* ---------- Оқытушы: жаңа топ қосу ---------- */
  $('#addGrp').classList.remove('hidden');
  const ov = $('#gOv'), XG = 'portal_groups_x_v1', XS = 'portal_extra_students_v1';
  const SUBJ = H ? H.SUBJECTS : [];
  let edit = null, picked = new Set();
  const specs = [...new Set([...(window.PORTAL_SPECIALTIES || []), ...window.PORTAL_GROUPS_INFO.map(g => g.specialty)])].filter(Boolean);
  $('#gSpecs').innerHTML = specs.map(s => `<option value="${esc(s)}">`).join('');
  const paintSubj = () => { $('#gSubj').innerHTML = SUBJ.map(s => `<button type="button" class="chip ${picked.has(s.short) ? 'on' : ''}" data-s="${esc(s.short)}">${esc(s.short)}</button>`).join(''); };
  function open(g) {
    edit = g || null; const rec = g ? PortalCustom.groupRec(g.id) : null; picked = new Set(g ? g.subjects : []);
    $('#gT').textContent = g ? 'Топты өзгерту: ' + g.id : 'Жаңа топ қосу';
    $('#gId').value = g ? g.id : ''; $('#gId').disabled = !!g; $('#gSpec').value = g ? g.specialty : ''; $('#gCourse').value = rec ? rec.course || '' : ''; $('#gYear').value = rec ? rec.year || '' : '';
    $('#gStu').value = ''; $('#gStuNote').textContent = g ? `Қазір: ${g.students} білім алушы. Жаңа аттарды қоссаңыз, олар топқа қосылады.` : '';
    $('#gJ').checked = !g; $('#gDel').classList.toggle('hidden', !g); $('#gMsg').textContent = ''; paintSubj(); ov.classList.add('open'); setTimeout(() => (g ? $('#gSpec') : $('#gId')).focus(), 60);
  }
  $('#addGrp').onclick = () => open(null);
  $('#groups').addEventListener('click', e => { const b = e.target.closest('[data-edit]'); if (b) { e.preventDefault(); open(groups.find(g => g.id === b.dataset.edit)); } });
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) ov.classList.remove('open'); const s = e.target.closest('[data-s]'); if (s) { picked.has(s.dataset.s) ? picked.delete(s.dataset.s) : picked.add(s.dataset.s); paintSubj(); } });
  $('#gDel').onclick = () => {
    if (!edit || !confirm(`«${edit.id}» тобын жоясыз ба? Топ тізімнен жасырылады; білім алушы аккаунттары сақталады («Білім алушылар» бетінен жоюға болады).`)) return;
    const r = PortalCustom.groupRec(edit.id); if (r) { r.hidden = 1; S.upsert(XG, r); }
    ov.classList.remove('open'); toast('Топ жойылды', 'fa-trash'); setTimeout(() => location.reload(), 400);
  };
  $('#gForm').addEventListener('submit', async e => {
    e.preventDefault(); const bad = t => { $('#gMsg').textContent = t; };
    const id = $('#gId').value.replace(/\s+/g, '').trim(), spec = $('#gSpec').value.trim();
    if (!/^[A-Za-zА-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]{1,6}-?\d{2,4}[A-Za-zА-Яа-я]?$/.test(id)) return bad('Топ кодын дұрыс жазыңыз, мысалы: ИФ-225, Бк-230.');
    if (!edit && window.PORTAL_GROUPS_INFO.some(g => g.id.toLowerCase() === id.toLowerCase())) return bad('Мұндай топ бар.');
    const names = $('#gStu').value.split('\n').map(x => x.replace(/^\s*\d+[.)]\s*/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const bn = names.find(n => n.split(' ').length < 2); if (bn) return bad(`«${bn}» — тегі мен атын толық жазыңыз.`);
    const btn = $('#gForm [type=submit]'); btn.disabled = true;
    const old = PortalCustom.groupRec(id), subjects = [...picked];
    S.upsert(XG, Object.assign(old || { uid: PortalCustom.guid(id), id }, { specialty: spec, subjects, course: $('#gCourse').value.trim(), year: $('#gYear').value.trim(), hidden: 0, by: me.fullname }));
    /* Білім алушы аккаунттары: логин — аты-жөні, PIN — аты (кіру бетіндегі ереже) */
    const nl = x => String(x).toLowerCase().replace(/\s+/g, ' ').trim(), have = new Set(Auth.students().filter(s => s.group === id).map(s => nl(s.name)));
    let made = 0;
    for (const name of names) {
      if (have.has(nl(name))) continue; have.add(nl(name));
      const w = name.split(' '), sid = 's' + Date.now().toString(36) + Math.floor(Math.random() * 999);
      S.upsert(XS, { uid: sid, id: sid, name, login: '', group: id, specialty: spec, ph: await Auth.hash((w[1] || w[0]).toLowerCase()), custom: true, added: Date.now() }); made++;
    }
    /* Таңдалған пәндер бойынша журнал ашу */
    let jn = 0;
    if ($('#gJ').checked && H) subjects.forEach(short => {
      const s = SUBJ.find(x => x.short === short); if (!s || J.some(j => j.group === id && H.subjectOf(j) === s.id)) return;
      const code = (s.short.match(/^ОН\s?\d+\.\d+/) || [s.short.split(' ')[0]])[0];
      S.upsert('portal_journals_x_v1', { uid: 'jx_' + Date.now().toString(36) + jn, group: id, subject: s.title, code, sid: s.id, mid: H.moduleOf(s.id), students: names, by: me.fullname }); jn++;
    });
    ov.classList.remove('open');
    toast(`${edit ? 'Топ жаңартылды' : 'Топ қосылды'}: ${id}${made ? ' · ' + made + ' білім алушы' : ''}${jn ? ' · ' + jn + ' журнал' : ''}`, 'fa-people-group');
    setTimeout(() => location.reload(), 700);
  });
})();
