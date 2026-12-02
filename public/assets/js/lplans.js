/* Сабақ жоспарлары: оқытушы порталда жаңа жоспар құрады (форма) немесе файл (docx/pdf) жүктейді; өзгерту, өшіру, Word-қа жүктеу.
   Деректер: portal_lplans_v1, тіркелген файл — Materials (m:'lplans'). zhosparlar.js осы модульді қолданады. */
(function () {
  'use strict';
  const K = 'portal_lplans_v1', S = () => window.PortalSync, M = () => window.Materials;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const me = () => (window.Portal && Portal.Auth.user()) || null;
  const isT = () => !!me() && me().role === 'teacher';
  const KINDS = ['Жаңа білім беру сабағы', 'Аралас сабақ', 'Практикалық сабақ', 'Зертханалық жұмыс', 'Білімді бекіту сабағы', 'Бақылау сабағы', 'Ашық сабақ'];
  const STAGES = [['Ұйымдастыру кезеңі', '5 мин', 'Сәлемдесу, түгендеу, сабақтың мақсатымен таныстыру', 'Сабаққа дайындалады'], ['Үй тапсырмасын тексеру', '10 мин', 'Сұрақ-жауап, қысқа тест', 'Жауап береді, бірін-бірі бағалайды'], ['Жаңа сабақ', '30 мин', 'Түсіндіру, презентация, мысалдар', 'Тыңдайды, конспект жазады, сұрақ қояды'], ['Практикалық жұмыс / бекіту', '30 мин', 'Тапсырма береді, кеңес береді', 'Тапсырманы орындайды'], ['Бағалау және рефлексия', '10 мин', 'Бағалау, кері байланыс', 'Рефлексия жасайды'], ['Үй тапсырмасы', '5 мин', 'Үй тапсырмасын түсіндіреді', 'Жазып алады']];
  const recs = () => (S() ? S().list(K) : []).filter(r => r.kind === 'lp').sort((a, b) => (b.upd || b.ts) - (a.upd || a.ts));
  const fileOf = r => r.fileId && M() ? M().list('lplans', r.uid).find(f => f.id === r.fileId) : null;
  const list = () => recs().map(r => ({ id: r.uid, custom: true, rec: r, title: r.topic || 'Сабақ жоспары', subj: r.subj || '—', subject: r.subj, group: r.group || '', date: r.date ? r.date.split('-').reverse().join('.') : '', teacher: r.teacher || '', kind: r.lkind || '', aim: r.aim || '', preview: (r.aim || '') + ' ' + (r.result || ''), docx: '#', file: (r.topic || 'sabaq-josparu').slice(0, 60) + '.doc' }));

  function html(p) {
    const r = p.rec, f = fileOf(r), row = (k, v) => v ? `<tr><th style="width:30%">${k}</th><td style="white-space:pre-line">${esc(v)}</td></tr>` : '';
    const form = r.mode !== 'file' ? `<p style="text-align:center;margin:0"><b>Ақтөбе жоғары гуманитарлық колледжі</b></p><h2 style="text-align:center">Сабақ жоспары</h2>
      <table><tbody>${row('Пән / модуль', r.subj)}${row('Топ', r.group)}${row('Күні', r.date ? r.date.split('-').reverse().join('.') : '')}${row('Оқытушы', r.teacher)}${row('Сабақтың түрі', r.lkind)}${row('Сабақтың тақырыбы', r.topic)}${row('Сабақтың мақсаты', r.aim)}${row('Күтілетін нәтиже', r.result)}${row('Әдіс-тәсілдер', r.methods)}${row('Ресурстар, көрнекілік', r.res)}</tbody></table>
      ${(r.stages || []).length ? `<h3>Сабақтың барысы</h3><table><thead><tr><th>Кезең</th><th>Уақыты</th><th>Оқытушы әрекеті</th><th>Білім алушы әрекеті</th><th>Ресурстар</th></tr></thead><tbody>${r.stages.map(s => `<tr><td><b>${esc(s[0])}</b></td><td>${esc(s[1])}</td><td style="white-space:pre-line">${esc(s[2])}</td><td style="white-space:pre-line">${esc(s[3])}</td><td>${esc(s[4] || '')}</td></tr>`).join('')}</tbody></table>` : ''}
      <table style="margin-top:14px"><tbody>${row('Бағалау', r.assess)}${row('Рефлексия', r.refl)}${row('Үй тапсырмасы', r.home)}</tbody></table>` : '';
    return form + (f ? `<h3><i class="fa-solid fa-paperclip"></i> Тіркелген файл: ${esc(f.name)}</h3><div id="lpFile"><p style="color:var(--muted)">Жүктелуде…</p></div>` : '');
  }
  function decorate(p) {
    const f = fileOf(p.rec), box = document.getElementById('lpFile'); if (f && box) M().render(f, box);
    const dl = document.getElementById('dl'); if (dl) { dl.setAttribute('href', '#'); dl.innerHTML = '<i class="fa-solid fa-file-word"></i> ' + (f && p.rec.mode === 'file' ? 'Файлды жүктеу' : 'Word жүктеу'); dl.onclick = e => { e.preventDefault(); download(p); }; }
    const links = document.getElementById('docLinks'); if (links && isT()) links.insertAdjacentHTML('afterbegin', `<button class="btn sm" data-lpedit="${esc(p.id)}"><i class="fa-solid fa-pen"></i> Өзгерту</button><button class="btn ghost sm" data-lpdel="${esc(p.id)}"><i class="fa-solid fa-trash"></i> Өшіру</button>`);
  }
  async function download(p) {
    const f = fileOf(p.rec);
    if (f && p.rec.mode === 'file') { if (!(await M().download(f))) Portal.toast('Файл бұл құрылғыда жоқ', 'fa-circle-exclamation'); return; }
    const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{font-family:'Times New Roman';font-size:12pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:4px 6px;vertical-align:top;text-align:left}</style></head><body>${html(Object.assign({}, p, { rec: Object.assign({}, p.rec, { fileId: '' }) }))}</body></html>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿', doc], { type: 'application/msword' })); a.download = p.file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  async function remove(id) {
    const r = recs().find(x => x.uid === id); if (!r || !confirm('«' + (r.topic || 'Сабақ жоспары') + '» жоспарын өшіресіз бе? Бұл әрекетті қайтару мүмкін емес.')) return false;
    const f = fileOf(r); if (f) await M().remove(f.id); S().remove(K, id); return true;
  }
  /* ---------- Форма ---------- */
  function openForm(id) {
    const r = id ? recs().find(x => x.uid === id) : null, u = me() || {};
    const mods = (window.PORTAL_MODULES || []).map(m => window.getModule(m.id)).filter(Boolean), groups = (window.PORTAL_GROUPS_INFO || []).map(g => g.id);
    const stages = r && r.stages && r.stages.length ? r.stages : STAGES.map(s => s.concat(['']));
    const stRow = s => `<tr><td><input class="field" value="${esc(s[0])}"></td><td><input class="field" value="${esc(s[1])}" style="width:80px"></td><td><textarea class="field" rows="2">${esc(s[2])}</textarea></td><td><textarea class="field" rows="2">${esc(s[3])}</textarea></td><td><input class="field" value="${esc(s[4] || '')}"></td><td><button type="button" class="tp-b dn" data-strm title="Жою"><i class="fa-solid fa-xmark"></i></button></td></tr>`;
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    ov.innerHTML = `<form class="modal" style="width:min(900px,100%)" novalidate><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0"><i class="fa-solid fa-clipboard-list" style="color:var(--cyan)"></i> ${r ? 'Сабақ жоспарын өзгерту' : 'Жаңа сабақ жоспары'}</h3><button type="button" class="icon-btn" data-x aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="chips" id="lpMode" style="margin:12px 0 0"><button type="button" class="chip" data-mode="form"><i class="fa-solid fa-pen-to-square"></i> Порталда толтыру</button><button type="button" class="chip" data-mode="file"><i class="fa-solid fa-file-arrow-up"></i> Дайын файлды жүктеу (docx, pdf)</button></div>
      <div class="form-grid"><div><label class="lbl" for="lpSubj">Пән / модуль</label><select class="field" id="lpSubj"><option value="">— таңдаңыз —</option>${mods.map(m => `<option value="${esc(m.id)}">${esc(m.code + ' · ' + m.short)}</option>`).join('')}</select></div><div><label class="lbl" for="lpGroup">Топ</label><select class="field" id="lpGroup"><option value="">—</option>${groups.map(g => `<option>${esc(g)}</option>`).join('')}</select></div></div>
      <div class="form-grid"><div><label class="lbl" for="lpDate">Күні</label><input class="field" id="lpDate" type="date"></div><div><label class="lbl" for="lpKind">Сабақтың түрі</label><select class="field" id="lpKind">${KINDS.map(k => `<option>${k}</option>`).join('')}</select></div></div>
      <label class="lbl" for="lpTopic">Сабақтың тақырыбы * <small style="color:var(--faint)">(Теориядағы тақырыптар ұсынылады)</small></label><input class="field" id="lpTopic" list="lpTopics" maxlength="250"><datalist id="lpTopics"></datalist>
      <label class="lbl" for="lpTeacher">Оқытушы</label><input class="field" id="lpTeacher" maxlength="120">
      <div id="lpFormPart">
        <label class="lbl" for="lpAim">Сабақтың мақсаты</label><textarea class="field" id="lpAim" rows="3"></textarea>
        <label class="lbl" for="lpRes">Күтілетін нәтиже</label><textarea class="field" id="lpResult" rows="3"></textarea>
        <div class="form-grid"><div><label class="lbl" for="lpMeth">Әдіс-тәсілдер</label><input class="field" id="lpMeth" placeholder="Миға шабуыл, топтық жұмыс, ойын…"></div><div><label class="lbl" for="lpResrc">Ресурстар, көрнекілік</label><input class="field" id="lpResrc" placeholder="Компьютер, проектор, портал…"></div></div>
        <label class="lbl">Сабақтың барысы</label><div class="table-wrap"><table class="tbl lp-st"><thead><tr><th>Кезең</th><th>Уақыты</th><th>Оқытушы әрекеті</th><th>Білім алушы әрекеті</th><th>Ресурстар</th><th></th></tr></thead><tbody id="lpStages">${stages.map(stRow).join('')}</tbody></table></div>
        <button type="button" class="btn ghost sm" id="lpAddSt" style="margin-top:8px"><i class="fa-solid fa-plus"></i> Кезең қосу</button>
        <div class="form-grid"><div><label class="lbl" for="lpAssess">Бағалау</label><textarea class="field" id="lpAssess" rows="2"></textarea></div><div><label class="lbl" for="lpRefl">Рефлексия</label><textarea class="field" id="lpRefl" rows="2"></textarea></div></div>
        <label class="lbl" for="lpHome">Үй тапсырмасы</label><input class="field" id="lpHome">
      </div>
      <label class="lbl" for="lpFile" id="lpFileLbl">Тіркелетін файл (міндетті емес: docx, pdf)</label><input class="field" id="lpFile" type="file" accept=".doc,.docx,.pdf">${r && fileOf(r) ? `<small style="color:var(--muted)">Қазіргі файл: ${esc(fileOf(r).name)} (жаңасын таңдасаңыз — ауыстырылады)</small>` : ''}
      <div class="msg err" id="lpMsg"></div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> Сақтау</button></div></form>`;
    document.body.appendChild(ov);
    const $ = s => ov.querySelector(s); let mode = (r && r.mode) || 'form';
    const paintMode = () => { ov.querySelectorAll('#lpMode .chip').forEach(c => c.classList.toggle('on', c.dataset.mode === mode)); $('#lpFormPart').classList.toggle('hidden', mode === 'file'); $('#lpFileLbl').textContent = mode === 'file' ? 'Сабақ жоспарының файлы * (docx, pdf)' : 'Тіркелетін файл (міндетті емес: docx, pdf)'; };
    const fillTopics = () => { const m = mods.find(x => x.id === $('#lpSubj').value); $('#lpTopics').innerHTML = m ? window.visibleTopics(m).map(x => `<option value="${esc(x.t.title)}">`).join('') : ''; };
    if (r) { $('#lpSubj').value = r.mid || ''; $('#lpGroup').value = r.group || ''; $('#lpDate').value = r.date || ''; $('#lpKind').value = r.lkind || KINDS[1]; $('#lpTopic').value = r.topic || ''; $('#lpTeacher').value = r.teacher || ''; $('#lpAim').value = r.aim || ''; $('#lpResult').value = r.result || ''; $('#lpMeth').value = r.methods || ''; $('#lpResrc').value = r.res || ''; $('#lpAssess').value = r.assess || ''; $('#lpRefl').value = r.refl || ''; $('#lpHome').value = r.home || ''; }
    else { $('#lpTeacher').value = u.fullname || ''; $('#lpDate').value = new Date().toISOString().slice(0, 10); $('#lpKind').value = KINDS[1]; }
    fillTopics(); paintMode();
    $('#lpSubj').onchange = fillTopics;
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('[data-x]')) return ov.remove();
      const md = e.target.closest('[data-mode]'); if (md) { mode = md.dataset.mode; paintMode(); }
      if (e.target.closest('#lpAddSt')) $('#lpStages').insertAdjacentHTML('beforeend', stRow(['', '', '', '', '']));
      const rm = e.target.closest('[data-strm]'); if (rm) rm.closest('tr').remove();
    });
    ov.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const bad = t => { $('#lpMsg').textContent = t; };
      const topic = $('#lpTopic').value.trim(), file = $('#lpFile').files[0];
      if (topic.length < 3) return bad('Сабақтың тақырыбын жазыңыз.');
      if (mode === 'file' && !file && !(r && fileOf(r))) return bad('Сабақ жоспарының файлын таңдаңыз.');
      if (file && !/\.(docx?|pdf)$/i.test(file.name)) return bad('Тек docx немесе pdf файл.');
      const m = mods.find(x => x.id === $('#lpSubj').value);
      const rec = Object.assign(r || { uid: 'lp_' + Date.now().toString(36), kind: 'lp' }, { mode, mid: $('#lpSubj').value, subj: m ? m.code + ' · ' + m.short : '', group: $('#lpGroup').value, date: $('#lpDate').value, lkind: $('#lpKind').value, topic, teacher: $('#lpTeacher').value.trim(),
        aim: $('#lpAim').value.trim(), result: $('#lpResult').value.trim(), methods: $('#lpMeth').value.trim(), res: $('#lpResrc').value.trim(), assess: $('#lpAssess').value.trim(), refl: $('#lpRefl').value.trim(), home: $('#lpHome').value.trim(),
        stages: [...ov.querySelectorAll('#lpStages tr')].map(tr => [...tr.querySelectorAll('input,textarea')].map(x => x.value.trim())).filter(s => s.some(Boolean)) });
      if (file) { try { const old = fileOf(rec); const f = await M().add('lplans', rec.uid, file, topic, { cat: 'plan' }); rec.fileId = f.id; if (old) await M().remove(old.id); } catch (er) { return bad(er.message); } }
      S().upsert(K, rec); ov.remove(); Portal.toast(r ? 'Сабақ жоспары жаңартылды' : 'Жаңа сабақ жоспары қосылды', 'fa-clipboard-check');
      setTimeout(() => { location.href = 'zhosparlar.html?id=' + encodeURIComponent(rec.uid); }, 400);
    });
  }
  /* Карточкалар мен оқу бетіндегі батырмалар */
  document.addEventListener('click', async e => {
    const ed = e.target.closest('[data-lpedit]'), dl = e.target.closest('[data-lpdel]'), dw = e.target.closest('[data-lpdl]');
    if (ed) { e.preventDefault(); openForm(ed.dataset.lpedit); }
    if (dl) { e.preventDefault(); if (await remove(dl.dataset.lpdel)) { Portal.toast('Сабақ жоспары өшірілді', 'fa-trash'); setTimeout(() => location.href = 'zhosparlar.html', 400); } }
    if (dw) { e.preventDefault(); const p = list().find(x => x.id === dw.dataset.lpdl); if (p) download(p); }
  });
  window.LessonPlans = { list, html, decorate, download, openForm, isT };
})();
