(function () {
  const { $, esc, Auth, reveal } = Portal;
  const me = Auth.require(['teacher']); if (!me) return;
  const META = window.YEARLY_META || {};
  const plans = (window.PORTAL_YEARLY || []).map(p => Object.assign({ title: p.file.replace(/\.docx$/i, ''), code: '', icon: 'fa-calendar-days', color: '#7c5cff', spec: '', hours: 0, credits: '', year: '', authors: '', about: p.preview }, META[p.id] || {}, p));
  const order = Object.keys(META);
  plans.sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
  const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ';
  const q = new URLSearchParams(location.search);

  /* ---------- Порталдағы оқу жұмыс жоспары (Google Drive) ---------- */
  const wp0 = (window.PORTAL_LINKS || {}).workPlan || '', wp = /^https?:/.test(wp0) ? wp0 : '', wpId = (/\/d\/([\w-]+)/.exec(wp) || [])[1];
  if (!wp) $('#portalPlan').classList.add('hidden');
  $('#wpOpen').href = wp;
  $('#wpToggle').onclick = () => {
    const box = $('#wpFrame'), open = box.classList.toggle('hidden') === false;
    if (open && !$('#wpIf').src && wpId) $('#wpIf').src = `https://drive.google.com/file/d/${wpId}/preview`;
    $('#wpToggle').innerHTML = open ? '<i class="fa-solid fa-eye-slash"></i> Жасыру' : '<i class="fa-solid fa-eye"></i> Порталда көру';
  };

  /* ---------- Бұрыннан бар жоспарларды өзгерту / жасыру (portal_yplans_v1, kind:'bovr') ---------- */
  const S = window.PortalSync, YK = 'portal_yplans_v1', F = ['title', 'code', 'year', 'hours', 'credits', 'authors', 'spec', 'about'];
  const ovr = id => (S ? S.list(YK).find(r => r.kind === 'bovr' && r.bid === id) : null);
  function applyOvr() {
    plans.forEach(p => {
      if (!p._orig) { p._orig = {}; F.forEach(k => p._orig[k] = p[k]); }
      const o = ovr(p.id) || {}; F.forEach(k => { p[k] = o[k] !== undefined && o[k] !== '' ? o[k] : p._orig[k]; }); p.hidden = !!o.hidden; p.edited = F.some(k => o[k] !== undefined && o[k] !== '');
    });
  }
  const saveOvr = (p, patch) => { const o = ovr(p.id) || { uid: 'bovr_' + p.id.replace(/[^\w-]/g, '_'), kind: 'bovr', bid: p.id }; S.upsert(YK, Object.assign(o, patch)); applyOvr(); list(); };
  applyOvr();

  /* ---------- Тізім ---------- */
  function list() {
    const t = $('#q').value.trim().toLowerCase(), sh = $('#showHidY') && $('#showHidY').checked;
    const rows = plans.filter(p => (sh || !p.hidden) && (!t || (p.title + ' ' + p.code + ' ' + p.spec + ' ' + p.authors + ' ' + p.about).toLowerCase().includes(t)));
    $('#plans').innerHTML = rows.map(p => `<article class="card plan-card ${p.hidden ? 'is-hid' : ''}"><div class="plan-ic" style="background:${p.color}22;color:${p.color}"><i class="fa-solid ${p.icon}"></i></div>
      <div><span class="pill b">${esc(p.code)}</span>${p.year ? ` <span class="pill">${esc(p.year)} о.ж.</span>` : ''}${p.edited ? ' <span class="pill g">өзгертілген</span>' : ''}${p.hidden ? ' <span class="pill r">жасырылған</span>' : ''}</div>
      <h3>${esc(p.title)}</h3>
      <p class="plan-aim">${esc(p.about)}</p>
      <div class="plan-meta">${p.hours ? `<span><i class="fa-regular fa-clock"></i> ${p.hours} сағат${p.credits ? ' · ' + esc(p.credits) + ' кредит' : ''}</span>` : ''}${p.authors ? `<span><i class="fa-solid fa-user"></i> ${esc(p.authors)}</span>` : ''}<span><i class="fa-regular fa-file-word"></i> ${fmtSize(p.size)}</span></div>
      <div class="plan-act"><a class="btn sm" href="?id=${p.id}" data-open="${p.id}"><i class="fa-solid fa-book-open-reader"></i> Ашу</a><a class="btn ghost sm" href="${p.docx}" download="${esc(p.file)}"><i class="fa-solid fa-download"></i> docx</a>
        <button class="btn ghost sm" data-bedit="${p.id}" title="Өзгерту"><i class="fa-solid fa-pen"></i> Өзгерту</button>${p.hidden ? `<button class="btn ghost sm" data-bshow="${p.id}"><i class="fa-solid fa-rotate-left"></i> Қалпына келтіру</button>` : `<button class="btn ghost sm" data-bdel="${p.id}" title="Өшіру"><i class="fa-solid fa-trash"></i> Өшіру</button>`}</div></article>`).join('');
    $('#empty').classList.toggle('hidden', rows.length > 0);
    const n = plans.filter(p => p.hidden).length; if ($('#hidYN')) $('#hidYN').textContent = n ? '(' + n + ')' : '';
  }
  $('#q').addEventListener('input', list);
  if ($('#showHidY')) $('#showHidY').addEventListener('change', list);
  $('#plans').addEventListener('click', e => {
    const a = e.target.closest('[data-open]'); if (a) { e.preventDefault(); open(a.dataset.open); return; }
    const ed = e.target.closest('[data-bedit]'), dl = e.target.closest('[data-bdel]'), sh = e.target.closest('[data-bshow]');
    const p = plans.find(x => x.id === (ed || dl || sh || {}).dataset?.[ed ? 'bedit' : dl ? 'bdel' : 'bshow']); if (!p || !S) return;
    if (dl && confirm(`«${p.title}» жоспарын өшіресіз бе?\nОл тізімнен жасырылады; «Өшірілгендер» белгісі арқылы қалпына келтіруге болады.`)) { saveOvr(p, { hidden: 1 }); Portal.toast('Жоспар өшірілді', 'fa-trash'); }
    if (sh) { saveOvr(p, { hidden: 0 }); Portal.toast('Жоспар қалпына келтірілді', 'fa-rotate-left'); }
    if (ed) editMeta(p);
  });
  /* Жоспар мәліметтерін өзгерту терезесі */
  function editMeta(p) {
    const L = { title: 'Атауы', code: 'Модуль / ОН коды', year: 'Оқу жылы', hours: 'Сағат', credits: 'Кредит', authors: 'Авторлар / оқытушы', spec: 'Мамандық', about: 'Қысқаша сипаттамасы' };
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    ov.innerHTML = `<form class="modal" style="width:min(620px,100%)" novalidate><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0"><i class="fa-solid fa-pen" style="color:var(--cyan)"></i> Жоспарды өзгерту</h3><button type="button" class="icon-btn" data-x aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button></div>
      ${F.map(k => `<label class="lbl" for="be_${k}">${L[k]}</label>${k === 'about' ? `<textarea class="field" id="be_${k}" rows="3"></textarea>` : `<input class="field" id="be_${k}" ${k === 'hours' ? 'type="number" min="0" max="999"' : ''}>`}`).join('')}
      <div class="callout info" style="margin-top:14px"><i class="fa-solid fa-circle-info"></i><div><p style="margin:0;font-size:.86rem">Құжаттың ішіндегі кестені (тақырыптар, сағаттар) өзгерту үшін «Порталда өңдеу» басыңыз — жоспар құрастырғышқа көшіріледі, түпнұсқа өзгермейді.</p></div></div>
      <div style="display:flex;gap:10px;justify-content:space-between;margin-top:14px;flex-wrap:wrap"><span style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost sm" data-conv><i class="fa-solid fa-table-list"></i> Порталда өңдеу</button>${p.edited ? '<button type="button" class="btn ghost sm" data-orig><i class="fa-solid fa-rotate-left"></i> Бастапқы мәліметтер</button>' : ''}</span><span style="display:flex;gap:10px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> Сақтау</button></span></div></form>`;
    document.body.appendChild(ov);
    F.forEach(k => { ov.querySelector('#be_' + k).value = p[k] ?? ''; });
    const close = () => ov.remove();
    ov.addEventListener('click', async e => {
      if (e.target === ov || e.target.closest('[data-x]')) return close();
      if (e.target.closest('[data-orig]')) { const patch = {}; F.forEach(k => patch[k] = ''); saveOvr(p, patch); close(); Portal.toast('Бастапқы мәліметтер қайтарылды', 'fa-rotate-left'); }
      if (e.target.closest('[data-conv]')) { close(); const html = await loadHtml(p.id); if (window.YearlyPlans && YearlyPlans.importHTML) YearlyPlans.importHTML(html, { title: p.title, code: p.code, year: p.year, hours: +p.hours || 0, text: p.code + ' ' + p.title }); }
    });
    ov.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); const patch = {}; F.forEach(k => { const v = ov.querySelector('#be_' + k).value.trim(), o = p._orig[k] ?? ''; patch[k] = String(v) === String(o) ? '' : (k === 'hours' ? +v || 0 : v); });
      if (!ov.querySelector('#be_title').value.trim()) return Portal.toast('Атауын жазыңыз', 'fa-circle-exclamation');
      saveOvr(p, patch); close(); Portal.toast('Жоспар мәліметтері сақталды', 'fa-check');
    });
  }
  addEventListener('portal-sync', e => { if (!e.detail || e.detail.key === YK) { applyOvr(); list(); } });

  /* ---------- Оқу ---------- */
  let cur = null;
  const loadHtml = id => new Promise(res => {
    if (window.YEARLY_HTML && window.YEARLY_HTML[id]) return res(window.YEARLY_HTML[id]);
    const s = document.createElement('script'); s.src = `assets/yearly/data/${id}.js`; s.onload = () => res((window.YEARLY_HTML || {})[id] || ''); s.onerror = () => res(''); document.body.appendChild(s);
  });
  async function open(id) {
    const p = plans.find(x => x.id === id); if (!p) return;
    cur = p; $('#listView').classList.add('hidden'); $('#readView').classList.remove('hidden');
    $('#doc').innerHTML = '<p style="color:var(--muted)">Жүктелуде…</p>';
    const html = await loadHtml(id);
    $('#doc').innerHTML = html || '<div class="empty"><i class="fa-solid fa-circle-exclamation"></i>Мазмұн жүктелмеді. Түпнұсқа docx файлын жүктеп алыңыз.</div>';
    $('#dl').href = p.docx; $('#dl').setAttribute('download', p.file);
    $('#docLinks').innerHTML = p.mod ? `<a class="btn ghost sm" href="module.html?m=${p.mod}"><i class="fa-solid fa-book-open"></i> Теория: ${esc(p.code)}</a><a class="btn ghost sm" href="oyyndar.html?pack=${p.mod}"><i class="fa-solid fa-gamepad"></i> Ойындар</a>` : '';
    const i = plans.indexOf(p); $('#prev').disabled = i <= 0; $('#next').disabled = i >= plans.length - 1;
    document.title = p.title.slice(0, 60) + ' — Жылдық жұмыс жоспарлары';
    try { history.replaceState(null, '', '?id=' + id); } catch (e) { }
    window.scrollTo({ top: 0 }); if (window.I18N) I18N.set(I18N.lang);
  }
  function back() { cur = null; $('#readView').classList.add('hidden'); $('#listView').classList.remove('hidden'); try { history.replaceState(null, '', location.pathname); } catch (e) { } document.title = 'Жылдық жұмыс жоспарлары — Информатика порталы'; }
  $('#back').onclick = back;
  $('#prev').onclick = () => { const i = plans.indexOf(cur); if (i > 0) open(plans[i - 1].id); };
  $('#next').onclick = () => { const i = plans.indexOf(cur); if (i < plans.length - 1) open(plans[i + 1].id); };
  $('#print').onclick = () => { document.body.classList.add('print-plan'); window.print(); setTimeout(() => document.body.classList.remove('print-plan'), 500); };
  $('#paper').onclick = () => $('#doc').classList.toggle('paper');

  list(); reveal();
  if (q.get('id') && plans.find(p => p.id === q.get('id'))) open(q.get('id'));
})();
