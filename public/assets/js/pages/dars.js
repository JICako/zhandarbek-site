/* Дәріс беті (dars.html?m=&s=&t=&tab=lec|prac|files): дәріс, практика, материалдар.
   Оқытушы қосқан мәтіндік материалдар (portal_theory_v1, kind 'mat') және файлдар (portal_files_v1, cat: lec/prac/mat) осында көрсетіледі. */
(function () {
  const { $, $$, esc, store, toast, Auth, reveal } = Portal;
  const me = Auth.require(); if (!me) return;
  const isT = me.role === 'teacher';
  const q = new URLSearchParams(location.search), id = q.get('m'), si = +(q.get('s') || 0), ti = +(q.get('t') || 0);
  let tab = q.get('tab') === 'prac' ? 'prac' : q.get('tab') === 'files' ? 'files' : 'lec';
  const m = window.getModule(id), TE = window.TheoryEdits;
  const bad = msg => { $('#head').innerHTML = `<h1>${esc(msg)}</h1>`; $('#body').innerHTML = '<div class="empty"><i class="fa-solid fa-triangle-exclamation"></i><a class="btn" href="teoria.html">Теорияға оралу</a></div>'; };
  if (!m) return bad('Модуль табылмады');
  if (!window.groupAllowed(m.groups)) return bad('Бұл пән сіздің тобыңызға арналмаған');
  const sec = m.sections[si], topic = sec && sec.topics[ti]; if (!topic || (topic.hidden && !isT)) return bad('Тақырып табылмады');
  const key = si + '-' + ti, LEC = (window.LECTURES || {})[id] || { sec: {}, t: {} };
  const SD = (LEC.sec || {})[si] || {}, TD = (LEC.t || {})[key] || {};
  const D = topic.custom ? {} : Object.assign({}, SD, TD);
  /* Тақырыптың өз дәрісі болса, бөлімнің қысқаша мазмұны «Бөлім туралы» ретінде көрсетіледі */
  if (!topic.custom && TD.sum && SD.sum && !TD.intro && TD.sum !== SD.sum) D.intro = D.intro || SD.sum;
  const PK = 'portal_dars_v1', prog = () => store.get(PK, {}), mk = i => `${id}:${key}:${i}`;
  document.title = topic.title.slice(0, 60) + ' — Дәріс';

  /* ---------- Баспалдақ: бет тақырыбы, шарлау ---------- */
  const flat = window.visibleTopics(m);
  const pos = flat.findIndex(x => x.i === si && x.j === ti), prev = pos > 0 ? flat[pos - 1] : null, next = pos >= 0 ? flat[pos + 1] : null;
  $('#crumbs').innerHTML = `<a href="index.html">Басты бет</a><i class="fa-solid fa-chevron-right"></i><a href="teoria.html">Теория</a><i class="fa-solid fa-chevron-right"></i><a href="module.html?m=${encodeURIComponent(id)}">${esc(m.short)}</a><i class="fa-solid fa-chevron-right"></i><span>${esc(sec.title || 'Тақырып')}</span>`;
  const done = () => ModuleProgress.isDone(id, key);
  $('#head').innerHTML = `<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div class="ico" style="--c:${m.color};margin:0"><i class="fa-solid ${m.icon}"></i></div><div style="flex:1;min-width:240px"><span class="pill b">${esc(m.code)}</span> <span class="pill">${esc(sec.title || '')}</span>${topic.hidden ? ' <span class="pill r">өшірілген тақырып</span>' : ''}<h1 style="font-size:clamp(1.4rem,3vw,2.2rem);margin:10px 0 0">${esc(topic.title)}</h1></div><button class="btn ${done() ? '' : 'ghost'}" id="doneBtn"><i class="fa-solid fa-check"></i> <span>${done() ? 'Оқылды' : 'Оқылды деп белгілеу'}</span></button></div>`;
  $('#doneBtn').onclick = () => { const on = ModuleProgress.toggle(id, key); $('#doneBtn').classList.toggle('ghost', !on); $('#doneBtn span').textContent = on ? 'Оқылды' : 'Оқылды деп белгілеу'; if (on) toast('Тақырып оқылды деп белгіленді'); toc(); };

  const copy = async t => { try { await navigator.clipboard.writeText(t); toast('Көшірілді', 'fa-copy'); } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); toast('Көшірілді', 'fa-copy'); } catch (x) { } a.remove(); } };
  const linkHTML = l => { const u = l[1], ext = /^https?:/.test(u); return `<a class="ds-link" href="${esc(u)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}><i class="fa-solid ${ext ? 'fa-arrow-up-right-from-square' : 'fa-link'}"></i><span>${esc(l[0])}</span></a>`; };
  const docs = () => (D.docs || []).map(s => (window.LECTURE_DOCS_LIST || []).find(x => x.id === s)).filter(Boolean);
  const loadDoc = slug => new Promise(res => { if ((window.LECTURE_DOCS || {})[slug]) return res(window.LECTURE_DOCS[slug]); const s = document.createElement('script'); s.src = `assets/lectures/data/${slug}.js`; s.onload = () => res((window.LECTURE_DOCS || {})[slug] || ''); s.onerror = () => res(''); document.body.appendChild(s); });
  const imgs = () => (D.img || []).map(f => `<a href="assets/lectures/img/${esc(f)}" target="_blank" rel="noopener"><img class="ds-img" src="assets/lectures/img/${esc(f)}" alt="Инфографика" loading="lazy"></a>`).join('');
  const fmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(b / 1024)) + ' КБ';
  const docBlock = d => `<div class="card ds-card" data-doc="${d.id}"><h3><i class="fa-solid fa-file-word" style="color:#2563eb"></i> ${esc(d.file.replace(/\.docx$/, ''))} <a class="btn ghost sm" style="margin-left:auto" href="${esc(d.docx)}" download="${esc(d.file)}"><i class="fa-solid fa-download"></i> docx</a></h3><div class="pl-doc" data-doc-body><p style="color:var(--muted)">Жүктелуде…</p></div></div>`;
  const loadDocs = () => $$('[data-doc]').forEach(async el => { const html = await loadDoc(el.dataset.doc); el.querySelector('[data-doc-body]').innerHTML = html || '<p>Мазмұн жүктелмеді. docx жүктеп алыңыз.</p>'; if (window.I18N) I18N.set(I18N.lang); });

  /* ---------- Оқытушы қосқан материалдар (мәтін, сілтеме, файл) ---------- */
  /* Мәтін: бос жол — жаңа абзац, «- » не «• » — тізім */
  function txtHTML(t) {
    let html = '', para = [], ul = null;
    const flushP = () => { if (para.length) { html += '<p>' + para.map(esc).join('<br>') + '</p>'; para = []; } };
    const flushU = () => { if (ul) { html += '<ul>' + ul.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>'; ul = null; } };
    String(t || '').split(/\r?\n/).forEach(line => {
      const l = line.trim();
      if (/^[-•*]\s+/.test(l)) { flushP(); (ul = ul || []).push(l.replace(/^[-•*]\s+/, '')); }
      else if (!l) { flushP(); flushU(); }
      else { flushU(); para.push(l); }
    });
    flushP(); flushU(); return html;
  }
  const CATN = { lec: ['Дәріс материалы', 'fa-book-open', 'var(--cyan)'], prac: ['Практикалық тапсырма', 'fa-laptop-code', 'var(--violet)'], mat: ['Сабақ материалы', 'fa-paperclip', 'var(--green)'] };
  const fileRow = f => { const ic = Materials.ICON[f.kind] || Materials.ICON.file; return `<div class="ds-file" data-f="${f.id}"><span class="ic" style="background:${ic[1]}"><i class="fa-solid ${ic[0]}"></i></span><span><b>${esc(f.title)}</b><small>${esc(f.name)} · ${fmtSize(f.size)}${f.by ? ' · ' + esc(f.by) : ''}</small></span><span class="acts"><button class="btn ghost sm" data-view><i class="fa-solid fa-eye"></i> Көру</button><button class="btn ghost sm" data-dl title="Жүктеп алу"><i class="fa-solid fa-download"></i></button>${isT ? '<button class="btn ghost sm" data-rm title="Жою"><i class="fa-solid fa-trash"></i></button>' : ''}</span></div>`; };
  const hasCustom = cat => TE.mats(id, key, cat).length + Materials.byCat(id, key, cat).length > 0;
  function customBlock(cat) {
    const mats = TE.mats(id, key, cat), fl = Materials.byCat(id, key, cat), imgsF = fl.filter(x => x.kind === 'img'), other = fl.filter(x => x.kind !== 'img'), c = CATN[cat];
    if (!mats.length && !fl.length) return isT ? `<div class="card ds-card" style="border-style:dashed"><h3><i class="fa-solid ${c[1]}" style="color:${c[2]}"></i> ${c[0]}</h3><p style="margin:0 0 12px;color:var(--muted)">Бұл тақырыпқа әзірге ${c[0].toLowerCase()} қосылмаған (мәтін, сілтеме немесе docx, pdf, pptx, xlsx, jpg, png файлы).</p><button class="btn sm" data-addmat="${cat}"><i class="fa-solid fa-plus"></i> ${c[0]} қосу</button></div>` : '';
    return `<div class="card ds-card"><h3><i class="fa-solid ${c[1]}" style="color:${c[2]}"></i> ${c[0]}${isT ? `<button class="btn ghost sm" style="margin-left:auto" data-addmat="${cat}"><i class="fa-solid fa-plus"></i> Қосу</button>` : ''}</h3>
      ${mats.map(r => `<div class="ds-mat"><h4>${esc(r.title || c[0])}</h4>${r.text ? `<div class="tx">${txtHTML(r.text)}</div>` : ''}${r.url ? `<a class="ds-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i><span>${esc(r.url.length > 70 ? r.url.slice(0, 68) + '…' : r.url)}</span></a>` : ''}<div class="meta"><span><i class="fa-regular fa-clock"></i> ${new Date(r.ts).toLocaleDateString('kk-KZ')}</span>${r.by ? '<span>' + esc(r.by) + '</span>' : ''}${isT ? `<button class="tp-b" data-edmat="${r.uid}"><i class="fa-solid fa-pen"></i> Өзгерту</button><button class="tp-b dn" data-rmmat="${r.uid}"><i class="fa-solid fa-trash"></i> Жою</button>` : ''}</div></div>`).join('')}
      ${imgsF.length ? `<div class="ds-thumbs">${imgsF.map(x => `<img data-img="${x.id}" alt="${esc(x.title)}" title="${esc(x.title)}">`).join('')}</div>` : ''}
      ${other.map(fileRow).join('')}<div data-fview style="margin-top:12px"></div></div>`;
  }
  async function wireCustom() {
    for (const im of $$('[data-img]')) { const rec = Materials.list(id, key).find(x => x.id === im.dataset.img); if (!rec) continue; const u = await Materials.url(rec); if (u) im.src = u; else im.alt = rec.title + ' (бұл құрылғыда жоқ)'; }
  }

  /* ---------- Қойындылар ---------- */
  function lec() {
    const blocks = [];
    const own = hasCustom('lec'); if (own) blocks.push(customBlock('lec'));
    if (D.intro) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-book-open" style="color:var(--cyan)"></i> Бөлім туралы</h3><p class="ds-sum" style="margin:0">${esc(D.intro)}</p></div>`);
    if (D.sum) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-graduation-cap" style="color:var(--violet)"></i> Қысқаша мазмұны</h3><p class="ds-sum" style="margin:0">${esc(D.sum)}</p></div>`);
    if (D.pts && D.pts.length) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-list-check" style="color:var(--green)"></i> Негізгі ұғымдар</h3><ul class="ds-pts">${D.pts.map(p => `<li><span>${esc(p)}</span></li>`).join('')}</ul></div>`);
    if (D.code) { const c = D.code, run = c.lang === 'html'; blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-code" style="color:var(--orange)"></i> Мысал</h3><div class="ds-code"><div class="bar"><span>${esc(c.lang.toUpperCase())}</span><span><button data-copy>Көшіру</button>${run ? '<button data-run>▶ Іске қосу</button>' : (c.lang === 'cpp' ? '<a href="https://www.onlinegdb.com/online_c++_compiler" target="_blank" rel="noopener" data-gdb>OnlineGDB ↗</a>' : '')}</span></div><pre>${esc(c.src)}</pre></div><div id="runBox"></div></div>`); }
    if (D.img && D.img.length) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-image" style="color:var(--pink)"></i> Көрнекі материал</h3>${imgs()}</div>`);
    if (D.q && D.q.length) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-circle-question" style="color:var(--yellow)"></i> Өзін-өзі тексеру</h3>${D.q.map(x => `<details class="ds-q"><summary>${esc(x[0])}</summary><div>${esc(x[1])}</div></details>`).join('')}</div>`);
    if (D.links && D.links.length) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-link" style="color:var(--cyan)"></i> Пайдалы сілтемелер</h3>${D.links.map(linkHTML).join('')}</div>`);
    docs().filter(d => !/^tapsyrma/.test(d.id)).forEach(d => blocks.push(docBlock(d)));
    const lecLink = topic.links.find(l => /^дәріс/i.test(l.label) && /^https?:/.test(l.href || ''));
    if (lecLink) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-file-lines" style="color:var(--cyan)"></i> Дәріс файлы</h3><a class="ds-link" href="${esc(lecLink.href)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i><span>Дәрісті ашу (сыртқы сілтеме)</span></a></div>`);
    if (!own && !isT && !blocks.length) blocks.push(`<div class="card ds-card"><div class="empty" style="padding:20px"><i class="fa-regular fa-folder-open"></i><h3>Дәріс материалы әзірге қосылмаған</h3><p>Оқытушы материал қосқанда осында пайда болады.</p></div></div>`);
    if (!own && isT) blocks.push(customBlock('lec'));
    $('#body').insertAdjacentHTML('beforeend', blocks.filter(Boolean).join(''));
    loadDocs(); wireCustom();
  }
  function prac() {
    const t = D.task, pr = prog(), blocks = [];
    const own = hasCustom('prac'); if (own) blocks.push(customBlock('prac'));
    if (id === 'scratch') blocks.push(`<div class="card ds-card" style="border-color:rgba(251,146,60,.5)"><h3><i class="fa-solid fa-gamepad" style="color:var(--orange)"></i> Практикалық жұмыс ортасы</h3><p style="margin:0 0 12px">Практикалық жұмыс Scratch ортасында орындалады.</p><a class="btn" href="https://scratch.mit.edu/" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> scratch.mit.edu ашу</a></div>`);
    if (t) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-laptop-code" style="color:var(--violet)"></i> ${esc(t.t)}</h3><div id="steps">${t.s.map((s, i) => `<label class="ds-step ${pr[mk(i)] ? 'done' : ''}"><input type="checkbox" data-i="${i}" ${pr[mk(i)] ? 'checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div><div class="progress" style="margin-top:12px"><i id="stPr" style="width:0"></i></div><small id="stTx" style="color:var(--muted)"></small></div>`);
    docs().filter(d => /^tapsyrma/.test(d.id)).forEach(d => blocks.push(docBlock(d)));
    const prLink = topic.links.find(l => /^практ/i.test(l.label) && /^https?:/.test(l.href || '') && id !== 'scratch');
    if (prLink) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-laptop-code" style="color:var(--violet)"></i> Практикалық жұмыс файлы</h3><a class="ds-link" href="${esc(prLink.href)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i><span>Тапсырманы ашу (сыртқы сілтеме)</span></a></div>`);
    if (D.links && D.links.length) blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-toolbox" style="color:var(--cyan)"></i> Құралдар мен ресурстар</h3>${D.links.map(linkHTML).join('')}</div>`);
    if (!own && !isT && !blocks.length) blocks.push(`<div class="card ds-card"><div class="empty" style="padding:20px"><i class="fa-regular fa-folder-open"></i><h3>Практикалық тапсырма әзірге жоқ</h3></div></div>`);
    if (!own && isT) blocks.push(customBlock('prac'));
    blocks.push(`<div class="card ds-card"><h3><i class="fa-solid fa-paper-plane" style="color:var(--green)"></i> Жұмысты тапсыру</h3><p style="margin:0 0 12px">Орындалған жұмысты «Тапсырмалар» бөлімінде оқытушыға жіберіңіз. Сұрағыңыз болса — «Кері байланыс» арқылы жазыңыз.</p><a class="btn" href="tapsyrma.html"><i class="fa-solid fa-list-check"></i> Тапсырмаларға өту</a> <a class="btn ghost" href="keri.html?m=${encodeURIComponent(id)}&s=${si}&t=${ti}"><i class="fa-solid fa-comments"></i> Кері байланыс</a> <a class="btn ghost" href="test.html?s=${esc(id)}">Тест</a></div>`);
    $('#body').insertAdjacentHTML('beforeend', blocks.filter(Boolean).join(''));
    const upd = () => { const all = $$('#steps input'), n = all.filter(x => x.checked).length; const p = all.length ? Math.round(n / all.length * 100) : 0; if ($('#stPr')) { $('#stPr').style.width = p + '%'; $('#stTx').textContent = `${n}/${all.length} қадам орындалды`; } };
    $('#steps') && $('#steps').addEventListener('change', e => { const c = e.target.closest('input'); if (!c) return; const p = prog(); if (c.checked) p[mk(c.dataset.i)] = 1; else delete p[mk(c.dataset.i)]; store.set(PK, p); c.closest('.ds-step').classList.toggle('done', c.checked); upd(); if ($$('#steps input').every(x => x.checked) && window.GameCore) GameCore.award(5, 'практика орындалды'); });
    upd(); loadDocs(); wireCustom();
  }
  function files() {
    const l = Materials.list(id, key), cb = customBlock('mat');
    if (cb) $('#body').insertAdjacentHTML('beforeend', cb);
    const part = c => l.filter(f => (f.cat || 'mat') === c), head = t => `<p style="margin:12px 0 6px;font-size:.78rem;color:var(--muted);text-transform:uppercase;letter-spacing:.05em">${t}</p>`;
    const body = l.length ? ['lec', 'prac', 'mat'].map(c => part(c).length ? head(CATN[c][0]) + part(c).map(fileRow).join('') : '').join('') : `<p style="margin:0;color:var(--muted)">Бұл тақырыпқа файл жүктелмеген.${isT ? ' Оң жақтағы «Жүктеу» батырмасын басыңыз.' : ''}</p>`;
    $('#body').insertAdjacentHTML('beforeend', `<div class="card ds-card"><h3><i class="fa-solid fa-folder-open" style="color:var(--cyan)"></i> Барлық файлдар (${l.length}) ${isT ? '<button class="btn sm" style="margin-left:auto" data-addmat="mat"><i class="fa-solid fa-cloud-arrow-up"></i> Жүктеу</button>' : ''}</h3>${body}<div id="fView" data-fview style="margin-top:14px"></div></div>`);
    wireCustom();
  }

  function render() {
    const cnt = Materials.count(id, key) + TE.mats(id, key, 'mat').length;
    $('#body').innerHTML = `<div class="ds-tabs" role="tablist"><button data-tab="lec" class="${tab === 'lec' ? 'on' : ''}"><i class="fa-solid fa-book-open"></i> Дәріс</button><button data-tab="prac" class="${tab === 'prac' ? 'on' : ''}"><i class="fa-solid fa-laptop-code"></i> Практика</button><button data-tab="files" class="${tab === 'files' ? 'on' : ''}"><i class="fa-solid fa-paperclip"></i> Материалдар${cnt ? ' (' + cnt + ')' : ''}</button></div>`;
    ({ lec, prac, files }[tab])();
    $('#body').insertAdjacentHTML('beforeend', `<div class="ds-nav">${prev ? `<a class="btn ghost" href="dars.html?m=${encodeURIComponent(id)}&s=${prev.i}&t=${prev.j}"><i class="fa-solid fa-arrow-left"></i> Алдыңғы</a>` : '<span></span>'}${next ? `<a class="btn" href="dars.html?m=${encodeURIComponent(id)}&s=${next.i}&t=${next.j}">Келесі тақырып <i class="fa-solid fa-arrow-right"></i></a>` : `<a class="btn" href="module.html?m=${encodeURIComponent(id)}">Модульге оралу</a>`}</div>`);
    if (window.I18N) I18N.set(I18N.lang);
  }
  $('#body').addEventListener('click', async e => {
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; history.replaceState(null, '', `?m=${encodeURIComponent(id)}&s=${si}&t=${ti}&tab=${tab}`); render(); return; }
    const c = e.target.closest('[data-copy]'); if (c) return copy(D.code.src);
    const r = e.target.closest('[data-run]'); if (r) { const box = $('#runBox'); box.innerHTML = '<div class="ds-run"><iframe sandbox="allow-scripts" title="Нәтиже"></iframe></div>'; box.firstChild.firstChild.srcdoc = D.code.src; return; }
    const g = e.target.closest('[data-gdb]'); if (g) return copy(D.code.src);
    /* Материал әрекеттері */
    const am = e.target.closest('[data-addmat]'); if (am) return openUp(am.dataset.addmat);
    const em = e.target.closest('[data-edmat]'); if (em) return openUp(null, TE.get(em.dataset.edmat));
    const rm = e.target.closest('[data-rmmat]'); if (rm) { if (confirm('Бұл материалды жоясыз ба?')) { const x = TE.get(rm.dataset.rmmat); if (x) { x.hidden = 1; TE.save(x); } render(); toast('Материал жойылды', 'fa-trash'); } return; }
    const im = e.target.closest('[data-img]'); if (im) { const rec = Materials.list(id, key).find(x => x.id === im.dataset.img), host = im.closest('.ds-card').querySelector('[data-fview]'); if (rec && host) { Materials.render(rec, host); host.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } return; }
    const f = e.target.closest('[data-f]'); if (!f) return; const rec = Materials.list(id, key).find(x => x.id === f.dataset.f); if (!rec) return;
    const host = f.closest('.ds-card').querySelector('[data-fview]');
    if (e.target.closest('[data-view]')) { host.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); Materials.render(rec, host); }
    else if (e.target.closest('[data-dl]')) { if (!(await Materials.download(rec))) toast('Файл бұл құрылғыда жоқ', 'fa-circle-exclamation'); }
    else if (e.target.closest('[data-rm]') && confirm('Файлды жоясыз ба?')) { await Materials.remove(rec.id); render(); }
  });

  /* ---------- Бүйір: мазмұны және сілтемелер ---------- */
  function toc() {
    $('#side').innerHTML = `<div class="card" style="padding:16px"><h4 style="margin:0 0 10px">${esc(sec.title || 'Бөлім')}</h4><div class="ds-toc">${sec.topics.map((t, j) => t.hidden && j !== ti ? '' : `<a class="${j === ti ? 'on' : ''}" href="dars.html?m=${encodeURIComponent(id)}&s=${si}&t=${j}">${ModuleProgress.isDone(id, si + '-' + j) ? '✅ ' : ''}${esc(t.title)}</a>`).join('')}</div></div>
      <div class="card" style="padding:16px;display:grid;gap:8px"><a class="btn ghost sm" href="module.html?m=${encodeURIComponent(id)}"><i class="fa-solid fa-layer-group"></i> Барлық тақырыптар</a><a class="btn ghost sm" href="keri.html?m=${encodeURIComponent(id)}&s=${si}&t=${ti}"><i class="fa-solid fa-comments"></i> Кері байланыс (оқытушыға жазу)</a><a class="btn ghost sm" href="bagalau.html?m=${encodeURIComponent(id)}&s=${si}&t=${ti}"><i class="fa-solid fa-star"></i> Бағалау</a><a class="btn ghost sm" href="test.html?s=${esc(id)}"><i class="fa-solid fa-square-poll-horizontal"></i> Тест</a><a class="btn ghost sm" href="oyyndar.html?pack=${esc(id)}"><i class="fa-solid fa-gamepad"></i> Ойнап қайталау</a></div>`;
  }

  /* ---------- Материал қосу / өзгерту терезесі ---------- */
  const ov = $('#upOv'); const closeUp = () => ov.classList.remove('open'); let editMat = null;
  function openUp(cat, rec) {
    if (!isT) return;
    editMat = rec || null; $('#upWhere').innerHTML = `<b>${esc(m.short)}</b> · ${esc(topic.title)}`;
    $('#upFile').value = ''; $('#upTitle').value = rec ? rec.title || '' : ''; $('#upText').value = rec ? rec.text || '' : ''; $('#upUrl').value = rec ? rec.url || '' : ''; $('#upMsg').textContent = '';
    $('#upCat').value = (rec && rec.type) || cat || (tab === 'prac' ? 'prac' : tab === 'lec' ? 'lec' : 'mat');
    $('#upFileWrap').classList.toggle('hidden', !!rec); $('#upHead').textContent = rec ? 'Материалды өзгерту' : 'Материал қосу'; ov.classList.add('open');
  }
  $('#upX').onclick = closeUp; $('#upCancel').onclick = closeUp; ov.addEventListener('mousedown', e => { if (e.target === ov) closeUp(); });
  $('#upForm').addEventListener('submit', async e => {
    e.preventDefault();
    const fs = [...$('#upFile').files], cat = $('#upCat').value, title = $('#upTitle').value.trim(), text = $('#upText').value.trim(), url = $('#upUrl').value.trim();
    const no = t => { $('#upMsg').textContent = t; $('#upMsg').className = 'msg err'; };
    if (url && !/^https?:\/\//.test(url)) return no('Сілтеме https:// деп басталуы керек.');
    if (!fs.length && !text && !url) return no('Мәтін жазыңыз, сілтеме қойыңыз немесе файл таңдаңыз.');
    if (editMat) { Object.assign(editMat, { type: cat, title: title || CATN[cat][0], text, url }); TE.save(editMat); }
    else if (text || url) TE.save({ uid: TE.uid('mat'), kind: 'mat', m: id, key, type: cat, title: title || CATN[cat][0], text, url, by: me.fullname });
    let n = 0; for (const f of fs) { try { await Materials.add(id, key, f, fs.length === 1 && !text ? title : '', { cat }); n++; } catch (er) { return no(f.name + ': ' + er.message); } }
    closeUp(); tab = cat === 'mat' ? 'files' : cat; history.replaceState(null, '', `?m=${encodeURIComponent(id)}&s=${si}&t=${ti}&tab=${tab}`);
    toast(editMat ? 'Материал жаңартылды' : 'Материал қосылды' + (n ? ` (${n} файл)` : ''), 'fa-cloud-arrow-up'); render();
  });

  toc(); render(); reveal();
  addEventListener('portal-sync', e => { if (ov.classList.contains('open') || (e.detail && e.detail.key && ![TE.KEY, 'portal_files_v1'].includes(e.detail.key))) return; if (!$$('[data-fview]').some(x => x.innerHTML.trim())) render(); });
})();
