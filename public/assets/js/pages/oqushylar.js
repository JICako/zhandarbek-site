(function () {
  const { $, esc, store, Auth, reveal, toast } = Portal;
  const me = Auth.require(['teacher']); if (!me) return;
  const list = Auth.students().slice().sort((a, b) => (a.group || '').localeCompare(b.group || '', 'kk') || a.name.localeCompare(b.name, 'kk'));
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

  const grades = store.get('portal_grades_v1', []), subs = store.get('portal_submissions_v1', []), journals = window.PORTAL_JOURNALS || [];
  const stat = s => {
    const g = grades.filter(x => norm(x.user) === norm(s.name)), jm = journals.filter(x => x.group === s.group).flatMap(x => x.students.filter(st => norm(st.n) === norm(s.name)).flatMap(st => st.m.filter(v => typeof v === 'number'))), t = subs.filter(x => norm(x.student) === norm(s.name));
    return { tests: g.length, avg: g.length ? Math.round(g.reduce((a, x) => a + x.pct, 0) / g.length) : null, tasks: t.length, jAvg: jm.length ? (jm.reduce((a, x) => a + x, 0) / jm.length).toFixed(1) : null };
  };
  const groups = (window.PORTAL_GROUPS || []).filter(g => list.some(s => s.group === g));
  $('#grp').innerHTML += groups.map(g => `<option>${esc(g)}</option>`).join('');
  $('#kpi').innerHTML = [[list.length, 'білім алушы'], [groups.length, 'топ'], [grades.length, 'тест нәтижесі'], [subs.length, 'тапсырма жауабы']].map(([v, l]) => `<div class="card stat" style="padding:18px"><b class="grad-text" style="font-size:1.9rem">${v}</b><span>${l}</span></div>`).join('');

  const rows = () => { const q = norm($('#q').value), g = $('#grp').value; return list.filter(s => (!g || s.group === g) && (!q || norm(s.name).includes(q))); };
  function render() {
    const r = rows();
    $('#body').innerHTML = r.map((s, i) => { const x = stat(s); return `<tr><td>${i + 1}</td><td><b>${esc(s.name)}</b>${s.demo ? ' <span class="pill y">демо</span>' : ''}${s.custom ? ' <span class="pill g">қосылған</span>' : ''}${s.login ? ` <small style="color:var(--faint)">логин: ${esc(s.login)}</small>` : ''}</td><td><a class="pill b" href="journal.html?g=${encodeURIComponent(s.group)}">${esc(s.group || '—')}</a></td><td style="max-width:260px;font-size:.84rem">${esc(s.specialty || '—')}</td><td>${x.tests}</td><td>${x.avg === null ? '—' : `<span class="pill ${x.avg >= 70 ? 'g' : x.avg >= 50 ? 'y' : 'r'}">${x.avg}%</span>`}</td><td>${x.tasks}</td><td>${x.jAvg ?? '—'}</td><td style="white-space:nowrap"><button class="btn ghost sm" data-rc="${esc(s.id)}"><i class="fa-solid fa-key"></i> Қалпына келтіру</button>${s.custom ? ` <button class="btn ghost sm" data-edit="${esc(s.id)}" title="Өзгерту"><i class="fa-solid fa-pen"></i></button><button class="btn ghost sm" data-del="${esc(s.id)}" title="Жою"><i class="fa-solid fa-trash"></i></button>` : ''}</td></tr>`; }).join('');
    $('#empty').classList.toggle('hidden', list.length > 0);
  }
  $('#q').addEventListener('input', render); $('#grp').addEventListener('change', render);
  $('#csv').onclick = () => {
    const head = ['№', 'Аты-жөні', 'Тобы', 'Мамандық', 'Тест саны', 'Орташа %', 'Тапсырма', 'Журнал орт.'];
    const body = rows().map((s, i) => { const x = stat(s); return [i + 1, s.name, s.group, s.specialty, x.tests, x.avg ?? '', x.tasks, x.jAvg ?? '']; });
    const csv = '﻿' + [head, ...body].map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(';')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'bilim-alushylar.csv'; a.click(); URL.revokeObjectURL(a.href);
  };
  /* ---------- Қолжетімділікті қалпына келтіру ---------- */
  const CK = 'portal_creds_v1', S = window.PortalSync, rc = $('#rc'); let cur = null;
  const given = n => { const w = String(n).split(/\s+/); return (w.length > 1 ? w[1] : w[0]).toLowerCase(); };
  const ovr = s => S && S.list(CK).find(r => r.sid === s.id);
  const fmt = ts => new Date(ts).toLocaleString('kk-KZ', { dateStyle: 'short', timeStyle: 'short' });
  const synced = () => S && S.status && S.status().mode === 'online';
  async function paint() {
    const s = cur, o = ovr(s), dp = given(s.name), okDef = (await Auth.hash(dp)) === s.ph || (await Auth.hash(dp)) === s.ph2;
    $('#rcWho').innerHTML = `<b style="font-size:1.1rem">${esc(s.name)}</b><br><span class="pill b">${esc(s.group || '—')}</span> <span class="pill">ID: ${esc(s.id)}</span>`;
    $('#rcState').innerHTML = o ? `<i class="fa-solid fa-lock"></i><div><b>Оқытушы орнатқан PIN белсенді</b> (${fmt(o.upd || o.at || Date.now())}). Әдепкі PIN (аты) қазір жарамсыз.</div>` : `<i class="fa-solid fa-circle-info"></i><div><b>Әдепкі PIN қолданылады:</b> ${okDef ? '<code class="inline-code">' + esc(dp) + '</code> (екінші сөз — аты, кіші әріппен)' : 'аты (екінші сөз), кіші әріппен'}.</div>`;
    $('#rcReset').disabled = !o; $('#rcOut').classList.add('hidden');
  }
  async function setPin(pin, tmp) {
    pin = String(pin).trim().toLowerCase(); if (pin.length < 4) return toast('PIN кемінде 4 таңба болуы керек', 'fa-circle-exclamation');
    if (!S) return toast('Синхрондау модулі жүктелмеді', 'fa-circle-exclamation');
    S.upsert(CK, { uid: 'pw_' + cur.id, sid: cur.id, name: cur.name, h: await Auth.hash(pin), tmp: !!tmp, at: Date.now() });
    await paint(); out(pin, tmp); toast('PIN орнатылды', 'fa-check');
  }
  function out(pin, tmp) {
    const el = $('#rcOut'); el.classList.remove('hidden');
    el.innerHTML = `<div class="card" style="padding:16px;text-align:center"><small style="color:var(--muted)">${tmp ? 'УАҚЫТША PIN' : 'ЖАҢА PIN'} (бір рет көрсетіледі)</small><div style="font:800 2rem var(--mono);letter-spacing:.2em;margin:6px 0">${esc(pin)}</div>
      <p style="margin:0 0 10px;font-size:.88rem">Логин: <b>${esc(cur.name)}</b> (аты-жөні) · Топ: ${esc(cur.group || '—')}</p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn sm" data-copy>Көшіру</button><button class="btn ghost sm" data-print>Карточканы басып шығару</button></div>
      ${synced() ? '' : '<p style="font-size:.8rem;color:var(--yellow);margin:10px 0 0">⚠ Онлайн синхрондау қосылмаған: бұл PIN тек осы құрылғыда жарамды. Басқа құрылғыда қолдану үшін Firebase қосыңыз.</p>'}</div>`;
    el.querySelector('[data-copy]').onclick = async () => { const t = `Портал: логин — ${cur.name}; PIN — ${pin}`; try { await navigator.clipboard.writeText(t); toast('Көшірілді', 'fa-copy'); } catch (e) { } };
    el.querySelector('[data-print]').onclick = () => { const w = window.open('', '_blank', 'width=420,height=520'); if (!w) return; w.document.write(`<html><meta charset="utf-8"><title>Кіру карточкасы</title><body style="font-family:Arial;padding:30px"><h2>IQ-IT-AI порталы</h2><p>Білім алушы: <b>${esc(cur.name)}</b><br>Топ: ${esc(cur.group || '—')}</p><p>Логин: <b>${esc(cur.name)}</b></p><p>PIN: <b style="font-size:28px;letter-spacing:4px">${esc(pin)}</b></p><p style="color:#555;font-size:13px">Кіргеннен кейін профильде PIN-ді ауыстырыңыз.</p><script>window.print()</script></body></html>`); w.document.close(); };
  }
  $('#body').addEventListener('click', e => { const b = e.target.closest('[data-rc]'); if (!b) return; cur = list.find(s => s.id === b.dataset.rc); if (!cur) return; rc.classList.add('open'); paint(); });
  $('#rcClose').onclick = () => rc.classList.remove('open'); rc.addEventListener('mousedown', e => { if (e.target === rc) rc.classList.remove('open'); });
  $('#rcTmp').onclick = () => setPin(String(Math.floor(100000 + Math.random() * 900000)), true);
  $('#rcSet').onclick = () => { setPin($('#rcPin').value, false); $('#rcPin').value = ''; };
  $('#rcReset').onclick = async () => { if (S) S.remove(CK, 'pw_' + cur.id); await paint(); toast('Әдепкі PIN қайтарылды', 'fa-rotate-left'); };

  /* ---------- Студент қосу / өзгерту / жою ---------- */
  const XK = 'portal_extra_students_v1', so = $('#stOv'); let editId = null;
  $('#stGrps').innerHTML = [...new Set([...(window.PORTAL_GROUPS || []), ...list.map(s => s.group)])].filter(Boolean).map(g => '<option value="' + esc(g) + '">').join('');
  $('#stSpecs').innerHTML = [...new Set([...(window.PORTAL_SPECIALTIES || []), ...list.map(s => s.specialty)])].filter(Boolean).map(g => '<option value="' + esc(g) + '">').join('');
  const openSt = s => { editId = s ? s.id : null; $('#stT').innerHTML = '<i class="fa-solid fa-user-plus" style="color:var(--cyan)"></i> ' + (s ? 'Студентті өзгерту' : 'Студент қосу'); $('#stName').value = s ? s.name : ''; $('#stLogin').value = s ? (s.login || '') : ''; $('#stGrp').value = s ? s.group : ''; $('#stSpec').value = s ? s.specialty || '' : ''; $('#stPin').value = ''; $('#stPin').placeholder = s ? 'бос қалса — өзгермейді' : 'кемінде 4 таңба'; $('#stMsg').textContent = ''; so.classList.add('open'); setTimeout(() => $('#stName').focus(), 40); };
  const closeSt = () => so.classList.remove('open');
  $('#addSt').onclick = () => openSt(null); $('#stX').onclick = closeSt; $('#stCancel').onclick = closeSt; so.addEventListener('mousedown', e => { if (e.target === so) closeSt(); });
  $('#stForm').addEventListener('submit', async e => {
    e.preventDefault(); const bad = t => { $('#stMsg').textContent = t; $('#stMsg').className = 'msg err'; };
    const name = $('#stName').value.replace(/\s+/g, ' ').trim(), login = $('#stLogin').value.trim(), grp = $('#stGrp').value.trim(), spec = $('#stSpec').value.trim(), pin = $('#stPin').value.trim();
    if (name.split(' ').length < 2) return bad('Аты-жөнін толық жазыңыз (тегі мен аты).'); if (!grp) return bad('Топты көрсетіңіз.'); if (pin && pin.length < 4) return bad('PIN кемінде 4 таңба болуы керек.');
    const taken = Auth.students().filter(s => s.id !== editId), nl = x => String(x).toLowerCase().replace(/\s+/g, ' ').trim();
    if (taken.some(s => nl(s.name) === nl(name) && s.group === grp)) return bad('Бұл топта мұндай аты-жөні бар студент бар.'); if (login && taken.some(s => nl(s.login || '') === nl(login) || nl(s.name) === nl(login))) return bad('Бұл логин бос емес.');
    const old = editId ? Auth.extras().find(s => s.id === editId) : null, w = name.split(' '), defPin = (w[1] || w[0]).toLowerCase();
    const id = editId || 's' + (Date.now().toString(36) + Math.floor(Math.random() * 99)), ph = (pin || !old) ? await Auth.hash((pin || defPin).toLowerCase()) : old.ph;
    PortalSync.upsert(XK, { uid: id, id, name, login, group: grp, specialty: spec, ph, custom: true, added: (old && old.added) || Date.now() });
    closeSt(); toast(editId ? 'Өзгерістер сақталды' : 'Студент қосылды: ' + name, 'fa-user-check'); setTimeout(() => location.reload(), 500);
  });
  $('#body').addEventListener('click', e => {
    const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]'); const b = ed || dl; if (!b) return; const s = Auth.extras().find(x => x.id === (ed ? b.dataset.edit : b.dataset.del)); if (!s) return;
    if (ed) openSt(s); else if (confirm('«' + s.name + '» студентін жоясыз ба?')) { PortalSync.remove(XK, s.id); toast('Студент жойылды', 'fa-trash'); setTimeout(() => location.reload(), 400); }
  });

  render(); reveal();
})();
