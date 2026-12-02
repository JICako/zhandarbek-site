/* Ойындар орталығы: оқытушыға «Ойын ұйымдастыру» шебері және дайын HTML ойындар.
   Шебер: 1) ойын таңдау → 2) пән (пакет) таңдау → 3) сұрақтар мен терминдерге шолу, қарау, өзгерту → 4) «Ойын әзірлеу» (ойын ашылады).
   Өзгертілген сұрақтар portal_gamesx_v1 (kind 'ovr', pid) ретінде сақталып, сол пәннің барлық ойынында (білім алушыларда да) қолданылады.
   Дайын HTML ойындар: portal_gamesx_v1 (kind 'html'), файл — Materials (m:'games'); ойын оқшауланған (sandbox) терезеде ашылады. */
(function () {
  const { $, $$, esc, toast, Auth } = Portal;
  const GC = window.GameCore, PG = window.PortalGames, S = window.PortalSync, M = window.Materials, K = 'portal_gamesx_v1';
  if (!GC || !PG || !S) return;
  const isT = Auth.isTeacher();
  const recs = () => S.list(K);
  const SANDBOX = 'allow-scripts allow-pointer-lock allow-popups allow-forms allow-modals allow-downloads';

  /* =====================================================================
     Дайын HTML ойындар (барлығына көрінеді, қосу/өзгерту/өшіру — оқытушыға)
     ===================================================================== */
  const htmlGames = () => recs().filter(r => r.kind === 'html').sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const fileOf = r => M ? M.list('games', 'html').find(f => f.id === r.fileId) : null;
  const modName = id => { const m = (window.PORTAL_MODULES || []).find(x => x.id === id); return m ? m.code + ' · ' + m.short : ''; };
  function paintHtml() {
    const box = $('#htmlGames'); if (!box) return; const list = htmlGames();
    $('#htmlSec').classList.toggle('hidden', !list.length && !isT);
    box.innerHTML = list.map(r => `<div class="hg-card" data-hg="${esc(r.uid)}"><div class="hg-ic"><i class="fa-solid fa-puzzle-piece"></i></div><div style="min-width:0;flex:1"><b>${esc(r.title)}</b><small>${esc([modName(r.mid), r.desc].filter(Boolean).join(' · ') || 'Дайын HTML ойын')}</small></div>
      <div class="hg-act"><button class="btn sm" data-hplay><i class="fa-solid fa-play"></i> Ойнау</button>${isT ? '<button class="btn ghost sm" data-hedit title="Өзгерту"><i class="fa-solid fa-pen"></i></button><button class="btn ghost sm" data-hdel title="Өшіру"><i class="fa-solid fa-trash"></i></button>' : ''}</div></div>`).join('')
      || `<p style="margin:0;color:var(--muted)">Әзірге дайын HTML ойын жоқ.${isT ? ' «HTML ойын қосу» батырмасы арқылы жүктеңіз (мысалы, Wordwall/Genially-ден жүктелген немесе өзіңіз жасаған .html ойын).' : ''}</p>`;
  }
  async function playHtml(r) {
    const f = fileOf(r), b = f && await M.blob(f);
    if (!b) return toast('Ойын файлы бұл құрылғыда жоқ', 'fa-circle-exclamation');
    try { PG.stop(); } catch (e) { }
    const mount = $('#gMount'); $('#gameSec').classList.remove('hidden');
    mount.innerHTML = `<div class="hg-player"><div class="hg-bar"><b><i class="fa-solid fa-puzzle-piece" style="color:var(--cyan)"></i> ${esc(r.title)}</b><span><button class="btn ghost sm" data-hfull><i class="fa-solid fa-expand"></i> Толық экран</button><button class="btn ghost sm" data-hclose><i class="fa-solid fa-xmark"></i> Жабу</button></span></div><iframe title="${esc(r.title)}" sandbox="${SANDBOX}" allow="fullscreen; autoplay"></iframe></div>`;
    mount.querySelector('iframe').srcdoc = await b.text();
    mount.querySelector('[data-hfull]').onclick = () => { const fr = mount.querySelector('iframe'); if (fr.requestFullscreen) fr.requestFullscreen().catch(() => { }); };
    mount.querySelector('[data-hclose]').onclick = () => { mount.innerHTML = '<div class="empty"><i class="fa-solid fa-gamepad"></i>Басқа ойынды таңдаңыз.</div>'; };
    mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (GC.award) try { GC.award(2, 'HTML ойын'); } catch (e) { }
  }
  function htmlForm(r) {
    const ov = document.createElement('div'); ov.className = 'overlay center open';
    ov.innerHTML = `<form class="modal" style="width:min(560px,100%)" novalidate><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0"><i class="fa-solid fa-puzzle-piece" style="color:var(--cyan)"></i> ${r ? 'HTML ойынды өзгерту' : 'Дайын HTML ойын қосу'}</h3><button type="button" class="icon-btn" data-x aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button></div>
      <label class="lbl" for="hgF">${r ? 'Файлды ауыстыру (міндетті емес)' : 'Ойын файлы (.html) *'}</label><input class="field" id="hgF" type="file" accept=".html,.htm,text/html">${r ? `<small style="color:var(--muted)">Қазіргі файл: ${esc((fileOf(r) || {}).name || '—')}</small>` : ''}
      <label class="lbl" for="hgT">Атауы *</label><input class="field" id="hgT" maxlength="80">
      <label class="lbl" for="hgM">Пәні</label><select class="field" id="hgM"><option value="">—</option>${(window.PORTAL_MODULES || []).map(m => `<option value="${esc(m.id)}">${esc(m.code + ' · ' + m.short)}</option>`).join('')}</select>
      <label class="lbl" for="hgD">Қысқаша сипаттамасы</label><input class="field" id="hgD" maxlength="140">
      <p style="font-size:.78rem;color:var(--faint);margin:10px 0 0"><i class="fa-solid fa-shield-halved"></i> Ойын бір HTML файл болуы керек. Ол оқшауланған терезеде ашылады — порталдың деректеріне қол жеткізе алмайды. Файл осы компьютерде сақталады.</p>
      <div class="msg err" id="hgMsg"></div><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> Сақтау</button></div></form>`;
    document.body.appendChild(ov); const q = s => ov.querySelector(s);
    if (r) { q('#hgT').value = r.title; q('#hgM').value = r.mid || ''; q('#hgD').value = r.desc || ''; }
    q('#hgF').onchange = e => { const f = e.target.files[0]; if (f && !q('#hgT').value) q('#hgT').value = f.name.replace(/\.html?$/i, '').replace(/[-_]+/g, ' '); };
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); });
    ov.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const bad = t => { q('#hgMsg').textContent = t; }, f = q('#hgF').files[0], title = q('#hgT').value.trim();
      if (!r && !f) return bad('HTML файлды таңдаңыз.');
      if (f) { if (!/\.html?$/i.test(f.name)) return bad('Тек .html немесе .htm файл.'); if (f.size > 25 * 1048576) return bad('Файл 25 МБ-тан аспауы керек.'); if (!/<(html|!doctype|head|body|script|canvas|div)/i.test(await f.slice(0, 4000).text())) return bad('Бұл HTML файлға ұқсамайды.'); }
      if (!title) return bad('Атауын жазыңыз.');
      const rec = Object.assign(r || { uid: 'hg_' + Date.now().toString(36), kind: 'html' }, { title, mid: q('#hgM').value, desc: q('#hgD').value.trim() });
      try { if (f) { const old = r && fileOf(r); const fr = await M.add('games', 'html', f, title, { cat: 'game', ok: /\.html?$/i }); rec.fileId = fr.id; if (old) await M.remove(old.id); } } catch (er) { return bad(er.message); }
      S.upsert(K, rec); ov.remove(); paintHtml(); toast(r ? 'HTML ойын жаңартылды' : 'HTML ойын қосылды', 'fa-puzzle-piece');
    });
  }
  document.addEventListener('click', async e => {
    const card = e.target.closest('[data-hg]'); if (!card) return; const r = htmlGames().find(x => x.uid === card.dataset.hg); if (!r) return;
    if (e.target.closest('[data-hplay]')) return playHtml(r);
    if (e.target.closest('[data-hedit]') && isT) return htmlForm(r);
    if (e.target.closest('[data-hdel]') && isT && confirm('«' + r.title + '» ойынын өшіресіз бе?')) { const f = fileOf(r); if (f) await M.remove(f.id); S.remove(K, r.uid); paintHtml(); toast('Ойын өшірілді', 'fa-trash'); }
  });
  if ($('#addHtmlGame')) { $('#addHtmlGame').classList.toggle('hidden', !isT); $('#addHtmlGame').onclick = () => htmlForm(null); }
  paintHtml();

  /* =====================================================================
     Оқытушы: Ойын ұйымдастыру шебері
     ===================================================================== */
  if (!isT || !$('#orgSec')) return;
  $('#orgSec').classList.remove('hidden');
  const W = { step: 1, game: null, pid: null, terms: [], bank: [], dirty: false };
  const packs = () => GC.allPacks().filter(p => p.kind !== 'weak' && p.id !== 'weak');
  const steps = () => $$('#orgSteps [data-st]').forEach(b => { const n = +b.dataset.st; b.classList.toggle('on', n === W.step); b.classList.toggle('done', n < W.step); });
  function view() {
    steps(); const box = $('#orgBody'), g = PG.list.find(x => x.id === W.game), p = W.pid && GC.findPack(W.pid);
    $('#orgSum').innerHTML = `${g ? `<span class="pill b"><i class="fa-solid ${g.ic}"></i> ${esc(g.n)}</span>` : ''}${p ? `<span class="pill g">${esc(p.short)}</span>` : ''}${W.step === 3 ? `<span class="pill">${W.terms.length} термин · ${W.bank.length} сұрақ</span>` : ''}`;
    if (W.step === 1) {
      box.innerHTML = `<p class="org-hint">Қай ойынды өткізесіз?</p><div class="org-games">${PG.list.map(x => `<button class="org-g ${W.game === x.id ? 'on' : ''}" data-game="${x.id}" style="--c:${x.c}"><i class="fa-solid ${x.ic}"></i><b>${esc(x.n)}</b><small>${esc(x.t || '')}</small>${x.d3 ? '<span class="pill g" style="font-size:.62rem">3D</span>' : ''}</button>`).join('')}</div>`;
    } else if (W.step === 2) {
      box.innerHTML = `<p class="org-hint">Қай пән (тақырып) бойынша? Сұрақтар осы пәннің банкінен алынады.</p><div class="org-packs">${packs().map(x => `<button class="org-p ${W.pid === x.id ? 'on' : ''}" data-pack="${esc(x.id)}" style="--c:${x.color}"><i class="fa-solid ${x.icon || 'fa-book'}"></i><span><b>${esc(x.short)}</b><small>${x.terms.length} термин · ${(x.bank || []).length} сұрақ${x.edited ? ' · <em>өңделген</em>' : ''}</small></span></button>`).join('')}</div>`;
    } else if (W.step === 3) {
      const tRows = W.terms.map((t, i) => `<tr data-ti="${i}"><td class="n">${i + 1}</td><td><input class="field" data-tf="0" value="${esc(t[0])}"></td><td><input class="field" data-tf="1" value="${esc(t[1])}"></td><td><button class="tp-b dn" data-trm title="Өшіру"><i class="fa-solid fa-trash"></i></button></td></tr>`).join('');
      const qRows = W.bank.map((b, i) => `<tr data-qi="${i}"><td class="n">${i + 1}</td><td><textarea class="field" data-qf="q" rows="2">${esc(b.q)}</textarea></td><td><input class="field org-ok" data-qf="c" value="${esc(b.c)}"></td>${[0, 1, 2].map(k => `<td><input class="field" data-qf="w${k}" value="${esc((b.w || [])[k] || '')}"></td>`).join('')}<td><button class="tp-b dn" data-qrm title="Өшіру"><i class="fa-solid fa-trash"></i></button></td></tr>`).join('');
      box.innerHTML = `<p class="org-hint">Сұрақтар мен терминдерді қарап шығыңыз: қатесін түзетіңіз, қажетсізін өшіріңіз, жаңасын қосыңыз. Өзгерістер «Ойын әзірлеу» басқанда сақталып, осы пәннің барлық ойынында (білім алушыларда да) қолданылады.</p>
        <div class="org-tools"><div class="search" style="flex:1;max-width:360px"><i class="fa-solid fa-magnifying-glass"></i><input id="orgQ" placeholder="Сұрақ/термин іздеу…" aria-label="Іздеу"></div>${GC.findPack(W.pid) && GC.findPack(W.pid).edited ? '<button class="btn ghost sm" data-orgreset><i class="fa-solid fa-rotate-left"></i> Бастапқы сұрақтарға қайтару</button>' : ''}</div>
        <details open class="org-det"><summary><i class="fa-solid fa-circle-question"></i> Сұрақтар (${W.bank.length}) <small>— дұрыс жауап жасыл бағанда</small></summary><div class="table-wrap org-tw"><table class="tbl org-tbl"><thead><tr><th>№</th><th>Сұрақ</th><th>Дұрыс жауап</th><th>Қате 1</th><th>Қате 2</th><th>Қате 3</th><th></th></tr></thead><tbody id="orgQB">${qRows || '<tr><td colspan="7" style="color:var(--muted)">Сұрақ жоқ — терминдерден сұрақтар автоматты жасалады.</td></tr>'}</tbody></table></div><button class="btn ghost sm" data-qadd style="margin-top:8px"><i class="fa-solid fa-plus"></i> Сұрақ қосу</button></details>
        <details class="org-det" ${W.bank.length ? '' : 'open'}><summary><i class="fa-solid fa-book"></i> Терминдер (${W.terms.length}) <small>— «термин — анықтама» жұптарынан сұрақтар мен карточкалар жасалады</small></summary><div class="table-wrap org-tw"><table class="tbl org-tbl"><thead><tr><th>№</th><th>Термин</th><th>Анықтама</th><th></th></tr></thead><tbody id="orgTB">${tRows || '<tr><td colspan="4" style="color:var(--muted)">Термин жоқ.</td></tr>'}</tbody></table></div><button class="btn ghost sm" data-tadd style="margin-top:8px"><i class="fa-solid fa-plus"></i> Термин қосу</button></details>`;
    } else {
      const avail = W.bank.filter(okQ).length + (W.terms.length >= 4 ? W.terms.length : 0);
      box.innerHTML = `<div class="org-ready"><i class="fa-solid fa-rocket"></i><h3>Ойын дайын</h3><p><b>${esc(g ? g.n : '')}</b> · ${esc(p ? p.title : '')}<br>${W.bank.filter(okQ).length} сұрақ және ${W.terms.length} термин (барлығы ~${avail} тапсырма)</p>${avail < 4 ? '<p style="color:#f87171">Ойынға кемінде 4 сұрақ немесе 4 термин қажет — 3-қадамға оралып толықтырыңыз.</p>' : ''}<button class="btn" data-launch ${avail < 4 ? 'disabled' : ''}><i class="fa-solid fa-play"></i> Ойын әзірлеу</button></div>`;
    }
    $('#orgPrev').disabled = W.step === 1; $('#orgNext').classList.toggle('hidden', W.step === 4);
    $('#orgNext').disabled = (W.step === 1 && !W.game) || (W.step === 2 && !W.pid);
  }
  const okQ = b => b.q && b.q.trim() && b.c && b.c.trim() && (b.w || []).some(x => x && x.trim());
  function loadPack() { const p = GC.findPack(W.pid); W.terms = (p.terms || []).map(t => [t[0], t[1]]); W.bank = (p.bank || []).map(b => ({ q: b.q, c: b.c, w: (b.w || []).slice(0, 3) })); W.dirty = false; }
  function saveOvr() {
    if (!W.dirty) return true;
    const bank = W.bank.filter(okQ).map(b => ({ q: b.q.trim(), c: b.c.trim(), w: b.w.map(x => (x || '').trim()).filter(Boolean) })), terms = W.terms.filter(t => t[0].trim() && t[1].trim()).map(t => [t[0].trim(), t[1].trim()]);
    const old = recs().find(r => r.kind === 'ovr' && r.pid === W.pid);
    S.upsert(K, Object.assign(old || { uid: 'go_' + String(W.pid).replace(/[^\w-]/g, '_'), kind: 'ovr', pid: W.pid }, { terms, bank, by: Portal.Auth.user().fullname }));
    W.dirty = false; toast('Сұрақтар сақталды — ' + bank.length + ' сұрақ, ' + terms.length + ' термин', 'fa-floppy-disk'); return true;
  }
  $('#orgSteps').addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (!b) return; const n = +b.dataset.st; if (n >= 2 && !W.game) return; if (n >= 3 && !W.pid) return; if (n >= 3 && W.step < 3) loadPack(); W.step = n; view(); });
  $('#orgPrev').onclick = () => { if (W.step > 1) { W.step--; view(); } };
  $('#orgNext').onclick = () => { if (W.step === 2) loadPack(); if (W.step < 4) { W.step++; view(); } };
  $('#orgBody').addEventListener('click', e => {
    const g = e.target.closest('[data-game]'); if (g) { W.game = g.dataset.game; W.step = 2; return view(); }
    const p = e.target.closest('[data-pack]'); if (p) { W.pid = p.dataset.pack; loadPack(); W.step = 3; return view(); }
    if (e.target.closest('[data-qadd]')) { W.bank.unshift({ q: '', c: '', w: ['', '', ''] }); W.dirty = true; view(); const f = $('#orgQB textarea'); if (f) f.focus(); return; }
    if (e.target.closest('[data-tadd]')) { W.terms.unshift(['', '']); W.dirty = true; view(); return; }
    const qr = e.target.closest('[data-qrm]'); if (qr) { W.bank.splice(+qr.closest('tr').dataset.qi, 1); W.dirty = true; return view(); }
    const tr = e.target.closest('[data-trm]'); if (tr) { W.terms.splice(+tr.closest('tr').dataset.ti, 1); W.dirty = true; return view(); }
    if (e.target.closest('[data-orgreset]') && confirm('Бұл пәннің сұрақтарын бастапқы күйге қайтарасыз ба? Сіздің өзгерістеріңіз өшеді.')) { const o = recs().find(r => r.kind === 'ovr' && r.pid === W.pid); if (o) S.remove(K, o.uid); loadPack(); view(); toast('Бастапқы сұрақтар қайтарылды', 'fa-rotate-left'); return; }
    if (e.target.closest('[data-launch]')) {
      saveOvr(); if (window.GamesPage) { GamesPage.refresh(); GamesPage.select(W.pid, W.game); }
      toast('Ойын әзірленді: ' + ((PG.list.find(x => x.id === W.game) || {}).n || ''), 'fa-rocket');
    }
  });
  $('#orgBody').addEventListener('input', e => {
    const qi = e.target.closest('[data-qi]'), ti = e.target.closest('[data-ti]');
    if (qi && e.target.dataset.qf) { const b = W.bank[+qi.dataset.qi], f = e.target.dataset.qf; if (f === 'q' || f === 'c') b[f] = e.target.value; else { b.w = b.w || []; b.w[+f.slice(1)] = e.target.value; } W.dirty = true; }
    if (ti && e.target.dataset.tf) { W.terms[+ti.dataset.ti][+e.target.dataset.tf] = e.target.value; W.dirty = true; }
    if (e.target.id === 'orgQ') { const q = e.target.value.trim().toLowerCase(); $$('#orgQB tr, #orgTB tr').forEach(tr => { tr.style.display = !q || tr.innerText.toLowerCase().includes(q) || [...tr.querySelectorAll('input,textarea')].some(x => x.value.toLowerCase().includes(q)) ? '' : 'none'; }); }
  });
  $('#orgSave') && ($('#orgSave').onclick = () => { if (W.step === 3) saveOvr(); });
  view();
  addEventListener('portal-sync', e => { if (!e.detail || [K, 'portal_files_v1'].includes(e.detail.key)) paintHtml(); });
})();
