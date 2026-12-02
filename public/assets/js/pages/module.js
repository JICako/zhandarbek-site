/* Модуль (пән) беті: бөлімдер мен тақырыптар.
   Оқытушыға: жаңа бөлім ашу, тақырып қосу, атауын өзгерту, өшіру (жасыру) / қалпына келтіру,
   әр тақырыпқа дәріс материалын, практикалық тапсырманы және сабақ материалын қосу (мәтін, сілтеме, docx/pdf/pptx/xlsx/jpg/png файл). */
(function () {
  const { $, $$, esc, toast, reveal } = Portal;
  const id = new URLSearchParams(location.search).get('m');
  const TE = window.TheoryEdits, M = window.Materials;
  const isT = Portal.Auth.user() && Portal.Auth.user().role === 'teacher';
  let m = window.getModule(id);
  if (m && !window.groupAllowed(m.groups)) { $('#nomod').classList.remove('hidden'); $('#head').innerHTML = '<h1>Бұл пән сіздің тобыңызға арналмаған</h1>'; return; }
  if (!m) { $('#nomod').classList.remove('hidden'); $('#head').innerHTML = '<h1>Модуль табылмады</h1>'; return; }

  document.title = m.short + ' — Информатика порталы';
  $('#crumb').textContent = m.short;
  const showHid = () => isT && $('#tHid') && $('#tHid').checked;
  const uidOf = s => String(s).replace(/[^A-Za-z0-9_-]/g, '_');

  const KIND = [
    [/^дәріс/i, 'lec', 'fa-file-lines'], [/^практ/i, 'prac', 'fa-laptop-code'], [/кері байланыс/i, 'fb', 'fa-comment-dots'],
    [/бағалау/i, 'ev', 'fa-star'], [/тест/i, 'ev', 'fa-square-poll-horizontal']
  ];
  const kind = l => { for (const [re, c, ic] of KIND) if (re.test(l)) return [c, ic]; return /жүктеу/i.test(l) ? ['go', 'fa-download'] : ['go', 'fa-circle-play']; };
  const linkHTML = l => {
    const [c, ic] = kind(l.label);
    if (!l.href) return `<span class="lk ${c} off" title="Материал жақында қосылады"><i class="fa-solid ${ic}"></i>${esc(l.label)}</span>`;
    const ext = /^https?:/.test(l.href);
    return `<a class="lk ${c}" href="${esc(l.href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}><i class="fa-solid ${ic}"></i>${esc(l.label)}</a>`;
  };

  $('#head').innerHTML = `
    <div style="display:flex;gap:22px;align-items:flex-start;flex-wrap:wrap">
      <div class="ico" style="--c:${m.color};width:72px;height:72px;font-size:1.8rem;margin:0"><i class="fa-solid ${m.icon}"></i></div>
      <div style="flex:1;min-width:260px">
        <span class="pill b">${esc(m.code)}</span>${m.custom ? ' <span class="pill g">оқытушы қосқан пән</span>' : ''}${m.sem ? ' <span class="pill y">' + esc(m.sem) + '</span>' : ''}${+m.hours ? ' <span class="pill">' + (+m.hours) + ' сағат</span>' : ''}
        <h1 style="font-size:clamp(1.5rem,3.4vw,2.4rem);margin:12px 0 10px">${esc(m.title)}</h1>
        <p style="max-width:780px">${esc(m.desc)}</p>
        <div style="max-width:420px"><div style="display:flex;justify-content:space-between;font-size:.82rem;color:var(--muted);margin-bottom:8px"><span>Оқу прогресі</span><span id="pTxt"></span></div><div class="progress"><i id="pBar"></i></div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px"><a class="btn sm" href="oyyndar.html?pack=${encodeURIComponent(id)}"><i class="fa-solid fa-gamepad"></i> Ойнап қайталау</a><a class="btn ghost sm" href="test.html?s=${encodeURIComponent(id)}"><i class="fa-solid fa-square-poll-horizontal"></i> Тест</a><a class="btn ghost sm" href="keri.html?m=${encodeURIComponent(id)}"><i class="fa-solid fa-comments"></i> Кері байланыс</a></div>
      </div></div>`;

  /* Оқытушы құралдары тақтасы */
  if (isT) {
    $('.toolbar').insertAdjacentHTML('afterend', `<div class="th-bar" id="tBar"><div><b><i class="fa-solid fa-chalkboard-user" style="color:var(--cyan)"></i> Оқытушы құралдары</b><small>Бөлім ашу, тақырып қосу/өшіру, әр тақырыпқа дәріс материалы, практикалық тапсырма және файл (docx, pdf, pptx, xlsx, jpg, png).</small></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn sm" data-act="sec"><i class="fa-solid fa-folder-plus"></i> Жаңа бөлім</button><button class="btn sm" data-act="topic"><i class="fa-solid fa-plus"></i> Тақырып қосу</button><button class="btn ghost sm" data-act="mat"><i class="fa-solid fa-cloud-arrow-up"></i> Материал қосу</button><label class="chip" style="cursor:pointer"><input type="checkbox" id="tHid" style="margin-right:6px">Өшірілгендер</label></div></div>`);
    $('#upMod').classList.add('hidden');
  }

  /* ---------- Тақырыптар тізімі ---------- */
  const matCount = key => (M ? M.count(id, key) : 0) + TE.mats(id, key).length;
  function topicTools(t, i, j) {
    if (!isT) return '';
    if (t.hidden) return `<div class="tp-tools"><button class="btn ghost sm" data-restore="t:${i}-${j}"><i class="fa-solid fa-rotate-left"></i> Қалпына келтіру</button></div>`;
    return `<div class="tp-tools"><button class="tp-b" data-add="lec" title="Дәріс материалын қосу"><i class="fa-solid fa-book-open"></i> Дәріс</button><button class="tp-b" data-add="prac" title="Практикалық тапсырма қосу"><i class="fa-solid fa-laptop-code"></i> Практика</button><button class="tp-b" data-add="mat" title="Сабақ материалын қосу (мәтін, сілтеме, файл)"><i class="fa-solid fa-paperclip"></i> Материал</button><button class="tp-b ic" data-ren="t:${i}-${j}" title="Атауын өзгерту"><i class="fa-solid fa-pen"></i></button><button class="tp-b ic dn" data-del="t:${i}-${j}" title="Тақырыпты өшіру"><i class="fa-solid fa-trash"></i></button></div>`;
  }
  function render() {
    m = window.getModule(id);
    const sh = showHid(), secs = m.sections.map((s, i) => ({ s, i })).filter(x => sh || !x.s.hidden);
    $('#side').innerHTML = '<h4>Бөлімдер</h4>' + secs.map(({ s, i }, n) => `<a href="#s-${i}" data-s="${i}" ${s.hidden ? 'style="opacity:.5"' : ''}><span class="n">${n + 1}</span><span>${esc(s.title || 'Тақырыптар')}</span></a>`).join('');
    $('#accs').innerHTML = secs.map(({ s, i }, n) => {
      const tps = s.topics.map((t, j) => ({ t, j })).filter(x => sh || !x.t.hidden || s.hidden);
      const vis = s.topics.filter(t => !t.hidden).length;
      return `<div class="acc ${n === 0 || s.custom ? 'open' : ''} ${s.hidden ? 'is-hid' : ''}" id="s-${i}">
      <button class="acc-head" aria-expanded="${n === 0}"><span class="num">${n + 1}</span><span class="tt">${esc(s.title || 'Тақырыптар')}${s.hidden ? ' <span class="pill r">өшірілген</span>' : ''}<small>${vis} тақырып · <span id="sc${i}"></span> оқылды</small></span><i class="fa-solid fa-chevron-down chev"></i></button>
      <div class="acc-body"><div>
        ${isT ? `<div class="sec-tools">${s.hidden ? `<button class="btn ghost sm" data-restore="s:${i}"><i class="fa-solid fa-rotate-left"></i> Бөлімді қалпына келтіру</button>` : `<button class="tp-b" data-addtopic="${i}"><i class="fa-solid fa-plus"></i> Осы бөлімге тақырып</button><button class="tp-b" data-ren="s:${i}"><i class="fa-solid fa-pen"></i> Бөлім атауы</button><button class="tp-b dn" data-del="s:${i}"><i class="fa-solid fa-trash"></i> Бөлімді өшіру</button>`}</div>` : ''}
        ${tps.map(({ t, j }) => {
          const key = i + '-' + j, mc = matCount(key);
          return `<div class="topic ${ModuleProgress.isDone(id, key) ? 'done' : ''} ${t.hidden ? 'is-hid' : ''}" id="t-${i}-${j}" data-k="${key}" data-text="${esc(t.title.toLowerCase())}">
          <button class="chk" aria-label="Оқылды деп белгілеу" title="Оқылды деп белгілеу"><i class="fa-solid fa-check"></i></button>
          <div style="flex:1;min-width:0"><div class="tn">${esc(t.title)}${t.custom ? ' <span class="pill g" style="font-size:.66rem">жаңа</span>' : ''}${t.hidden ? ' <span class="pill r" style="font-size:.66rem">өшірілген</span>' : ''}</div>
            <div class="links">${t.links.map(linkHTML).join('')}${mc ? `<a class="lk go" href="dars.html?m=${encodeURIComponent(id)}&s=${i}&t=${j}&tab=files"><i class="fa-solid fa-paperclip"></i>Материалдар (${mc})</a>` : ''}</div>
            ${topicTools(t, i, j)}</div>
        </div>`;
        }).join('') || '<p style="color:var(--faint);padding:12px 4px;margin:0">Бұл бөлімде әзірге тақырып жоқ.' + (isT ? ' «Осы бөлімге тақырып» батырмасын басыңыз.' : '') + '</p>'}</div></div></div>`;
    }).join('') || '<div class="empty"><i class="fa-regular fa-folder-open"></i><h3>Бөлім жоқ</h3>' + (isT ? '<p>«Жаңа бөлім» батырмасы арқылы бірінші бөлімді ашыңыз.</p>' : '') + '</div>';
    refreshProgress(); spyAll(); if (window.I18N) I18N.set(I18N.lang);
  }
  const refreshProgress = () => {
    const tot = ModuleProgress.total(id), d = ModuleProgress.done(id), p = tot ? Math.round(d / tot * 100) : 0;
    $('#pBar').style.width = p + '%'; $('#pTxt').textContent = `${d}/${tot} · ${p}%`;
    m.sections.forEach((s, i) => { const c = s.topics.filter((t, j) => !t.hidden && ModuleProgress.isDone(id, i + '-' + j)).length; const el = $('#sc' + i); if (el) el.textContent = `${c}/${s.topics.filter(t => !t.hidden).length}`; });
  };

  $('#accs').addEventListener('click', e => {
    const head = e.target.closest('.acc-head');
    if (head) { const a = head.parentElement; const o = a.classList.toggle('open'); head.setAttribute('aria-expanded', o); return; }
    const chk = e.target.closest('.chk');
    if (chk) {
      const row = chk.closest('.topic'), on = ModuleProgress.toggle(id, row.dataset.k);
      row.classList.toggle('done', on); refreshProgress();
      if (on) toast('Тақырып оқылды деп белгіленді');
      return;
    }
    if (!isT) return;
    const add = e.target.closest('[data-add]'); if (add) return openMat(add.closest('.topic').dataset.k, add.dataset.add);
    const at = e.target.closest('[data-addtopic]'); if (at) return openTopic(+at.dataset.addtopic);
    const ren = e.target.closest('[data-ren]'); if (ren) return rename(ren.dataset.ren);
    const del = e.target.closest('[data-del]'); if (del) return hide(del.dataset.del, true);
    const rs = e.target.closest('[data-restore]'); if (rs) return hide(rs.dataset.restore, false);
  });
  $('#expand').onclick = () => $$('.acc').forEach(a => a.classList.add('open'));
  $('#collapse').onclick = () => $$('.acc').forEach(a => a.classList.remove('open'));

  /* Іздеу */
  const hl = (txt, q) => { if (!q) return esc(txt); const i = txt.toLowerCase().indexOf(q); return i < 0 ? esc(txt) : esc(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + q.length)) + '</mark>' + esc(txt.slice(i + q.length)); };
  $('#mq').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase(); let any = false;
    $$('.acc').forEach(acc => {
      let cnt = 0;
      $$('.topic', acc).forEach(row => { const [i, j] = row.dataset.k.split('-').map(Number), t = m.sections[i].topics[j], hit = !q || t.title.toLowerCase().includes(q); row.classList.toggle('hidden', !hit); if (hit) cnt++; const tn = $('.tn', row); tn.innerHTML = hl(t.title, q) + (t.custom ? ' <span class="pill g" style="font-size:.66rem">жаңа</span>' : ''); });
      acc.classList.toggle('hidden', !!q && cnt === 0);
      if (q && cnt) acc.classList.add('open'); if (cnt) any = true;
    });
    $('#none').classList.toggle('hidden', any || !q);
  });

  /* Бүйірлік навигация + scroll-spy */
  $('#side').addEventListener('click', e => { const a = e.target.closest('a[data-s]'); if (!a) return; e.preventDefault(); const s = $('#s-' + a.dataset.s); if (!s) return; s.classList.add('open'); s.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  let spy = null;
  function spyAll() {
    if (spy) spy.disconnect();
    spy = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { $$('#side a').forEach(a => a.classList.toggle('on', a.dataset.s === en.target.id.slice(2))); } }), { rootMargin: '-30% 0px -60% 0px' });
    $$('.acc').forEach(a => spy.observe(a));
  }

  /* #t-i-j сілтемесі (іздеу палитрасынан) */
  function goHash() {
    const mt = location.hash.match(/^#t-(\d+)-(\d+)$/); if (!mt) return;
    const acc = $('#s-' + mt[1]), row = $('#t-' + mt[1] + '-' + mt[2]); if (!row) return;
    acc.classList.add('open');
    setTimeout(() => { row.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.style.transition = 'background .4s'; row.style.background = 'rgba(124,92,255,.22)'; setTimeout(() => row.style.background = '', 1800); }, 150);
  }
  addEventListener('hashchange', goHash);

  /* =====================================================================
     Оқытушы: өңдеу терезелері
     ===================================================================== */
  function modal(html, w) {
    const ov = document.createElement('div'); ov.className = 'overlay center'; ov.innerHTML = `<form class="modal" style="width:min(${w || 600}px,100%)" novalidate>${html}</form>`;
    document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
    const close = () => { ov.classList.remove('open'); setTimeout(() => ov.remove(), 250); };
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    ov.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
    const f = ov.querySelector('form'); f.close = close; return f;
  }
  const mhead = (ic, t) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h3 style="margin:0"><i class="fa-solid ${ic}" style="color:var(--cyan)"></i> ${t}</h3><button type="button" class="icon-btn" data-x aria-label="Жабу"><i class="fa-solid fa-xmark"></i></button></div>`;
  const mfoot = btn => `<div class="msg err" data-msg role="status"></div><div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px"><button type="button" class="btn ghost" data-x>Болдырмау</button><button class="btn" type="submit"><i class="fa-solid fa-check"></i> ${btn || 'Сақтау'}</button></div>`;
  const err = (f, t) => { const el = f.querySelector('[data-msg]'); el.textContent = t; el.className = 'msg err'; };
  const visSecs = () => m.sections.map((s, i) => ({ s, i })).filter(x => !x.s.hidden);
  const topicOpts = sel => visSecs().map(({ s, i }) => `<optgroup label="${esc(s.title || 'Тақырыптар')}">${s.topics.map((t, j) => t.hidden ? '' : `<option value="${i}-${j}" ${sel === i + '-' + j ? 'selected' : ''}>${esc(t.title.slice(0, 90))}</option>`).join('')}</optgroup>`).join('');

  /* Жаңа бөлім */
  function openSec() {
    const f = modal(`${mhead('fa-folder-plus', 'Жаңа бөлім ашу')}<p style="font-size:.88rem;margin:8px 0 0">${esc(m.code)} · ${esc(m.short)}</p>
      <label class="lbl" for="nsT">Бөлім атауы *</label><input class="field" id="nsT" maxlength="160" placeholder="Мысалы: 6-бөлім. Деректер қоры негіздері">
      <label class="lbl" for="nsTp">Тақырыптар (әр жолға біреу, міндетті емес)</label><textarea class="field" id="nsTp" rows="5" placeholder="6.1 Деректер қоры ұғымы&#10;6.2 Кестелер және өрістер"></textarea>${mfoot('Бөлім ашу')}`);
    setTimeout(() => f.querySelector('#nsT').focus(), 60);
    f.addEventListener('submit', e => {
      e.preventDefault(); const title = f.querySelector('#nsT').value.replace(/\s+/g, ' ').trim(); if (title.length < 2) return err(f, 'Бөлім атауын жазыңыз.');
      const sec = TE.save({ uid: TE.uid('sec'), kind: 'sec', m: id, title });
      f.querySelector('#nsTp').value.split('\n').map(x => x.trim()).filter(Boolean).forEach((t, n) => TE.save({ uid: TE.uid('tp'), kind: 'topic', m: id, sec: 'c' + sec.uid, title: t, ts: Date.now() + n + 1 }));
      f.close(); render(); toast('Жаңа бөлім ашылды', 'fa-folder-plus');
      const i = window.getModule(id).sections.length - 1; setTimeout(() => { const el = $('#s-' + i); if (el) { el.classList.add('open'); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 120);
    });
  }
  /* Жаңа тақырып */
  function openTopic(si) {
    const vs = visSecs(); if (!vs.length) { toast('Алдымен бөлім ашыңыз', 'fa-circle-exclamation'); return openSec(); }
    const f = modal(`${mhead('fa-plus', 'Тақырып қосу')}
      <label class="lbl" for="ntS">Бөлім</label><select class="field" id="ntS">${vs.map(({ s, i }) => `<option value="${i}" ${i === si ? 'selected' : ''}>${esc(s.title || 'Тақырыптар')}</option>`).join('')}</select>
      <label class="lbl" for="ntT">Тақырып атауы * <small style="color:var(--faint)">(бірнеше тақырып болса — әр жолға біреу)</small></label><textarea class="field" id="ntT" rows="3"></textarea>
      <label class="lbl" for="ntL">Дәріс сілтемесі (Google Drive т.б., міндетті емес)</label><input class="field" id="ntL" type="url" placeholder="https://…">
      <label class="lbl" for="ntP">Практикалық жұмыс сілтемесі (міндетті емес)</label><input class="field" id="ntP" type="url" placeholder="https://…">
      <p style="font-size:.8rem;color:var(--faint);margin:10px 0 0">Тақырып қосылған соң, оның жанындағы «Дәріс», «Практика», «Материал» батырмалары арқылы мәтін мен файл қосасыз.</p>${mfoot('Қосу')}`);
    setTimeout(() => f.querySelector('#ntT').focus(), 60);
    f.addEventListener('submit', e => {
      e.preventDefault(); const titles = f.querySelector('#ntT').value.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (!titles.length) return err(f, 'Тақырып атауын жазыңыз.');
      const lu = f.querySelector('#ntL').value.trim(), pu = f.querySelector('#ntP').value.trim();
      if ((lu && !/^https?:\/\//.test(lu)) || (pu && !/^https?:\/\//.test(pu))) return err(f, 'Сілтеме https:// деп басталуы керек.');
      const i = +f.querySelector('#ntS').value, s = m.sections[i], ref = s.ref;
      const links = [...(lu ? [{ label: 'Дәріс', href: lu }] : []), ...(pu ? [{ label: 'Практикалық жұмыс', href: pu }] : [])];
      titles.forEach((t, n) => TE.save({ uid: TE.uid('tp'), kind: 'topic', m: id, sec: ref, title: t, links, ts: Date.now() + n }));
      f.close(); render(); toast(titles.length > 1 ? titles.length + ' тақырып қосылды' : 'Тақырып қосылды', 'fa-check');
      const j = window.getModule(id).sections[i].topics.length - 1; setTimeout(() => { location.hash = '#t-' + i + '-' + j; goHash(); }, 120);
    });
  }
  /* Атауын өзгерту: 's:<i>' немесе 't:<i>-<j>' */
  function target(ref) {
    const [k, v] = ref.split(':');
    if (k === 's') { const i = +v, s = m.sections[i]; return { k, i, obj: s, rec: s.custom ? TE.get(s.custom) : null, ovr: 'ovr_' + uidOf(id) + '_s' + i, oref: 's' + i }; }
    const [i, j] = v.split('-').map(Number), t = m.sections[i].topics[j];
    return { k, i, j, obj: t, rec: t.custom ? TE.get(t.custom) : null, ovr: 'ovr_' + uidOf(id) + '_' + i + '-' + j, oref: i + '-' + j };
  }
  const ovrRec = x => TE.get(uidOf(x.ovr)) || { uid: x.ovr, kind: 'ovr', m: id, ref: x.oref };
  function rename(ref) {
    const x = target(ref);
    const f = modal(`${mhead('fa-pen', x.k === 's' ? 'Бөлім атауын өзгерту' : 'Тақырып атауын өзгерту')}<label class="lbl" for="rnT">Жаңа атауы</label><textarea class="field" id="rnT" rows="2" maxlength="220"></textarea>${mfoot()}`, 520);
    f.querySelector('#rnT').value = x.obj.title; setTimeout(() => f.querySelector('#rnT').select(), 60);
    f.addEventListener('submit', e => {
      e.preventDefault(); const t = f.querySelector('#rnT').value.replace(/\s+/g, ' ').trim(); if (t.length < 2) return err(f, 'Атауын жазыңыз.');
      if (x.rec) { x.rec.title = t; TE.save(x.rec); } else { const o = ovrRec(x); o.title = t; TE.save(o); }
      f.close(); render(); toast('Атауы өзгертілді', 'fa-pen');
    });
  }
  function hide(ref, on) {
    const x = target(ref);
    if (on && !confirm(x.k === 's' ? `«${x.obj.title}» бөлімін және оның тақырыптарын өшіресіз бе?\nБілім алушылар оны көрмейді. Кейін «Өшірілгендер» арқылы қалпына келтіруге болады.` : `«${x.obj.title}» тақырыбын өшіресіз бе?\nКейін «Өшірілгендер» арқылы қалпына келтіруге болады.`)) return;
    if (x.rec) { x.rec.hidden = on ? 1 : 0; TE.save(x.rec); } else { const o = ovrRec(x); o.hidden = on ? 1 : 0; TE.save(o); }
    render(); toast(on ? (x.k === 's' ? 'Бөлім өшірілді' : 'Тақырып өшірілді') : 'Қалпына келтірілді', on ? 'fa-trash' : 'fa-rotate-left');
  }
  /* Материал қосу: дәріс / практика / сабақ материалы */
  function openMat(key, type) {
    if (!visSecs().some(x => x.s.topics.some(t => !t.hidden))) return toast('Алдымен тақырып қосыңыз', 'fa-circle-exclamation');
    const T = { lec: 'Дәріс материалын қосу', prac: 'Практикалық тапсырма қосу', mat: 'Сабақ материалын қосу' };
    const f = modal(`${mhead('fa-cloud-arrow-up', '<span id="mmT">' + T[type || 'mat'] + '</span>')}
      <label class="lbl" for="mmTp">Тақырып</label><select class="field" id="mmTp">${topicOpts(key)}</select>
      <label class="lbl">Материал түрі</label><div class="chips" id="mmK" style="margin:0">${Object.entries(M.CATS).map(([k, v]) => `<button type="button" class="chip ${k === (type || 'mat') ? 'on' : ''}" data-k="${k}"><i class="fa-solid ${v[1]}"></i> ${v[0]}</button>`).join('')}</div>
      <label class="lbl" for="mmN">Атауы</label><input class="field" id="mmN" maxlength="120" placeholder="Мысалы: 3-дәріс. Желілік хаттамалар">
      <label class="lbl" for="mmX">Мәтіні <small style="color:var(--faint)">(дәріс конспектісі, тапсырма шарты, нұсқаулық — міндетті емес)</small></label><textarea class="field" id="mmX" rows="7" placeholder="Мәтінді осында жазыңыз немесе қойыңыз. Бос жол — жаңа абзац; «- » деп басталған жол — тізім."></textarea>
      <label class="lbl" for="mmU">Сілтеме (міндетті емес)</label><input class="field" id="mmU" type="url" placeholder="https://…">
      <label class="lbl" for="mmF">Файлдар: docx, pdf, pptx, xlsx, jpg, png (40 МБ-қа дейін)</label>
      <label class="mm-drop" id="mmD"><input id="mmF" type="file" accept="${M.ACCEPT}" multiple><i class="fa-solid fa-cloud-arrow-up"></i><span>Файлдарды осында сүйреңіз немесе басып таңдаңыз</span></label><div id="mmL" class="mm-list"></div>
      ${mfoot('Қосу')}<p style="font-size:.76rem;color:var(--faint);margin:10px 0 0">Файл осы құрылғыда сақталады; 700 КБ-қа дейінгілері басқа құрылғыларға да жетеді (Firebase қосылса).</p>`, 640);
    let cat = type || 'mat', files = [];
    const paintFiles = () => { f.querySelector('#mmL').innerHTML = files.map((x, n) => { const k = M.kindOf(x.name), ic = M.ICON[k] || M.ICON.file; return `<div><i class="fa-solid ${ic[0]}" style="color:${ic[1]}"></i><span>${esc(x.name)}</span><small>${x.size > 1048576 ? (x.size / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(x.size / 1024)) + ' КБ'}</small><button type="button" data-rmf="${n}" aria-label="Алып тастау"><i class="fa-solid fa-xmark"></i></button></div>`; }).join(''); };
    const addFiles = list => { [...list].forEach(x => { if (!M.OK.test(x.name)) toast(x.name + ': формат қолдау таппайды', 'fa-circle-exclamation'); else if (x.size > M.MAX) toast(x.name + ': 40 МБ-тан үлкен', 'fa-circle-exclamation'); else files.push(x); }); paintFiles(); };
    f.querySelector('#mmF').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
    const d = f.querySelector('#mmD');
    ['dragenter', 'dragover'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.add('on'); }));
    ['dragleave', 'drop'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.remove('on'); }));
    d.addEventListener('drop', e => addFiles(e.dataTransfer.files));
    f.addEventListener('click', e => {
      const k = e.target.closest('[data-k]'); if (k) { cat = k.dataset.k; $$('#mmK .chip', f).forEach(c => c.classList.toggle('on', c === k)); f.querySelector('#mmT').textContent = T[cat]; }
      const r = e.target.closest('[data-rmf]'); if (r) { files.splice(+r.dataset.rmf, 1); paintFiles(); }
    });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const k = f.querySelector('#mmTp').value, title = f.querySelector('#mmN').value.trim(), text = f.querySelector('#mmX').value.trim(), url = f.querySelector('#mmU').value.trim();
      if (!k) return err(f, 'Тақырыпты таңдаңыз.');
      if (url && !/^https?:\/\//.test(url)) return err(f, 'Сілтеме https:// деп басталуы керек.');
      if (!text && !url && !files.length) return err(f, 'Мәтін жазыңыз, сілтеме қойыңыз немесе файл таңдаңыз.');
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Сақталуда…';
      try {
        if (text || url) TE.save({ uid: TE.uid('mat'), kind: 'mat', m: id, key: k, type: cat, title: title || M.CATS[cat][0], text, url, by: Portal.Auth.user().fullname });
        for (const x of files) await M.add(id, k, x, files.length === 1 && !text && title ? title : '', { cat });
      } catch (er) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check"></i> Қосу'; return err(f, er.message); }
      f.close(); render(); toast('Материал қосылды' + (files.length ? ` (${files.length} файл)` : ''), 'fa-cloud-arrow-up');
      const [i, j] = k.split('-'); setTimeout(() => { location.hash = '#t-' + i + '-' + j; goHash(); }, 100);
    });
  }

  if (isT) {
    $('#tBar').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (a === 'sec') openSec(); else if (a === 'topic') openTopic(); else openMat('', 'mat'); });
    $('#tHid').addEventListener('change', render);
  }
  render(); goHash(); reveal();
  addEventListener('portal-sync', e => { if (!e.detail || [TE.KEY, 'portal_files_v1'].includes(e.detail.key)) { if (!document.querySelector('.overlay.open')) render(); } });
})();
