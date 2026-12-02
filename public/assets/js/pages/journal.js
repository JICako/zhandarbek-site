(function () {
  const { $, $$, esc, store, toast, Auth, reveal } = Portal;
  const me = Auth.require(); if (!me) return;
  const isT = me.role === 'teacher', EK = 'portal_journal_edits_v3';
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const info = window.PORTAL_GROUPS_INFO, J = window.PORTAL_JOURNALS;
  const q = new URLSearchParams(location.search);

  /* Таңдалған топ: білім алушы тек өз тобын көреді */
  let gid = isT ? (q.get('g') || '') : me.group;
  if (isT && !gid) { location.replace('toptar.html'); return; }
  const g = info.find(x => x.id === gid);
  if (!g) { $('#head').innerHTML = '<h1>Топ табылмады</h1>'; $('#tools').classList.add('hidden'); $('.jr-wrap').classList.add('hidden'); $('#legend').classList.add('hidden'); $('#empty').classList.remove('hidden'); $('#emptyP').textContent = 'Сіздің тобыңыз тізімде жоқ.'; return; }
  const jlist = J.filter(j => j.group === gid);
  let ji = Math.min(+(q.get('s') || 0), Math.max(0, jlist.length - 1));
  if (isT) $$('.teacher-only').forEach(e => e.classList.remove('hidden'));
  else { /* білім алушы: «Топтар» беті жабық — шарлау жолы мен батырманы ауыстырамыз */
    const cr = $('.crumbs a[href="toptar.html"]'); if (cr) { const s = document.createElement('span'); s.textContent = 'Электронды журнал'; cr.replaceWith(s); }
    const eb = $('#empty .btn'); if (eb) { eb.href = 'index.html'; eb.textContent = 'Басты бетке оралу'; }
  }

  /* ---------- Оқытушы түзетулері (браузер жадында) ---------- */
  /* Түзетулер оқытушының жадында сақталады және PortalSync арқылы білім алушыға жетеді */
  const S = window.PortalSync, SK = 'portal_jedits_v1';
  const ejid = j => j.group + '|' + j.code;
  const juid = id => 'je_' + Array.from(new TextEncoder().encode(id)).map(b => b.toString(16).padStart(2, '0')).join('');
  const edits = () => {
    const loc = isT ? store.get(EK, {}) : {}, out = Object.assign({}, loc);
    if (S) S.list(SK).forEach(r => { if (r.j && !out[r.j]) out[r.j] = { cells: r.cells || {}, cols: r.cols || [], topics: r.topics || {}, slots: r.slots || {}, hide: r.hide || [] }; });
    return out;
  };
  const ed = j => { const e = edits()[ejid(j)] || { cells: {}, cols: [] }; e.cells = e.cells || {}; e.cols = e.cols || []; e.topics = e.topics || {}; e.slots = e.slots || {}; e.hide = e.hide || []; return e; };
  const pushEd = (id, v) => { if (S) S.upsert(SK, { uid: juid(id), j: id, cells: v.cells || {}, cols: v.cols || [], topics: v.topics || {}, slots: v.slots || {}, hide: v.hide || [] }); };
  const saveEd = (j, v) => { const a = store.get(EK, {}); a[ejid(j)] = v; store.set(EK, a); pushEd(ejid(j), v); };
  if (isT && S) Object.entries(store.get(EK, {})).forEach(([id, v]) => { if (!S.list(SK).some(r => r.uid === juid(id))) pushEd(id, v); });

  /* Эффективті баған және баға модельдері */
  function model(j) {
    const e = ed(j);
    const tp = e.topics || {};
    const cols = [...j.cols.map((c, i) => ({ k: 'c' + i, d: c.d || null, n: c.n || 1, l: c.l || '', t: tp['c' + i] || '' })), ...(e.cols || []).map(c => ({ k: c.id, d: c.d, n: 1, l: '', added: true, t: tp[c.id] || c.t || '' }))];
    cols.sort((a, b) => (a.d || '9999').localeCompare(b.d || '9999') || a.n - b.n);
    const hid = new Set(e.hide || []); for (let i = cols.length - 1; i >= 0; i--) if (hid.has(cols[i].k)) cols.splice(i, 1);
    const rows = j.students.map(s => ({ n: s.n, marks: cols.map(c => {
      const key = s.n + '|' + c.k, has = Object.prototype.hasOwnProperty.call(e.cells, key);
      const base = c.added ? null : s.m[+c.k.slice(1)];
      return { v: has ? (e.cells[key] === '' ? null : e.cells[key]) : base, ch: has, k: c.k };
    }) }));
    return { cols, rows, e };
  }
  const isAbs = v => typeof v === 'string' && /^ж/i.test(v), isNum = v => typeof v === 'number';
  const cls = v => isAbs(v) ? 'abs' : v >= 90 ? 'a' : v >= 70 ? 'b' : v >= 50 ? 'c' : 'd';
  const dfmt = c => c.d ? c.d.slice(8, 10) + '.' + c.d.slice(5, 7) + (c.n > 1 ? ` <sup>${c.n}</sup>` : '') : esc(c.l || '—');
  const stat = marks => { const nums = marks.map(m => m.v).filter(isNum); return { avg: nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null, cnt: nums.length, abs: marks.filter(m => isAbs(m.v)).length }; };

  /* ---------- Тақырып, қойындылар ---------- */
  document.title = `${gid} — электронды журнал`;
  $('#crumb').textContent = gid;
  $('#head').innerHTML = `<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><span class="grp-id" style="font-size:1.7rem">${esc(gid)}</span><div style="flex:1;min-width:260px"><h1 style="font-size:clamp(1.3rem,3vw,2.1rem);margin:0 0 6px">${esc(g.specialty)}</h1><div class="jr-info"><span><i class="fa-solid fa-user-group"></i> ${g.students} білім алушы</span>${g.subjects.map(s => `<span class="tag" style="padding:3px 10px;border-radius:8px;background:var(--surface-2)">${esc(s)}</span>`).join('')}</div></div></div>`;
  if (isT) {
    $('#gsel').classList.remove('hidden');
    $('#gsel').innerHTML = info.map(x => `<option value="${esc(x.id)}" ${x.id === gid ? 'selected' : ''}>${esc(x.id)} (${x.students})</option>`).join('');
    $('#gsel').onchange = e => location.href = 'journal.html?g=' + encodeURIComponent(e.target.value);
  }
  $('#tabs').innerHTML = jlist.length > 1 ? jlist.map((j, i) => `<button class="chip ${i === ji ? 'on' : ''}" data-i="${i}"><i class="fa-solid fa-book"></i>${esc(j.subject)}</button>`).join('') : (jlist[0] ? `<span class="pill b">${esc(jlist[0].subject)}</span>` : '');

  /* ---------- Пән (журнал) таңдау және жаңа журнал ашу ---------- */
  const H = window.PortalHours;
  if (isT) {
    $('#subjBar').classList.remove('hidden');
    $('#jsel').innerHTML = jlist.length ? jlist.map((j, i) => `<option value="${i}" ${i === ji ? 'selected' : ''}>${esc((j.code ? j.code + ' · ' : '') + j.subject)}${j.custom ? ' (порталда ашылған)' : ''}</option>`).join('') : '<option>— журнал жоқ —</option>';
    $('#jsel').onchange = e => selectJ(+e.target.value);
  }
  function selectJ(i) { ji = i; $$('#tabs .chip').forEach((c, k) => c.classList.toggle('on', k === ji)); if ($('#jsel')) $('#jsel').value = String(ji); try { history.replaceState(null, '', '?g=' + encodeURIComponent(gid) + '&s=' + ji); } catch (e) { } paintJMeta(); render(); }
  function paintJMeta() {
    const j = jlist[ji]; if (!j || !isT) return;
    const sid = H ? H.subjectOf(j) : '', s = H && H.SUBJECTS.find(x => x.id === sid), tl = H && sid ? H.topicsFor(sid, gid) : null;
    $('#jMeta').innerHTML = `<span><i class="fa-solid fa-book"></i> ${esc(s ? s.short : 'Пән анықталмаған')}</span>${tl && tl.src ? `<span><i class="fa-solid fa-list-ol"></i> Тақырып тізімі: ${esc(tl.src)} (${tl.list.length})</span>` : '<span style="color:#fbbf24"><i class="fa-solid fa-triangle-exclamation"></i> Тақырып тізімі жоқ — күн қойғанда өз тақырыбыңызды жазасыз</span>'}${j.custom ? '<button class="tp-b dn" id="delJ"><i class="fa-solid fa-trash"></i> Журналды жою</button>' : ''}`;
    const dj = $('#delJ'); if (dj) dj.onclick = () => { const r = window.PortalCustom && PortalCustom.journalRec(j.custom); if (!r || !confirm('«' + j.subject + '» журналын жоясыз ба? Бағалар мен күндер жасырылады.')) return; r.hidden = 1; S.upsert('portal_journals_x_v1', r); toast('Журнал жойылды', 'fa-trash'); setTimeout(() => location.href = 'journal.html?g=' + encodeURIComponent(gid), 400); };
  }
  function openNewJ() {
    if (!H) return;
    const ov = $('#ov3'), has = new Set(jlist.map(j => H.subjectOf(j)).filter(Boolean));
    const groupSubj = new Set((g.subjects || []).map(x => H.subjFromText(x)).filter(Boolean));
    $('#njS').innerHTML = H.SUBJECTS.map(s => `<option value="${s.id}" ${has.has(s.id) ? 'disabled' : ''}>${esc(s.short)}${has.has(s.id) ? ' — журнал бар' : groupSubj.has(s.id) ? ' ★ топ пәні' : ''}</option>`).join('');
    const first = H.SUBJECTS.find(s => groupSubj.has(s.id) && !has.has(s.id)) || H.SUBJECTS.find(s => !has.has(s.id)); if (first) $('#njS').value = first.id;
    const stu = (window.PortalCustom ? PortalCustom.studentsOf(gid).map(s => s.name) : []);
    const fromJ = jlist[0] ? jlist[0].students.map(s => s.n) : [];
    $('#njStu').value = [...new Set([...fromJ, ...stu])].join('\n');
    const fill = () => { const s = H.SUBJECTS.find(x => x.id === $('#njS').value); $('#njT').value = s ? s.title : ''; $('#njH').textContent = s ? H.hoursOf(s.id) + ' сағат · ' + H.hoursOf(s.id) / H.PER + ' сабақ (тарификация бойынша)' : ''; };
    $('#njS').onchange = fill; fill(); $('#njMsg').textContent = ''; ov.classList.add('open');
  }
  if (isT) {
    $('#newJ').onclick = openNewJ;
    $('#njX').onclick = () => $('#ov3').classList.remove('open'); $('#ov3').addEventListener('mousedown', e => { if (e.target.id === 'ov3') $('#ov3').classList.remove('open'); });
    $('#njForm').addEventListener('submit', e => {
      e.preventDefault(); const sid = $('#njS').value, s = H.SUBJECTS.find(x => x.id === sid); if (!s) return $('#njMsg').textContent = 'Пәнді таңдаңыз.';
      const students = $('#njStu').value.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (!students.length) return $('#njMsg').textContent = 'Кемінде бір білім алушы жазыңыз (әр жолға бір аты-жөні).';
      let code = (s.short.match(/^ОН\s?\d+\.\d+/) || [s.short.split(' ')[0]])[0], k = 2; const base = code;
      while (window.PORTAL_JOURNALS.some(j => j.group === gid && j.code === code)) code = base + ' (' + k++ + ')';
      S.upsert('portal_journals_x_v1', { uid: 'jx_' + Date.now().toString(36), group: gid, subject: $('#njT').value.trim() || s.title, code, sid, mid: H.moduleOf(sid), students, by: me.fullname });
      if (!(g.subjects || []).some(x => H.subjFromText(x) === sid)) { const gr = (window.PortalCustom && PortalCustom.groupRec(gid)) || { uid: PortalCustom.guid(gid), id: gid, specialty: g.specialty || '', subjects: [] }; gr.subjects = [...new Set([...(gr.subjects || []), s.short])]; S.upsert('portal_groups_x_v1', gr); }
      $('#ov3').classList.remove('open'); toast('Жаңа журнал ашылды: ' + s.short, 'fa-book-medical');
      setTimeout(() => location.href = 'journal.html?g=' + encodeURIComponent(gid) + '&s=' + jlist.length, 500);
    });
  }

  if (!jlist.length) {
    if (isT) { $('#emptyP').innerHTML = ''; $('#empty .btn').outerHTML = '<button class="btn" id="newJ2"><i class="fa-solid fa-book-medical"></i> Жаңа журнал ашу</button> <a class="btn ghost" href="toptar.html">Топтарға оралу</a>'; setTimeout(() => { const b = $('#newJ2'); if (b) b.onclick = openNewJ; }, 0); }
    $('#tools').classList.add('hidden'); $('.jr-wrap').classList.add('hidden'); $('#legend').classList.add('hidden'); $('#kpi').classList.add('hidden');
    $('#empty').classList.remove('hidden'); $('#emptyT').textContent = 'Бұл топтың журналы әлі енгізілмеген'; $('#emptyP').textContent = isT ? 'Пәнді таңдап, порталда жаңа электронды журнал ашыңыз (немесе xlsx журналын импорттаңыз).' : 'Журнал ашылғанда осында пайда болады.'; if (isT) { $('#subjBar').classList.remove('hidden'); $('#jselWrap').classList.add('hidden'); }
    return;
  }

  /* ---------- Кесте ---------- */
  function render() {
    const j = jlist[ji], m = model(j), term = norm($('#q').value);
    let rows = m.rows; if (!isT) rows = rows.filter(r => norm(r.n) === norm(me.fullname));
    const shown = rows.filter(r => !term || norm(r.n).includes(term));
    if (!isT && !rows.length) { $('#tbl').innerHTML = '<tbody><tr><td style="padding:30px;text-align:left">Бұл журналда сіздің жазбаңыз табылмады.</td></tr></tbody>'; $('#kpi').innerHTML = ''; return; }

    const colAvg = m.cols.map((c, ci) => { const v = m.rows.map(r => r.marks[ci].v).filter(isNum); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; });
    $('#tbl').innerHTML = `<thead><tr><th class="nm">Аты-жөні</th>${m.cols.map(c => `<th class="jr-col ${isT ? 'ed' : ''} ${c.t ? 'has-t' : ''}" ${isT ? `data-col="${esc(c.k)}"` : ''} title="${esc((c.d ? c.d.split('-').reverse().join('.') : '') + (c.t ? ' — ' + c.t : isT ? ' — тақырып қою үшін басыңыз' : ''))}">${dfmt(c)}${c.t ? `<small class="jr-t">${esc(c.t.length > 22 ? c.t.slice(0, 21) + '…' : c.t)}</small>` : (isT ? '<small class="jr-t none">+ тақырып</small>' : '')}</th>`).join('')}<th>Орташа</th><th>Қатыспады</th></tr></thead>
      <tbody>${shown.map((r, i) => { const s = stat(r.marks); return `<tr><td class="nm"><span style="color:var(--faint);font-weight:500;margin-right:8px">${i + 1}.</span>${esc(r.n)}</td>${r.marks.map((x, ci) => `<td class="${isT ? 'ed' : ''} ${x.ch ? 'chg' : ''}" ${isT ? `data-n="${esc(r.n)}" data-k="${x.k}" data-ci="${ci}"` : ''}>${x.v === null || x.v === '' ? '<span class="jx">·</span>' : `<span class="jm ${cls(x.v)}">${esc(x.v)}</span>`}</td>`).join('')}<td class="sum">${s.avg === null ? '—' : s.avg.toFixed(1)}</td><td>${s.abs || ''}</td></tr>`; }).join('')}</tbody>
      ${isT ? `<tfoot><tr><td class="nm">Бағандар бойынша орташа</td>${colAvg.map(a => `<td>${a === null ? '' : a.toFixed(0)}</td>`).join('')}<td>${(() => { const all = m.rows.flatMap(r => r.marks.map(x => x.v)).filter(isNum); return all.length ? (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1) : ''; })()}</td><td></td></tr></tfoot>` : ''}`;

    const all = m.rows.flatMap(r => r.marks.map(x => x.v)), nums = all.filter(isNum), abs = all.filter(isAbs).length;
    const mine = !isT ? stat(rows[0].marks) : null;
    $('#kpi').innerHTML = (isT
      ? [[m.rows.length, 'білім алушы'], [m.cols.length, 'сабақ күні'], [nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1) : '—', 'топтың орташасы'], [abs, 'қатыспау белгісі']]
      : [[mine.avg === null ? '—' : mine.avg.toFixed(1), 'менің орташам'], [mine.cnt, 'баға саны'], [mine.abs, 'қатыспадым'], [m.cols.length, 'сабақ күні']])
      .map(([v, l]) => `<div class="card stat" style="padding:18px"><b class="grad-text" style="font-size:1.9rem">${v}</b><span>${l}</span></div>`).join('');
    $('#resetEd').disabled = !(Object.keys(m.e.cells).length || (m.e.cols || []).length || (m.e.hide || []).length);

    /* Тарификация: орындалған сағат (1 күн = 1 сабақ = 2 сағат) */
    if (window.PortalHours) {
      const hh = PortalHours.forJournal(j), per = PortalHours.PER;
      $('#hrs').innerHTML = `<div class="card" style="padding:16px 20px;display:flex;gap:18px;align-items:center;flex-wrap:wrap">
        <div style="flex:1;min-width:240px"><div style="font-size:.78rem;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;margin-bottom:6px"><i class="fa-solid fa-scale-balanced" style="color:var(--cyan)"></i> Орындалған сағат (тарификация)</div>
          <div style="font-size:1.5rem;font-weight:800"><span class="grad-text">${hh.done}</span>${hh.plan ? ` <span style="font-size:1rem;font-weight:600;color:var(--muted)">/ ${hh.plan} сағат</span>` : ' <span style="font-size:.95rem;font-weight:600;color:var(--muted)">сағат (бұл пәннің жоспары берілмеген)</span>'}</div>
          ${hh.plan ? `<div class="progress" style="margin-top:8px;height:10px"><i style="width:${hh.pct}%${hh.over ? ';background:linear-gradient(90deg,#f87171,#fb923c)' : ''}"></i></div>` : ''}</div>
        <div style="display:flex;gap:22px;flex-wrap:wrap;font-size:.86rem;color:var(--muted)">
          <span><b style="color:var(--text);font-size:1.15rem">${hh.lessons}</b> сабақ × ${per} сағ${hh.plan ? ` <small>(керегі: ${hh.need})</small>` : ''}</span>
          ${hh.plan ? `<span><b style="color:var(--text);font-size:1.15rem">${hh.left}</b> сағ қалды${hh.over ? ` · <span style="color:#f87171">+${hh.over} сағ артық</span>` : ''}</span>` : ''}
          ${isT ? '<a class="btn ghost sm" href="tarif.html"><i class="fa-solid fa-table-list"></i> Тарификация</a>' : ''}</div></div>`;
    }

    /* қосымша парақтар (мысалы, «конкурс») */
    $('#extra').innerHTML = (j.extra || []).map(x => `<h3 style="margin:30px 0 12px"><i class="fa-solid fa-table" style="color:var(--cyan)"></i> ${esc(x.title)}</h3><div class="table-wrap"><table class="tbl" style="min-width:0"><tbody>${x.rows.map((r, i) => `<tr>${r.map(c => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('');
  }
  $('#q').addEventListener('input', render);
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; selectJ(+b.dataset.i); });

  /* ---------- Баға өзгерту (оқытушы) ---------- */
  let cur = null;
  const openEd = (n, k, ci) => { const j = jlist[ji], m = model(j), r = m.rows.find(x => x.n === n), cell = r.marks[ci]; cur = { n, k, j }; const col = m.cols[ci];
    $('#mWho').textContent = `${n} · ${col.d ? col.d.split('-').reverse().join('.') : col.l}`; $('#mVal').value = cell.v ?? ''; $('#mMsg').textContent = ''; $('#ov').classList.add('open'); setTimeout(() => $('#mVal').select(), 30); };
  $('#tbl').addEventListener('click', e => { if (!isT) return; const t = e.target.closest('td.ed'); if (t) openEd(t.dataset.n, t.dataset.k, +t.dataset.ci); });
  const closeEd = () => { $('#ov').classList.remove('open'); cur = null; };
  $('#mCancel').onclick = closeEd; $('#ov').addEventListener('mousedown', e => { if (e.target.id === 'ov') closeEd(); });
  $$('#form [data-q]').forEach(b => b.onclick = () => { $('#mVal').value = b.dataset.q; });
  const setCell = val => { const e = ed(cur.j); e.cells[cur.n + '|' + cur.k] = val; saveEd(cur.j, e); };
  $('#form').addEventListener('submit', ev => {
    ev.preventDefault(); if (!isT || !cur) return;
    let v = $('#mVal').value.trim().replace(',', '.').replace('\\', '/');
    if (v !== '' && !/^ж(\/[сб])?$/i.test(v)) { if (!/^\d+(\.\d+)?$/.test(v) || +v < 0 || +v > 100) return $('#mMsg').textContent = 'Баға 0–100 аралығында немесе «ж», «ж/с», «ж/б» болуы керек.'; v = Number(v); } else v = v.toLowerCase();
    setCell(v); closeEd(); render(); toast('Сақталды');
  });
  $('#mReset').onclick = () => { if (!cur) return; const e = ed(cur.j); delete e.cells[cur.n + '|' + cur.k]; saveEd(cur.j, e); closeEd(); render(); };

  /* Күн қосу / түзетулерді тастау */
  let colEdit = null;
  function topicList() { const j = jlist[ji], sid = H ? H.subjectOf(j) : ''; return sid && H ? H.topicsFor(sid, gid) : { src: '', list: [] }; }
  function openDate(col) {
    colEdit = col || null; const j = jlist[ji], m = model(j), used = new Set(m.cols.map(c => c.t).filter(Boolean)), tl = topicList();
    $('#dHead').textContent = col ? 'Сабақ күні мен тақырыбы' : 'Жаңа сабақ күні';
    $('#dVal').value = col ? (col.d || '') : new Date().toISOString().slice(0, 10); $('#dVal').disabled = !!(col && !col.added);
    $('#dSrc').textContent = tl.src ? tl.src + ' · ' + tl.list.length + ' тақырып' : 'Бұл пәннің тақырып тізімі жоқ — тақырыпты өзіңіз жазыңыз.';
    let lastSec = null;
    $('#dTopic').innerHTML = '<option value="">— тақырыпсыз —</option>' + tl.list.map((x, i) => { const og = x.sec !== lastSec ? (lastSec !== null ? '</optgroup>' : '') + `<optgroup label="${esc(x.sec || 'Тақырыптар')}">` : ''; lastSec = x.sec; return og + `<option value="${i}">${used.has(x.t) ? '✓ ' : ''}${esc(x.t.length > 110 ? x.t.slice(0, 108) + '…' : x.t)}${x.date ? ' · ' + x.date.split('-').reverse().join('.') : ''}</option>`; }).join('') + (lastSec !== null ? '</optgroup>' : '') + '<option value="own">✎ Өз тақырыбым…</option>';
    const cur = col ? col.t : ''; let pick = '';
    if (cur) { const i = tl.list.findIndex(x => x.t === cur); pick = i >= 0 ? String(i) : 'own'; $('#dOwn').value = i >= 0 ? '' : cur; }
    else { const d = $('#dVal').value, byDate = tl.list.findIndex(x => x.date && x.date === d), next = tl.list.findIndex(x => !used.has(x.t)); pick = byDate >= 0 ? String(byDate) : next >= 0 ? String(next) : ''; $('#dOwn').value = ''; }
    $('#dTopic').value = pick; $('#dOwnWrap').classList.toggle('hidden', pick !== 'own'); $('#dDel').classList.toggle('hidden', !col); $('#dMsg').textContent = ''; $('#ov2').classList.add('open');
    /* Сабақ кестесіне түсетін уақыт (пара) пен кабинет: бар болса — сақталғаны, болмаса апталық кестеден ұсыныс */
    slotTouched = false; const cs = col ? (ed(j).slots || {})[col.k] : null;
    if (cs) { $('#dSlot').value = cs.time || ''; $('#dRoom').value = cs.room || ''; $('#dSlotHint').textContent = ''; } else suggestSlot();
  }
  let slotTouched = false;
  function slotOptions() {
    const PS = window.PortalSched; if (!PS || !$('#dSlot')) return;
    $('#dSlot').innerHTML = '<option value="">— уақыты көрсетілмеген —</option>' + Object.entries(PS.SLOTS).map(([sh, a]) => `<optgroup label="${sh} ауысым">${a.map((t, i) => `<option value="${t}">${i + 1}-пара · ${t}</option>`).join('')}</optgroup>`).join('');
    $('#dRoom').innerHTML = '<option value="">— кабинет көрсетілмеген —</option>' + PS.ROOMS.map(r => `<option value="${r}">${r} кабинет</option>`).join('');
  }
  function suggestSlot() {
    const PS = window.PortalSched; if (!PS || !$('#dSlot') || slotTouched) return;
    const d = $('#dVal').value, j = jlist[ji], s = d ? PS.suggest(gid, H ? H.subjectOf(j) : '', d) : null;
    $('#dSlot').value = s && [...$('#dSlot').options].some(o => o.value === s.time) ? s.time : ''; $('#dRoom').value = s && PS.ROOMS.includes(s.room) ? s.room : '';
    $('#dSlotHint').textContent = s ? 'Апталық кестеден ұсынылды: ' + PS.dayOf(d) + ', ' + s.time + (s.room ? ', ' + s.room + ' каб.' : '') : '';
  }
  slotOptions();
  if ($('#dVal')) $('#dVal').addEventListener('change', suggestSlot);
  ['dSlot', 'dRoom'].forEach(id => { const el = $('#' + id); if (el) el.addEventListener('change', () => { slotTouched = true; $('#dSlotHint').textContent = ''; }); });
  $('#dTopic') && $('#dTopic').addEventListener('change', e => { $('#dOwnWrap').classList.toggle('hidden', e.target.value !== 'own'); if (e.target.value === 'own') $('#dOwn').focus(); });
  $('#dQ') && $('#dQ').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $$('#dTopic option').forEach(o => { if (o.value && o.value !== 'own') o.hidden = !!q && !o.textContent.toLowerCase().includes(q); }); const f = $$('#dTopic option').find(o => o.value && o.value !== 'own' && !o.hidden); if (q && f) $('#dTopic').value = f.value; });
  $('#addCol').onclick = () => openDate(null);
  $('#tbl').addEventListener('click', e => { if (!isT) return; const th = e.target.closest('th[data-col]'); if (!th) return; const c = model(jlist[ji]).cols.find(x => x.k === th.dataset.col); if (c) openDate(c); });
  /* Күнді өшіру: қосылған күн толық жойылады, бастапқы (xlsx) күн журналдан алынады (e.hide) — бағалары да есептен шығады */
  function dropCols(keys) {
    const j = jlist[ji], e = ed(j), added = new Set(e.cols.map(c => c.id));
    keys.forEach(k => { if (added.has(k)) e.cols = e.cols.filter(c => c.id !== k); else if (!e.hide.includes(k)) e.hide.push(k); delete e.topics[k]; delete e.slots[k]; Object.keys(e.cells).forEach(x => { if (x.endsWith('|' + k)) delete e.cells[x]; }); });
    saveEd(j, e); render();
  }
  $('#dDel') && ($('#dDel').onclick = () => { if (!colEdit || !confirm('Бұл сабақ күнін және оның бағаларын өшіресіз бе?\nТарификация сағаты мен сабақ кестесі де өзгереді.')) return; dropCols([colEdit.k]); $('#ov2').classList.remove('open'); toast('Күн өшірілді', 'fa-trash'); });
  /* Бірнеше қате күнді бірден өшіру */
  if ($('#delCols')) $('#delCols').onclick = () => {
    const m = model(jlist[ji]); if (!m.cols.length) return toast('Журналда күн жоқ', 'fa-circle-info');
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    ov.innerHTML = `<form class="modal" style="width:min(520px,100%)" novalidate><h3 style="margin:0 0 6px"><i class="fa-solid fa-calendar-xmark" style="color:#f87171"></i> Қате енгізілген күндерді өшіру</h3><p style="font-size:.85rem;margin:0 0 10px">Өшіретін күндерді белгілеңіз. Сол күндердің бағалары да алынады; тарификация мен сабақ кестесі өзгереді. «Түзетулерді тастау» арқылы бастапқы күйге қайтаруға болады.</p>
      <div class="jd-list">${m.cols.map(c => { const filled = m.rows.filter(r => { const x = r.marks.find(z => z.k === c.k); return x && x.v !== null && x.v !== ''; }).length; return `<label><input type="checkbox" value="${esc(c.k)}"><b>${c.d ? c.d.split('-').reverse().join('.') : esc(c.l || '—')}</b><span>${esc(c.t || '')}</span><small>${filled ? filled + ' баға' : 'бағасыз'}${c.added ? ' · қосылған' : ''}</small></label>`; }).join('')}</div>
      <div class="msg err" data-msg></div><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit" style="background:linear-gradient(90deg,#ef4444,#f97316)"><i class="fa-solid fa-trash"></i> Өшіру</button></div></form>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); });
    ov.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const ks = [...ov.querySelectorAll('input:checked')].map(i => i.value); if (!ks.length) return ov.querySelector('[data-msg]').textContent = 'Кемінде бір күнді белгілеңіз.'; if (!confirm(ks.length + ' күнді өшіресіз бе?')) return; dropCols(ks); ov.remove(); toast(ks.length + ' күн өшірілді', 'fa-trash'); });
  };
  $('#dCancel').onclick = () => $('#ov2').classList.remove('open'); $('#ov2').addEventListener('mousedown', e => { if (e.target.id === 'ov2') $('#ov2').classList.remove('open'); });
  $('#form2').addEventListener('submit', ev => {
    ev.preventDefault(); if (!isT) return; const d = $('#dVal').value; if (!d) return $('#dMsg').textContent = 'Күнді таңдаңыз.';
    const tv = $('#dTopic').value, tl = topicList(), topic = tv === 'own' ? $('#dOwn').value.replace(/\s+/g, ' ').trim() : tv ? (tl.list[+tv] || {}).t || '' : '';
    if (tv === 'own' && !topic) return $('#dMsg').textContent = 'Тақырыпты жазыңыз.';
    const j = jlist[ji], e = ed(j);
    const slot = $('#dSlot') && ($('#dSlot').value || $('#dRoom').value) ? { time: $('#dSlot').value, room: $('#dRoom').value } : null;
    let key;
    if (colEdit) { key = colEdit.k; if (colEdit.added) { const c = e.cols.find(x => x.id === colEdit.k); if (c) c.d = d; } if (topic) e.topics[colEdit.k] = topic; else delete e.topics[colEdit.k]; }
    else { if (model(j).cols.some(c => c.d === d) && !confirm('Бұл күнге сабақ бар. Тағы бір сабақ (жұп сабақ) қосасыз ба?')) return; key = 'x' + Date.now().toString(36); e.cols.push({ id: key, d }); if (topic) e.topics[key] = topic; }
    if (slot) e.slots[key] = slot; else delete e.slots[key];
    saveEd(j, e); $('#ov2').classList.remove('open'); render();
    toast(colEdit ? 'Сақталды' : 'Күн қосылды · тарификацияға +' + (H ? H.PER : 2) + ' сағат · сабақ кестесіне түсті', 'fa-calendar-check');
  });
  $('#resetEd').onclick = () => { if (!isT || !confirm('Осы журналдағы барлық түзетулер мен қосылған күндер өшіріледі. Жалғастырасыз ба?')) return; const a = store.get(EK, {}); delete a[ejid(jlist[ji])]; store.set(EK, a); if (S) S.remove(SK, juid(ejid(jlist[ji]))); render(); toast('Түзетулер тасталды', 'fa-rotate-left'); };

  /* ---------- Excel ---------- */
  $('#xls').onclick = () => {
    const j = jlist[ji], m = model(j), rows = (isT ? m.rows : m.rows.filter(r => norm(r.n) === norm(me.fullname)));
    const head = ['№', 'Аты-жөні', ...m.cols.map(c => c.d ? c.d.split('-').reverse().join('.') + (c.n > 1 ? ' (' + c.n + ')' : '') : (c.l || '')), 'Орташа', 'Қатыспады'];
    const data = rows.map((r, i) => { const s = stat(r.marks); return [i + 1, r.n, ...r.marks.map(x => x.v ?? ''), s.avg === null ? '' : +s.avg.toFixed(1), s.abs || '']; });
    const name = `${gid}_${j.code}`.replace(/[^\wа-яәғқңөұүһі\-]+/gi, '_');
    if (window.XLSX) { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...data]), gid); XLSX.writeFile(wb, name + '.xlsx'); }
    else { const csv = '﻿' + [head, ...data].map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name + '.csv'; a.click(); URL.revokeObjectURL(a.href); toast('Excel кітапханасы жүктелмеді — CSV жүктелді', 'fa-file-csv'); }
  };

  paintJMeta(); render(); reveal();
  addEventListener('portal-sync', e => { if (!isT && (!e.detail || !e.detail.key || e.detail.key === SK)) render(); });
})();
