/* Қосымша 3 ойын: Бөлмеден шығу, Командалық викторина, Карточка-сұрыптау.
   Бастапқы HTML-ойындар (detektiv, viktorina, kartochka) порталдың пән пакеттерімен байланысты: ойын алдында пән таңдалады,
   мазмұн сол пәннің терминдері/тест сұрақтарынан және data/game-extra-data.js деректерінен жасалады. */
(function () {
  'use strict';
  const PG = window.PortalGames, GC = window.GameCore; if (!PG || !GC) return;
  const { esc, toast } = Portal, shuffle = GC.shuffle, E = () => window.GAME_EXTRA || {};
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, '');
  const variants = t => { const o = [norm(t)], bare = t.replace(/\s*\(.*?\)\s*/g, ' ').trim(), inner = (t.match(/\((.+?)\)/) || [])[1]; if (bare) o.push(norm(bare)); if (inner) o.push(norm(inner)); return [...new Set(o.filter(Boolean))]; };
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* =====================================================
     1. БӨЛМЕДЕН ШЫҒУ (Escape Room)
     ===================================================== */
  function buildLocks(pack) {
    const fx = (E().escapeFixed || {})[pack.id], terms = pack.terms || [], qs = GC.questions(pack, 14);
    if (terms.length < 4 && qs.length < 5) return null;
    const mkChoice = (c, title, sub) => { const o = shuffle(c.o), ans = c.o[c.a]; return { type: 'choice', title, sub, q: c.q, o, a: o.indexOf(ans), ex: c.ex || ('Дұрыс жауап: ' + ans) }; };
    const fromQ = (i, title, sub) => { const q = qs[i % Math.max(1, qs.length)]; return q ? { type: 'choice', title, sub, q: q.q, o: q.o, a: q.a, ex: q.ex } : null; };
    const L = [];
    /* 1 — таңдау */
    L.push(fx ? mkChoice(fx.choice1, 'Таңдау', 'Дұрыс жауапты таңда') : fromQ(0, 'Таңдау', 'Дұрыс жауапты таңда'));
    /* 2 — реттілік */
    const seqs = (E().seq || {})[pack.id];
    if (seqs && seqs.length) { const s = pick(seqs); let order = shuffle(s.s); if (order.every((x, i) => x === s.s[i])) order = s.s.slice().reverse(); L.push({ type: 'seq', title: 'Реттілік', sub: s.t, q: `«${s.t}» кезеңдерін дұрыс ретімен тізіңіз:`, steps: s.s, order, ex: 'Дұрыс рет: ' + s.s.join(' → ') }); }
    else if (terms.length >= 4) {
      const t = shuffle(terms), good = t.slice(0, 2).map(x => `${x[0]} — ${x[1]}`), bad = `${t[2][0]} — ${t[3][1]}`, o = shuffle([...good, bad]);
      L.push({ type: 'choice', title: 'Қателікті тап', sub: 'Бұрыс тұжырымды анықта', q: 'Төмендегі тұжырымдардың қайсысы БҰРЫС?', o, a: o.indexOf(bad), ex: `Дұрысы: ${t[2][0]} — ${t[2][1]}` });
    } else L.push(fromQ(1, 'Таңдау', 'Дұрыс жауапты таңда'));
    /* 3 — жұптау */
    if (fx) L.push(mkChoice(fx.choice3, 'Таңдау', 'Дұрыс жауапты таңда'));
    else if (terms.length >= 4) { const p = shuffle(terms).slice(0, 3); L.push({ type: 'match', title: 'Жұптау', sub: 'Терминді анықтамасымен сәйкестендір', pairs: p, defs: shuffle(p.map(x => x[1])), sel: [-1, -1, -1], ex: p.map(x => `${x[0]} — ${x[1]}`).join('\n') }); }
    else L.push(fromQ(2, 'Таңдау', 'Дұрыс жауапты таңда'));
    /* 4 — жіктеу (дұрыс / бұрыс) */
    if (fx) L.push(mkChoice(fx.choice4, 'Жіктеу', 'Дұрыс түрді анықта'));
    else if (terms.length >= 4) {
      const t = shuffle(terms), a = t[0], truth = Math.random() < .5, def = truth ? a[1] : t[1][1];
      L.push({ type: 'choice', title: 'Жіктеу', sub: 'Тұжырым дұрыс па?', q: `«${a[0]}» — ${def}. Бұл тұжырым дұрыс па?`, o: ['Дұрыс', 'Бұрыс'], a: truth ? 0 : 1, ex: `${a[0]} — ${a[1]}` });
    } else L.push(fromQ(3, 'Жіктеу', 'Дұрыс жауапты таңда'));
    /* 5 — қысқа жауап */
    if (fx) L.push({ type: 'short', title: 'Қысқа жауап', sub: 'Кодты тап', q: fx.short.q, ok: fx.short.a.map(norm), hint: '', ex: fx.short.ex });
    else {
      const ok = shuffle(terms.filter(t => { const n = [...t[0]].filter(c => /\p{L}/u.test(c)).length; return n >= 2 && n <= 22; }))[0];
      if (ok) L.push({ type: 'short', title: 'Қысқа жауап', sub: 'Терминді жаз', q: `Анықтама: «${ok[1]}». Бұл қай термин? (Терминді жазыңыз)`, ok: variants(ok[0]), hint: `${[...ok[0]][0]}… · ${[...ok[0].replace(/\s*\(.*?\)\s*/g, '')].filter(c => /\p{L}/u.test(c)).length} әріп`, ex: `Дұрыс жауап: ${ok[0]}` });
      else L.push(fromQ(4, 'Қысқа жауап', 'Дұрыс жауапты таңда'));
    }
    return L.filter(Boolean).length === 5 ? L : null;
  }

  function escapeRoom(ctx) {
    const locks = buildLocks(ctx.pack); if (!locks) return PG.lack(ctx, 'кемінде 4 термин немесе 5 сұрақ');
    const open = [false, false, false, false, false]; let cur = 0, wrongs = 0, fb = null, pickSq = [];
    const done = () => open.filter(Boolean).length;
    const sel = () => { const l = locks[cur]; return `<span class="pill y">${esc(l.sub)}</span>`; };
    function task() {
      const l = locks[cur];
      if (open[cur]) return `<div class="g-fb ok">${esc(l.ex || 'Дұрыс!').replace(/\n/g, '<br>')}</div><div class="g-actions"><button class="btn sm" data-next>${done() === 5 ? 'Есікті ашу' : 'Келесі құлып'} <i class="fa-solid fa-arrow-right"></i></button></div>`;
      if (l.type === 'choice') return PG.qCard({ q: l.q, o: l.o, a: l.a }, null, false, -1);
      if (l.type === 'seq') return `<h4 class="g-q">${esc(l.q)}</h4><div class="er-pool">${l.order.map((s, i) => `<button class="chip" data-sq="${i}" ${pickSq.includes(i) ? 'disabled' : ''}>${esc(s)}</button>`).join('')}</div><div class="er-pick">${pickSq.length ? pickSq.map((i, k) => `<span class="pill b">${k + 1}. ${esc(l.order[i])}</span>`).join('') : '<small>Қадамдарды ретімен басыңыз</small>'}</div><div class="g-actions"><button class="btn sm" data-seqcheck ${pickSq.length < l.steps.length ? 'disabled' : ''}>Тексеру</button><button class="btn ghost sm" data-seqclear>Тазалау</button></div>`;
      if (l.type === 'match') return `<h4 class="g-q">Әр терминге сәйкес анықтаманы таңдаңыз:</h4><div class="er-match">${l.pairs.map((p, k) => `<div><b>${esc(p[0])}</b><select class="field" data-m="${k}"><option value="-1">— таңдаңыз —</option>${l.defs.map((d, j) => `<option value="${j}" ${l.sel[k] === j ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></div>`).join('')}</div><div class="g-actions"><button class="btn sm" data-matchcheck>Тексеру</button></div>`;
      if (l.type === 'short') return `<h4 class="g-q">${esc(l.q)}</h4>${l.hint ? `<p class="er-hint">💡 ${esc(l.hint)}</p>` : ''}<div class="er-short"><input class="field" id="erShort" placeholder="Жауап…" autocomplete="off"><button class="btn sm" data-short>Құлыпты ашу</button></div>`;
      return '';
    }
    function draw() {
      ctx.mount.innerHTML = `<div class="g-top"><div class="g-story" style="margin:0">🚪 Есікті ашу үшін 5 құлыптың тапсырмасын орындаңыз. Тақырып: <b>${esc(ctx.pack.short)}</b></div><div class="g-score">🔓 <b>${done()}</b> / 5 · қате: <b>${wrongs}</b></div></div>
        <div class="er"><div class="er-locks">${locks.map((l, i) => `<button class="er-lock ${open[i] ? 'ok' : ''} ${cur === i ? 'on' : ''}" data-lock="${i}"><i class="fa-solid ${open[i] ? 'fa-lock-open' : 'fa-lock'}"></i><span><b>${i + 1}-құлып · ${esc(l.title)}</b><small>${esc(l.sub)}</small></span></button>`).join('')}</div>
        <div class="er-task"><span class="er-kind">${cur + 1}-тапсырма · ${esc(locks[cur].title)}</span>${task()}${fb && !open[cur] ? `<div class="g-fb bad">${esc(fb)}</div>` : ''}</div></div>`;
    }
    function unlock() {
      open[cur] = true; fb = null; draw();
      if (done() === 5) setTimeout(() => PG.finish(ctx, { game: 'escape', score: Math.max(20, 100 - wrongs * 8), max: 100, perfect: wrongs === 0, xp: 22 + Math.max(0, 20 - wrongs * 3), emoji: '🚪', title: 'Құттықтаймыз! Бөлмеден шықтыңыз!', lines: [`Барлық 5 құлып ашылды. Қате әрекет: <b>${wrongs}</b>.`] }), 900);
    }
    const bad = t => { wrongs++; fb = t; draw(); };
    ctx.mount.onclick = e => {
      const lk = e.target.closest('[data-lock]'); if (lk) { cur = +lk.dataset.lock; fb = null; pickSq = []; draw(); return; }
      if (e.target.closest('[data-next]')) { if (done() === 5) return; const nx = open.findIndex((o, i) => !o && i > cur); cur = nx >= 0 ? nx : open.findIndex(o => !o); fb = null; pickSq = []; draw(); return; }
      const l = locks[cur]; if (open[cur]) return;
      const o = e.target.closest('[data-o]'); if (o && l.type === 'choice') { +o.dataset.o === l.a ? unlock() : bad('Қате жауап! Қайта байқап көріңіз.'); return; }
      const sq = e.target.closest('[data-sq]'); if (sq && l.type === 'seq') { pickSq.push(+sq.dataset.sq); draw(); return; }
      if (e.target.closest('[data-seqclear]')) { pickSq = []; fb = null; draw(); return; }
      if (e.target.closest('[data-seqcheck]')) { const ok = pickSq.every((i, k) => l.order[i] === l.steps[k]); if (ok) unlock(); else { pickSq = []; bad('Реттілік қате. Қайта көріңіз.'); } return; }
      if (e.target.closest('[data-matchcheck]')) { const ok = l.pairs.every((p, k) => l.defs[l.sel[k]] === p[1]); ok ? unlock() : bad('Кейбір жұптар сәйкес емес. Қайта тексеріңіз.'); return; }
      if (e.target.closest('[data-short]')) { const v = norm(ctx.mount.querySelector('#erShort').value); if (!v) return; l.ok.includes(v) ? unlock() : bad('Қате! Басқаша жазып көріңіз.'); return; }
    };
    ctx.mount.onchange = e => { const s = e.target.closest('[data-m]'); if (s) locks[cur].sel[+s.dataset.m] = +s.value; };
    ctx.mount.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'erShort') { e.preventDefault(); const b = ctx.mount.querySelector('[data-short]'); if (b) b.click(); } };
    draw();
  }

  /* =====================================================
     2. КОМАНДАЛЫҚ ВИКТОРИНА (Jeopardy командалармен)
     ===================================================== */
  function buildCats(pack) {
    const fixed = (E().quizFixed || {})[pack.id];
    if (fixed) return fixed.map(c => ({ n: c.n, c: c.c, items: c.q.map(([q, a]) => ({ q, a })) }));
    const terms = shuffle(pack.terms || []), half = Math.ceil(terms.length / 2), A = terms.slice(0, half), B = terms.slice(half);
    const mk = (arr, f) => arr.map(f);
    const pools = [
      { n: 'Терминді ата', c: '#f97316', p: mk(A, t => ({ q: `Анықтама: «${t[1]}». Бұл қай термин?`, a: t[0] })) },
      { n: 'Анықтаманы айт', c: '#6366f1', p: mk(B, t => ({ q: `«${t[0]}» термині нені білдіреді?`, a: t[1] })) },
      { n: 'Тест сұрақтары', c: '#10b981', p: mk(shuffle(pack.bank || []), b => ({ q: b.q, a: b.c })) },
      { n: 'Аралас', c: '#a855f7', p: [] }
    ];
    const total = pools.reduce((n, x) => n + x.p.length, 0); if (total < 4) return null;
    const rows = Math.max(1, Math.min(3, Math.floor(total / 4)));
    const left = [];
    pools.forEach(x => { left.push(...x.p.slice(rows)); x.items = x.p.slice(0, rows); });
    shuffle(left);
    pools.forEach(x => { while (x.items.length < rows && left.length) x.items.push(left.pop()); });
    return pools.filter(x => x.items.length).map(x => ({ n: x.n, c: x.c, items: x.items }));
  }
  const TEAM_COL = ['#3b82f6', '#10b981', '#a855f7', '#f59e0b'];
  function teamQuiz(ctx) {
    const cats = buildCats(ctx.pack); if (!cats) return PG.lack(ctx, 'кемінде 4 термин немесе сұрақ');
    const rows = Math.max(...cats.map(c => c.items.length)), max = cats.reduce((n, c) => n + c.items.reduce((m, _, i) => m + (i + 1) * 100, 0), 0);
    const teams = [1, 2, 3, 4].map(i => ({ n: i + '-команда', s: 0 })); let nT = 3, used = new Set(), open = null, showA = false;
    const act = () => teams.slice(0, nT);
    function draw() {
      const left = cats.reduce((n, c) => n + c.items.length, 0) - used.size;
      ctx.mount.innerHTML = `<div class="g-top"><div class="g-story" style="margin:0">Командаларға бөлініп ойнаңыз: оқытушы сұрақты оқиды, жауапты көрсетеді және ұпайды берген командаға басады.</div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label class="lbl" style="margin:0" for="tq-n">Командалар:</label><select class="field" id="tq-n" style="width:auto">${[2, 3, 4].map(n => `<option ${n === nT ? 'selected' : ''}>${n}</option>`).join('')}</select><button class="btn ghost sm" data-reset><i class="fa-solid fa-rotate-right"></i> Қайта бастау</button></div></div>
        <div class="tq-teams">${act().map((t, i) => `<div class="tq-team" style="--c:${TEAM_COL[i]}"><input value="${esc(t.n)}" data-name="${i}" aria-label="Команда аты"><b>${t.s}</b><small>балл</small><div><button class="btn ghost sm" data-adj="${i}" data-d="-50">−50</button><button class="btn ghost sm" data-adj="${i}" data-d="50">+50</button></div></div>`).join('')}</div>
        <div class="tq-board" style="--n:${cats.length}">${cats.map((c, ci) => `<div class="tq-col" style="--c:${c.c}"><div class="tq-head">${esc(c.n)}</div>${c.items.map((_, ri) => { const k = ci + '-' + ri, u = used.has(k); return `<button class="tq-cell" data-c="${ci}" data-r="${ri}" ${u ? 'disabled' : ''}>${u ? '✓' : (ri + 1) * 100}</button>`; }).join('')}</div>`).join('')}</div>
        ${open ? panel() : ''}
        <div class="g-actions"><button class="btn ${left === 0 ? '' : 'ghost'}" data-end><i class="fa-solid fa-flag-checkered"></i> Ойынды аяқтау${left === 0 ? '' : ` (қалды ${left})`}</button></div>`;
    }
    function panel() {
      const c = cats[open.ci], it = c.items[open.ri];
      return `<div class="g-panel-in tq-panel"><div style="display:flex;gap:8px;flex-wrap:wrap"><span class="pill b">${esc(c.n)}</span><span class="pill y">${(open.ri + 1) * 100} балл</span></div><h4 class="g-q" style="margin-top:14px">${esc(it.q)}</h4>
        ${showA ? `<div class="g-fb ok"><b>Дұрыс жауап:</b> ${esc(it.a)}</div>` : ''}
        <div class="tq-actions"><button class="btn ghost sm" data-ans>${showA ? 'Жауапты жасыру' : 'Жауапты көрсету'}</button><span style="margin-left:auto;font-size:.8rem;color:var(--muted)">Балл беру:</span>${act().map((t, i) => `<button class="btn sm" style="background:${TEAM_COL[i]};color:#fff" data-award="${i}">${esc(t.n)}</button>`).join('')}<button class="btn ghost sm" data-skip>Ешкім</button></div></div>`;
    }
    ctx.mount.onclick = e => {
      const cell = e.target.closest('.tq-cell'); if (cell && !open) { open = { ci: +cell.dataset.c, ri: +cell.dataset.r }; showA = false; draw(); const p = ctx.mount.querySelector('.tq-panel'); if (p) p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      const adj = e.target.closest('[data-adj]'); if (adj) { teams[+adj.dataset.adj].s += +adj.dataset.d; draw(); return; }
      if (e.target.closest('[data-ans]')) { showA = !showA; draw(); return; }
      const aw = e.target.closest('[data-award]'); if (aw) { teams[+aw.dataset.award].s += (open.ri + 1) * 100; used.add(open.ci + '-' + open.ri); open = null; showA = false; draw(); return; }
      if (e.target.closest('[data-skip]')) { used.add(open.ci + '-' + open.ri); open = null; showA = false; draw(); return; }
      if (e.target.closest('[data-reset]')) { teams.forEach(t => t.s = 0); used.clear(); open = null; draw(); return; }
      if (e.target.closest('[data-end]')) {
        const r = act().slice().sort((a, b) => b.s - a.s);
        if (!used.size && !r.some(t => t.s)) return toast('Алдымен бірнеше сұрақ ойнаңыз', 'fa-circle-exclamation');
        PG.finish(ctx, { game: 'teamquiz', score: r[0].s, max, xp: 8 + used.size * 3, emoji: '🏆', title: r[0].s === r[1].s && r[0].s ? 'Тең ойын!' : `Жеңімпаз: ${r[0].n}`, lines: [r.map((t, i) => `${i + 1}. <b>${esc(t.n)}</b> — ${t.s} балл`).join('<br>'), `Ашылған сұрақ: ${used.size}.`] });
      }
    };
    ctx.mount.onchange = e => {
      const n = e.target.closest('#tq-n'); if (n) { nT = +n.value; draw(); return; }
      const nm = e.target.closest('[data-name]'); if (nm) teams[+nm.dataset.name].n = nm.value.trim() || (+nm.dataset.name + 1) + '-команда';
    };
    draw();
  }

  /* =====================================================
     3. КАРТОЧКА-СҰРЫПТАУ (Drag & Drop)
     ===================================================== */
  function sortGame(ctx) {
    const set = (E().sort || {})[ctx.pack.id];
    if (!set) { ctx.mount.innerHTML = '<div class="empty"><i class="fa-solid fa-circle-exclamation"></i><h3>Бұл пакетте жіктеу деректері жоқ</h3><p>«Карточка-сұрыптау» ойыны пән пакеттерімен жұмыс істейді (АКТ, Компьютер, Веб, Scratch, Информатика, Жасанды интеллект). Басқа пәнді таңдаңыз.</p></div>'; return; }
    const cards = set.cats.flatMap(c => c.items.map((it, i) => ({ id: c.id + i, name: it[0], desc: it[1], ic: it[2], lv: it[3], cat: c.id }))), N = cards.length;
    const S = { place: {}, selected: null, checked: false };
    const lvCls = l => l === 'Жеңіл' ? 'lv-e' : l === 'Орташа' ? 'lv-m' : l === 'Күрделі' ? 'lv-h' : '';
    const cardHTML = c => { const st = S.checked ? (S.place[c.id] === c.cat ? ' ok' : ' bad') : ''; return `<div class="sc-card${S.selected === c.id ? ' sel' : ''}${st}" draggable="${S.checked ? 'false' : 'true'}" data-id="${c.id}"><span class="sc-ic"><i class="fa-solid ${c.ic}"></i></span><span class="sc-t"><b>${esc(c.name)}</b><small>${esc(c.desc)}</small></span>${c.lv ? `<em class="${lvCls(c.lv)}">${c.lv}</em>` : ''}</div>`; };
    const pool = shuffle(cards).map(c => c.id);
    function draw() {
      const inZone = z => cards.filter(c => S.place[c.id] === z), free = pool.map(id => cards.find(c => c.id === id)).filter(c => !S.place[c.id]);
      const ok = cards.filter(c => S.place[c.id] === c.cat).length;
      ctx.mount.innerHTML = `<div class="g-top"><div class="g-story" style="margin:0">«${esc(set.title)}»: карточканы жылжытып немесе басып таңдап, дұрыс санатқа орналастырыңыз.</div><div class="g-score">${S.checked ? `Нәтиже: <b>${ok} / ${N}</b>` : `<b>${free.length}</b> қалды`}</div></div>
        <div class="sc"><div class="sc-pool" data-zone="pool"><h5><i class="fa-solid fa-layer-group"></i> Карточкалар банкі</h5>${free.map(cardHTML).join('') || '<small>Барлық карточка орналастырылды</small>'}</div>
        <div class="sc-cats">${set.cats.map(c => `<div class="sc-cat" style="--c:${c.c}"><h5><i class="fa-solid ${c.ic}"></i> ${esc(c.n)}<small>${esc(c.en || '')}</small></h5><div class="sc-zone" data-zone="${c.id}">${inZone(c.id).map(cardHTML).join('')}</div></div>`).join('')}</div></div>
        ${S.checked ? `<div class="g-fb ${ok === N ? 'ok' : ok >= N * .65 ? '' : 'bad'}" style="margin-top:14px">${ok === N ? '🎉 Тамаша! Барлық карточка дұрыс сұрыпталды.' : ok >= N * .65 ? `👍 Жақсы: ${ok} дұрыс. Қызыл карточкаларды қайта қарап шығыңыз.` : `💡 ${ok} дұрыс. Қызыл карточкалардың анықтамаларына мән беріп, теорияны қайталаңыз.`}</div>` : ''}
        <div class="g-actions">${S.checked ? `<button class="btn" data-fin><i class="fa-solid fa-flag-checkered"></i> Аяқтау және XP алу</button>` : `<button class="btn" data-check><i class="fa-solid fa-check-circle"></i> Тексеру</button>`}<button class="btn ghost" data-reset><i class="fa-solid fa-rotate-right"></i> Қайта бастау</button></div>`;
    }
    const move = (id, zone) => { if (S.checked) return; if (zone === 'pool') delete S.place[id]; else S.place[id] = zone; S.selected = null; draw(); };
    ctx.mount.onclick = e => {
      const card = e.target.closest('.sc-card');
      if (card && !S.checked) { S.selected = S.selected === card.dataset.id ? null : card.dataset.id; draw(); return; }
      const z = e.target.closest('[data-zone]'); if (z && S.selected && !S.checked && !card) { move(S.selected, z.dataset.zone); return; }
      if (e.target.closest('[data-check]')) {
        if (Object.keys(S.place).length < N) return toast(`Алдымен барлық карточканы орналастырыңыз (қалды ${N - Object.keys(S.place).length})`, 'fa-circle-exclamation');
        S.checked = true; S.selected = null; draw(); if (cards.every(c => S.place[c.id] === c.cat) && window.confetti) window.confetti({ particleCount: 90, spread: 70 }); return;
      }
      if (e.target.closest('[data-reset]')) { S.place = {}; S.checked = false; S.selected = null; draw(); return; }
      if (e.target.closest('[data-fin]')) { const ok = cards.filter(c => S.place[c.id] === c.cat).length; PG.finish(ctx, { game: 'sort', score: ok, max: N, perfect: ok === N, xp: 6 + ok * 2, emoji: ok === N ? '🏅' : '🗂️', title: ok === N ? 'Мінсіз сұрыптау!' : 'Сұрыптау аяқталды', lines: [`Дұрыс орналастырылған карточка: <b>${ok}</b> / ${N}.`] }); }
    };
    ctx.mount.ondragstart = e => { const c = e.target.closest('.sc-card'); if (!c || S.checked) return; e.dataTransfer.setData('text/plain', c.dataset.id); c.classList.add('drag'); };
    ctx.mount.ondragend = e => { const c = e.target.closest('.sc-card'); if (c) c.classList.remove('drag'); ctx.mount.querySelectorAll('.over').forEach(x => x.classList.remove('over')); };
    ctx.mount.ondragover = e => { const z = e.target.closest('[data-zone]'); if (z) { e.preventDefault(); z.classList.add('over'); } };
    ctx.mount.ondragleave = e => { const z = e.target.closest('[data-zone]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('over'); };
    ctx.mount.ondrop = e => { const z = e.target.closest('[data-zone]'); if (!z) return; e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, z.dataset.zone); };
    draw();
  }

  [
    { id: 'escape', n: 'Бөлмеден шығу', ic: 'fa-door-open', c: '#f59e0b', t: '5 құлып · қауіпсіздік', d: 'Таңдау, реттілік, жұптау, жіктеу және қысқа жауап құлыптарын аша отырып, бөлмеден шық.', run: escapeRoom },
    { id: 'teamquiz', n: 'Командалық викторина', ic: 'fa-people-group', c: '#6366f1', t: '2–4 команда · Jeopardy', d: 'Командаларға бөлініп, санаттар мен құны әртүрлі сұрақтарды таңда; оқытушы ұпай береді.', run: teamQuiz },
    { id: 'sort', n: 'Карточка-сұрыптау', ic: 'fa-layer-group', c: '#22c55e', t: 'Drag & Drop · 12 карточка', d: 'Ұғымдарды тиісті санаттарға жылжытып орналастыр, нәтижені тексер.', run: sortGame }
  ].forEach(g => { if (!PG.list.find(x => x.id === g.id)) PG.list.push(g); });
})();
