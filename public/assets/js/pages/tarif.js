(function () {
  const { $, $$, esc, toast, Auth, reveal } = Portal;
  const me = Auth.require(['teacher']); if (!me) return;
  const H = window.PortalHours, PER = H.PER;
  const fmtD = c => c.d ? c.d.slice(8, 10) + '.' + c.d.slice(5, 7) + '.' + c.d.slice(0, 4) : (c.l || '—');
  const open = new Set();

  function status(r) {
    if (!r.plan) return ['pill', 'Жоспар жоқ'];
    if (r.over) return ['pill r', 'Асып кетті +' + r.over + ' сағ'];
    if (r.done >= r.plan) return ['pill g', 'Орындалды'];
    if (r.done > 0) return ['pill b', 'Жүріп жатыр'];
    return ['pill', 'Басталмаған'];
  }
  const bar = r => `<div class="tf-bar"><b>${r.done}</b> / ${r.plan || '—'} сағ<div class="progress"><i class="${r.over ? 'over' : 'ok'}" style="width:${r.pct}%"></i></div></div>`;

  function renderKpi(rs) {
    const t = H.totals(rs), pct = t.plan ? Math.round(t.done / t.plan * 100) : 0;
    $('#kpi').innerHTML = [
      [t.all, 'орындалған сағат', 'fa-circle-check'], [t.lessons, 'өткізілген сабақ (×' + PER + ' сағ)', 'fa-chalkboard'],
      [t.plan, 'жоспарланған сағат', 'fa-bullseye'], [t.left, 'қалған сағат', 'fa-hourglass-half'], [pct + '%', 'жоспардың орындалуы', 'fa-chart-pie']
    ].map(([v, l, ic]) => `<div class="card stat" style="padding:18px"><b class="grad-text" style="font-size:1.9rem">${v}</b><span><i class="fa-solid ${ic}" style="margin-right:6px;color:var(--cyan)"></i>${l}</span></div>`).join('');
  }

  function renderSubjects(rs) {
    const c = H.cfg();
    $('#subjTbl').innerHTML = `<thead><tr><th>Пән</th><th>Семестр</th><th>Сағат</th><th>Сабақ саны</th><th>Топ саны</th><th>Орындалған сағат</th><th></th></tr></thead><tbody>${H.SUBJECTS.map(s => {
      const own = rs.filter(r => r.sid === s.id), hrs = H.hoursOf(s.id), changed = +c.hours[s.id] > 0 && +c.hours[s.id] !== s.hours;
      return `<tr><td><span class="tf-dot" style="background:${s.color}"></span><b>${esc(s.short)}</b><br><small style="color:var(--faint)">${esc(s.title.length > 90 ? s.title.slice(0, 88) + '…' : s.title)}</small>${s.tarif ? ' <span class="pill g" style="font-size:.66rem">қосылған</span>' : ''}</td>
        <td>${esc(s.sem || '—')}</td><td><input class="tf-in" type="number" min="2" max="500" step="2" value="${hrs}" data-sid="${s.id}" aria-label="Сағат: ${esc(s.short)}"></td>
        <td>${hrs / PER} <small style="color:var(--faint)">(${hrs} ÷ ${PER})</small></td><td>${own.length}</td><td>${own.reduce((a, r) => a + r.done, 0)} сағ</td>
        <td style="white-space:nowrap">${s.plan ? `<a class="btn ghost sm" href="zhyldyk.html?id=${s.plan}"><i class="fa-solid fa-calendar-days"></i> Жоспар</a>` : ''}${changed ? ` <button class="btn ghost sm" data-reset="${s.id}" title="Бастапқы ${s.hours} сағатқа қайтару">Бастапқыға</button>` : ''} <button class="tp-b" data-sedit="${s.id}" title="Өзгерту"><i class="fa-solid fa-pen"></i></button><button class="tp-b dn" data-sdel="${s.id}" title="Тарификациядан өшіру"><i class="fa-solid fa-trash"></i></button></td></tr>`;
    }).join('')}</tbody>`;
  }

  function renderRows(rs) {
    const t = $('#q').value.trim().toLowerCase(), s = $('#fSubj').value;
    const shown = rs.filter(r => (!s || r.sid === s || (s === '-' && !r.sid)) && (!t || (r.group + ' ' + (r.subject ? r.subject.short : r.jcode)).toLowerCase().includes(t)));
    $('#tbl').innerHTML = `<thead><tr><th>Топ</th><th>Пән</th><th>Журнал</th><th>Сабақ</th><th>Орындалуы</th><th>Қалды</th><th>Күйі</th><th></th></tr></thead><tbody>${shown.map(r => {
      const st = status(r), id = r.group + '|' + r.sid + '|' + r.jk, isOpen = open.has(id), left = r.plan ? `${r.left} сағ <small style="color:var(--faint)">(${Math.ceil(r.left / PER)} сабақ)</small>` : '—';
      const subj = r.j ? `<select class="tf-sel" data-jk="${esc(r.jk)}" aria-label="Журналдың пәні">${H.SUBJECTS.map(x => `<option value="${x.id}" ${x.id === r.sid ? 'selected' : ''}>${esc(x.short)}</option>`).join('')}<option value="-" ${!r.sid ? 'selected' : ''}>— жоспарда жоқ —</option></select>` : `<b>${esc(r.subject ? r.subject.short : '—')}</b>`;
      return `<tr class="${r.j && !r.sid ? 'tf-un' : ''}"><td><b>${esc(r.group)}</b></td><td>${subj}${r.j && !r.sid ? `<br><small style="color:var(--faint)">${esc(r.jcode)}</small>` : ''}</td>
        <td>${r.j ? `<a href="journal.html?g=${encodeURIComponent(r.group)}&s=${(window.PORTAL_JOURNALS.filter(x => x.group === r.group).indexOf(r.j))}">${esc(r.jcode)}</a>` : '<span style="color:var(--faint)">журнал жоқ</span>'}</td>
        <td><b>${r.lessons}</b>${r.plan ? ` <small style="color:var(--faint)">/ ${r.need}</small>` : ''}${r.dates.length ? `<br><button class="tf-tog" data-tog="${esc(id)}">${isOpen ? 'күндерді жасыру' : 'күндерді көру'}</button>` : ''}${isOpen ? `<div class="tf-dots">${r.dates.map(c => `<span title="${esc(c.t || '')}">${fmtD(c)}${c.n > 1 ? ' ²' : ''}${c.t ? `<em>${esc(c.t)}</em>` : ''}</span>`).join('')}</div>` : ''}</td>
        <td>${bar(r)}${r.adj ? `<small class="tf-adj">${r.adj.hours > 0 ? '+' : ''}${r.adj.hours} сағ түзету${r.adj.note ? ': ' + esc(r.adj.note) : ''}</small>` : ''}${r.manual ? `<small class="tf-adj">қолмен енгізілген${r.manual.note ? ': ' + esc(r.manual.note) : ''}</small>` : ''}</td><td>${left}</td><td><span class="${st[0]}">${st[1]}</span></td>
        <td style="white-space:nowrap"><button class="tp-b" data-radj="${esc(r.key)}" title="Өзгерту / түзету"><i class="fa-solid fa-pen"></i></button><button class="tp-b dn" data-rdel="${esc(r.key)}" title="Қатарды өшіру"><i class="fa-solid fa-trash"></i></button></td></tr>`;
    }).join('') || '<tr><td colspan="8" style="padding:30px">Ештеңе табылмады.</td></tr>'}</tbody>`;
  }

  /* Журналдан келген соңғы сабақтар (күн қосылса — бірден осында көрінеді) */
  let known = null;
  function renderLive() {
    const rec = H.recent(25), keys = rec.map(r => H.jkey(r.j) + '|' + r.d + '|' + r.t);
    const fresh = known ? new Set(keys.filter(k => !known.has(k))) : new Set(); known = new Set(keys);
    const today = new Date().toISOString().slice(0, 10), monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const m30 = H.recent(100000).filter(r => r.d >= monthAgo && r.d <= today).length;
    $('#live').innerHTML = `<h3><i class="fa-solid fa-satellite-dish" style="color:var(--green)"></i> Журналмен байланыс: соңғы сабақтар <span class="pill g">соңғы 30 күнде ${m30} сабақ · ${m30 * PER} сағ</span><a class="btn ghost sm" href="toptar.html" style="margin-left:auto"><i class="fa-solid fa-table-list"></i> Журналдар</a></h3>
      <div class="tf-feed">${rec.map((r, i) => { const s = H.SUBJECTS.find(x => x.id === r.sid), ji = window.PORTAL_JOURNALS.filter(x => x.group === r.group).indexOf(r.j); return `<div class="${fresh.has(keys[i]) ? 'nw' : ''}"><b>${fmtD(r)}</b><a href="journal.html?g=${encodeURIComponent(r.group)}&s=${ji}"><b>${esc(r.group)}</b></a><span>${esc(s ? s.short : r.j.code)}${r.t ? ` · <small>${esc(r.t)}</small>` : ''}</span><span class="pill ${r.added ? 'g' : ''}">+${PER} сағ</span></div>`; }).join('') || '<p style="margin:0;color:var(--muted)">Журналда сабақ күндері жоқ.</p>'}</div>`;
    if (fresh.size) toast('Журналдан ' + fresh.size + ' жаңа сабақ есептелді', 'fa-scale-balanced');
  }
  function render() { const rs = H.rows(); renderKpi(rs); renderLive(); renderSubjects(rs); renderRows(rs); }
  $('#fSubj').innerHTML = '<option value="">Барлық пән</option>' + H.SUBJECTS.map(s => `<option value="${s.id}">${esc(s.short)}</option>`).join('') + '<option value="-">Жоспарда жоқ</option>';
  $('#q').addEventListener('input', () => renderRows(H.rows()));
  $('#fSubj').addEventListener('change', () => renderRows(H.rows()));

  $('#subjTbl').addEventListener('change', e => {
    const i = e.target.closest('input[data-sid]'); if (!i) return; const v = Math.round(+i.value);
    if (!(v >= 2 && v <= 500)) { toast('Сағат 2–500 аралығында болуы керек', 'fa-circle-exclamation'); return render(); }
    const c = H.cfg(); c.hours[i.dataset.sid] = v % PER ? v + 1 : v; H.saveCfg(c); render(); toast('Сағат жаңартылды', 'fa-check');
  });
  $('#subjTbl').addEventListener('click', e => { const b = e.target.closest('[data-reset]'); if (!b) return; const c = H.cfg(); delete c.hours[b.dataset.reset]; H.saveCfg(c); render(); });
  $('#tbl').addEventListener('change', e => {
    const s = e.target.closest('select[data-jk]'); if (!s) return; const c = H.cfg(); c.map[s.dataset.jk] = s.value; H.saveCfg(c); render(); toast('Пән таңдалды', 'fa-check');
  });
  $('#tbl').addEventListener('click', e => { const b = e.target.closest('[data-tog]'); if (!b) return; const id = b.dataset.tog; open.has(id) ? open.delete(id) : open.add(id); renderRows(H.rows()); });
  /* =====================================================================
     Тарификацияға өзгеріс енгізу: пән қосу/өзгерту/өшіру, қатар қосу, сағатты түзету, қатарды өшіру (portal_tarif_x_v1)
     ===================================================================== */
  const SEMS = ['', '1-семестр', '2-семестр', '1–2 семестр', '3-семестр', '4-семестр', '3–4 семестр', '5-семестр', '6-семестр', '7-семестр', '8-семестр'];
  function modal(html, onSubmit, onOpen) {
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    ov.innerHTML = `<form class="modal" style="width:min(540px,100%)" novalidate>${html}<div class="msg err" data-msg></div><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> Сақтау</button></div></form>`;
    document.body.appendChild(ov); const f = ov.querySelector('form'), close = () => ov.remove();
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); }); ov.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
    f.addEventListener('submit', e => { e.preventDefault(); const err = onSubmit(f); if (err) f.querySelector('[data-msg]').textContent = err; else close(); });
    if (onOpen) onOpen(f); return f;
  }
  const v = (f, id) => (f.querySelector('#' + id).value || '').trim();
  const head = (ic, t) => `<h3 style="margin:0 0 6px"><i class="fa-solid ${ic}" style="color:var(--cyan)"></i> ${t}</h3>`;
  const reloadSoon = msg => { toast(msg, 'fa-check'); setTimeout(() => location.reload(), 450); };
  function subjForm(s) {
    modal(`${head(s ? 'fa-pen' : 'fa-plus', s ? 'Пәнді өзгерту' : 'Тарификацияға пән қосу')}
      <label class="lbl" for="sfShort">Қысқа атауы *</label><input class="field" id="sfShort" maxlength="60" placeholder="Мысалы: ОН 4.2 Деректер қоры">
      <label class="lbl" for="sfTitle">Толық атауы</label><input class="field" id="sfTitle" maxlength="200">
      <div class="form-grid"><div><label class="lbl" for="sfHours">Сағат саны *</label><input class="field" id="sfHours" type="number" min="2" max="500" step="2"></div><div><label class="lbl" for="sfSem">Семестр</label><select class="field" id="sfSem">${SEMS.map(x => `<option value="${x}">${x || '— көрсетілмеген —'}</option>`).join('')}</select></div></div>
      ${s && !s.custom ? '<p style="font-size:.8rem;color:var(--faint);margin:10px 0 0">Бұл пән Теория бөлімімен байланысты. Пәнді порталдан толық өшіру — Теория бөлімінде.</p>' : ''}`,
      f => {
        const short = v(f, 'sfShort'), hours = Math.round(+v(f, 'sfHours')); if (short.length < 2) return 'Пән атауын жазыңыз.'; if (!(hours >= 2 && hours <= 500)) return 'Сағат 2–500 аралығында болуы керек.';
        const title = v(f, 'sfTitle') || short, sem = v(f, 'sfSem');
        if (!s) H.xsave({ uid: 'ts_' + Date.now().toString(36), kind: 'subj', sid: 't:' + Date.now().toString(36), short, title, hours, sem, color: ['#94a3b8', '#60a5fa', '#f59e0b', '#a3e635', '#f472b6'][Math.floor(Math.random() * 5)] });
        else if (s.tarif) { const r = H.xrecs().find(x => x.uid === s.tarif); if (r) H.xsave(Object.assign(r, { short, title, hours, sem })); }
        else { H.xsave(Object.assign(H.xrecs().find(x => x.kind === 'subjedit' && x.sid === s.id) || { uid: 'tse_' + s.id.replace(/[^\w-]/g, '_'), kind: 'subjedit', sid: s.id }, { short, title, sem })); const c = H.cfg(); c.hours[s.id] = hours; H.saveCfg(c); }
        reloadSoon(s ? 'Пән өзгертілді' : 'Пән тарификацияға қосылды');
      },
      f => { if (s) { f.querySelector('#sfShort').value = s.short; f.querySelector('#sfTitle').value = s.title; f.querySelector('#sfHours').value = H.hoursOf(s.id); f.querySelector('#sfSem').value = s.sem || ''; } });
  }
  function rowForm() {
    const G = (window.PORTAL_GROUPS_INFO || []).map(g => g.id);
    modal(`${head('fa-plus', 'Қатар қосу (журналсыз сабақтар)')}
      <div class="form-grid"><div><label class="lbl" for="rfG">Топ</label><select class="field" id="rfG">${G.map(g => `<option>${esc(g)}</option>`).join('')}</select></div><div><label class="lbl" for="rfS">Пән</label><select class="field" id="rfS">${H.SUBJECTS.map(s => `<option value="${s.id}">${esc(s.short)}</option>`).join('')}</select></div></div>
      <label class="lbl" for="rfH">Орындалған сағат</label><input class="field" id="rfH" type="number" min="0" max="500" step="2" value="0">
      <label class="lbl" for="rfN">Ескерту</label><input class="field" id="rfN" maxlength="140" placeholder="Мысалы: ауыстыру сабақтары, қағаз журнал бойынша">`,
      f => { const h = Math.round(+v(f, 'rfH') || 0); if (h < 0 || h > 500) return 'Сағат 0–500 аралығында.'; H.xsave({ uid: 'tr_' + Date.now().toString(36), kind: 'row', group: v(f, 'rfG'), sid: v(f, 'rfS'), done: h, note: v(f, 'rfN') }); render(); toast('Қатар қосылды', 'fa-plus'); });
  }
  function adjForm(r) {
    const a = r.adj || {};
    modal(`${head('fa-pen', 'Қатарды өзгерту')}<p style="margin:0 0 4px;font-size:.9rem"><b>${esc(r.group)}</b> · ${esc(r.subject ? r.subject.short : r.jcode || '—')}</p>
      ${r.manual ? `<label class="lbl" for="afD">Орындалған сағат</label><input class="field" id="afD" type="number" min="0" max="500" step="2" value="${+r.manual.done || 0}">` : `<p style="font-size:.84rem;color:var(--muted);margin:6px 0 0">Журнал бойынша: ${r.lessons} сабақ × ${PER} = ${r.lessons * PER} сағ. Журналда жоқ сабақтар болса, түзету енгізіңіз.</p>`}
      <label class="lbl" for="afA">Сағатты түзету (+ қосу / − азайту)</label><input class="field" id="afA" type="number" min="-500" max="500" step="2" value="${+a.hours || 0}">
      <label class="lbl" for="afN">Түзету себебі</label><input class="field" id="afN" maxlength="160" value="${esc(a.note || (r.manual && r.manual.note) || '')}" placeholder="Мысалы: 2 сабақ басқа оқытушы өткізді">`,
      f => {
        const h = Math.round(+v(f, 'afA') || 0), note = v(f, 'afN');
        if (r.manual) { const d = Math.round(+v(f, 'afD') || 0); H.xsave(Object.assign(r.manual, { done: d, note })); }
        if (h) H.xsave(Object.assign(r.adj || { uid: 'ta_' + Date.now().toString(36), kind: 'adj', key: r.key }, { hours: h, note })); else if (r.adj) H.xremove(r.adj.uid);
        render(); toast('Қатар өзгертілді', 'fa-check');
      });
  }
  $('#addSubj').onclick = () => subjForm(null);
  $('#addRow').onclick = rowForm;
  $('#subjTbl').addEventListener('click', e => {
    const ed = e.target.closest('[data-sedit]'), dl = e.target.closest('[data-sdel]'); if (!ed && !dl) return;
    const s = H.SUBJECTS.find(x => x.id === (ed || dl).dataset[ed ? 'sedit' : 'sdel']); if (!s) return;
    if (ed) return subjForm(s);
    if (!confirm(`«${s.short}» пәнін тарификациядан өшіресіз бе?\nБұл пән бойынша қатарлар есептен шығады.`)) return;
    if (s.tarif) H.xremove(s.tarif); else H.xsave({ uid: 'tsh_' + s.id.replace(/[^\w-]/g, '_'), kind: 'subjhide', sid: s.id });
    reloadSoon('Пән тарификациядан өшірілді');
  });
  $('#tbl').addEventListener('click', e => {
    const ed = e.target.closest('[data-radj]'), dl = e.target.closest('[data-rdel]'); if (!ed && !dl) return;
    const r = H.rows().find(x => x.key === (ed || dl).dataset[ed ? 'radj' : 'rdel']); if (!r) return;
    if (ed) return adjForm(r);
    if (!confirm(`«${r.group} · ${r.subject ? r.subject.short : r.jcode}» қатарын тарификациядан өшіресіз бе?` + (r.j ? '\nЖурналдың өзі өзгермейді.' : ''))) return;
    if (r.manual) H.xremove(r.manual.uid); else H.xsave({ uid: 'trh_' + Date.now().toString(36), kind: 'rowhide', key: r.key });
    render(); toast('Қатар өшірілді', 'fa-trash');
  });
  /* Өшірілген қатарларды қайтару */
  $('#restoreRows').onclick = () => { const hs = H.xrecs().filter(r => r.kind === 'rowhide' || r.kind === 'subjhide'); if (!hs.length) return toast('Өшірілген қатар не пән жоқ', 'fa-circle-info'); if (!confirm(hs.length + ' өшірілген қатар/пәнді қайтарасыз ба?')) return; hs.forEach(r => H.xremove(r.uid)); reloadSoon('Қайтарылды'); };
  $('#print').onclick = () => window.print();

  $('#xls').onclick = () => {
    const rs = H.rows(), head = ['Топ', 'Пән', 'Журнал', 'Өткізілген сабақ', 'Орындалған сағат', 'Жоспар сағат', 'Қалған сағат', 'Күйі'];
    const data = rs.map(r => [r.group, r.subject ? r.subject.short : r.jcode || '', r.jcode, r.lessons, r.done, r.plan || '', r.plan ? r.left : '', status(r)[1]]);
    if (window.XLSX) { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...data]), 'Тарификация'); XLSX.writeFile(wb, 'tarifikaciya.xlsx'); }
    else { const csv = '﻿' + [head, ...data].map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'tarifikaciya.csv'; a.click(); URL.revokeObjectURL(a.href); toast('Excel кітапханасы жүктелмеді — CSV жүктелді', 'fa-file-csv'); }
  };

  render(); reveal();
  addEventListener('portal-sync', () => render());
  addEventListener('storage', () => render());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
})();
