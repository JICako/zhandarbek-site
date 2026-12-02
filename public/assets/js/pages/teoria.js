/* Теория беті: пәндер тізімі, жалпы іздеу.
   Оқытушыға: жаңа пән қосу (семестр, сағат саны), кез келген пәнді өзгерту және порталдан толық өшіру / қалпына келтіру.
   Деректер: portal_theory_v1, kind 'mod' (бар пәнге — builtin: true). Өшірілген пән теориядан, мазмұннан, тарификациядан,
   журнал/кесте/жоспардағы пән тізімдерінен, тест пен ойын пәндерінен алынады. */
(function () {
  const { $, esc, reveal, toast, Auth } = Portal;
  const isT = Auth.isTeacher(), TE = window.TheoryEdits;
  const ICONS = ['fa-book', 'fa-code', 'fa-laptop-code', 'fa-microchip', 'fa-network-wired', 'fa-database', 'fa-robot', 'fa-calculator', 'fa-chart-line', 'fa-palette', 'fa-shield-halved', 'fa-language', 'fa-gamepad', 'fa-globe'];
  const COLORS = ['#7c5cff', '#22d3ee', '#34d399', '#f472b6', '#fb923c', '#facc15', '#38bdf8', '#f87171', '#a78bfa', '#10b981'];
  const SEMS = ['', '1-семестр', '2-семестр', '1–2 семестр', '3-семестр', '4-семестр', '3–4 семестр', '5-семестр', '6-семестр', '7-семестр', '8-семестр'];
  const modRec = id => TE.of(null, 'mod').find(r => r.mid === id);
  const metaOf = id => (window.PORTAL_MODULES_ALL || []).find(m => m.id === id);
  const isBuiltin = id => (window.PORTAL_BUILTIN_MODULE_IDS || []).includes(id);
  const hrsOf = m => { const H = window.PortalHours; if (+m.hours > 0) return +m.hours; if (!H) return 0; const s = H.SUBJECTS.find(x => H.moduleOf(x.id) === m.id); return s ? H.hoursOf(s.id) : 0; };

  function grid() {
    const mods = window.PORTAL_MODULES.map(m => window.getModule(m.id));
    const hid = isT && $('#showHid').checked ? TE.of(null, 'mod').filter(r => r.hidden).map(r => ({ id: r.mid, code: r.code || 'Пән', title: r.title || r.mid, short: r.short || r.title, desc: r.desc || '', icon: r.icon || 'fa-book', color: r.color || '#7c5cff', sections: [], hiddenMod: true })) : [];
    $('#modGrid').innerHTML = mods.concat(hid).map(m => {
      const tot = m.hiddenMod ? 0 : ModuleProgress.total(m.id), done = m.hiddenMod ? 0 : ModuleProgress.done(m.id), pct = tot ? Math.round(done / tot * 100) : 0;
      const links = window.visibleTopics(m).reduce((b, x) => b + x.t.links.filter(l => l.href).length, 0), secs = m.sections.filter(s => !s.hidden).length, h = m.hiddenMod ? 0 : hrsOf(m);
      return `<div style="position:relative">${isT ? `<button class="btn ghost sm mod-edit" data-edit="${esc(m.id)}" title="${m.hiddenMod ? 'Қалпына келтіру' : 'Пәнді өзгерту / өшіру'}"><i class="fa-solid ${m.hiddenMod ? 'fa-rotate-left' : 'fa-pen'}"></i></button>` : ''}<a class="card lift tilt" href="${m.hiddenMod ? '#' : 'module.html?m=' + encodeURIComponent(m.id)}" style="color:inherit;display:flex;flex-direction:column;height:100%${m.hiddenMod ? ';opacity:.55' : ''}">
      <div style="display:flex;gap:16px;align-items:center;margin-bottom:16px"><div class="ico" style="--c:${m.color};margin:0"><i class="fa-solid ${m.icon}"></i></div><div><span class="pill b">${esc(m.code)}</span>${m.custom ? ' <span class="pill g">жаңа</span>' : ''}${m.hiddenMod ? ' <span class="pill r">өшірілген</span>' : ''}${m.sem ? ` <span class="pill y">${esc(m.sem)}</span>` : ''}<div style="font-size:.78rem;color:var(--faint);margin-top:6px">${secs} бөлім · ${tot} тақырып · ${links} материал${h ? ' · ' + h + ' сағат' : ''}</div></div></div>
      <h3 style="font-size:1.08rem;line-height:1.4">${esc(m.title)}</h3>
      <p style="font-size:.9rem;flex:1">${esc(m.desc)}</p>
      <div style="display:flex;justify-content:space-between;font-size:.8rem;color:var(--muted);margin:6px 0 8px"><span>Прогресс</span><span>${done}/${tot} · ${pct}%</span></div>
      <div class="progress"><i style="width:${pct}%"></i></div>
      <span style="color:var(--cyan);font-weight:700;margin-top:16px;font-size:.92rem">Толығырақ <i class="fa-solid fa-arrow-right"></i></span></a></div>`;
    }).join('');
    reveal();
  }
  grid();

  /* Жалпы іздеу (жасырылған тақырыптарсыз) */
  const idx = [];
  window.PORTAL_MODULES.map(m => window.getModule(m.id)).forEach(m => window.visibleTopics(m).forEach(({ i, j, s, t }) => idx.push({ m, s, i, j, t, k: (t.title + ' ' + s.title).toLowerCase() })));
  $('#gq').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase(), box = $('#found');
    if (!q) { box.classList.add('hidden'); $('#modGrid').classList.remove('hidden'); return; }
    const res = idx.filter(r => q.split(/\s+/).every(w => r.k.includes(w))).slice(0, 40);
    $('#modGrid').classList.add('hidden'); box.classList.remove('hidden');
    box.innerHTML = `<p>Табылды: ${res.length}${res.length === 40 ? '+' : ''}</p><div class="grid">` + (res.map(r => `<a class="card lift" href="module.html?m=${encodeURIComponent(r.m.id)}#t-${r.i}-${r.j}" style="color:inherit;padding:16px 20px;display:flex;gap:14px;align-items:center"><div class="ico sm" style="--c:${r.m.color}"><i class="fa-solid ${r.m.icon}"></i></div><div><div style="font-weight:600;color:var(--text)">${esc(r.t.title)}</div><div style="font-size:.78rem;color:var(--faint)">${esc(r.m.short)} · ${esc(r.s.title)}</div></div></a>`).join('') || '<div class="empty"><i class="fa-regular fa-face-frown"></i>Ештеңе табылмады</div>') + '</div>';
  });

  if (!isT) return;
  /* ---------- Оқытушы: пән қосу / өзгерту / өшіру ---------- */
  $('#tBar').classList.remove('hidden');
  const ov = $('#modOv'); let edit = null, editId = null, pick = { icon: ICONS[0], color: COLORS[0] }, grp = new Set();
  const groups = (window.PORTAL_GROUPS_INFO || []).map(g => g.id);
  $('#mdSem').innerHTML = SEMS.map(s => `<option value="${esc(s)}">${s || '— көрсетілмеген —'}</option>`).join('');
  const paint = () => {
    $('#mdIcons').innerHTML = ICONS.map(i => `<button type="button" class="chip ${pick.icon === i ? 'on' : ''}" data-ic="${i}" aria-label="${i}"><i class="fa-solid ${i}"></i></button>`).join('');
    $('#mdColors').innerHTML = COLORS.map(c => `<button type="button" class="md-col ${pick.color === c ? 'on' : ''}" data-col="${c}" style="background:${c}" aria-label="Түс ${c}"></button>`).join('');
    $('#mdGroups').innerHTML = groups.map(g => `<button type="button" class="chip ${grp.has(g) ? 'on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('') || '<small style="color:var(--faint)">Топтар жоқ</small>';
  };
  /* id — бар пәннің id-і (өзгерту), null — жаңа пән */
  const open = id => {
    const r = id ? modRec(id) : null, m = id ? (metaOf(id) || r || {}) : {};
    edit = r; editId = id || null;
    pick = { icon: m.icon || ICONS[0], color: m.color || COLORS[Math.floor(Math.random() * COLORS.length)] }; grp = new Set(m.groups || []);
    $('#modT').innerHTML = '<i class="fa-solid fa-folder-plus" style="color:var(--cyan)"></i> ' + (id ? 'Пәнді өзгерту' : 'Жаңа пән');
    $('#mdCode').value = id ? m.code || '' : ''; $('#mdShort').value = id ? m.short || '' : ''; $('#mdTitle').value = id ? m.title || '' : ''; $('#mdDesc').value = id ? m.desc || '' : ''; $('#mdSecs').value = '';
    $('#mdSem').value = id ? m.sem || '' : ''; $('#mdHours').value = id ? (hrsOf(m) || '') : '';
    $('#mdSecsWrap').classList.toggle('hidden', !!id);
    const hidden = !!(r && r.hidden);
    $('#mdDel').classList.toggle('hidden', !id); $('#mdDel').innerHTML = hidden ? '<i class="fa-solid fa-rotate-left"></i> Қалпына келтіру' : '<i class="fa-solid fa-trash"></i> Пәнді порталдан өшіру';
    $('#mdMsg').textContent = ''; paint(); ov.classList.add('open'); setTimeout(() => $('#mdTitle').focus(), 50);
  };
  $('#addMod').onclick = () => open(null);
  $('#showHid').onchange = grid;
  $('#modGrid').addEventListener('click', e => { const b = e.target.closest('[data-edit]'); if (b) { e.preventDefault(); open(b.dataset.edit); } });
  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('[data-x]')) return ov.classList.remove('open');
    const ic = e.target.closest('[data-ic]'), co = e.target.closest('[data-col]'), g = e.target.closest('[data-g]');
    if (ic) pick.icon = ic.dataset.ic; if (co) pick.color = co.dataset.col; if (g) { grp.has(g.dataset.g) ? grp.delete(g.dataset.g) : grp.add(g.dataset.g); }
    if (ic || co || g) paint();
  });
  const recFor = id => edit || { uid: TE.uid('mod'), kind: 'mod', mid: id, m: id, builtin: isBuiltin(id) };
  $('#mdDel').onclick = () => {
    if (!editId) return; const r = recFor(editId), m = metaOf(editId) || r, restoring = !!r.hidden;
    if (!restoring && !confirm(`«${m.title}» пәнін порталдан өшіресіз бе?\n\nПән барлық бөлімнен алынады: теория, мазмұны, басты бет, тарификация, журнал/кесте/жоспардағы пән тізімдері, тест пен ойындар. Журналдағы бағалар мен материалдар сақталады — кейін «Өшірілген пәндер» арқылы қалпына келтіруге болады.`)) return;
    Object.assign(r, { hidden: restoring ? 0 : 1, title: r.title || m.title, code: r.code || m.code, short: r.short || m.short, icon: r.icon || m.icon, color: r.color || m.color });
    TE.save(r); ov.classList.remove('open'); toast(restoring ? 'Пән қалпына келтірілді' : 'Пән порталдан өшірілді', restoring ? 'fa-rotate-left' : 'fa-trash'); setTimeout(() => location.reload(), 500);
  };
  $('#modForm').addEventListener('submit', e => {
    e.preventDefault(); const title = $('#mdTitle').value.replace(/\s+/g, ' ').trim(), hours = Math.round(+$('#mdHours').value || 0);
    if (title.length < 3) { $('#mdMsg').textContent = 'Пәннің атауын жазыңыз.'; return; }
    if ($('#mdHours').value && (hours < 2 || hours > 500)) { $('#mdMsg').textContent = 'Сағат саны 2–500 аралығында болуы керек.'; return; }
    const r = editId ? recFor(editId) : { uid: TE.uid('mod'), kind: 'mod', mid: 'u' + Date.now().toString(36) };
    Object.assign(r, { m: r.mid, code: $('#mdCode').value.trim() || 'Пән', short: $('#mdShort').value.trim() || (title.length > 34 ? title.slice(0, 32) + '…' : title), title, desc: $('#mdDesc').value.trim(), icon: pick.icon, color: pick.color, groups: [...grp], sem: $('#mdSem').value, hours: hours || '' });
    TE.save(r);
    if (!editId) $('#mdSecs').value.split(/\n/).map(x => x.trim()).filter(Boolean).forEach((t, i) => TE.save({ uid: TE.uid('sec'), kind: 'sec', m: r.mid, title: t, ts: Date.now() + i }));
    ov.classList.remove('open'); toast(editId ? 'Пән жаңартылды' : 'Жаңа пән қосылды — ол порталдың барлық бөлімінде көрінеді', 'fa-check');
    setTimeout(() => { location.href = editId ? 'teoria.html' : 'module.html?m=' + encodeURIComponent(r.mid); }, 450);
  });
})();
