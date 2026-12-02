/* Сабақ кестесі: «Күнтізбе» (нақты күндер: апталық кесте + бір реттік сабақтар + электронды журналдағы күндер) және «Апталық кесте».
   Оқытушыға: «Сабақ қосу» — пән, топ, ауысым → 90 минуттық пара, кабинет, апта сайын немесе нақты күн; өзгерту/өшіру. */
(function () {
  const { $, $$, esc, Auth, reveal, toast } = Portal;
  const me = Auth.require(); if (!me) return;
  const PS = window.PortalSched, H = window.PortalHours, isT = me.role === 'teacher', isStudent = !isT;
  const DAYS = PS.DAYS, todayISO = new Date().toISOString().slice(0, 10), todayName = PS.dayOf(todayISO);
  const iso = d => d.toISOString().slice(0, 10), addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const monday = s => { const d = new Date(s + 'T12:00:00'), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); };
  const fmt = s => s.slice(8, 10) + '.' + s.slice(5, 7);
  const st = { view: 'cal', week: monday(todayISO), day: DAYS.includes(todayName) ? todayName : '' };

  $('#who').innerHTML = `<b style="color:var(--text)">${esc(me.fullname)}</b> — ${isStudent ? 'білім алушы' + (me.group ? ' · ' + esc(me.group) : '') : 'оқытушы'}`;
  const allGroups = () => [...new Set([...(window.PORTAL_GROUPS_INFO || []).map(g => g.id), ...PS.weekly().map(s => s.group)])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'kk'));
  function fillGroups() {
    const cur = $('#grp').value; $('#grp').innerHTML = '<option value="">Барлық топ</option>' + allGroups().map(g => `<option>${esc(g)}</option>`).join('');
    if (isStudent) { if (!allGroups().includes(me.group)) $('#grp').innerHTML += `<option>${esc(me.group)}</option>`; $('#grp').value = me.group; $('#grp').disabled = true; } else $('#grp').value = cur;
  }
  fillGroups();
  if (isT) $('#addLesson').classList.remove('hidden');

  const pass = s => { const q = $('#q').value.trim().toLowerCase(), shift = $('#shift').value, grp = $('#grp').value;
    return (!shift || (s.shift || PS.shiftOf(s.time)) === shift) && (!grp || s.group === grp) && (!isStudent || s.group === me.group) &&
      (!q || `${s.day || ''} ${s.group} ${s.subject} ${s.teacher || ''} ${s.room || ''} ${(s.journal && s.journal.topic) || ''}`.toLowerCase().includes(q)); };
  const TYPE = { base: ['Тұрақты кесте', ''], week: ['Апта сайын', 'b'], once: ['Бір реттік', 'y'], journal: ['Журналдан', 'g'] };
  function card(s, date) {
    const ty = TYPE[s.type] || TYPE.base, jl = s.journal, pair = PS.pairOf(s.time);
    const own = isT && (s.type === 'week' || s.type === 'once'), jHref = jl ? `journal.html?g=${encodeURIComponent(jl.group)}&s=${jl.jIndex}` : '';
    return `<div class="card lesson ${s.type === 'journal' ? 'ks-j' : ''}"><div class="time"><i class="fa-regular fa-clock"></i> ${s.time ? esc(s.time) : '<span style="color:var(--faint)">уақыты көрсетілмеген</span>'}${pair ? `<small>${pair}-пара</small>` : ''}</div>
      <div style="min-width:0"><h4>${esc(s.subject)}</h4><p>${esc(s.teacher || '')}${s.shift || s.time ? (s.teacher ? ' · ' : '') + esc(s.shift || PS.shiftOf(s.time)) + ' ауысым' : ''}</p>
        ${jl ? `<p class="ks-topic"><i class="fa-solid fa-book-open"></i> ${jl.topic ? esc(jl.topic) : 'Журналда белгіленген (тақырыпсыз)'}${isT ? ` · <a href="${jHref}">журнал</a>` : ''}</p>` : ''}</div>
      <div class="ks-tags"><span class="pill b">${esc(s.group)}</span>${s.room ? `<span class="pill"><i class="fa-solid fa-door-open" style="margin-right:5px"></i>${esc(s.room)}</span>` : ''}${date && s.type !== 'base' ? `<span class="pill ${ty[1]}">${ty[0]}</span>` : ''}${jl && s.type !== 'journal' ? '<span class="pill g"><i class="fa-solid fa-check"></i> журналда</span>' : ''}
        ${own ? `<button class="tp-b" data-edit="${esc(s.uid)}" title="Өзгерту"><i class="fa-solid fa-pen"></i></button><button class="tp-b dn" data-del="${esc(s.uid)}" title="Өшіру"><i class="fa-solid fa-trash"></i></button>` : ''}${isT && s.type === 'base' ? `<button class="tp-b" data-bedit="${esc(s.ref)}" title="Өзгерту"><i class="fa-solid fa-pen"></i></button><button class="tp-b dn" data-hide="${esc(s.ref)}" title="Кестеден өшіру"><i class="fa-solid fa-trash"></i></button>` : ''}${isT && s.type === 'journal' && jl ? `<a class="tp-b" href="${jHref}" title="Журналда өзгерту/өшіру"><i class="fa-solid fa-pen"></i></a>` : ''}</div></div>`;
  }

  /* ---------- Күнтізбе: нақты апта ---------- */
  function renderCal() {
    const days = DAYS.map((d, i) => addDays(st.week, i));
    $('#nav').innerHTML = `<button class="btn ghost sm" data-w="-7" aria-label="Алдыңғы апта"><i class="fa-solid fa-chevron-left"></i></button><b>${fmt(days[0])} – ${fmt(days[5])}.${days[5].slice(0, 4)}</b><button class="btn ghost sm" data-w="7" aria-label="Келесі апта"><i class="fa-solid fa-chevron-right"></i></button>${st.week !== monday(todayISO) ? '<button class="btn ghost sm" data-w="0">Осы апта</button>' : ''}<input type="date" class="field" id="goDate" style="width:auto" aria-label="Күнге өту">`;
    let n = 0;
    const out = days.map((date, i) => {
      const rows = PS.forDate(date).filter(pass); n += rows.length;
      if (!rows.length && date !== todayISO) return '';
      return `<div class="cat-title"><h3>${DAYS[i]}, ${fmt(date)}${date === todayISO ? ' <span class="pill g">бүгін</span>' : ''}</h3></div><div class="grid" style="gap:14px">${rows.map(s => card(s, date)).join('') || '<p style="color:var(--faint);margin:0">Сабақ жоқ.</p>'}</div>`;
    }).join('');
    $('#out').innerHTML = out; $('#empty').classList.toggle('hidden', n > 0);
    if (!n) $('#empty').innerHTML = '<i class="fa-regular fa-calendar-xmark"></i><h3>Бұл аптада сабақ жоқ</h3><p>Басқа аптаны таңдаңыз' + (isT ? ' немесе «Сабақ қосу» батырмасын басыңыз' : '') + '.</p>';
  }
  /* ---------- Апталық (тұрақты) кесте ---------- */
  function renderWeek() {
    $('#nav').innerHTML = ['', ...DAYS].map(d => `<button class="chip ${st.day === d ? 'on' : ''}" data-d="${d}">${d || 'Барлығы'}${d === todayName ? ' · бүгін' : ''}</button>`).join('');
    const list = PS.weekly().map(s => Object.assign({ type: s.base ? 'base' : 'week' }, s)).filter(s => (!st.day || s.day === st.day) && pass(s));
    const out = DAYS.map(d => { const rows = list.filter(s => s.day === d).sort((a, b) => a.time.localeCompare(b.time)); return rows.length ? `<div class="cat-title"><h3>${d}${d === todayName ? ' <span class="pill g">бүгін</span>' : ''}</h3></div><div class="grid" style="gap:14px">${rows.map(s => card(s, null)).join('')}</div>` : ''; }).join('');
    $('#out').innerHTML = out; $('#empty').classList.toggle('hidden', !!out);
    if (!out) $('#empty').innerHTML = '<i class="fa-regular fa-calendar-xmark"></i><h3>Сабақ табылмады</h3><p>Сүзгілерді өзгертіп көріңіз.</p>';
  }
  function render() { $$('#views .chip').forEach(c => c.classList.toggle('on', c.dataset.v === st.view)); st.view === 'cal' ? renderCal() : renderWeek(); reveal(); }

  $('#views').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { st.view = b.dataset.v; render(); } });
  $('#nav').addEventListener('click', e => {
    const w = e.target.closest('[data-w]'); if (w) { st.week = +w.dataset.w ? addDays(st.week, +w.dataset.w) : monday(todayISO); return render(); }
    const d = e.target.closest('[data-d]'); if (d) { st.day = d.dataset.d; render(); }
  });
  $('#nav').addEventListener('change', e => { if (e.target.id === 'goDate' && e.target.value) { st.week = monday(e.target.value); render(); } });
  ['q', 'shift', 'grp'].forEach(id => $('#' + id).addEventListener('input', render));
  $('#out').addEventListener('click', e => {
    const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]'), hd = e.target.closest('[data-hide]'), be = e.target.closest('[data-bedit]');
    if (ed) return openForm(PS.all().find(r => r.uid === ed.dataset.edit));
    if (be) { const b = PS.weekly().find(r => r.ref === be.dataset.bedit); if (b) return openForm(Object.assign({ kind: 'w', baseRef: b.ref }, b)); }
    if (dl && confirm('Бұл сабақты кестеден өшіресіз бе?')) { PS.remove(dl.dataset.del); toast('Сабақ өшірілді', 'fa-trash'); render(); }
    if (hd && confirm('Бұл сабақты кестеден өшіресіз бе? (апта сайынғы сабақ барлық аптадан алынады)')) { PS.hideBase(hd.dataset.hide); toast('Сабақ кестеден алынды', 'fa-trash'); render(); }
  });

  /* ---------- Сабақ қосу / өзгерту (оқытушы) ---------- */
  const ov = $('#lsOv'); let edit = null, F = {};
  const subjects = () => (H ? H.SUBJECTS : []);
  function paintForm() {
    const g = (window.PORTAL_GROUPS_INFO || []).find(x => x.id === F.group), gs = new Set(((g && g.subjects) || []).map(x => H ? H.subjFromText(x) : ''));
    const subs = subjects().slice().sort((a, b) => (gs.has(b.id) ? 1 : 0) - (gs.has(a.id) ? 1 : 0));
    $('#lsSubj').innerHTML = subs.map(s => `<option value="${s.id}" ${s.id === F.sid ? 'selected' : ''}>${gs.has(s.id) ? '★ ' : ''}${esc(s.short)}</option>`).join('');
    if (!subs.some(s => s.id === F.sid) && subs[0]) F.sid = subs[0].id;
    $('#lsGrp').innerHTML = allGroups().map(x => `<option ${x === F.group ? 'selected' : ''}>${esc(x)}</option>`).join('');
    $$('#lsRep .chip').forEach(c => c.classList.toggle('on', c.dataset.rep === F.kind)); $('#lsDayW').classList.toggle('hidden', F.kind !== 'w'); $('#lsDateW').classList.toggle('hidden', F.kind !== 'd');
    $('#lsDay').innerHTML = DAYS.map(d => `<option ${d === F.day ? 'selected' : ''}>${d}</option>`).join(''); $('#lsDate').value = F.date || '';
    $('#lsShift').innerHTML = Object.keys(PS.SLOTS).map(sh => `<button type="button" class="chip ${sh === F.shift ? 'on' : ''}" data-sh="${sh}">${sh} ауысым</button>`).join('');
    $('#lsTime').innerHTML = PS.SLOTS[F.shift].map((t, i) => `<button type="button" class="ks-slot ${t === F.time ? 'on' : ''}" data-t="${t}"><b>${i + 1}-пара</b><span>${t}</span></button>`).join('');
    $('#lsRoom').innerHTML = PS.ROOMS.map(r => `<button type="button" class="ks-room ${r === F.room ? 'on' : ''}" data-r="${r}">${r}</button>`).join('');
    checkConflict();
  }
  function rec() { const s = subjects().find(x => x.id === F.sid); return { kind: F.kind, day: F.kind === 'w' ? F.day : undefined, date: F.kind === 'd' ? F.date : undefined, shift: F.shift, time: F.time, group: F.group, sid: F.sid, subject: s ? s.title : '', room: F.room, teacher: $('#lsTeacher').value.trim() || me.fullname }; }
  function checkConflict() {
    const r = rec(); if (!r.time || !r.room || (r.kind === 'd' && !r.date)) { $('#lsWarn').innerHTML = ''; return []; }
    const c = PS.conflicts(r, edit && (edit.uid || edit.baseRef));
    $('#lsWarn').innerHTML = c.length ? `<div class="callout warn"><i class="fa-solid fa-triangle-exclamation"></i><div><p style="margin:0"><b>Қайшылық:</b> ${c.map(x => esc(`${x.group} · ${x.time} · ${x.room || '—'} каб. · ${String(x.subject).slice(0, 40)}`)).join('<br>')}</p></div></div>` : '<p style="margin:0;color:#34d399;font-size:.84rem"><i class="fa-solid fa-circle-check"></i> Бұл уақытта топ пен кабинет бос.</p>';
    return c;
  }
  function openForm(r) {
    edit = r || null; const g0 = $('#grp').value || allGroups()[0];
    F = r ? { kind: r.kind, day: r.day || DAYS[0], date: r.date || '', shift: r.shift || PS.shiftOf(r.time), time: r.time, group: r.group, sid: r.sid, room: r.room }
      : { kind: 'w', day: st.view === 'week' && st.day ? st.day : (DAYS.includes(todayName) ? todayName : DAYS[0]), date: todayISO, shift: 'Бірінші', time: PS.SLOTS['Бірінші'][0], group: g0, sid: '', room: PS.ROOMS[0] };
    $('#lsT').textContent = r ? 'Сабақты өзгерту' : 'Жаңа сабақ қосу'; $('#lsTeacher').value = r ? r.teacher || '' : me.fullname; $('#lsMsg').textContent = '';
    paintForm(); ov.classList.add('open');
  }
  if (isT) {
    $('#addLesson').onclick = () => openForm(null);
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('[data-x]')) return ov.classList.remove('open');
      const rp = e.target.closest('[data-rep]'), sh = e.target.closest('[data-sh]'), t = e.target.closest('[data-t]'), r = e.target.closest('[data-r]');
      if (rp) F.kind = rp.dataset.rep; if (sh && sh.dataset.sh !== F.shift) { const i = Math.max(0, PS.SLOTS[F.shift].indexOf(F.time)); F.shift = sh.dataset.sh; F.time = PS.SLOTS[F.shift][i]; }
      if (t) F.time = t.dataset.t; if (r) F.room = r.dataset.r;
      if (rp || sh || t || r) paintForm();
    });
    ov.addEventListener('change', e => { const id = e.target.id; if (id === 'lsSubj') F.sid = e.target.value; if (id === 'lsGrp') { F.group = e.target.value; paintForm(); return; } if (id === 'lsDay') F.day = e.target.value; if (id === 'lsDate') F.date = e.target.value; checkConflict(); });
    $('#lsForm').addEventListener('submit', e => {
      e.preventDefault(); const r = rec(), bad = t => { $('#lsMsg').textContent = t; };
      if (!r.group) return bad('Топты таңдаңыз.'); if (!r.sid) return bad('Пәнді таңдаңыз.'); if (!r.time) return bad('Уақытты таңдаңыз.'); if (!r.room) return bad('Кабинетті таңдаңыз.'); if (r.kind === 'd' && !r.date) return bad('Күнді таңдаңыз.');
      if (checkConflict().length && !confirm('Бұл уақытта қайшылық бар. Бәрібір сақтайсыз ба?')) return;
      if (edit && edit.baseRef) PS.hideBase(edit.baseRef);   // тұрақты кестедегі сабақ өзгертілсе — оның орнына жаңа жазба
      PS.save(Object.assign(edit && edit.uid ? { uid: edit.uid, ts: edit.ts } : { uid: 'ks_' + Date.now().toString(36) }, r));
      ov.classList.remove('open'); fillGroups();
      if (r.kind === 'd') { st.view = 'cal'; st.week = monday(r.date); } else if (st.view === 'week') st.day = r.day;
      render(); toast(edit ? 'Сабақ өзгертілді' : 'Сабақ кестеге қосылды', 'fa-calendar-plus');
    });
  }
  render();
  addEventListener('portal-sync', e => { if (!e.detail || [PS.K, 'portal_jedits_v1', 'portal_journals_x_v1', 'portal_groups_x_v1'].includes(e.detail.key)) render(); });
  addEventListener('storage', e => { if (e.key === 'portal_journal_edits_v3') render(); });
})();
