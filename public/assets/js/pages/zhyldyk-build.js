/* Жылдық жұмыс жоспарын құру (zhyldyk.html → «Жылдық жоспар құру»).
   Деректер: portal_yplans_v1 (PortalSync арқылы алмасады):
   { uid, kind:'yp', title, year, sid (тарификация пәні), mid (теория модулі), code, groups:[…], spec, course, hours, credits, teacher, approver, aim,
     start, days:[1..6], rows:[{ type:'sec'|'l', title, kind:'Т'|'П'|'Б'|'СӨЖ', h, sem, date, method }] }
   Жоспар тақырыптары электронды журналда күн қойғанда тақырып тізімі ретінде ұсынылады; сағаты тарификацияға берілуі мүмкін. */
(function () {
  const { $, $$, esc, toast, Auth } = Portal;
  const me = Auth.user(); if (!me || me.role !== 'teacher') return;
  const S = window.PortalSync, K = 'portal_yplans_v1', H = window.PortalHours;
  if (!S) return;
  const KINDS = [['Т', 'Теория'], ['П', 'Практика'], ['Б', 'Бақылау'], ['СӨЖ', 'Өзіндік жұмыс']];
  const KN = Object.fromEntries(KINDS);
  const plans = () => S.list(K).filter(r => r.kind === 'yp').sort((a, b) => (b.upd || b.ts) - (a.upd || a.ts));
  const subjects = () => (H ? H.SUBJECTS : []);
  const modOf = sid => (H && H.moduleOf ? H.moduleOf(sid) : '');
  const groups = (window.PORTAL_GROUPS_INFO || []).map(g => g.id);
  const yearNow = (() => { const d = new Date(), y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; return y + '–' + (y + 1); })();
  const sum = (rows, k) => rows.filter(r => r.type !== 'sec' && (!k || r.kind === k)).reduce((a, r) => a + (+r.h || 0), 0);
  const fmtD = d => d ? d.split('-').reverse().join('.') : '';

  /* ---------- Тізім (порталда құрылған жоспарлар) ---------- */
  const box = $('#ypBox');
  function listHTML() {
    const ps = plans();
    $('#ypList').innerHTML = ps.map(p => {
      const s = subjects().find(x => x.id === p.sid), tot = sum(p.rows || []);
      return `<article class="card plan-card"><div class="plan-ic" style="background:${(s && s.color) || '#7c5cff'}22;color:${(s && s.color) || '#7c5cff'}"><i class="fa-solid fa-calendar-check"></i></div>
        <div><span class="pill g">Порталда құрылған</span> ${p.code ? `<span class="pill b">${esc(p.code)}</span>` : ''} <span class="pill">${esc(p.year || '')} о.ж.</span></div>
        <h3>${esc(p.title)}</h3>
        <p class="plan-aim">${esc((p.groups || []).join(', ') || 'Топ таңдалмаған')} · ${(p.rows || []).filter(r => r.type !== 'sec').length} сабақ</p>
        <div class="plan-meta"><span><i class="fa-regular fa-clock"></i> ${tot} / ${p.hours || '—'} сағат</span><span><i class="fa-solid fa-user"></i> ${esc(p.teacher || '')}</span><span><i class="fa-regular fa-calendar"></i> ${new Date(p.upd || p.ts).toLocaleDateString('kk-KZ')}</span></div>
        <div class="plan-act"><button class="btn sm" data-yread="${esc(p.uid)}"><i class="fa-solid fa-book-open-reader"></i> Ашу</button><button class="btn ghost sm" data-yedit="${esc(p.uid)}"><i class="fa-solid fa-pen"></i> Өзгерту</button><button class="btn ghost sm" data-ydel="${esc(p.uid)}" title="Өшіру"><i class="fa-solid fa-trash"></i> Өшіру</button></div></article>`;
    }).join('') || '<p style="margin:0;color:var(--muted)">Әзірге порталда құрылған жоспар жоқ. «Жылдық жоспар құру» батырмасын басыңыз — пәнді таңдасаңыз, тақырыптар Теория бөлімінен автоматты толтырылады.</p>';
  }
  box.classList.remove('hidden'); listHTML();
  box.addEventListener('click', e => {
    if (e.target.closest('#ypNew')) return edit(null);
    const r = e.target.closest('[data-yread]'), ed = e.target.closest('[data-yedit]');
    if (r) read(r.dataset.yread); if (ed) edit(plans().find(p => p.uid === ed.dataset.yedit));
    const dl = e.target.closest('[data-ydel]'); if (dl) { const p = plans().find(x => x.uid === dl.dataset.ydel); if (p && confirm('«' + p.title + '» жоспарын өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.')) { S.remove(K, p.uid); listHTML(); toast('Жоспар өшірілді', 'fa-trash'); } }
  });
  const show = v => { ['listView', 'readView', 'buildView', 'ypRead', 'ypFileView'].forEach(id => $('#' + id) && $('#' + id).classList.toggle('hidden', id !== v)); scrollTo({ top: 0 }); };

  /* ---------- Құрастырғыш ---------- */
  let P = null;
  function edit(p) {
    P = p ? JSON.parse(JSON.stringify(p)) : { kind: 'yp', title: '', year: yearNow, sid: '', mid: '', code: '', groups: [], spec: '', course: '', hours: 0, credits: '', teacher: me.fullname, approver: '', aim: '', start: '', days: [], rows: [] };
    show('buildView'); form(); rows();
  }
  function form() {
    const sOpts = '<option value="">— Пәнді таңдаңыз —</option>' + subjects().map(s => `<option value="${s.id}" ${s.id === P.sid ? 'selected' : ''}>${esc(s.short)} (${H.hoursOf(s.id)} сағ)</option>`).join('');
    $('#bForm').innerHTML = `
      <div class="form-grid"><div><label class="lbl" style="margin-top:0" for="ySid">Пән</label><select class="field" id="ySid">${sOpts}</select></div><div><label class="lbl" style="margin-top:0" for="yYear">Оқу жылы</label><input class="field" id="yYear" value="${esc(P.year)}"></div></div>
      <label class="lbl" for="yTitle">Жоспар атауы *</label><input class="field" id="yTitle" maxlength="200" value="${esc(P.title)}" placeholder="Мысалы: ОН 2.1 АКТ — күнтізбелік-тақырыптық жоспар">
      <div class="form-grid"><div><label class="lbl" for="yCode">Модуль / ОН коды</label><input class="field" id="yCode" value="${esc(P.code)}"></div><div><label class="lbl" for="yHours">Жоспар сағаты (барлығы)</label><input class="field" id="yHours" type="number" min="0" max="999" value="${P.hours || ''}"></div></div>
      <div class="form-grid"><div><label class="lbl" for="ySpec">Мамандық</label><input class="field" id="ySpec" value="${esc(P.spec)}"></div><div><label class="lbl" for="yCourse">Курс / кредит</label><input class="field" id="yCourse" value="${esc(P.course)}" placeholder="2-курс, 3 кредит"></div></div>
      <label class="lbl">Топтар</label><div class="chips" id="yGroups" style="margin:0">${groups.map(g => `<button type="button" class="chip ${P.groups.includes(g) ? 'on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div>
      <div class="form-grid"><div><label class="lbl" for="yTeacher">Оқытушы</label><input class="field" id="yTeacher" value="${esc(P.teacher)}"></div><div><label class="lbl" for="yAppr">Бекітті (лауазымы, аты-жөні)</label><input class="field" id="yAppr" value="${esc(P.approver)}" placeholder="Директордың оқу ісі жөніндегі орынбасары …"></div></div>
      <label class="lbl" for="yAim">Пәннің мақсаты мен міндеттері</label><textarea class="field" id="yAim" rows="3">${esc(P.aim)}</textarea>`;
    const read = () => { P.title = $('#yTitle').value; P.year = $('#yYear').value; P.code = $('#yCode').value; P.hours = +$('#yHours').value || 0; P.spec = $('#ySpec').value; P.course = $('#yCourse').value; P.teacher = $('#yTeacher').value; P.approver = $('#yAppr').value; P.aim = $('#yAim').value; totals(); };
    $('#bForm').oninput = read;
    $('#ySid').onchange = e => {
      P.sid = e.target.value; P.mid = modOf(P.sid); const s = subjects().find(x => x.id === P.sid);
      if (s) { if (!P.title) P.title = s.short + ' — жылдық жұмыс жоспары'; if (!P.code) P.code = (s.short.match(/^ОН\s?\d+\.\d+/) || [''])[0]; P.hours = H.hoursOf(s.id); const gs = (window.PORTAL_GROUPS_INFO || []).filter(g => (g.subjects || []).some(x => H.subjFromText(x) === s.id)).map(g => g.id); if (!P.groups.length) P.groups = gs; }
      form(); if (P.mid && !P.rows.length && confirm('Тақырыптарды Теория бөлімінен автоматты толтырайын ба?')) fillFromTheory(); rows();
    };
    $('#yGroups').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g; P.groups = P.groups.includes(g) ? P.groups.filter(x => x !== g) : [...P.groups, g]; b.classList.toggle('on'); };
  }
  function fillFromTheory() {
    const m = P.mid && window.getModule(P.mid); if (!m) return toast('Бұл пәннің теория модулі жоқ — жолдарды қолмен қосыңыз', 'fa-circle-info');
    const out = [];
    m.sections.forEach((s, i) => { if (s.hidden) return; out.push({ type: 'sec', title: s.title }); s.topics.forEach(t => { if (!t.hidden) out.push({ type: 'l', title: t.title, kind: /практ/i.test(t.title + ' ' + s.title) ? 'П' : /бақылау|тест|қорытынды/i.test(t.title) ? 'Б' : 'Т', h: 2, sem: '', date: '', method: '' }); }); });
    P.rows = out; toast(out.filter(r => r.type === 'l').length + ' тақырып қосылды', 'fa-wand-magic-sparkles');
  }
  const rows_ = () => rows();
  function rows() {
    let n = 0;
    $('#bRows').innerHTML = P.rows.map((r, i) => r.type === 'sec'
      ? `<tr class="yp-sec" data-i="${i}"><td colspan="6"><input class="yp-in" data-f="title" value="${esc(r.title)}" placeholder="Бөлім атауы"></td><td class="yp-act">${act(i)}</td></tr>`
      : `<tr data-i="${i}"><td class="yp-n">${++n}</td><td><textarea class="yp-in" data-f="title" rows="1" placeholder="Сабақ тақырыбы">${esc(r.title)}</textarea></td><td><select class="yp-in" data-f="kind">${KINDS.map(k => `<option value="${k[0]}" ${k[0] === r.kind ? 'selected' : ''}>${k[1]}</option>`).join('')}</select></td><td><input class="yp-in" data-f="h" type="number" min="0" max="40" value="${r.h || ''}" style="width:64px"></td><td><input class="yp-in" data-f="sem" value="${esc(r.sem || '')}" style="width:54px" placeholder="1"></td><td><input class="yp-in" data-f="date" type="date" value="${esc(r.date || '')}"><input class="yp-in" data-f="method" value="${esc(r.method || '')}" placeholder="Әдіс / көрнекілік" style="margin-top:4px"></td><td class="yp-act">${act(i)}</td></tr>`).join('')
      || '<tr><td colspan="7" style="padding:26px;color:var(--muted)">Жолдар жоқ. «Теориядан толтыру» немесе «Сабақ қосу» батырмасын басыңыз.</td></tr>';
    totals();
  }
  const act = i => `<button type="button" data-mv="-1" title="Жоғары"><i class="fa-solid fa-arrow-up"></i></button><button type="button" data-mv="1" title="Төмен"><i class="fa-solid fa-arrow-down"></i></button><button type="button" data-ins title="Астына сабақ қосу"><i class="fa-solid fa-plus"></i></button><button type="button" data-rm title="Жою"><i class="fa-solid fa-trash"></i></button>`;
  function totals() {
    const t = sum(P.rows), plan = P.hours || 0, warn = plan && t !== plan;
    $('#bTot').innerHTML = `${KINDS.map(k => `<span class="pill">${k[1]}: <b>${sum(P.rows, k[0])}</b> сағ</span>`).join('')}<span class="pill ${warn ? 'r' : 'g'}">Барлығы: <b>${t}</b>${plan ? ' / ' + plan : ''} сағ${warn ? (t < plan ? ' · ' + (plan - t) + ' сағ жетпейді' : ' · ' + (t - plan) + ' сағ артық') : ''}</span><span class="pill b">${P.rows.filter(r => r.type !== 'sec').length} сабақ</span>`;
  }
  $('#bRows').addEventListener('input', e => { const el = e.target.closest('[data-f]'), tr = e.target.closest('[data-i]'); if (!el || !tr) return; const r = P.rows[+tr.dataset.i], f = el.dataset.f; r[f] = f === 'h' ? +el.value || 0 : el.value; if (f === 'h' || f === 'kind') totals(); if (el.tagName === 'TEXTAREA') { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } });
  $('#bRows').addEventListener('change', e => { if (e.target.dataset.f === 'kind') totals(); });
  $('#bRows').addEventListener('click', e => {
    const tr = e.target.closest('[data-i]'); if (!tr) return; const i = +tr.dataset.i;
    const mv = e.target.closest('[data-mv]'); if (mv) { const j = i + +mv.dataset.mv; if (j < 0 || j >= P.rows.length) return; [P.rows[i], P.rows[j]] = [P.rows[j], P.rows[i]]; return rows(); }
    if (e.target.closest('[data-ins]')) { P.rows.splice(i + 1, 0, { type: 'l', title: '', kind: 'Т', h: 2, sem: P.rows[i].sem || '', date: '', method: '' }); rows(); const el = $(`#bRows [data-i="${i + 1}"] [data-f="title"]`); if (el) el.focus(); return; }
    if (e.target.closest('[data-rm]')) { P.rows.splice(i, 1); rows(); }
  });
  $('#bTools').addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t;
    if (t === 'theory') { if (!P.mid) return toast('Алдымен теория модулі бар пәнді таңдаңыз', 'fa-circle-exclamation'); if (P.rows.length && !confirm('Қазіргі жолдар Теория тақырыптарымен ауыстырылады. Жалғастырасыз ба?')) return; fillFromTheory(); rows(); }
    if (t === 'lesson') { P.rows.push({ type: 'l', title: '', kind: 'Т', h: 2, sem: '', date: '', method: '' }); rows(); const el = $$('#bRows [data-f="title"]').pop(); if (el) el.focus(); }
    if (t === 'sec') { P.rows.push({ type: 'sec', title: '' }); rows(); const el = $$('#bRows [data-f="title"]').pop(); if (el) el.focus(); }
    if (t === 'even') { const ls = P.rows.filter(r => r.type !== 'sec'); if (!ls.length || !P.hours) return toast('Жоспар сағаты мен сабақтар керек', 'fa-circle-exclamation'); if (ls.length * 2 > P.hours) { ls.forEach(r => r.h = 2); rows(); return toast(`${ls.length} сабақ × 2 сағ = ${ls.length * 2} сағ, ал жоспар ${P.hours} сағ. Артық тақырыптарды өшіріңіз немесе біріктіріңіз.`, 'fa-triangle-exclamation'); } const base = Math.floor(P.hours / ls.length / 2) * 2 || 2; let left = P.hours - base * ls.length; ls.forEach(r => { r.h = base; if (left >= 2) { r.h += 2; left -= 2; } }); rows(); toast('Сағат біркелкі бөлінді', 'fa-scale-balanced'); }
    if (t === 'dates') dateDialog();
    if (t === 'sem') { const ls = P.rows.filter(r => r.type !== 'sec'), half = Math.ceil(ls.length / 2); ls.forEach((r, i) => r.sem = i < half ? '1' : '2'); rows(); toast('Семестрлер белгіленді', 'fa-check'); }
  });
  /* Күндерді автоматты қою: бастау күні + апта күндері */
  function dateDialog() {
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    const DN = ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб'];
    ov.innerHTML = `<form class="modal" style="width:min(440px,100%)"><h3 style="margin-top:0"><i class="fa-solid fa-calendar-days" style="color:var(--cyan)"></i> Күндерді автоматты қою</h3><label class="lbl" style="margin-top:0">Бірінші сабақ күні</label><input class="field" type="date" id="dS" value="${P.start || new Date().toISOString().slice(0, 10)}"><label class="lbl">Сабақ күндері</label><div class="chips" id="dW" style="margin:0">${DN.map((d, i) => `<button type="button" class="chip ${(P.days || []).includes(i + 1) ? 'on' : ''}" data-w="${i + 1}">${d}</button>`).join('')}</div><label class="lbl">Мереке/демалыс күндері (үтір арқылы, міндетті емес)</label><input class="field" id="dH" placeholder="2026-12-16, 2027-03-22"><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn">Қою</button></div></form>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { const w = e.target.closest('[data-w]'); if (w) w.classList.toggle('on'); if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); });
    ov.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); const days = $$('#dW .on', ov).map(b => +b.dataset.w); if (!days.length) return toast('Апта күнін таңдаңыз', 'fa-circle-exclamation');
      const hol = new Set(ov.querySelector('#dH').value.split(/[,\s]+/).filter(Boolean)); P.start = ov.querySelector('#dS').value; P.days = days;
      const d = new Date(P.start + 'T12:00'); let guard = 0;
      P.rows.filter(r => r.type !== 'sec').forEach(r => { while (guard++ < 2000 && (!days.includes(d.getDay()) || hol.has(d.toISOString().slice(0, 10)))) d.setDate(d.getDate() + 1); r.date = d.toISOString().slice(0, 10); d.setDate(d.getDate() + 1); });
      ov.remove(); rows(); toast('Күндер қойылды', 'fa-calendar-check');
    });
  }
  $('#bSave').onclick = () => {
    if (!P.title.trim()) { toast('Жоспар атауын жазыңыз', 'fa-circle-exclamation'); $('#yTitle').focus(); return; }
    P.rows = P.rows.filter(r => r.title.trim() || r.type !== 'sec');
    const rec = S.upsert(K, Object.assign(P, { uid: P.uid || 'yp_' + Date.now().toString(36), by: me.fullname }));
    if (P.sid && $('#bTarif').checked && sum(P.rows) > 0 && H) { const c = H.cfg(); c.hours[P.sid] = sum(P.rows); H.saveCfg(c); }
    toast('Жоспар сақталды', 'fa-floppy-disk'); listHTML(); read(rec.uid);
  };
  $('#bCancel').onclick = () => { show('listView'); };

  /* ---------- Оқу / экспорт ---------- */
  function docHTML(p) {
    let n = 0; const ls = (p.rows || []).filter(r => r.type !== 'sec');
    return `<div style="display:flex;justify-content:flex-end"><div style="text-align:left;font-size:.92rem">«БЕКІТЕМІН»<br>${esc(p.approver || '____________________')}<br>«___» ____________ ${esc((p.year || '').slice(0, 4))} ж.</div></div>
      <h2 style="text-align:center">${esc(p.title)}</h2><p style="text-align:center">${esc(p.year || '')} оқу жылы</p>
      <table><tbody>${[['Модуль / ОН', p.code], ['Мамандық', p.spec], ['Топтар', (p.groups || []).join(', ')], ['Курс, кредит', p.course], ['Жалпы сағат', `${sum(p.rows || [])} сағ (жоспар: ${p.hours || '—'}) · ${KINDS.map(k => k[1] + ' — ' + sum(p.rows || [], k[0])).join(', ')}`], ['Оқытушы', p.teacher]].filter(x => x[1]).map(x => `<tr><th style="width:28%">${x[0]}</th><td>${esc(x[1])}</td></tr>`).join('')}</tbody></table>
      ${p.aim ? `<h3>Пәннің мақсаты мен міндеттері</h3><p style="white-space:pre-line">${esc(p.aim)}</p>` : ''}
      <h3>Күнтізбелік-тақырыптық жоспар</h3>
      <table><thead><tr><th>№</th><th>Тақырып</th><th>Түрі</th><th>Сағат</th><th>Сем.</th><th>Күні</th><th>Әдіс / көрнекілік</th></tr></thead><tbody>${(p.rows || []).map(r => r.type === 'sec' ? `<tr><td colspan="7" style="font-weight:700;background:rgba(124,92,255,.12)">${esc(r.title)}</td></tr>` : `<tr><td>${++n}</td><td>${esc(r.title)}</td><td>${esc(KN[r.kind] || r.kind || '')}</td><td>${r.h || ''}</td><td>${esc(r.sem || '')}</td><td>${fmtD(r.date)}</td><td>${esc(r.method || '')}</td></tr>`).join('')}
      <tr><th colspan="3">Барлығы</th><th>${sum(p.rows || [])}</th><th colspan="3">${ls.length} сабақ</th></tr></tbody></table>
      <p style="margin-top:24px">Оқытушы: ____________ ${esc(p.teacher || '')}</p>`;
  }
  let RP = null;
  function read(uid) {
    RP = plans().find(p => p.uid === uid); if (!RP) return show('listView');
    show('ypRead'); $('#ypDoc').innerHTML = docHTML(RP);
  }
  const fname = p => (p.title || 'jospar').replace(/[^\wа-яәғқңөұүһі\-]+/gi, '_').slice(0, 60);
  $('#ypRead').addEventListener('click', async e => {
    const b = e.target.closest('[data-r]'); if (!b || !RP) return; const a = b.dataset.r;
    if (a === 'back') { show('listView'); listHTML(); }
    if (a === 'edit') edit(RP);
    if (a === 'print') { document.body.classList.add('print-plan'); $('#ypDoc').classList.add('pl-doc'); window.print(); setTimeout(() => document.body.classList.remove('print-plan'), 500); }
    if (a === 'word') { const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{font-family:'Times New Roman';font-size:12pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:4px 6px;vertical-align:top}h2,h3{font-family:'Times New Roman'}</style></head><body>${docHTML(RP)}</body></html>`; const el = document.createElement('a'); el.href = URL.createObjectURL(new Blob(['﻿', html], { type: 'application/msword' })); el.download = fname(RP) + '.doc'; el.click(); URL.revokeObjectURL(el.href); }
    if (a === 'xlsx') {
      try { if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); } catch (er) { return toast('Excel кітапханасы жүктелмеді', 'fa-circle-exclamation'); }
      let n = 0; const aoa = [[RP.title], [RP.year + ' оқу жылы', '', 'Топтар: ' + (RP.groups || []).join(', ')], [], ['№', 'Тақырып', 'Түрі', 'Сағат', 'Семестр', 'Күні', 'Әдіс']];
      (RP.rows || []).forEach(r => aoa.push(r.type === 'sec' ? ['', r.title] : [++n, r.title, KN[r.kind] || r.kind, r.h || '', r.sem || '', fmtD(r.date), r.method || ''])); aoa.push(['', 'Барлығы', '', sum(RP.rows || [])]);
      const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 5 }, { wch: 70 }, { wch: 14 }, { wch: 8 }, { wch: 9 }, { wch: 12 }, { wch: 26 }]; XLSX.utils.book_append_sheet(wb, ws, 'Жоспар'); XLSX.writeFile(wb, fname(RP) + '.xlsx');
    }
    if (a === 'copy') { const c = JSON.parse(JSON.stringify(RP)); delete c.uid; delete c.upd; delete c.ts; c.title += ' (көшірме)'; edit(c); }
    if (a === 'del' && confirm('Жоспарды жоясыз ба?')) { S.remove(K, RP.uid); RP = null; show('listView'); listHTML(); toast('Жоспар жойылды', 'fa-trash'); }
  });
  addEventListener('portal-sync', e => { if (!e.detail || e.detail.key === K) listHTML(); });

  /* =====================================================================
     Жылдық жоспар файлдарын жүктеу (docx, pdf, xlsx, pptx, jpg, png).
     Файл осы компьютердің IndexedDB жадында (Materials, m:'yearly'), метадерек — portal_files_v1.
     docx/xlsx кестесін порталдағы жоспарға айналдыруға болады (тақырыптар журналда тізім болады).
     ===================================================================== */
  const M = window.Materials, FM = 'yearly';
  const yfiles = () => (M ? M.list(FM).sort((a, b) => b.ts - a.ts) : []);
  const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
  function filesHTML() {
    if (!$('#ypFiles')) return; const fs = yfiles();
    $('#ypFilesN').textContent = fs.length ? '(' + fs.length + ')' : '';
    $('#ypFiles').innerHTML = fs.map(f => { const ic = M.ICON[f.kind] || M.ICON.file, s = subjects().find(x => x.id === f.sid); return `<article class="card yp-file" data-fid="${esc(f.id)}"><span class="ic" style="background:${ic[1]}"><i class="fa-solid ${ic[0]}"></i></span><div style="min-width:0;flex:1"><b>${esc(f.title)}</b><small>${esc(f.name)} · ${kb(f.size)}${f.year ? ' · ' + esc(f.year) : ''}${s ? ' · ' + esc(s.short) : ''}</small><small>${new Date(f.ts).toLocaleDateString('kk-KZ')} · ${esc(f.by || '')}</small><div class="yp-fact"><button class="btn sm" data-fo="view"><i class="fa-solid fa-eye"></i> Ашу</button><button class="btn ghost sm" data-fo="dl" title="Жүктеп алу"><i class="fa-solid fa-download"></i></button>${/^(docx|xlsx)$/.test(f.kind) ? '<button class="btn ghost sm" data-fo="imp" title="Порталдағы жоспарға айналдыру"><i class="fa-solid fa-file-import"></i></button>' : ''}<button class="btn ghost sm" data-fo="edit" title="Өзгерту"><i class="fa-solid fa-pen"></i></button><button class="btn ghost sm" data-fo="del" title="Өшіру"><i class="fa-solid fa-trash"></i></button></div></div></article>`; }).join('')
      || '<p style="margin:0;color:var(--muted)">Әзірге файл жүктелмеген. «Файл жүктеу» батырмасы арқылы КТП, оқу жұмыс бағдарламасы т.б. құжаттарды қосыңыз.</p>';
  }
  /* --- Жүктеу терезесі --- */
  const uov = $('#upYOv'); let upFiles = [];
  const paintUp = () => { $('#upYList').innerHTML = upFiles.map((x, n) => { const ic = M.ICON[M.kindOf(x.name)] || M.ICON.file; return `<div><i class="fa-solid ${ic[0]}" style="color:${ic[1]}"></i><span>${esc(x.name)}</span><small>${kb(x.size)}</small><button type="button" data-rmu="${n}" aria-label="Алып тастау"><i class="fa-solid fa-xmark"></i></button></div>`; }).join(''); $('#upYImp').closest('label').classList.toggle('hidden', !upFiles.some(x => /\.(docx|xlsx?)$/i.test(x.name))); };
  const addUp = list => { [...list].forEach(x => { if (!M.OK.test(x.name)) toast(x.name + ': формат қолдау таппайды', 'fa-circle-exclamation'); else if (x.size > M.MAX) toast(x.name + ': 40 МБ-тан үлкен', 'fa-circle-exclamation'); else upFiles.push(x); }); paintUp(); if (upFiles.length === 1 && !$('#upYTitle').value) $('#upYTitle').value = upFiles[0].name.replace(/\.\w+$/, ''); };
  function openUp() {
    if (!M) return toast('Файл модулі жүктелмеді', 'fa-circle-exclamation');
    upFiles = []; paintUp(); $('#upYTitle').value = ''; $('#upYYear').value = yearNow; $('#upYMsg').textContent = ''; $('#upYImp').checked = false;
    $('#upYSid').innerHTML = '<option value="">— көрсетілмеген —</option>' + subjects().map(s => `<option value="${s.id}">${esc(s.short)}</option>`).join('');
    uov.classList.add('open');
  }
  if (uov && M) {
    $('#ypUp').onclick = openUp;
    $('#upYFile').addEventListener('change', e => { addUp(e.target.files); e.target.value = ''; });
    const d = $('#upYDrop');
    ['dragenter', 'dragover'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.add('on'); }));
    ['dragleave', 'drop'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.remove('on'); }));
    d.addEventListener('drop', e => addUp(e.dataTransfer.files));
    uov.addEventListener('click', e => { if (e.target === uov || e.target.closest('[data-x]')) uov.classList.remove('open'); const r = e.target.closest('[data-rmu]'); if (r) { upFiles.splice(+r.dataset.rmu, 1); paintUp(); } });
    $('#upYForm').addEventListener('submit', async e => {
      e.preventDefault(); if (!upFiles.length) return $('#upYMsg').textContent = 'Файлды таңдаңыз.';
      const btn = $('#upYForm [type=submit]'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Сақталуда…';
      const meta = { sid: $('#upYSid').value, year: $('#upYYear').value.trim() }, title = $('#upYTitle').value.trim(), saved = [];
      try { for (const f of upFiles) saved.push([f, await M.add(FM, 'files', f, upFiles.length === 1 ? title : '', { cat: 'plan', meta })]); }
      catch (er) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-upload"></i> Жүктеу'; return $('#upYMsg').textContent = er.message; }
      btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-upload"></i> Жүктеу'; uov.classList.remove('open'); filesHTML();
      toast(saved.length + ' файл сақталды', 'fa-cloud-arrow-up');
      const imp = $('#upYImp').checked && saved.find(([f]) => /\.(docx|xlsx?)$/i.test(f.name));
      if (imp) importToPlan(imp[0], imp[1]);
    });
  }
  /* --- Файлды көру --- */
  let FV = null;
  async function viewFile(id) {
    FV = yfiles().find(f => f.id === id); if (!FV) return;
    show('ypFileView'); const s = subjects().find(x => x.id === FV.sid);
    $('#fvHead').innerHTML = `<h2 style="margin-top:0">${esc(FV.title)}</h2><p style="color:var(--muted)">${esc(FV.name)} · ${kb(FV.size)}${FV.year ? ' · ' + esc(FV.year) + ' о.ж.' : ''}${s ? ' · ' + esc(s.short) : ''}</p>`;
    $('#fvImp').classList.toggle('hidden', !/^(docx|xlsx)$/.test(FV.kind));
    await M.render(FV, $('#fvBody'));
  }
  async function fileOf(rec) { const b = await M.blob(rec); return b ? new File([b], rec.name) : null; }
  async function importToPlan(file, rec) {
    try {
      const rows = await parsePlanFile(file);
      if (!rows.filter(r => r.type !== 'sec').length) return toast('Файлдан тақырып кестесі табылмады — жоспарды қолмен толтырыңыз', 'fa-circle-info');
      const sid = (rec && rec.sid) || '', s = subjects().find(x => x.id === sid);
      edit({ kind: 'yp', title: (rec && rec.title) || file.name.replace(/\.\w+$/, ''), year: (rec && rec.year) || yearNow, sid, mid: modOf(sid), code: s ? (s.short.match(/^ОН\s?\d+\.\d+/) || [''])[0] : '', groups: [], spec: '', course: '', hours: s ? H.hoursOf(sid) : 0, teacher: me.fullname, approver: '', aim: '', start: '', days: [], rows, src: rec ? rec.id : '' });
      toast(rows.filter(r => r.type !== 'sec').length + ' сабақ файлдан алынды — тексеріп, «Сақтау» басыңыз', 'fa-file-import');
    } catch (er) { toast('Импорт мүмкін болмады: ' + er.message, 'fa-circle-exclamation'); }
  }
  /* --- docx / xlsx кестесін талдау --- */
  async function parsePlanFile(file) {
    let tables = [];
    if (/\.docx$/i.test(file.name)) {
      await M.loadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js', 'mammoth');
      const html = (await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value, doc = new DOMParser().parseFromString(html, 'text/html');
      tables = [...doc.querySelectorAll('table')].map(t => [...t.querySelectorAll('tr')].map(tr => [...tr.children].map(c => c.textContent.replace(/\s+/g, ' ').trim())));
    } else {
      await M.loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX');
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      tables = wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }).map(r => r.map(c => String(c).replace(/\s+/g, ' ').trim())));
    }
    return rowsFromTables(tables);
  }
  const tablesFromHTML = html => [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('table')].map(t => [...t.querySelectorAll('tr')].map(tr => [...tr.children].map(c => c.textContent.replace(/\s+/g, ' ').trim())));
  function rowsFromTables(tables) {
    if (!tables.length) return [];
    const score = t => t.filter(r => r.filter(Boolean).length >= 2).length;
    const T = tables.sort((a, b) => score(b) - score(a))[0];
    let hi = T.findIndex(r => r.some(c => /тақыры[пб]|тема|мазмұн|атауы/i.test(c)) && r.length >= 2), cols = {};
    if (hi >= 0) T[hi].forEach((c, i) => { if (cols.t === undefined && /тақыры[пб]|тема|мазмұн|атауы/i.test(c)) cols.t = i; else if (cols.h === undefined && /сағат|час|көлем/i.test(c)) cols.h = i; else if (cols.d === undefined && /күн|мерзім|дата|өткізу/i.test(c)) cols.d = i; else if (cols.k === undefined && /түр|вид|тип/i.test(c)) cols.k = i; else if (cols.m === undefined && /әдіс|көрнекі|метод|жабдық/i.test(c)) cols.m = i; });
    const body = T.slice(hi + 1);
    if (cols.t === undefined) { const w = []; body.forEach(r => r.forEach((c, i) => { w[i] = (w[i] || 0) + c.length; })); cols.t = w.indexOf(Math.max(...w)); }
    if (cols.h === undefined) { const hit = []; body.forEach(r => r.forEach((c, i) => { if (i !== 0 && i !== cols.t && /^\d{1,2}$/.test(c) && +c <= 12) hit[i] = (hit[i] || 0) + 1; })); const best = hit.reduce((b, v, i) => v > (hit[b] || 0) ? i : b, -1); if (best > 0) cols.h = best; }
    const toDate = s => { const m = String(s || '').match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/); if (!m) return ''; const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; };
    const out = [];
    body.forEach(r => {
      const cells = r.filter(Boolean); if (!cells.length) return;
      const title = r[cols.t] || '';
      if (/^(барлығы|барлык|итого|жиыны|всего)/i.test(cells.join(' '))) return;
      const uniq = [...new Set(cells)];
      if (uniq.length === 1 || (!/\d/.test(r[cols.h] || '') && !title && uniq.length <= 2)) { const t = uniq.join(' '); if (t.length > 3 && !/^\d+$/.test(t)) out.push({ type: 'sec', title: t }); return; }
      if (!title || title.length < 3 || /^\d+$/.test(title)) return;
      const kt = (r[cols.k] || '') + ' ' + title;
      out.push({ type: 'l', title, kind: /практ|зертхана|лаборатор|пс\b/i.test(kt) ? 'П' : /бақылау|тест|емтихан|сынақ/i.test(kt) ? 'Б' : /сөж|өзіндік/i.test(kt) ? 'СӨЖ' : 'Т', h: parseInt(r[cols.h], 10) || 2, sem: '', date: toDate(r[cols.d]), method: cols.m !== undefined ? (r[cols.m] || '').slice(0, 120) : '' });
    });
    return out;
  }
  if ($('#bImport')) $('#bImport').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const rows = await parsePlanFile(f); if (!rows.filter(r => r.type !== 'sec').length) return toast('Файлдан тақырып кестесі табылмады', 'fa-circle-info'); if (P.rows.length && !confirm('Қазіргі жолдар файлдағы кестемен ауыстырылады. Жалғастырасыз ба?')) return; P.rows = rows; if (!P.title) P.title = f.name.replace(/\.\w+$/, ''); form(); rows_(); toast(rows.filter(r => r.type !== 'sec').length + ' сабақ импортталды', 'fa-file-import'); }
    catch (er) { toast('Импорт мүмкін болмады: ' + er.message, 'fa-circle-exclamation'); }
  });
  if ($('#ypFiles')) $('#ypFiles').addEventListener('click', async e => {
    const b = e.target.closest('[data-fo]'), card = e.target.closest('[data-fid]'); if (!card) return; const rec = yfiles().find(f => f.id === card.dataset.fid); if (!rec) return;
    const a = b ? b.dataset.fo : 'view';
    if (a === 'view') viewFile(rec.id);
    if (a === 'dl' && !(await M.download(rec))) toast('Файл бұл құрылғыда жоқ', 'fa-circle-exclamation');
    if (a === 'edit') return editFile(rec);
    if (a === 'imp') { const f = await fileOf(rec); f ? importToPlan(f, rec) : toast('Файл бұл құрылғыда жоқ', 'fa-circle-exclamation'); }
    if (a === 'del' && confirm('«' + rec.title + '» файлын жоясыз ба?')) { await M.remove(rec.id); filesHTML(); toast('Файл жойылды', 'fa-trash'); }
  });
  if ($('#ypFileView')) $('#ypFileView').addEventListener('click', async e => {
    const b = e.target.closest('[data-fv]'); if (!b || !FV) return; const a = b.dataset.fv;
    if (a === 'back') { show('listView'); filesHTML(); }
    if (a === 'dl' && !(await M.download(FV))) toast('Файл бұл құрылғыда жоқ', 'fa-circle-exclamation');
    if (a === 'print') { document.body.classList.add('print-plan'); window.print(); setTimeout(() => document.body.classList.remove('print-plan'), 500); }
    if (a === 'edit') return editFile(FV);
    if (a === 'import') { const f = await fileOf(FV); f ? importToPlan(f, FV) : toast('Файл бұл құрылғыда жоқ', 'fa-circle-exclamation'); }
    if (a === 'del' && confirm('«' + FV.title + '» файлын жоясыз ба?')) { await M.remove(FV.id); FV = null; show('listView'); filesHTML(); toast('Файл жойылды', 'fa-trash'); }
  });
  filesHTML();
  addEventListener('portal-sync', e => { if (!e.detail || e.detail.key === 'portal_files_v1') filesHTML(); });

  /* --- Жүктелген файлды өзгерту: атауы, пәні, оқу жылы, файлды ауыстыру --- */
  function editFile(rec) {
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    ov.innerHTML = `<form class="modal" style="width:min(560px,100%)" novalidate><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0"><i class="fa-solid fa-pen" style="color:var(--cyan)"></i> Файлды өзгерту</h3><button type="button" class="icon-btn" data-x aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button></div>
      <p style="font-size:.86rem;color:var(--muted);margin:8px 0 0">${esc(rec.name)} · ${kb(rec.size)}</p>
      <label class="lbl" for="efT">Атауы</label><input class="field" id="efT" maxlength="160">
      <div class="form-grid"><div><label class="lbl" for="efS">Пән</label><select class="field" id="efS"><option value="">— көрсетілмеген —</option>${subjects().map(s => `<option value="${s.id}">${esc(s.short)}</option>`).join('')}</select></div><div><label class="lbl" for="efY">Оқу жылы</label><input class="field" id="efY"></div></div>
      <label class="lbl" for="efF">Файлды жаңа нұсқамен ауыстыру (міндетті емес)</label><input class="field" id="efF" type="file" accept="${M.ACCEPT}">
      <div class="msg err" id="efM"></div>
      <div style="display:flex;gap:10px;justify-content:space-between;margin-top:14px;flex-wrap:wrap"><button type="button" class="btn ghost sm" data-del><i class="fa-solid fa-trash"></i> Өшіру</button><span style="display:flex;gap:10px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> Сақтау</button></span></div></form>`;
    document.body.appendChild(ov);
    ov.querySelector('#efT').value = rec.title || ''; ov.querySelector('#efS').value = rec.sid || ''; ov.querySelector('#efY').value = rec.year || '';
    const close = () => ov.remove();
    ov.addEventListener('click', async e => {
      if (e.target === ov || e.target.closest('[data-x]')) return close();
      if (e.target.closest('[data-del]') && confirm('«' + rec.title + '» файлын өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.')) { await M.remove(rec.id); close(); if (FV && FV.id === rec.id) { FV = null; show('listView'); } filesHTML(); toast('Файл өшірілді', 'fa-trash'); }
    });
    ov.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const title = ov.querySelector('#efT').value.trim(); if (!title) return ov.querySelector('#efM').textContent = 'Атауын жазыңыз.';
      const meta = { sid: ov.querySelector('#efS').value, year: ov.querySelector('#efY').value.trim() }, nf = ov.querySelector('#efF').files[0];
      try {
        let cur = rec;
        if (nf) { cur = await M.add(FM, 'files', nf, title, { cat: 'plan', meta: Object.assign({}, meta, { ts: rec.ts, replaced: Date.now() }) }); await M.remove(rec.id); }
        else { S.upsert('portal_files_v1', Object.assign(rec, { title }, meta)); }
        close(); filesHTML(); toast(nf ? 'Файл жаңа нұсқамен ауыстырылды' : 'Файл мәліметтері сақталды', 'fa-check');
        if (FV && FV.id === rec.id) viewFile(cur.id);
      } catch (er) { ov.querySelector('#efM').textContent = er.message; }
    });
  }
  /* Бұрыннан бар жоспардың (docx → HTML) кестесін құрастырғышқа айналдыру */
  function importHTML(html, meta) {
    const rows = rowsFromTables(tablesFromHTML(html || ''));
    if (!rows.filter(r => r.type !== 'sec').length) return toast('Құжаттан тақырып кестесі табылмады — жоспарды қолмен толтырыңыз', 'fa-circle-info');
    const sid = H && meta.text ? H.subjFromText(meta.text) : '';
    edit({ kind: 'yp', title: (meta.title || 'Жоспар') + ' (порталдағы нұсқа)', year: meta.year || yearNow, sid, mid: modOf(sid), code: meta.code || '', groups: [], spec: '', course: '', hours: meta.hours || 0, teacher: me.fullname, approver: '', aim: '', start: '', days: [], rows });
    toast(rows.filter(r => r.type !== 'sec').length + ' сабақ құжаттан алынды — тексеріп, «Сақтау» басыңыз', 'fa-file-import');
  }

  window.YearlyPlans = { list: plans, sum, files: yfiles, importHTML };

  const q = new URLSearchParams(location.search); if (q.get('yp')) read(q.get('yp')); else if (q.get('new') === '1') edit(null);
})();
