(function () {
  const { $, esc, toast, Auth, reveal } = Portal;
  const me = Auth.require(['teacher']); if (!me) return;
  const QB = window.QBank, PER = 40;
  const SUBJ = window.TEST_SUBJECTS, sname = id => (SUBJ.find(s => s.id === id) || { short: id }).short;
  let page = 0, edItem = null;

  /* Барлық сұрақтар мен терминдер */
  const items = [];
  const addT = (s, q, c, w) => items.push({ id: QB.qid(s, q), subj: s, kind: 'test', q, c, w });
  window.TEST_QUESTIONS.forEach(x => addT('akt', x.text, x.options[x.answer], x.options.filter((_, i) => i !== x.answer)));
  Object.entries(window.TEST_BANKS_EXTRA).forEach(([s, arr]) => arr.forEach(r => addT(s, r[0], r[1], r.slice(2))));
  Object.entries(window.GAME_TERMS || {}).forEach(([s, arr]) => arr.forEach(t => items.push({ id: QB.qid(s, 'T:' + t[0]), subj: s, kind: 'term', q: t[0], c: t[1], w: [] })));

  const eff = it => { const st = QB.state(), r = st.items[it.id], s = QB.status(it.subj, it.id); return { s, ed: r && r.ed, r }; };
  const pillOf = s => s === 'ok' ? ['pill g', 'Бекітілген'] : s === 'hide' ? ['pill r', 'Жасырылған'] : ['pill y', 'Тексерілмеген'];

  function stats() {
    const st = QB.state(); let ok = 0, nw = 0, hid = 0, edt = 0;
    items.forEach(it => { const s = QB.status(it.subj, it.id), r = st.items[it.id]; if (s === 'ok') ok++; else if (s === 'hide') hid++; else nw++; if (r && r.ed) edt++; });
    $('#kpi').innerHTML = [[items.length, 'барлық элемент'], [ok, 'бекітілген'], [nw, 'тексерілмеген'], [hid, 'жасырылған'], [edt, 'түзетілген']].map(([v, l]) => `<div class="card stat" style="padding:18px"><b class="grad-text" style="font-size:1.9rem">${v}</b><span>${l}</span></div>`).join('');
    $('#cfgCard').innerHTML = `<div style="flex:1;min-width:240px"><b>Білім алушыға тек бекітілген мазмұн көрсетілсін</b><br><small style="color:var(--muted)">${st.cfg.enforce ? 'Қосулы: бекітілмеген сұрақ студентке барады.' : 'Өшірулі: студент барлық (жасырылмаған) сұрақты көреді.'}</small></div><label class="switch" style="display:flex;align-items:center;gap:10px;cursor:pointer"><input type="checkbox" id="enf" ${st.cfg.enforce ? 'checked' : ''} style="width:22px;height:22px"><span>${st.cfg.enforce ? 'Қосулы' : 'Өшірулі'}</span></label><button class="btn sm" id="allOk"><i class="fa-solid fa-check-double"></i> Барлығын бекіту</button><button class="btn ghost sm" id="allNo">Бекітуді алу</button>`;
    $('#subjBars').innerHTML = SUBJ.map(s => { const a = items.filter(i => i.subj === s.id), o = a.filter(i => QB.status(i.subj, i.id) === 'ok').length, p = a.length ? Math.round(o / a.length * 100) : 0; return `<div class="card" style="padding:14px"><div style="display:flex;justify-content:space-between;font-size:.88rem"><b>${esc(s.short)}</b><span>${o}/${a.length}</span></div><div class="progress" style="margin:8px 0"><i style="width:${p}%"></i></div><button class="btn ghost sm" data-subj-ok="${s.id}" style="width:100%">Пәнді бекіту</button></div>`; }).join('');
    $('#enf').onchange = e => { QB.setCfg({ enforce: e.target.checked }); render(); };
    $('#allOk').onclick = () => { const all = {}; SUBJ.forEach(s => all[s.id] = true); QB.setCfg({ all }); toast('Барлық пән бекітілді (жеке жасырылғандардан басқасы)', 'fa-check-double'); render(); };
    $('#allNo').onclick = () => { const all = {}; SUBJ.forEach(s => all[s.id] = false); QB.setCfg({ all }); render(); };
  }

  const filtered = () => {
    const q = $('#q').value.trim().toLowerCase(), s = $('#fSubj').value, k = $('#fKind').value, f = $('#fSt').value;
    return items.filter(it => { const e = eff(it); const txt = (it.q + ' ' + it.c + ' ' + (e.ed ? e.ed.q + ' ' + e.ed.c : '')).toLowerCase(); return (!s || it.subj === s) && (!k || it.kind === k) && (!f || (f === 'edit' ? !!e.ed : e.s === f)) && (!q || txt.includes(q)); });
  };
  function render() {
    stats(); const rows = filtered(), pages = Math.max(1, Math.ceil(rows.length / PER)); page = Math.min(page, pages - 1);
    $('#cnt').textContent = `${rows.length} элемент`;
    $('#body').innerHTML = rows.slice(page * PER, page * PER + PER).map(it => {
      const e = eff(it), q = e.ed ? e.ed.q || it.q : it.q, c = e.ed ? e.ed.c || it.c : it.c, w = e.ed && e.ed.w && e.ed.w.length ? e.ed.w : it.w, p = pillOf(e.s);
      return `<tr><td><span class="pill b">${esc(sname(it.subj))}</span><br><small style="color:var(--faint)">${it.kind === 'term' ? 'термин' : 'тест'}</small></td><td style="max-width:300px"><b>${esc(q)}</b>${e.ed ? ' <span class="pill">түзетілген</span>' : ''}</td><td style="max-width:220px;color:var(--green)">${esc(c)}</td><td style="max-width:240px;font-size:.82rem;color:var(--muted)">${w.map(x => '• ' + esc(x)).join('<br>')}</td><td><span class="${p[0]}">${p[1]}</span></td>
        <td style="white-space:nowrap"><button class="btn ghost sm" data-a="ok" data-id="${it.id}" title="Бекіту"><i class="fa-solid fa-check"></i></button> <button class="btn ghost sm" data-a="edit" data-id="${it.id}" title="Түзету"><i class="fa-solid fa-pen"></i></button> <button class="btn ghost sm" data-a="hide" data-id="${it.id}" title="Жасыру"><i class="fa-solid fa-eye-slash"></i></button></td></tr>`;
    }).join('') || '<tr><td colspan="6" style="padding:30px">Ештеңе табылмады.</td></tr>';
    $('#pager').innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => `<button class="chip ${i === page ? 'on' : ''}" data-pg="${i}">${i + 1}</button>`).join('') : '';
  }
  $('#fSubj').innerHTML = '<option value="">Барлық пән</option>' + SUBJ.map(s => `<option value="${s.id}">${esc(s.short)}</option>`).join('');
  ['q', 'fSubj', 'fKind', 'fSt'].forEach(id => $('#' + id).addEventListener(id === 'q' ? 'input' : 'change', () => { page = 0; render(); }));
  $('#pager').addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (b) { page = +b.dataset.pg; render(); } });
  $('#subjBars').addEventListener('click', e => { const b = e.target.closest('[data-subj-ok]'); if (!b) return; QB.setCfg({ all: { [b.dataset.subjOk]: true } }); toast('Пән бекітілді', 'fa-check'); render(); });

  const byId = id => items.find(i => i.id === id);
  $('#body').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const it = byId(b.dataset.id), a = b.dataset.a;
    if (a === 'ok') { QB.set(it.subj, it.id, { st: 'ok' }); render(); }
    else if (a === 'hide') { QB.set(it.subj, it.id, { st: eff(it).s === 'hide' ? 'new' : 'hide' }); render(); }
    else if (a === 'edit') openEd(it);
  });
  $('#okFiltered').onclick = () => { const rows = filtered(); if (rows.length > 300 && !confirm(rows.length + ' элементті бекітесіз бе?')) return; rows.forEach(it => { if (eff(it).s !== 'hide') QB.set(it.subj, it.id, { st: 'ok' }); }); toast(rows.length + ' элемент бекітілді', 'fa-check-double'); render(); };

  /* Түзету терезесі */
  const ov = $('#ed');
  function openEd(it) {
    edItem = it; const e = eff(it).ed || {}, term = it.kind === 'term';
    $('#edInfo').textContent = `${sname(it.subj)} · ${term ? 'термин' : 'тест сұрағы'}`; $('#edQL').textContent = term ? 'Термин' : 'Сұрақ'; $('#edQ').value = e.q || it.q; $('#edC').value = e.c || it.c;
    const w = (e.w && e.w.length ? e.w : it.w); ['edW1', 'edW2', 'edW3'].forEach((id, i) => $('#' + id).value = w[i] || ''); $('#edWs').classList.toggle('hidden', term); $('#edRev').disabled = !eff(it).ed;
    ov.classList.add('open');
  }
  const close = () => ov.classList.remove('open'); $('#edClose').onclick = close; $('#edCancel').onclick = close; ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
  $('#edSave').onclick = () => {
    const it = edItem, q = $('#edQ').value.trim(), c = $('#edC').value.trim(), w = ['edW1', 'edW2', 'edW3'].map(id => $('#' + id).value.trim()).filter(Boolean);
    if (!q || !c) return toast('Сұрақ пен дұрыс жауап бос болмауы керек', 'fa-circle-exclamation');
    if (it.kind === 'test' && w.length < 2) return toast('Кемінде 2 қате нұсқа қажет', 'fa-circle-exclamation');
    QB.set(it.subj, it.id, { st: 'ok', ed: { q, c, w: it.kind === 'test' ? w : undefined } }); close(); toast('Түзетілді және бекітілді', 'fa-check'); render();
  };
  $('#edRev').onclick = () => { QB.set(edItem.subj, edItem.id, { st: 'new', ed: null }); close(); render(); };

  $('#pub').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([QB.exportPublished()], { type: 'text/javascript;charset=utf-8' })); a.download = 'qbank-published.js'; a.click(); URL.revokeObjectURL(a.href); toast('qbank-published.js жүктелді: assets/js/data/ ішіне қойыңыз', 'fa-cloud-arrow-up'); };

  render(); reveal();
  addEventListener('portal-sync', () => render());
})();
