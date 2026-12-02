(function () {
  const { $, $$, esc, toast, reveal, Auth } = Portal;
  const me = Auth.require(); if (!me) return;
  const isT = me.role === 'teacher';
  const GC = window.GameCore, PG = window.PortalGames, TA = window.TopicArt;
  const q = new URLSearchParams(location.search);
  let packId = null, hero = null;
  const LAST = 'portal_game_lastpack';
  const art = p => TA ? TA.hero(p.art || p.id) : '';
  const artImg = (p, cls) => TA ? `<img class="${cls}" src="${TA.uri(art(p))}" alt="" draggable="false">` : '';

  /* ---------- XP карточкасы ---------- */
  function xpCard() {
    const s = GC.state(), L = GC.level(s.xp), st = GC.streak(s), got = Object.keys(s.badges).length;
    $('#xpCard').innerHTML = `<div style="display:flex;gap:22px;align-items:center;flex-wrap:wrap">
      <div class="g-lvl"><b>${L.level}</b><small>деңгей</small></div>
      <div style="flex:1;min-width:220px"><div style="display:flex;justify-content:space-between;font-size:.84rem;color:var(--muted);margin-bottom:8px"><span><b style="color:var(--text)">${s.xp}</b> XP</span><span>келесі деңгейге: ${L.need - L.into} XP</span></div><div class="progress"><i style="width:${L.into / L.need * 100}%"></i></div></div>
      <div class="g-chips" style="margin:0"><span class="pill ${st >= 2 ? 'y' : ''}">🔥 ${st} күн</span><span class="pill">🎮 ${s.plays} ойын</span><span class="pill">🏆 ${got}/${GC.BADGES.length}</span></div></div>`;
  }

  /* ---------- Пакеттер (суретті карточкалар) ---------- */
  function packs() {
    const list = GC.allPacks();
    $('#packs').innerHTML = list.map(p => {
      const nq = GC.available(p), kind = p.kind === 'subject' ? 'Пән' : p.kind === 'sample' ? 'Үлгі' : 'Менің';
      return `<button class="${packId === p.id ? 'on' : ''}" data-p="${esc(p.id)}" style="--c:${p.color}"><span class="pi pi-art">${artImg(p, 'pk-img') || `<i class="fa-solid ${p.icon}"></i>`}</span><span><b>${esc(p.short)}</b><small>${kind} · ${p.terms.length} термин · ${nq} сұрақ</small></span>${p.kind === 'custom' && isT ? `<span class="cnt" data-del="${esc(p.id)}" title="Жою" role="button" aria-label="Жою"><i class="fa-solid fa-trash"></i></span>` : ''}</button>`;
    }).join('') + (!isT ? '' : `<button data-new style="--c:#a78bfa;border-style:dashed"><span class="pi"><i class="fa-solid fa-plus"></i></span><span><b>Өз тақырыбым</b><small>⚡ AI автомат · промпт · қолмен</small></span></button>`);
  }
  function select(id, game, quiet) {
    const p = GC.findPack(id); if (!p) return;
    packId = id; PG.stop(); packs(); try { localStorage.setItem(LAST, id); } catch (e) { }
    $('#gameSec').classList.remove('hidden');
    $('#activeBadge').innerHTML = `<span class="pill b" style="font-size:.9rem;padding:8px 16px">${artImg(p, 'pk-badge')}<span>Белсенді тақырып: <b style="color:var(--text);margin-left:4px">${esc(p.title)}</b></span></span>${p.module ? `<a class="btn ghost sm" style="margin-left:10px" href="module.html?m=${esc(p.module)}">Теория</a><a class="btn ghost sm" style="margin-left:6px" href="test.html?s=${esc(p.module)}">Тест</a>` : ''}`;
    tabs(null); $('#gMount').innerHTML = '<div class="empty"><i class="fa-solid fa-gamepad"></i>Жоғарыдағы ойындардың бірін таңдаңыз.</div>';
    history.replaceState(null, '', '?pack=' + encodeURIComponent(id));
    if (hero) hero.setPack(p.art || p.id);
    if (game) play(game);
    else if (!quiet) $('#gameSec').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- Ойын галереясы ---------- */
  function gcard(g, active, i) {
    const best = packId ? (GC.state().best[packId + ':' + g.id] || 0) : 0, p = packId && GC.findPack(packId);
    return `<button class="gx-card${g.d3 ? ' d3' : ''}${active === g.id ? ' on' : ''}" data-g="${g.id}" style="--c:${g.c}">
      <span class="gx-art"><i class="fa-solid ${g.ic}"></i>${p && g.d3 ? artImg(p, 'gx-pack') : ''}${g.d3 ? '<span class="gx-3d">3D</span>' : ''}<span class="gx-n">${i}</span></span>
      <span class="gx-body"><b>${esc(g.n)}</b><small>${esc(g.t)}</small><em>${esc(g.d)}</em>
        <span class="gx-foot">${g.d3 ? '<span class="gx-st"><u>1</u><u>2</u><u>3</u> кезең</span>' : '<span></span>'}${best ? `<span class="gx-best">🏅 ${best}</span>` : '<span class="gx-play">Ойнау ▶</span>'}</span></span></button>`;
  }
  function tabs(active) {
    const d3 = PG.list.filter(g => g.d3), ww = PG.list.filter(g => g.ww), cl = PG.list.filter(g => !g.d3 && !g.ww); let n = 0;
    $('#gTabs').innerHTML = `<div class="gx-sec"><i class="fa-solid fa-cube"></i> 3D ойындар <span class="pill g">Жаңа</span></div>${d3.map(g => gcard(g, active, ++n)).join('')}<div class="gx-sec"><i class="fa-solid fa-shapes"></i> Wordwall үлгілері <span class="pill g">Жаңа</span> <small style="color:var(--muted);font-weight:500">бір мазмұн — әртүрлі шаблон</small></div>${ww.map(g => gcard(g, active, ++n)).join('')}<div class="gx-sec"><i class="fa-solid fa-gamepad"></i> Классикалық ойындар</div>${cl.map(g => gcard(g, active, ++n)).join('')}`;
  }
  function play(gid) {
    const p = GC.findPack(packId); if (!p) return;
    tabs(gid);
    PG.start(gid, p, $('#gMount'), () => { PG.stop(); tabs(null); $('#gMount').onclick = null; $('#gMount').innerHTML = '<div class="empty"><i class="fa-solid fa-gamepad"></i>Басқа ойынды таңдаңыз.</div>'; $('#gTabs').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    $('#gMount').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  $('#packs').addEventListener('click', e => {
    const del = e.target.closest('[data-del]');
    if (del) { e.stopPropagation(); if (confirm('Бұл пакетті жоясыз ба?')) { GC.deletePack(del.dataset.del); if (packId === del.dataset.del) { packId = null; PG.stop(); select(localStorage.getItem(LAST) !== del.dataset.del && GC.findPack(localStorage.getItem(LAST)) ? localStorage.getItem(LAST) : 'inf', null, true); } packs(); toast('Пакет жойылды', 'fa-trash'); } return; }
    if (e.target.closest('[data-new]') && isT) return openStudio();
    const b = e.target.closest('[data-p]'); if (b) select(b.dataset.p);
  });
  $('#gTabs').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) play(b.dataset.g); });
  $('#rndGame').onclick = () => { const g = PG.list[Math.floor(Math.random() * PG.list.length)]; toast('Кездейсоқ ойын: ' + g.n, 'fa-dice'); play(g.id); };

  /* Тақырып енгізу: бар пакетке сәйкес келсе — таңдайды, әйтпесе (оқытушыға) автомат жасаушыны ашады */
  $('#topicForm').addEventListener('submit', e => {
    e.preventDefault(); const v = $('#topicIn').value.trim(); if (!v) return toast('Алдымен тақырыпты енгізіңіз', 'fa-circle-exclamation');
    const low = v.toLowerCase(), hit = GC.allPacks().find(p => p.title.toLowerCase().includes(low) || p.short.toLowerCase().includes(low) || low.includes(p.short.toLowerCase()));
    if (hit) select(hit.id); else if (!isT) toast('Бұл тақырыпқа ойын пакеті жоқ. Тізімнен таңдаңыз.', 'fa-circle-exclamation'); else { openStudio(v); toast('Бұл тақырыпқа пакет жоқ — ойынды автоматты әзірлеңіз', 'fa-bolt'); }
  });

  /* ---------- Ойын жасаушы ---------- */
  const ov = $('#studio'), say = (el, t, ok) => { el.textContent = t; el.className = 'msg ' + (ok ? 'ok' : 'err'); };
  const SUBJ = () => GC.allPacks().filter(p => p.kind === 'subject');
  function openStudio(topic) {
    ov.classList.add('open');
    $('#auSubj').innerHTML = SUBJ().map(p => `<option value="${esc(p.id)}">${esc(p.short)}</option>`).join('') + '<option value="_">Басқа пән</option>';
    $('#auGame').innerHTML = '<option value="">Тек пакет жасау</option>' + PG.list.map(g => `<option value="${g.id}"${g.id === 'boss' ? ' selected' : ''}>${g.d3 ? '🧊 ' : ''}${esc(g.n)}</option>`).join('');
    if (packId && SUBJ().some(p => p.id === packId)) $('#auSubj').value = packId;
    if (topic) { $('#auTopic').value = topic; $('#aiTopic').value = topic; $('#hTitle').value = topic; } buildPrompt();
  }
  const closeStudio = () => ov.classList.remove('open');
  $('#stClose').onclick = closeStudio; ov.addEventListener('mousedown', e => { if (e.target === ov) closeStudio(); });
  $$('#studio [data-st]').forEach(b => b.onclick = () => { $$('#studio [data-st]').forEach(x => x.classList.toggle('on', x === b)); ['auto', 'ai', 'hand'].forEach(k => $('#st' + k[0].toUpperCase() + k.slice(1)).classList.toggle('hidden', b.dataset.st !== k)); });
  let prompt = '';
  const buildPrompt = () => { prompt = GC.aiPrompt($('#aiTopic').value.trim() || '[тақырып]', $('#aiLevel').value); };
  ['aiTopic', 'aiLevel'].forEach(id => $('#' + id).addEventListener('input', buildPrompt));
  $('#aiCopy').onclick = async () => {
    if (!$('#aiTopic').value.trim()) return say($('#aiMsg'), 'Алдымен тақырыпты жазыңыз.');
    buildPrompt(); try { await navigator.clipboard.writeText(prompt); } catch (e) { const ta = document.createElement('textarea'); ta.value = prompt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { } ta.remove(); }
    say($('#aiMsg'), 'Промпт көшірілді. AI-ға қойып, жауабын төмендегі өріске қойыңыз.', true);
  };
  $('#aiBuild').onclick = () => {
    try { const r = GC.parseAI($('#aiJson').value); const id = GC.savePack({ title: r.title, terms: r.terms, bank: r.bank, art: $('#auSubj').value !== '_' ? $('#auSubj').value : '' }); done(id, `«${r.title}»: ${r.terms.length} термин, ${r.bank.length} сұрақ`); $('#aiJson').value = ''; }
    catch (e) { say($('#aiMsg'), 'JSON оқылмады: ' + e.message + '. AI-дан тек JSON қайтаруын сұраңыз.'); }
  };
  $('#hTerms').addEventListener('input', () => { const n = GC.parseTerms($('#hTerms').value).length; $('#hCount').textContent = n ? `Танылған терминдер: ${n}` : ''; });
  $('#hBuild').onclick = () => {
    const title = $('#hTitle').value.trim(), terms = GC.parseTerms($('#hTerms').value).slice(0, 40);
    if (!title) return say($('#hMsg'), 'Тақырып атауын жазыңыз.');
    if (terms.length < 4) return say($('#hMsg'), 'Кемінде 4 термин қажет («Термин — анықтама» форматында).');
    const id = GC.savePack({ title, terms, bank: [], art: $('#auSubj').value !== '_' ? $('#auSubj').value : '' }); done(id, `«${title}»: ${terms.length} термин`); $('#hTerms').value = '';
  };
  /* ⚡ Автомат: пән + тақырып → AI → пакет → ойын */
  $('#auBuild').onclick = async () => {
    const topic = $('#auTopic').value.trim(), subj = $('#auSubj').value, sp = GC.findPack(subj), btn = $('#auBuild');
    if (!topic) return say($('#auMsg'), 'Тақырыпты жазыңыз.');
    btn.disabled = true; const t0 = Date.now(), tick = setInterval(() => { btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> AI жасап жатыр… ${Math.round((Date.now() - t0) / 1000)} с`; }, 500); say($('#auMsg'), 'Терминдер мен сұрақтар дайындалуда (әдетте 30–90 секунд)…', true);
    try {
      const r = await GC.aiGenerate(topic, { subject: sp ? sp.title : '', level: $('#auLevel').value, n: 8, art: subj !== '_' ? subj : '' });
      const id = GC.savePack({ title: r.title || topic, terms: r.terms, bank: r.bank, art: r.art }), game = $('#auGame').value; closeStudio(); packs(); xpCard();
      toast(`Ойын әзірленді: «${r.title}» — ${r.terms.length} термин, ${r.bank.length} сұрақ`, 'fa-bolt'); select(id, game || null); say($('#auMsg'), '', true);
    } catch (e) { say($('#auMsg'), 'Қате: ' + (e.name === 'AbortError' ? 'жауап тым ұзаққа созылды, қайталап көріңіз' : e.message)); }
    clearInterval(tick); btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-bolt"></i> Ойынды әзірлеу';
  };
  function done(id, msg) { closeStudio(); packs(); xpCard(); badges(); toast('Пакет жасалды: ' + msg, 'fa-wand-magic-sparkles'); select(id); }

  /* ---------- Жетістіктер ---------- */
  function badges() {
    const s = GC.state();
    $('#badges').innerHTML = GC.BADGES.map(b => { const ok = !!s.badges[b.id]; return `<div class="card feature" style="${ok ? '' : 'opacity:.5;filter:grayscale(.8)'}"><div class="ico sm" style="--c:${b.c};margin-bottom:12px"><i class="fa-solid ${b.ic}"></i></div><h3 style="font-size:1rem">${esc(b.n)}</h3><p style="font-size:.84rem">${esc(b.d)}</p>${ok ? '<span class="pill g">Алынды</span>' : '<span class="pill">Жабық</span>'}</div>`; }).join('');
  }
  /* ---------- Апталық рейтинг ---------- */
  let lbMode = 'u';
  function lb() {
    if (!window.LB) return; $('#lbWeek').textContent = '· ' + LB.week();
    const rows = lbMode === 'u' ? LB.top(null, 10) : LB.groups();
    const medal = i => ['🥇', '🥈', '🥉'][i] || (i + 1);
    $('#lbBox').innerHTML = rows.length ? rows.map((r, i) => lbMode === 'u'
      ? `<div style="display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)"><b style="width:30px;text-align:center">${medal(i)}</b><span style="flex:1">${esc(r.name)} <small style="color:var(--muted)">· ${esc(r.group || '')}</small></span><b style="font-family:var(--mono)">${r.xp} XP</b></div>`
      : `<div style="display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border)"><b style="width:30px;text-align:center">${medal(i)}</b><span style="flex:1"><b>${esc(r.group)}</b> <small style="color:var(--muted)">· ${r.n} белсенді</small></span><b style="font-family:var(--mono)">${r.avg} XP орта</b></div>`).join('')
      : '<p style="margin:0;color:var(--muted)">Бұл аптада әлі ұпай жоқ. Ойын ойнап не «Сынып жарысына» қатысып, рейтингке түс! (Барлық құрылғыдан рейтинг көру үшін онлайн синхрондау қосылуы керек.)</p>';
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-lb]'); if (!b) return; lbMode = b.dataset.lb; document.querySelectorAll('[data-lb]').forEach(x => x.classList.toggle('on', x === b)); lb(); });
  window.addEventListener('portal-sync', lb);
  window.addEventListener('portal-game-record', () => { xpCard(); badges(); packs(); lb(); if (!PG.running) tabs(null); });

  if ($('#nAll')) $('#nAll').textContent = PG.list.length;
  window.GamesPage = { select, play, refresh: () => { packs(); if (packId) select(packId, null, true); } };
  xpCard(); packs(); badges(); lb(); reveal();
  const want = q.get('pack') || localStorage.getItem(LAST) || 'inf'; select(GC.findPack(want) ? want : 'inf', GC.findPack(want) ? q.get('game') : null, true);
  /* 3D hero */
  if (window.G3 && G3.hero) G3.hero($('#hero3d'), packId).then(h => { hero = h; if (h && packId) h.setPack((GC.findPack(packId) || {}).art || packId); }).catch(() => { });
})();
