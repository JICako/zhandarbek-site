/* Іс-шаралар: топтар бойынша өткізілген ашық сабақтар, іс-шаралар, конкурстар, хакатондар, олимпиадалар т.б.
   Деректер: portal_events_v1; суреттер мен құжаттар — Materials (m:'events', key: іс-шара uid). Суреттер сақтау алдында кішірейтіледі.
   Оқытушы: қосу, өзгерту, өшіру, сурет қосу/өшіру. Білім алушы: қарау (өз тобының іс-шаралары белгіленеді). */
(function () {
  const { $, $$, esc, toast, Auth, reveal } = Portal;
  const me = Auth.require(); if (!me) return;
  const S = window.PortalSync, M = window.Materials, K = 'portal_events_v1', isT = me.role === 'teacher';
  const TYPES = [['open', 'Ашық сабақ', 'fa-chalkboard-user', '#22d3ee'], ['event', 'Іс-шара', 'fa-champagne-glasses', '#a78bfa'], ['contest', 'Конкурс', 'fa-award', '#f59e0b'], ['hack', 'Хакатон', 'fa-laptop-code', '#34d399'], ['olymp', 'Олимпиада', 'fa-medal', '#f472b6'], ['seminar', 'Семинар / шеберлік сыныбы', 'fa-people-line', '#38bdf8'], ['week', 'Пән апталығы', 'fa-calendar-week', '#fb923c'], ['other', 'Басқа', 'fa-star', '#94a3b8']];
  const LEVELS = ['Топ ішілік', 'Колледжішілік', 'Қалалық', 'Облыстық', 'Республикалық', 'Халықаралық'];
  const T = Object.fromEntries(TYPES.map(t => [t[0], t]));
  const all = () => S.list(K).filter(r => r.kind === 'ev').sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.ts - a.ts);
  const photos = r => M ? M.list('events', r.uid).filter(f => f.kind === 'img') : [];
  const docs = r => M ? M.list('events', r.uid).filter(f => f.kind !== 'img') : [];
  const fmtD = d => d ? d.split('-').reverse().join('.') : '—';
  const groups = [...new Set((window.PORTAL_GROUPS_INFO || []).map(g => g.id))].sort((a, b) => a.localeCompare(b, 'kk'));
  const mods = (window.PORTAL_MODULES || []).map(m => ({ id: m.id, label: m.code + ' · ' + m.short }));
  const st = { type: '', group: isT ? '' : (me.group || ''), year: '', q: '', open: null };

  if (isT) $('#addEv').classList.remove('hidden');
  $('#fType').innerHTML = '<option value="">Барлық түрі</option>' + TYPES.map(t => `<option value="${t[0]}">${t[1]}</option>`).join('');
  $('#fGroup').innerHTML = '<option value="">Барлық топ</option>' + groups.map(g => `<option ${g === st.group ? 'selected' : ''}>${esc(g)}</option>`).join('');
  const fillYears = () => { const ys = [...new Set(all().map(r => (r.date || '').slice(0, 4)).filter(Boolean))].sort().reverse(); $('#fYear').innerHTML = '<option value="">Барлық жыл</option>' + ys.map(y => `<option ${y === st.year ? 'selected' : ''}>${y}</option>`).join(''); };

  /* ---------- Тізім ---------- */
  async function cover(r, el) { const p = photos(r)[0]; if (!p) return; const u = await M.url(p); if (u) el.style.backgroundImage = `url("${u}")`; }
  function list() {
    fillYears();
    const rows = all().filter(r => (!st.type || r.type === st.type) && (!st.group || (r.groups || []).includes(st.group)) && (!st.year || (r.date || '').startsWith(st.year)) && (!st.q || [r.title, r.desc, r.result, r.subjName, (r.groups || []).join(' ')].join(' ').toLowerCase().includes(st.q)));
    const yr = new Date().getFullYear() + '';
    $('#kpi').innerHTML = [[all().length, 'барлық іс-шара', 'fa-calendar-check'], [all().filter(r => (r.date || '').startsWith(yr)).length, yr + ' жылы', 'fa-calendar'], [all().filter(r => /Облыстық|Республикалық|Халықаралық/.test(r.level || '')).length, 'облыстық және жоғары', 'fa-trophy'], [all().reduce((n, r) => n + photos(r).length, 0), 'сурет', 'fa-images']]
      .map(([v, l, ic]) => `<div class="card stat" style="padding:16px"><b class="grad-text" style="font-size:1.7rem">${v}</b><span><i class="fa-solid ${ic}" style="margin-right:6px;color:var(--cyan)"></i>${l}</span></div>`).join('');
    $('#list').innerHTML = rows.map(r => { const t = T[r.type] || T.other, n = photos(r).length; return `<article class="card ev-card" data-ev="${esc(r.uid)}"><div class="ev-cover" data-cover="${esc(r.uid)}" style="--c:${t[3]}"><i class="fa-solid ${t[2]}"></i>${n ? `<span class="ev-n"><i class="fa-solid fa-images"></i> ${n}</span>` : ''}</div>
      <div class="ev-body"><div style="display:flex;gap:6px;flex-wrap:wrap"><span class="pill" style="background:${t[3]}22;color:${t[3]};border-color:${t[3]}55">${t[1]}</span>${r.level ? `<span class="pill b">${esc(r.level)}</span>` : ''}${r.result ? `<span class="pill y"><i class="fa-solid fa-trophy"></i> ${esc(r.result)}</span>` : ''}</div>
      <h3>${esc(r.title)}</h3><p class="ev-meta"><span><i class="fa-regular fa-calendar"></i> ${fmtD(r.date)}</span>${(r.groups || []).length ? `<span><i class="fa-solid fa-people-group"></i> ${esc(r.groups.join(', '))}</span>` : ''}${r.subjName ? `<span><i class="fa-solid fa-book"></i> ${esc(r.subjName)}</span>` : ''}</p>
      <p class="ev-desc">${esc((r.desc || '').slice(0, 140))}${(r.desc || '').length > 140 ? '…' : ''}</p></div></article>`; }).join('');
    $('#empty').classList.toggle('hidden', rows.length > 0);
    if (!rows.length) $('#empty').innerHTML = `<i class="fa-regular fa-calendar-xmark"></i><h3>${all().length ? 'Сүзгіге сай іс-шара жоқ' : 'Әзірге іс-шара қосылмаған'}</h3>${isT && !all().length ? '<p>«Іс-шара қосу» батырмасы арқылы алғашқы іс-шараны енгізіңіз.</p>' : ''}`;
    $$('[data-cover]').forEach(el => { const r = all().find(x => x.uid === el.dataset.cover); if (r) cover(r, el); });
    reveal();
  }
  $('#fType').onchange = e => { st.type = e.target.value; list(); };
  $('#fGroup').onchange = e => { st.group = e.target.value; list(); };
  $('#fYear').onchange = e => { st.year = e.target.value; list(); };
  $('#q').oninput = e => { st.q = e.target.value.trim().toLowerCase(); list(); };
  $('#list').addEventListener('click', e => { const c = e.target.closest('[data-ev]'); if (c) openView(c.dataset.ev); });

  /* ---------- Іс-шараны ашу: шағын ақпарат және галерея ---------- */
  async function openView(uid) {
    const r = all().find(x => x.uid === uid); if (!r) return; st.open = uid;
    const t = T[r.type] || T.other, ph = photos(r), dc = docs(r);
    $('#listView').classList.add('hidden'); $('#view').classList.remove('hidden'); scrollTo({ top: 0 });
    try { history.replaceState(null, '', '?id=' + encodeURIComponent(uid)); } catch (e) { }
    $('#view').innerHTML = `<div class="pl-bar"><button class="btn ghost sm" data-back><i class="fa-solid fa-arrow-left"></i> Тізімге</button>${isT ? `<div class="pl-bar-r"><label class="btn ghost sm" style="cursor:pointer"><i class="fa-solid fa-images"></i> Сурет қосу<input type="file" data-addph accept=".jpg,.jpeg,.png" multiple hidden></label><button class="btn ghost sm" data-edit><i class="fa-solid fa-pen"></i> Өзгерту</button><button class="btn ghost sm" data-del><i class="fa-solid fa-trash"></i> Өшіру</button></div>` : ''}</div>
      <div class="card ev-view"><div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap"><div class="ico" style="--c:${t[3]};margin:0"><i class="fa-solid ${t[2]}"></i></div><div style="flex:1;min-width:240px">
        <div style="display:flex;gap:6px;flex-wrap:wrap"><span class="pill" style="background:${t[3]}22;color:${t[3]};border-color:${t[3]}55">${t[1]}</span>${r.level ? `<span class="pill b">${esc(r.level)}</span>` : ''}${r.result ? `<span class="pill y"><i class="fa-solid fa-trophy"></i> ${esc(r.result)}</span>` : ''}</div>
        <h2 style="margin:10px 0 6px">${esc(r.title)}</h2>
        <div class="ev-info"><div><small>Өткізілген күні</small><b>${fmtD(r.date)}</b></div><div><small>Тобы</small><b>${esc((r.groups || []).join(', ') || '—')}</b></div><div><small>Пәні</small><b>${esc(r.subjName || '—')}</b></div><div><small>Деңгейі</small><b>${esc(r.level || '—')}</b></div>${r.place ? `<div><small>Өткізілген орны</small><b>${esc(r.place)}</b></div>` : ''}${r.people ? `<div><small>Қатысушылар</small><b>${esc(r.people)}</b></div>` : ''}${r.org ? `<div><small>Жауапты</small><b>${esc(r.org)}</b></div>` : ''}</div>
        ${r.desc ? `<p style="white-space:pre-line;margin:14px 0 0">${esc(r.desc)}</p>` : ''}${r.link ? `<p style="margin:10px 0 0"><a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-link"></i> ${esc(r.link.length > 70 ? r.link.slice(0, 68) + '…' : r.link)}</a></p>` : ''}</div></div></div>
      <h3 style="margin:22px 0 12px"><i class="fa-solid fa-images" style="color:var(--cyan)"></i> Суреттер галереясы (${ph.length})</h3>
      <div class="ev-gal">${ph.map((p, i) => `<figure data-ph="${esc(p.id)}"><img alt="${esc(p.title)}" data-i="${i}">${isT ? `<button class="ev-x" data-rmph="${esc(p.id)}" title="Суретті өшіру"><i class="fa-solid fa-xmark"></i></button>` : ''}</figure>`).join('') || `<p style="color:var(--muted)">Сурет жоқ.${isT ? ' «Сурет қосу» батырмасын басыңыз.' : ''}</p>`}</div>
      ${dc.length ? `<h3 style="margin:22px 0 12px"><i class="fa-solid fa-paperclip" style="color:var(--cyan)"></i> Құжаттар</h3>${dc.map(f => `<div class="ds-file" data-doc="${esc(f.id)}"><span class="ic" style="background:${(M.ICON[f.kind] || M.ICON.file)[1]}"><i class="fa-solid ${(M.ICON[f.kind] || M.ICON.file)[0]}"></i></span><span><b>${esc(f.title)}</b><small>${esc(f.name)}</small></span><span class="acts"><button class="btn ghost sm" data-dview><i class="fa-solid fa-eye"></i></button><button class="btn ghost sm" data-ddl><i class="fa-solid fa-download"></i></button>${isT ? '<button class="btn ghost sm" data-drm><i class="fa-solid fa-trash"></i></button>' : ''}</span></div>`).join('')}<div id="docView"></div>` : ''}`;
    for (const img of $$('#view .ev-gal img')) { const p = ph[+img.dataset.i]; const u = p && await M.url(p); if (u) img.src = u; else img.alt = 'Сурет бұл құрылғыда жоқ'; }
  }
  const back = () => { st.open = null; $('#view').classList.add('hidden'); $('#listView').classList.remove('hidden'); try { history.replaceState(null, '', location.pathname); } catch (e) { } list(); };
  /* Суретті кішірейту (ұзын жағы ≤ 1600 px) — жадты үнемдеу үшін */
  const shrink = f => new Promise(res => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); if (k >= 1 && f.size < 900 * 1024) { URL.revokeObjectURL(u); return res(f); } const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => { URL.revokeObjectURL(u); res(b ? new File([b], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f); }, 'image/jpeg', .85); }; im.onerror = () => { URL.revokeObjectURL(u); res(f); }; im.src = u; });
  async function addPhotos(uid, files) {
    let n = 0; for (const f of files) { if (!/\.(jpe?g|png)$/i.test(f.name)) { toast(f.name + ': тек jpg, png', 'fa-circle-exclamation'); continue; } try { await M.add('events', uid, await shrink(f), f.name.replace(/\.\w+$/, ''), { cat: 'photo' }); n++; } catch (er) { toast(f.name + ': ' + er.message, 'fa-circle-exclamation'); } }
    return n;
  }
  $('#view').addEventListener('click', async e => {
    if (e.target.closest('[data-back]')) return back();
    const r = all().find(x => x.uid === st.open); if (!r) return;
    if (e.target.closest('[data-edit]')) return openForm(r);
    if (e.target.closest('[data-del]') && confirm(`«${r.title}» іс-шарасын және оның барлық суреттерін өшіресіз бе?\nБұл әрекетті қайтару мүмкін емес.`)) { for (const f of M.list('events', r.uid)) await M.remove(f.id); S.remove(K, r.uid); toast('Іс-шара өшірілді', 'fa-trash'); return back(); }
    const rp = e.target.closest('[data-rmph]'); if (rp) { e.stopPropagation(); if (confirm('Бұл суретті өшіресіз бе?')) { await M.remove(rp.dataset.rmph); openView(r.uid); } return; }
    const img = e.target.closest('.ev-gal img'); if (img && img.src) return lightbox(+img.dataset.i);
    const d = e.target.closest('[data-doc]'); if (d) { const f = docs(r).find(x => x.id === d.dataset.doc); if (!f) return; if (e.target.closest('[data-dview]')) M.render(f, $('#docView')); if (e.target.closest('[data-ddl]')) M.download(f); if (e.target.closest('[data-drm]') && confirm('Құжатты өшіресіз бе?')) { await M.remove(f.id); openView(r.uid); } }
  });
  $('#view').addEventListener('change', async e => { if (!e.target.matches('[data-addph]')) return; const n = await addPhotos(st.open, [...e.target.files]); e.target.value = ''; if (n) { toast(n + ' сурет қосылды', 'fa-images'); openView(st.open); } });
  /* Суретті үлкейтіп көру */
  function lightbox(i) {
    const imgs = $$('#view .ev-gal img').filter(x => x.src); if (!imgs.length) return; let k = Math.max(0, Math.min(i, imgs.length - 1));
    const ov = document.createElement('div'); ov.className = 'ev-lb'; ov.innerHTML = `<button class="ev-lb-x" aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button><button class="ev-lb-p" aria-label="Алдыңғы"><i class="fa-solid fa-chevron-left"></i></button><img alt=""><button class="ev-lb-n" aria-label="Келесі"><i class="fa-solid fa-chevron-right"></i></button><span class="ev-lb-c"></span>`;
    document.body.appendChild(ov); const show = () => { ov.querySelector('img').src = imgs[k].src; ov.querySelector('.ev-lb-c').textContent = (k + 1) + ' / ' + imgs.length; }; show();
    const key = e => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') { k = (k + 1) % imgs.length; show(); } if (e.key === 'ArrowLeft') { k = (k - 1 + imgs.length) % imgs.length; show(); } };
    const close = () => { ov.remove(); removeEventListener('keydown', key); }; addEventListener('keydown', key);
    ov.addEventListener('click', e => { if (e.target.closest('.ev-lb-n')) { k = (k + 1) % imgs.length; show(); } else if (e.target.closest('.ev-lb-p')) { k = (k - 1 + imgs.length) % imgs.length; show(); } else if (e.target === ov || e.target.closest('.ev-lb-x')) close(); });
  }

  /* ---------- Қосу / өзгерту ---------- */
  function openForm(r) {
    let grp = new Set((r && r.groups) || []);
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    ov.innerHTML = `<form class="modal" style="width:min(680px,100%)" novalidate><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0"><i class="fa-solid fa-calendar-plus" style="color:var(--cyan)"></i> ${r ? 'Іс-шараны өзгерту' : 'Жаңа іс-шара'}</h3><button type="button" class="icon-btn" data-x aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button></div>
      <label class="lbl" for="eT">Іс-шара атауы *</label><input class="field" id="eT" maxlength="200" placeholder="Мысалы: «Цифрлық сауаттылық» ашық сабағы">
      <div class="form-grid"><div><label class="lbl" for="eType">Түрі</label><select class="field" id="eType">${TYPES.map(t => `<option value="${t[0]}">${t[1]}</option>`).join('')}</select></div><div><label class="lbl" for="eDate">Өткізілген күні *</label><input class="field" id="eDate" type="date"></div></div>
      <div class="form-grid"><div><label class="lbl" for="eSubj">Пәні</label><select class="field" id="eSubj"><option value="">—</option>${mods.map(m => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join('')}</select></div><div><label class="lbl" for="eLevel">Деңгейі</label><select class="field" id="eLevel">${LEVELS.map(l => `<option>${l}</option>`).join('')}</select></div></div>
      <label class="lbl">Топ(тар)</label><div class="chips" id="eGroups" style="margin:0;max-height:120px;overflow:auto"></div>
      <div class="form-grid"><div><label class="lbl" for="eRes">Нәтижесі (жүлде, орын)</label><input class="field" id="eRes" maxlength="80" placeholder="Мысалы: I орын, Гран-при, сертификат"></div><div><label class="lbl" for="ePlace">Өткізілген орны</label><input class="field" id="ePlace" maxlength="100" placeholder="Мысалы: 215 кабинет, акт залы"></div></div>
      <div class="form-grid"><div><label class="lbl" for="ePeople">Қатысушылар</label><input class="field" id="ePeople" maxlength="120" placeholder="Мысалы: 25 білім алушы"></div><div><label class="lbl" for="eOrg">Жауапты</label><input class="field" id="eOrg" maxlength="120"></div></div>
      <label class="lbl" for="eDesc">Шағын ақпарат</label><textarea class="field" id="eDesc" rows="4" maxlength="2000" placeholder="Іс-шараның мақсаты, барысы, нәтижесі"></textarea>
      <label class="lbl" for="eLink">Сілтеме (жаңалық, бейне — міндетті емес)</label><input class="field" id="eLink" type="url" placeholder="https://…">
      <div class="form-grid"><div><label class="lbl" for="ePh">Суреттер (jpg, png)</label><input class="field" id="ePh" type="file" accept=".jpg,.jpeg,.png" multiple></div><div><label class="lbl" for="eDoc">Құжаттар (сертификат, бұйрық — pdf, docx)</label><input class="field" id="eDoc" type="file" accept=".pdf,.doc,.docx,.pptx,.xlsx" multiple></div></div>
      <div class="msg err" id="eMsg"></div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> Сақтау</button></div></form>`;
    document.body.appendChild(ov); const q = s => ov.querySelector(s);
    const paintG = () => { q('#eGroups').innerHTML = groups.map(g => `<button type="button" class="chip ${grp.has(g) ? 'on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join(''); }; paintG();
    if (r) { q('#eT').value = r.title; q('#eType').value = r.type; q('#eDate').value = r.date || ''; q('#eSubj').value = r.mid || ''; q('#eLevel').value = r.level || LEVELS[1]; q('#eRes').value = r.result || ''; q('#ePlace').value = r.place || ''; q('#ePeople').value = r.people || ''; q('#eOrg').value = r.org || ''; q('#eDesc').value = r.desc || ''; q('#eLink').value = r.link || ''; }
    else { q('#eDate').value = new Date().toISOString().slice(0, 10); q('#eLevel').value = LEVELS[1]; q('#eOrg').value = me.fullname; }
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) return ov.remove(); const g = e.target.closest('[data-g]'); if (g) { grp.has(g.dataset.g) ? grp.delete(g.dataset.g) : grp.add(g.dataset.g); paintG(); } });
    ov.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const bad = t => { q('#eMsg').textContent = t; };
      const title = q('#eT').value.trim(), link = q('#eLink').value.trim(); if (title.length < 3) return bad('Іс-шара атауын жазыңыз.'); if (!q('#eDate').value) return bad('Өткізілген күнін таңдаңыз.'); if (link && !/^https?:\/\//.test(link)) return bad('Сілтеме https:// деп басталуы керек.');
      const m = mods.find(x => x.id === q('#eSubj').value);
      const rec = Object.assign(r || { uid: 'ev_' + Date.now().toString(36), kind: 'ev', by: me.fullname }, { title, type: q('#eType').value, date: q('#eDate').value, mid: q('#eSubj').value, subjName: m ? m.label : '', level: q('#eLevel').value, groups: [...grp], result: q('#eRes').value.trim(), place: q('#ePlace').value.trim(), people: q('#ePeople').value.trim(), org: q('#eOrg').value.trim(), desc: q('#eDesc').value.trim(), link });
      const btn = ov.querySelector('[type=submit]'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Сақталуда…';
      S.upsert(K, rec);
      const n = await addPhotos(rec.uid, [...q('#ePh').files]);
      for (const f of q('#eDoc').files) { try { await M.add('events', rec.uid, f, '', { cat: 'doc' }); } catch (er) { toast(f.name + ': ' + er.message, 'fa-circle-exclamation'); } }
      ov.remove(); toast((r ? 'Іс-шара жаңартылды' : 'Іс-шара қосылды') + (n ? ` · ${n} сурет` : ''), 'fa-check'); openView(rec.uid);
    });
  }
  if (isT) $('#addEv').onclick = () => openForm(null);
  list();
  const q0 = new URLSearchParams(location.search).get('id'); if (q0) openView(q0);
  addEventListener('portal-sync', e => { if (!e.detail || [K, 'portal_files_v1'].includes(e.detail.key)) { if (st.open) openView(st.open); else list(); } });
})();
