/* Портал авторы беті. Оқытушыға: мәліметтерді өзгерту (аты-жөні, фото, лауазымдар, байланыс, жетістіктер, өзі туралы,
   қосымша ақпарат бөлімдері) және қосымша құжаттар жүктеу (docx, pdf, pptx, xlsx, jpg, png).
   Деректер: portal_author_v1 (uid 'author'), файлдар — Materials (m:'author'). */
(function () {
  const { $, $$, esc, toast, Auth, reveal } = Portal;
  const S = window.PortalSync, M = window.Materials, K = 'portal_author_v1', isT = Auth.isTeacher();
  /* Бастапқы мәліметтер беттің өзінен алынады */
  const DEF = {
    name: $('#auName').textContent.replace(/\s+/g, ' ').trim(),
    award: ($('#auAward') ? $('#auAward').textContent : '').trim(),
    roles: $$('#auRoles li').map(li => { const a = li.querySelector('a'); return { ic: (li.querySelector('i').className.match(/fa-[\w-]+$/) || ['fa-circle'])[0], t: li.textContent.trim(), href: a ? a.getAttribute('href') : '' }; }),
    ach: [$('#auAch b') ? $('#auAch b').textContent.trim() : ''].filter(Boolean),
    about: '', blocks: [], photo: ''
  };
  const rec = () => (S ? S.list(K).find(r => r.uid === 'author') : null);
  const data = () => Object.assign({}, DEF, rec() || {});
  const linkOf = (t, href) => href ? `<a class="author-link" href="${esc(href)}"${/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(t)}</a>` : esc(t);

  async function render() {
    const d = data(), w = d.name.split(' ');
    $('#auName').innerHTML = esc(w.slice(0, -1).join(' ')) + ' <span class="grad-text">' + esc(w.slice(-1)[0] || '') + '</span>';
    if ($('#auAward')) { $('#auAward').innerHTML = '<i class="fa-solid fa-trophy"></i> ' + esc(d.award || ''); $('#auAward').classList.toggle('hidden', !d.award); }
    $('#auRoles').innerHTML = d.roles.map(r => `<li><i class="fa-solid ${esc(r.ic || 'fa-circle')}"></i><span>${linkOf(r.t, r.href)}</span></li>`).join('');
    $('#auAch').innerHTML = d.ach.length ? `<div class="ach-ico"><i class="fa-solid fa-award"></i></div><div><small>Жетістіктері</small>${d.ach.map(a => `<b>${esc(a)}</b>`).join('')}</div>` : '';
    $('#auAch').classList.toggle('hidden', !d.ach.length);
    $('#auAbout').innerHTML = d.about ? `<p style="white-space:pre-line;margin:16px 0 0">${esc(d.about)}</p>` : '';
    if (d.photo && M) { const f = M.list('author', 'photo').find(x => x.id === d.photo); const u = f && await M.url(f); if (u) $('#auPhoto').src = u; }
    $('#auBlocks').innerHTML = (d.blocks || []).filter(b => b.title || b.text).map(b => `<div class="card au-block"><h3><i class="fa-solid fa-circle-info" style="color:var(--cyan)"></i> ${esc(b.title || 'Ақпарат')}</h3><p style="white-space:pre-line;margin:0">${esc(b.text || '')}</p></div>`).join('');
    docs();
  }
  /* ---------- Құжаттар ---------- */
  const fmt = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
  function docs() {
    if (!M) return; const l = M.list('author', 'docs');
    $('#auDocsSec').classList.toggle('hidden', !l.length && !isT);
    $('#auDocs').innerHTML = l.map(f => { const ic = M.ICON[f.kind] || M.ICON.file; return `<div class="ds-file" data-f="${f.id}"><span class="ic" style="background:${ic[1]}"><i class="fa-solid ${ic[0]}"></i></span><span><b>${esc(f.title)}</b><small>${esc(f.name)} · ${fmt(f.size)}</small></span><span class="acts"><button class="btn ghost sm" data-view><i class="fa-solid fa-eye"></i> Көру</button><button class="btn ghost sm" data-dl title="Жүктеп алу"><i class="fa-solid fa-download"></i></button>${isT ? '<button class="btn ghost sm" data-ren title="Атауын өзгерту"><i class="fa-solid fa-pen"></i></button><button class="btn ghost sm" data-rm title="Өшіру"><i class="fa-solid fa-trash"></i></button>' : ''}</span></div>`; }).join('') || '<p style="color:var(--muted);margin:0">Құжат жоқ. «Құжат жүктеу» батырмасы арқылы сертификат, диплом, марапат, жарияланым т.б. қосыңыз.</p>';
  }
  $('#auDocs').addEventListener('click', async e => {
    const row = e.target.closest('[data-f]'); if (!row) return; const f = M.list('author', 'docs').find(x => x.id === row.dataset.f); if (!f) return;
    if (e.target.closest('[data-view]')) { $('#auView').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); M.render(f, $('#auView')); }
    if (e.target.closest('[data-dl]') && !(await M.download(f))) toast('Файл бұл құрылғыда жоқ', 'fa-circle-exclamation');
    if (e.target.closest('[data-ren]')) { const t = prompt('Құжат атауы:', f.title); if (t && t.trim()) { S.upsert(M.KEY, Object.assign(f, { title: t.trim() })); docs(); } }
    if (e.target.closest('[data-rm]') && confirm('«' + f.title + '» құжатын өшіресіз бе?')) { await M.remove(f.id); $('#auView').innerHTML = ''; docs(); toast('Құжат өшірілді', 'fa-trash'); }
  });

  if (isT) {
    $('#auTools').classList.remove('hidden');
    $('#auUp').addEventListener('change', async e => {
      const fs = [...e.target.files]; e.target.value = ''; let n = 0;
      for (const f of fs) { try { await M.add('author', 'docs', f, '', { cat: 'doc' }); n++; } catch (er) { toast(f.name + ': ' + er.message, 'fa-circle-exclamation'); } }
      if (n) { docs(); toast(n + ' құжат жүктелді', 'fa-cloud-arrow-up'); }
    });
    $('#auEdit').onclick = openEdit;
  }
  /* ---------- Өзгерту терезесі ---------- */
  function openEdit() {
    const d = data(), ov = document.createElement('div'); ov.className = 'overlay center open';
    const blockRow = (b, i) => `<div class="au-brow" data-b="${i}"><input class="field" data-bt placeholder="Бөлім атауы (мысалы: Біліктілікті арттыру)" value="${esc(b.title || '')}"><textarea class="field" data-bx rows="3" placeholder="Мәтіні">${esc(b.text || '')}</textarea><button type="button" class="tp-b dn" data-brm><i class="fa-solid fa-trash"></i> Бөлімді өшіру</button></div>`;
    ov.innerHTML = `<form class="modal" style="width:min(720px,100%)" novalidate><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0"><i class="fa-solid fa-user-pen" style="color:var(--cyan)"></i> Автор туралы мәліметті өзгерту</h3><button type="button" class="icon-btn" data-x aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button></div>
      <div class="form-grid"><div><label class="lbl" for="eName">Аты-жөні *</label><input class="field" id="eName" maxlength="100"></div><div><label class="lbl" for="ePhoto">Фото (jpg, png)</label><input class="field" id="ePhoto" type="file" accept=".jpg,.jpeg,.png"></div></div>
      <label class="lbl" for="eAward">Фото астындағы белгі (марапат)</label><input class="field" id="eAward" maxlength="80">
      <label class="lbl" for="eRoles">Лауазымдар мен байланыс <small style="color:var(--faint)">(әр жолға біреу; сілтеме болса: «мәтін | сілтеме», мысалы «email | mailto:...»)</small></label><textarea class="field" id="eRoles" rows="5"></textarea>
      <label class="lbl" for="eAch">Жетістіктері <small style="color:var(--faint)">(әр жолға біреу)</small></label><textarea class="field" id="eAch" rows="3"></textarea>
      <label class="lbl" for="eAbout">Өзі туралы (қысқаша)</label><textarea class="field" id="eAbout" rows="4" maxlength="2000"></textarea>
      <label class="lbl">Қосымша ақпарат бөлімдері</label><div id="eBlocks" style="display:grid;gap:10px">${(d.blocks || []).map(blockRow).join('')}</div>
      <button type="button" class="btn ghost sm" id="eAddB" style="margin-top:8px"><i class="fa-solid fa-plus"></i> Ақпарат бөлімін қосу</button>
      <div class="msg err" id="eMsg"></div>
      <div style="display:flex;gap:10px;justify-content:space-between;margin-top:14px;flex-wrap:wrap"><button type="button" class="btn ghost sm" id="eReset"><i class="fa-solid fa-rotate-left"></i> Бастапқы мәліметтер</button><span style="display:flex;gap:10px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> Сақтау</button></span></div></form>`;
    document.body.appendChild(ov);
    const icOf = t => /@|mail/i.test(t) ? 'fa-envelope' : /^\+?[\d\s()-]{7,}$/.test(t) || /tel:/.test(t) ? 'fa-phone' : /колледж|университет|мектеп/i.test(t) ? 'fa-building-columns' : /модератор|сарапшы|зерттеуші|шебер|санат/i.test(t) ? 'fa-medal' : /оқытушы|мұғалім/i.test(t) ? 'fa-laptop-code' : /https?:/.test(t) ? 'fa-link' : 'fa-circle-check';
    ov.querySelector('#eName').value = d.name; ov.querySelector('#eAward').value = d.award || '';
    ov.querySelector('#eRoles').value = d.roles.map(r => r.href && !/^tel:|^mailto:/.test(r.href) ? r.t + ' | ' + r.href : r.href ? r.t + ' | ' + r.href : r.t).join('\n');
    ov.querySelector('#eAch').value = d.ach.join('\n'); ov.querySelector('#eAbout').value = d.about || '';
    const close = () => ov.remove();
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('[data-x]')) return close();
      if (e.target.closest('#eAddB')) { ov.querySelector('#eBlocks').insertAdjacentHTML('beforeend', blockRow({}, Date.now())); }
      const rm = e.target.closest('[data-brm]'); if (rm) rm.closest('.au-brow').remove();
      if (e.target.closest('#eReset') && confirm('Бастапқы мәліметтерді қайтарасыз ба? (Құжаттар сақталады)')) { if (rec()) S.remove(K, 'author'); close(); render(); toast('Бастапқы мәліметтер қайтарылды', 'fa-rotate-left'); }
    });
    ov.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const name = ov.querySelector('#eName').value.replace(/\s+/g, ' ').trim(); if (name.split(' ').length < 2) return ov.querySelector('#eMsg').textContent = 'Аты-жөнін толық жазыңыз.';
      const roles = ov.querySelector('#eRoles').value.split('\n').map(x => x.trim()).filter(Boolean).map(l => { const [t, h] = l.split('|').map(s => s.trim()); let href = h || ''; if (!href && /^[\w.+-]+@[\w-]+\.[\w.]+$/.test(t)) href = 'mailto:' + t; if (!href && /^\+?[\d\s()-]{9,}$/.test(t)) href = 'tel:' + t.replace(/[^\d+]/g, ''); if (href && !/^(https?:|mailto:|tel:)/.test(href)) href = ''; return { t, href, ic: icOf(t + ' ' + href) }; });
      const blocks = [...ov.querySelectorAll('.au-brow')].map(r => ({ title: r.querySelector('[data-bt]').value.trim(), text: r.querySelector('[data-bx]').value.trim() })).filter(b => b.title || b.text);
      const r = Object.assign(rec() || { uid: 'author' }, { name, award: ov.querySelector('#eAward').value.trim(), roles, ach: ov.querySelector('#eAch').value.split('\n').map(x => x.trim()).filter(Boolean), about: ov.querySelector('#eAbout').value.trim(), blocks });
      const ph = ov.querySelector('#ePhoto').files[0];
      if (ph) { try { const old = M.list('author', 'photo'); const pr = await M.add('author', 'photo', ph, 'Автор фотосы', { cat: 'photo' }); r.photo = pr.id; for (const o of old) await M.remove(o.id); } catch (er) { return ov.querySelector('#eMsg').textContent = er.message; } }
      S.upsert(K, r); close(); render(); toast('Автор туралы мәлімет сақталды', 'fa-check');
    });
  }
  render(); reveal();
  addEventListener('portal-sync', e => { if (!e.detail || [K, 'portal_files_v1'].includes(e.detail.key)) render(); });
})();
