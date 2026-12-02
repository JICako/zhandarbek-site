/* Кері байланыс (keri.html): оқытушы ↔ білім алушы арасындағы тақырыптық өтініштер мен жазысу.
   Деректер: portal_fb_v1 (PortalSync арқылы алмасады, Firebase қосылса — құрылғылар арасында).
     { kind:'th', uid, m, s, t, topic, mcode, sid, sname, group, cat, subject, rating, status:'new'|'answered'|'closed', lastTs, lastFrom, lastText, cnt }
     { kind:'msg', uid, th, from:'student'|'teacher'|'sys', by, text, att:{ name, type, data }, ts }
   Оқылғандар: portal_fb_seen_v1 { userId: { threadUid: ts } }.
   Тақырыпқа берілген жұлдыз «Бағалау» бетінің статистикасына да (portal_ratings_v2) түседі. */
(function () {
  const { $, $$, esc, toast, Auth, reveal, store } = Portal;
  const me = Auth.require(); if (!me) return;
  const isT = me.role === 'teacher', S = window.PortalSync, K = 'portal_fb_v1', SEEN = 'portal_fb_seen_v1', ROLE = isT ? 'teacher' : 'student';
  if (!S) { $('#main').innerHTML = '<div class="kb-empty">Синхрондау модулі жүктелмеді.</div>'; return; }
  const q = new URLSearchParams(location.search);
  const CATS = [['q', 'Сұрақ', 'fa-circle-question'], ['unc', 'Түсініксіз жер', 'fa-puzzle-piece'], ['task', 'Тапсырма бойынша', 'fa-list-check'], ['idea', 'Ұсыныс', 'fa-lightbulb'], ['bug', 'Техникалық ақау', 'fa-triangle-exclamation'], ['op', 'Пікір', 'fa-comment']];
  const T_CATS = [['info', 'Хабарландыру', 'fa-bullhorn'], ['task', 'Тапсырма бойынша', 'fa-list-check'], ['praise', 'Мақтау', 'fa-thumbs-up'], ['warn', 'Ескерту', 'fa-triangle-exclamation'], ['q', 'Сұрақ', 'fa-circle-question']];
  const CAT = Object.fromEntries([...CATS, ...T_CATS].map(c => [c[0], c]));
  const ST = { new: ['Жауап күтуде', 'y'], answered: ['Жауап берілді', 'g'], closed: ['Шешілді', 'b'] };
  const QUICK = ['Рахмет, сұрағың орынды!', 'Дәрістің осы бөлімін қайта оқып шық.', 'Келесі сабақта толық түсіндіремін.', 'Тапсырманы түзетіп, қайта жібер.', 'Жарайсың, дұрыс бағыттасың!', 'Ескертуіңе рахмет, түзеттім.'];

  /* ---------- Деректер ---------- */
  const all = () => S.list(K);
  const threads = () => all().filter(r => r.kind === 'th' && (isT || r.sid === me.id)).sort((a, b) => (b.lastTs || b.ts) - (a.lastTs || a.ts));
  const msgsOf = uid => all().filter(r => r.kind === 'msg' && r.th === uid).sort((a, b) => a.ts - b.ts);
  const seenMap = () => (store.get(SEEN, {})[me.id] || {});
  const markSeen = uid => { const a = store.get(SEEN, {}); (a[me.id] = a[me.id] || {})[uid] = Date.now(); store.set(SEEN, a); try { dispatchEvent(new CustomEvent('portal-sync', { detail: { key: SEEN } })); } catch (e) { } };
  const isUnread = t => t.lastFrom && t.lastFrom !== ROLE && t.lastFrom !== 'sys' && (t.lastTs || 0) > (seenMap()[t.uid] || 0);
  const fmtDT = ts => new Date(ts).toLocaleString('kk-KZ', { dateStyle: 'short', timeStyle: 'short' });
  const ago = ts => { const s = (Date.now() - ts) / 1000; return s < 60 ? 'жаңа ғана' : s < 3600 ? Math.floor(s / 60) + ' мин бұрын' : s < 86400 ? Math.floor(s / 3600) + ' сағ бұрын' : s < 604800 ? Math.floor(s / 86400) + ' күн бұрын' : new Date(ts).toLocaleDateString('kk-KZ'); };
  const trunc = (s, n) => (s = String(s || '')).length > n ? s.slice(0, n - 1) + '…' : s;
  const ini = n => (n || '?').trim().charAt(0).toUpperCase();

  /* Пәндер мен тақырыптар */
  const mods = window.PORTAL_MODULES.map(m => window.getModule(m.id));
  const topicTitle = (mid, s, t) => { const m = mods.find(x => x.id === mid) || window.getModule(mid); const tp = m && m.sections[s] && m.sections[s].topics[t]; return tp ? tp.title : ''; };
  const ctx = (() => { const mid = q.get('m'); if (!mid) return null; const m = mods.find(x => x.id === mid); if (!m) return null; const s = q.get('s'), t = q.get('t'); const has = s !== null && t !== null && m.sections[+s] && m.sections[+s].topics[+t]; return { m: mid, mod: m, s: has ? +s : null, t: has ? +t : null, title: has ? m.sections[+s].topics[+t].title : '' }; })();
  const sameTopic = th => ctx && th.m === ctx.m && (ctx.s === null || (th.s === ctx.s && th.t === ctx.t));

  /* Студенттер (оқытушы үшін) */
  const STU = Auth.students();
  const groups = [...new Set([...(window.PORTAL_GROUPS_INFO || []).map(g => g.id), ...STU.map(s => s.group)])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'kk'));

  /* ---------- Беттің басы ---------- */
  if (ctx) {
    $('#crumbs').innerHTML = `<a href="index.html">Басты бет</a><i class="fa-solid fa-chevron-right"></i><a href="teoria.html">Теория</a><i class="fa-solid fa-chevron-right"></i><a href="module.html?m=${encodeURIComponent(ctx.m)}">${esc(ctx.mod.short)}</a><i class="fa-solid fa-chevron-right"></i><span>Кері байланыс</span>`;
    $('#ctx').innerHTML = `<div class="callout info" style="margin-top:16px;max-width:900px"><i class="fa-solid fa-bookmark"></i><div><p style="margin:0"><b>${esc(ctx.mod.code)} · ${esc(ctx.mod.short)}</b>${ctx.title ? '<br>' + esc(ctx.title) : ''}</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${ctx.title ? `<a class="btn ghost sm" href="dars.html?m=${encodeURIComponent(ctx.m)}&s=${ctx.s}&t=${ctx.t}"><i class="fa-solid fa-book-open"></i> Дәріске оралу</a>` : ''}<a class="btn ghost sm" href="module.html?m=${encodeURIComponent(ctx.m)}${ctx.title ? '#t-' + ctx.s + '-' + ctx.t : ''}"><i class="fa-solid fa-layer-group"></i> Тақырыптар</a>${ctx.title ? `<a class="btn ghost sm" href="bagalau.html?m=${encodeURIComponent(ctx.m)}&s=${ctx.s}&t=${ctx.t}"><i class="fa-solid fa-star"></i> Бағалау</a>` : ''}</div></div></div>`;
  }
  if (isT) {
    $('#lead').textContent = 'Білім алушылардың тақырып бойынша сұрақтары, ұсыныстары мен пікірлері. Жауап беріңіз, күйін белгілеңіз немесе өзіңіз хабарлама жіберіңіз.';
    $('#newTxt').textContent = 'Білім алушыға жазу';
    $('#kpi').classList.remove('hidden'); $('#statsBox').classList.remove('hidden');
  }

  /* ---------- Сүзгілер ---------- */
  const F = { st: '', g: '', m: '', here: !!ctx && !isT, q: '', topic: '' };
  function filtersHTML() {
    const chips = [['', 'Барлығы'], ['new', isT ? 'Жаңа' : 'Ашық'], ['answered', 'Жауап берілді'], ['closed', 'Шешілді']];
    return chips.map(([v, t]) => `<button class="chip ${F.st === v ? 'on' : ''}" data-st="${v}">${t}</button>`).join('') +
      (ctx && !isT ? `<button class="chip ${F.here ? 'on' : ''}" data-here><i class="fa-solid fa-bookmark"></i> Осы тақырып</button>` : '') +
      (isT ? `<select class="field" id="fG" aria-label="Топ"><option value="">Барлық топ</option>${groups.map(g => `<option ${F.g === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select><select class="field" id="fM" aria-label="Пән"><option value="">Барлық пән</option>${mods.map(m => `<option value="${esc(m.id)}" ${F.m === m.id ? 'selected' : ''}>${esc(m.code + ' · ' + m.short)}</option>`).join('')}</select>` : '') +
      (isT ? '<button class="chip" data-clrclosed title="«Шешілді» күйіндегі өтініштер мен олардың хаттарын өшіру"><i class="fa-solid fa-eraser"></i> Шешілгендерді тазалау</button>' : '') +
      (F.topic ? `<button class="chip on" data-cleartopic><i class="fa-solid fa-xmark"></i> ${esc(trunc(topicTitle(...F.topic.split('|').map((x, i) => i ? +x : x)), 26))}</button>` : '');
  }
  $('#filters').innerHTML = filtersHTML();
  $('#filters').addEventListener('click', e => {
    if (isT && e.target.closest('[data-clrclosed]')) {
      const th = threads().filter(t => t.status === 'closed'); if (!th.length) return toast('Шешілген өтініш жоқ', 'fa-circle-info');
      const set = new Set(th.map(t => t.uid)), ids = all().filter(r => set.has(r.uid) || (r.kind === 'msg' && set.has(r.th))).map(r => r.uid);
      if (confirm(`Шешілген ${th.length} өтінішті және олардың хаттарын өшіресіз бе? Қайтару мүмкін емес.`)) { S.removeMany(K, ids); if (set.has(cur)) { cur = null; empty(); } list(); toast('Шешілген өтініштер тазаланды', 'fa-eraser'); }
      return;
    }
    const c = e.target.closest('[data-st]'); if (c) { F.st = c.dataset.st; }
    if (e.target.closest('[data-here]')) F.here = !F.here;
    if (e.target.closest('[data-cleartopic]')) F.topic = '';
    if (c || e.target.closest('[data-here]') || e.target.closest('[data-cleartopic]')) { $('#filters').innerHTML = filtersHTML(); list(); }
  });
  $('#filters').addEventListener('change', e => { if (e.target.id === 'fG') F.g = e.target.value; if (e.target.id === 'fM') F.m = e.target.value; list(); });
  $('#q').addEventListener('input', e => { F.q = e.target.value.trim().toLowerCase(); list(); });

  const shown = () => threads().filter(t => (!F.st || t.status === F.st) && (!F.g || t.group === F.g) && (!F.m || t.m === F.m) && (!F.here || sameTopic(t)) && (!F.topic || `${t.m}|${t.s}|${t.t}` === F.topic) &&
    (!F.q || [t.subject, t.topic, t.sname, t.group, t.lastText, t.mcode].join(' ').toLowerCase().includes(F.q)));

  /* ---------- Тізім ---------- */
  let cur = null;
  function list() {
    const rows = shown();
    $('#list').innerHTML = rows.map(t => {
      const c = CAT[t.cat] || CATS[0], st = ST[t.status] || ST.new;
      return `<button class="kb-it ${cur === t.uid ? 'on' : ''}" data-th="${esc(t.uid)}">${isUnread(t) ? '<i class="dot" title="Жаңа хабарлама"></i>' : ''}<b>${esc(trunc(t.subject || t.topic || 'Өтініш', 70))}</b>
        <small>${isT ? `<i class="fa-solid fa-user"></i> ${esc(t.sname)} · ${esc(t.group || '')}` : esc(t.mcode ? t.mcode + ' · ' + trunc(t.topic || 'Жалпы', 50) : 'Жалпы')}</small>
        <small>${t.lastFrom === 'teacher' ? '<i class="fa-solid fa-reply"></i> ' : ''}${esc(trunc(t.lastText || '', 80))}</small>
        <span class="row"><span class="pill ${st[1]}">${st[0]}</span><span class="pill"><i class="fa-solid ${c[2]}"></i> ${c[1]}</span>${t.rating ? `<span class="pill y">${t.rating} ★</span>` : ''}<span style="margin-left:auto;font-size:.7rem;color:var(--faint)">${ago(t.lastTs || t.ts)}</span></span></button>`;
    }).join('') || `<div class="empty" style="padding:24px 10px"><i class="fa-regular fa-comments"></i><p style="margin:0">${threads().length ? 'Сүзгіге сай өтініш жоқ.' : isT ? 'Әзірге өтініш жоқ. Білім алушылар тақырыптағы «Кері байланыс» батырмасы арқылы жазады.' : 'Сізде әзірге өтініш жоқ. «Жаңа өтініш» батырмасын басыңыз.'}</p></div>`;
    if (isT) kpi();
  }
  $('#list').addEventListener('click', e => { const b = e.target.closest('[data-th]'); if (b) open(b.dataset.th); });

  /* ---------- Оқытушы: көрсеткіштер және тақырып статистикасы ---------- */
  function kpi() {
    const th = threads(), rated = th.filter(t => t.rating), m = all().filter(r => r.kind === 'msg');
    const resp = th.map(t => { const f = m.filter(x => x.th === t.uid && x.from === 'teacher').sort((a, b) => a.ts - b.ts)[0]; return t.cnt && f && t.lastFrom !== undefined && t.ts < f.ts ? (f.ts - t.ts) / 3600000 : null; }).filter(x => x !== null && x >= 0);
    const avgR = resp.length ? resp.reduce((a, b) => a + b, 0) / resp.length : null;
    $('#kpi').innerHTML = [[th.length, 'барлық өтініш', 'fa-inbox'], [th.filter(t => t.status === 'new').length, 'жауап күтуде', 'fa-hourglass-half'], [th.filter(t => isUnread(t)).length, 'оқылмаған', 'fa-envelope'], [th.filter(t => t.status === 'closed').length, 'шешілді', 'fa-circle-check'], [rated.length ? (rated.reduce((a, t) => a + t.rating, 0) / rated.length).toFixed(1) + ' ★' : '—', 'тақырыптар бағасы', 'fa-star'], [avgR === null ? '—' : avgR < 1 ? Math.round(avgR * 60) + ' мин' : avgR.toFixed(1) + ' сағ', 'орташа жауап уақыты', 'fa-stopwatch']]
      .map(([v, l, ic]) => `<div class="card stat" style="padding:16px"><b class="grad-text" style="font-size:1.7rem">${v}</b><span><i class="fa-solid ${ic}" style="margin-right:6px;color:var(--cyan)"></i>${l}</span></div>`).join('');
    const by = {}; th.filter(t => t.m && t.s !== null && t.s !== undefined && t.s !== '').forEach(t => { const k = `${t.m}|${t.s}|${t.t}`; (by[k] = by[k] || []).push(t); });
    const rows = Object.entries(by).map(([k, a]) => ({ k, a, title: a[0].topic, code: a[0].mcode, open: a.filter(t => t.status !== 'closed').length, r: a.filter(t => t.rating) })).sort((x, y) => y.a.length - x.a.length).slice(0, 15);
    $('#topicStats').innerHTML = rows.length ? `<div class="table-wrap"><table class="tbl kb-tbl" style="min-width:560px"><thead><tr><th>Тақырып</th><th>Өтініш</th><th>Ашық</th><th>Баға</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(trunc(r.title, 80))}</b><br><small style="color:var(--faint)">${esc(r.code || '')}</small></td><td>${r.a.length}</td><td>${r.open ? `<span class="pill y">${r.open}</span>` : '0'}</td><td>${r.r.length ? (r.r.reduce((a, t) => a + t.rating, 0) / r.r.length).toFixed(1) + ' ★' : '—'}</td><td><button class="btn ghost sm" data-topic="${esc(r.k)}">Көрсету</button></td></tr>`).join('')}</tbody></table></div>` : '<p style="margin:0;color:var(--muted)">Деректер жоқ.</p>';
  }
  $('#topicStats').addEventListener('click', e => { const b = e.target.closest('[data-topic]'); if (!b) return; F.topic = b.dataset.topic; $('#filters').innerHTML = filtersHTML(); list(); scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ---------- Тақырып таңдау өрістері ---------- */
  const modOpts = sel => mods.map(m => `<option value="${esc(m.id)}" ${m.id === sel ? 'selected' : ''}>${esc(m.code + ' · ' + m.short)}</option>`).join('');
  const topOpts = (mid, sel) => { const m = mods.find(x => x.id === mid); return '<option value="">— Жалпы (тақырыпсыз) —</option>' + (m ? window.visibleTopics(m).map(x => `<option value="${x.i}-${x.j}" ${sel === x.i + '-' + x.j ? 'selected' : ''}>${esc(trunc(x.t.title, 90))}</option>`).join('') : ''); };
  const readAtt = f => new Promise((res, rej) => { if (!f) return res(null); if (f.size > 500 * 1024) return rej(new Error('Файл 500 КБ-тан аспауы керек')); if (!/^image\/|application\/pdf/.test(f.type)) return rej(new Error('Тек сурет (jpg, png) немесе pdf')); const r = new FileReader(); r.onload = () => res({ name: f.name, type: f.type, data: r.result }); r.onerror = () => rej(new Error('Файл оқылмады')); r.readAsDataURL(f); });

  /* ---------- Жаңа өтініш / хабарлама ---------- */
  function openNew() {
    cur = null; list();
    const m0 = (ctx && ctx.m) || (mods[0] && mods[0].id), t0 = ctx && ctx.s !== null ? ctx.s + '-' + ctx.t : '';
    const cats = isT ? T_CATS : CATS;
    $('#main').innerHTML = `<form id="nf" novalidate>
      <div class="kb-head"><div><h3><i class="fa-solid fa-pen-to-square" style="color:var(--cyan)"></i> ${isT ? 'Білім алушыға хабарлама' : 'Жаңа өтініш'}</h3><small>${isT ? 'Хабарлама білім алушының «Кері байланыс» бетіне келеді және мәзірде белгі шығады.' : 'Сұрағыңыз оқытушыға жетеді; жауап келгенде мәзірде белгі шығады.'}</small></div></div>
      ${isT ? `<div class="form-grid"><div><label class="lbl" style="margin-top:0" for="nG">Топ</label><select class="field" id="nG">${groups.map(g => `<option>${esc(g)}</option>`).join('')}</select></div><div><label class="lbl" style="margin-top:0" for="nS">Білім алушы</label><select class="field" id="nS"></select></div></div>` : ''}
      <div class="form-grid"><div><label class="lbl" for="nM">Пән</label><select class="field" id="nM">${modOpts(m0)}</select></div><div><label class="lbl" for="nT">Тақырып</label><select class="field" id="nT">${topOpts(m0, t0)}</select></div></div>
      <label class="lbl">Түрі</label><div class="kb-cats" id="nC">${cats.map((c, i) => `<button type="button" class="chip ${i === 0 ? 'on' : ''}" data-c="${c[0]}"><i class="fa-solid ${c[2]}"></i> ${c[1]}</button>`).join('')}</div>
      ${isT ? '' : `<label class="lbl">Тақырыпты бағалау (міндетті емес)</label><div class="kb-stars" id="nR">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-v="${v}" aria-label="${v} жұлдыз">★</button>`).join('')}<small style="align-self:center;color:var(--muted);margin-left:8px" id="nRt"></small></div>`}
      <label class="lbl" for="nSub">Қысқаша тақырыбы (міндетті емес)</label><input class="field" id="nSub" maxlength="120" placeholder="${isT ? 'Мысалы: 3-тапсырма бойынша ескерту' : 'Мысалы: Цикл мысалы түсініксіз'}">
      <label class="lbl" for="nTx">Хабарлама *</label><textarea class="field" id="nTx" rows="6" maxlength="3000" placeholder="${isT ? 'Хабарлама мәтіні…' : 'Не түсініксіз? Қай жерде қиындық болды? Ұсынысыңыз қандай?'}"></textarea>
      <label class="lbl" for="nF">Тіркеме: сурет (jpg, png) немесе pdf, 500 КБ-қа дейін (міндетті емес)</label><input class="field" id="nF" type="file" accept=".jpg,.jpeg,.png,.pdf,image/*,application/pdf">
      <div class="msg err" id="nMsg"></div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap">${isT ? '<label class="chip" style="cursor:pointer;margin-right:auto"><input type="checkbox" id="nAll" style="margin-right:6px">Бүкіл топқа жіберу</label>' : ''}<button class="btn" type="submit"><i class="fa-solid fa-paper-plane"></i> Жіберу</button></div>
    </form>`;
    let cat = cats[0][0], rating = 0;
    const fillStu = () => { const g = $('#nG').value; $('#nS').innerHTML = STU.filter(s => s.group === g).sort((a, b) => a.name.localeCompare(b.name, 'kk')).map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('') || '<option value="">— білім алушы жоқ —</option>'; };
    if (isT) { if (ctx) { } fillStu(); $('#nG').onchange = fillStu; $('#nAll').onchange = e => { $('#nS').disabled = e.target.checked; }; }
    $('#nM').onchange = e => { $('#nT').innerHTML = topOpts(e.target.value, ''); };
    $('#nC').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; $$('#nC .chip').forEach(x => x.classList.toggle('on', x === b)); };
    const RT = ['', 'Өте нашар', 'Нашар', 'Орташа', 'Жақсы', 'Тамаша!'];
    if (!isT) $('#nR').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; rating = +b.dataset.v === rating ? 0 : +b.dataset.v; $$('#nR button').forEach(x => x.classList.toggle('on', +x.dataset.v <= rating)); $('#nRt').textContent = RT[rating] || ''; };
    $('#nf').addEventListener('submit', async e => {
      e.preventDefault(); const bad = t => { $('#nMsg').textContent = t; };
      const text = $('#nTx').value.trim(); if (text.length < 3) return bad('Хабарлама мәтінін жазыңыз.');
      let att = null; try { att = await readAtt($('#nF').files[0]); } catch (er) { return bad(er.message); }
      const mid = $('#nM').value, tv = $('#nT').value, [s, t] = tv ? tv.split('-').map(Number) : [null, null];
      const mod = mods.find(x => x.id === mid), topic = tv ? topicTitle(mid, s, t) : '';
      const base = { kind: 'th', m: mid, s, t, topic, mcode: mod ? mod.code : '', cat, subject: $('#nSub').value.trim() || trunc(text.split('\n')[0], 80) };
      const now = Date.now(); let targets;
      if (isT) { const g = $('#nG').value; targets = $('#nAll').checked ? STU.filter(x => x.group === g) : STU.filter(x => x.id === $('#nS').value); if (!targets.length) return bad('Білім алушыны таңдаңыз.'); }
      else targets = [{ id: me.id, name: me.fullname, group: me.group }];
      let last = null;
      targets.forEach((st, i) => {
        const th = S.upsert(K, Object.assign({}, base, { uid: 'th_' + st.id + '_' + (now + i).toString(36), sid: st.id, sname: st.name, group: st.group || '', rating: isT ? 0 : rating, status: isT ? 'answered' : 'new', lastTs: now, lastFrom: ROLE, lastText: trunc(text, 140), cnt: 1, by: me.fullname, ts: now }));
        S.upsert(K, { uid: 'fm_' + th.uid + '_0', kind: 'msg', th: th.uid, from: ROLE, by: me.fullname, text, att, ts: now });
        markSeen(th.uid); last = th;
      });
      /* Тақырып бағасы «Бағалау» бетінің статистикасына да жазылады */
      if (!isT && rating && tv) {
        const day = new Date().toISOString().slice(0, 10), uid = `f_${me.id}_${mid}_${s}_${t}_${day}`;
        if (!S.list('portal_ratings_v2').some(r => r.uid === uid)) S.upsert('portal_ratings_v2', { uid, id: me.id, m: mid, s, t, topic, stars: rating, crit: {}, light: '', tags: [], comment: text.slice(0, 500), name: me.fullname, anon: false, role: 'student', group: me.group || '', ts: now, day });
      }
      if (!isT && window.GameCore) try { GameCore.award(3, 'кері байланыс үшін'); } catch (er) { }
      toast(targets.length > 1 ? targets.length + ' білім алушыға жіберілді' : 'Жіберілді', 'fa-paper-plane');
      F.st = ''; $('#filters').innerHTML = filtersHTML(); open(last.uid);
    });
    if (window.I18N) I18N.set(I18N.lang);
  }
  $('#newBtn').onclick = openNew;

  /* ---------- Өтінішті ашу (жазысу) ---------- */
  const msgHTML = x => {
    if (x.from === 'sys') return `<div class="kb-sys">${esc(x.text)} · ${fmtDT(x.ts)}</div>`;
    const mine = x.from === ROLE, att = x.att && x.att.data ? (/^image\//.test(x.att.type) ? `<img src="${esc(x.att.data)}" alt="${esc(x.att.name)}" data-zoom>` : `<a class="att" href="${esc(x.att.data)}" download="${esc(x.att.name)}"><i class="fa-solid fa-file-pdf"></i> ${esc(x.att.name)}</a>`) : '';
    return `<div class="kb-m ${mine ? 'me' : ''}"><span class="who">${x.from === 'teacher' ? '<i class="fa-solid fa-chalkboard-user"></i> ' : '<i class="fa-solid fa-user-graduate"></i> '}${esc(mine ? 'Сіз' : x.by || (x.from === 'teacher' ? 'Оқытушы' : 'Білім алушы'))}</span>${esc(x.text)}${att}<span class="tm">${fmtDT(x.ts)}</span></div>`;
  };
  function head(t) {
    const c = CAT[t.cat] || CATS[0], st = ST[t.status] || ST.new;
    return `<div><h3>${esc(t.subject || 'Өтініш')}</h3><small>${t.mcode ? esc(t.mcode) + ' · ' : ''}${esc(t.topic || 'Жалпы сұрақ')}</small>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><span class="pill ${st[1]}">${st[0]}</span><span class="pill"><i class="fa-solid ${c[2]}"></i> ${c[1]}</span>${t.rating ? `<span class="pill y">Тақырып бағасы: ${t.rating} ★</span>` : ''}${isT ? `<span class="pill b"><i class="fa-solid fa-user"></i> ${esc(t.sname)} · ${esc(t.group || '')}</span>` : ''}</div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${t.m && t.s !== null && t.s !== undefined ? `<a class="btn ghost sm" href="dars.html?m=${encodeURIComponent(t.m)}&s=${t.s}&t=${t.t}"><i class="fa-solid fa-book-open"></i> Тақырып</a>` : ''}${isT && t.m && t.s !== null && t.s !== undefined ? `<a class="btn ghost sm" href="bagalau.html?m=${encodeURIComponent(t.m)}&s=${t.s}&t=${t.t}" title="Білім алушыны бағалау"><i class="fa-solid fa-star"></i> Бағалау</a>` : ''}
      ${t.status === 'closed' ? '<button class="btn ghost sm" data-reopen><i class="fa-solid fa-rotate-left"></i> Қайта ашу</button>' : '<button class="btn sm" data-close><i class="fa-solid fa-circle-check"></i> Шешілді</button>'}${isT ? '<button class="btn ghost sm" data-delth title="Өтінішті жою"><i class="fa-solid fa-trash"></i></button>' : ''}</div>`;
  }
  function open(uid) {
    const t = threads().find(x => x.uid === uid); if (!t) return openNew();
    cur = uid; markSeen(uid); list();
    $('#main').innerHTML = `<div class="kb-head" id="kbHead">${head(t)}</div><div class="kb-msgs" id="msgs">${msgsOf(uid).map(msgHTML).join('')}</div>
      <form class="kb-compose" id="rf" novalidate>${t.status === 'closed' ? '<p style="margin:0 0 8px;font-size:.82rem;color:var(--muted)"><i class="fa-solid fa-circle-info"></i> Өтініш шешілді деп белгіленген. Жазсаңыз, ол қайта ашылады.</p>' : ''}
        ${isT ? `<div class="kb-quick">${QUICK.map(x => `<button type="button" class="chip" data-quick="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
        <textarea class="field" id="rTx" maxlength="3000" placeholder="Жауап жазыңыз… (Ctrl+Enter — жіберу)"></textarea>
        <div style="display:flex;gap:10px;align-items:center;margin-top:8px;flex-wrap:wrap"><input class="field" id="rF" type="file" accept=".jpg,.jpeg,.png,.pdf,image/*,application/pdf" style="flex:1;min-width:200px;max-width:340px" aria-label="Тіркеме"><span class="msg err" id="rMsg" style="margin:0"></span><button class="btn" type="submit" style="margin-left:auto"><i class="fa-solid fa-paper-plane"></i> Жіберу</button></div></form>`;
    const box = $('#msgs'); box.scrollTop = box.scrollHeight;
    $('#rTx').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#rf').requestSubmit(); } });
    $('#rf').addEventListener('submit', async e => {
      e.preventDefault(); const text = $('#rTx').value.trim(); if (!text) return $('#rMsg').textContent = 'Мәтін жазыңыз.';
      let att = null; try { att = await readAtt($('#rF').files[0]); } catch (er) { return $('#rMsg').textContent = er.message; }
      send(uid, text, att); $('#rTx').value = ''; $('#rF').value = ''; $('#rMsg').textContent = '';
    });
    if (window.I18N) I18N.set(I18N.lang);
  }
  function send(uid, text, att) {
    const t = threads().find(x => x.uid === uid); if (!t) return;
    const now = Date.now(), n = (t.cnt || msgsOf(uid).length) + 1;
    S.upsert(K, { uid: 'fm_' + uid + '_' + now.toString(36), kind: 'msg', th: uid, from: ROLE, by: me.fullname, text, att, ts: now });
    Object.assign(t, { status: isT ? 'answered' : 'new', lastTs: now, lastFrom: ROLE, lastText: trunc(text, 140), cnt: n }); S.upsert(K, t); markSeen(uid);
    refreshOpen(); list(); toast('Жіберілді', 'fa-paper-plane');
  }
  function setStatus(uid, status) {
    const t = threads().find(x => x.uid === uid); if (!t) return; const now = Date.now();
    S.upsert(K, { uid: 'fm_' + uid + '_s' + now.toString(36), kind: 'msg', th: uid, from: 'sys', by: me.fullname, text: (status === 'closed' ? 'Шешілді деп белгіленді' : 'Қайта ашылды') + ' (' + (isT ? 'оқытушы' : 'білім алушы') + ')', ts: now });
    t.status = status; S.upsert(K, t); open(uid); toast(status === 'closed' ? 'Шешілді деп белгіленді' : 'Қайта ашылды', 'fa-circle-check');
  }
  function refreshOpen() {
    if (!cur || !$('#msgs')) return; const t = threads().find(x => x.uid === cur); if (!t) return;
    const box = $('#msgs'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    box.innerHTML = msgsOf(cur).map(msgHTML).join(''); $('#kbHead').innerHTML = head(t);
    if (atEnd) box.scrollTop = box.scrollHeight; markSeen(cur);
  }
  $('#main').addEventListener('click', e => {
    const qk = e.target.closest('[data-quick]'); if (qk) { const ta = $('#rTx'); ta.value = (ta.value ? ta.value + ' ' : '') + qk.dataset.quick; ta.focus(); return; }
    if (e.target.closest('[data-close]')) return setStatus(cur, 'closed');
    if (e.target.closest('[data-reopen]')) return setStatus(cur, 'new');
    if (e.target.closest('[data-delth]') && confirm('Өтінішті және оның барлық хабарламаларын жоясыз ба?')) { msgsOf(cur).forEach(x => S.remove(K, x.uid)); S.remove(K, cur); cur = null; list(); empty(); toast('Өтініш жойылды', 'fa-trash'); return; }
    const z = e.target.closest('[data-zoom]'); if (z) { const w = window.open(); if (w) w.document.write('<img src="' + z.src + '" style="max-width:100%">'); }
  });
  function empty() {
    $('#main').innerHTML = `<div class="kb-empty"><div><i class="fa-regular fa-comments"></i><h3 style="margin:0 0 6px">${isT ? 'Өтінішті таңдаңыз' : 'Кері байланыс'}</h3><p style="margin:0 0 14px">${isT ? 'Сол жақтағы тізімнен өтінішті ашыңыз немесе білім алушыға жаңа хабарлама жазыңыз.' : 'Сол жақтан өтінішті ашыңыз немесе жаңасын жазыңыз.'}</p><button class="btn sm" data-new><i class="fa-solid fa-pen-to-square"></i> ${isT ? 'Білім алушыға жазу' : 'Жаңа өтініш'}</button></div></div>`;
    $('#main [data-new]').onclick = openNew;
  }

  /* ---------- Бастау ---------- */
  list();
  const th0 = q.get('th') && threads().find(t => t.uid === q.get('th'));
  if (th0) open(th0.uid);
  else if (!isT && ctx) { const here = threads().filter(sameTopic); if (here.length && ctx.s !== null) open(here[0].uid); else openNew(); }
  else if (isT) { const un = threads().find(isUnread); un ? open(un.uid) : empty(); }
  else empty();
  reveal();

  /* Жаңа хабарламалар: PortalSync (басқа құрылғы) және басқа қойынды */
  addEventListener('portal-sync', e => { if (e.detail && e.detail.key && e.detail.key !== K) return; list(); refreshOpen(); });
  setInterval(() => { if (!document.hidden && S.url && S.url()) S.sync(); }, 8000);
})();
