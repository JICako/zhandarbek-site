/* 7 интерактивті ойын. Әр ойын: start(ctx) — ctx.pack, ctx.mount, ctx.cleanup(fn), ctx.menu() */
(function () {
  'use strict';
  const { esc, store, toast } = Portal;
  const GC = window.GameCore, shuffle = GC.shuffle;
  const LET_KZ = 'АӘБВГҒДЕЁЖЗИЙКҚЛМНҢОӨПРСТУҰҮФХҺЦЧШЩЪЫІЬЭЮЯ'.split(''), LET_EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const hearts = (n, max) => Array.from({ length: max }, (_, i) => `<span class="g-heart ${i < n ? '' : 'lost'}">❤</span>`).join('');
  const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  let cleanups = [], current = null;
  function stop() { cleanups.forEach(f => { try { f(); } catch (e) { } }); cleanups = []; }

  const lack = (ctx, what) => { ctx.mount.innerHTML = `<div class="empty"><i class="fa-solid fa-circle-exclamation"></i><h3>Мазмұн жеткіліксіз</h3><p>Бұл ойынға ${what} қажет. Тақырыпқа терминдер қосыңыз («Ойын жасаушы»).</p></div>`; return false; };

  /* Нәтиже беті + XP */
  function finish(ctx, r) {
    const rec = GC.record({ pack: ctx.pack.id, game: r.game, score: r.score, max: r.max, xp: r.xp, perfect: r.perfect });
    const pct = r.max ? Math.min(100, Math.round(r.score / r.max * 100)) : null;
    ctx.mount.innerHTML = `<div class="g-result">
      <div class="g-emoji">${r.emoji || '🏁'}</div><h3>${esc(r.title)}</h3>
      <div class="g-chips"><span class="pill b">Ұпай: ${r.score}${r.max ? ' / ' + r.max : ''}</span>${pct !== null ? `<span class="pill ${pct >= 80 ? 'g' : pct >= 50 ? 'y' : 'r'}">${pct}%</span>` : ''}<span class="pill g">+${rec.xp} XP</span></div>
      ${(r.lines || []).map(l => `<p>${l}</p>`).join('')}
      ${r.extra || ''}
      <div class="g-actions"><button class="btn" data-act="again"><i class="fa-solid fa-rotate-right"></i> Қайта ойнау</button><button class="btn ghost" data-act="menu"><i class="fa-solid fa-gamepad"></i> Басқа ойын</button></div></div>`;
    ctx.mount.onclick = e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'again') GAMES_API.start(r.game, ctx.pack, ctx.mount, ctx.menu); else ctx.menu(); };
  }

  /* Бір сұрақ карточкасының ортақ көрінісі */
  const qCard = (q, hidden, locked, chosen) => `<div class="g-qrow">${q.img && window.TopicArt ? `<img class="g-qimg" src="${TopicArt.uri(q.img)}" alt="${esc((TopicArt.names||{})[q.img]||'')}" draggable="false">` : ''}<h4 class="g-q">${esc(q.q)}</h4></div><div class="g-opts">${q.o.map((o, i) => {
    let cls = 'g-opt'; if (hidden && hidden.has(i)) cls += ' dim';
    if (locked) { if (i === q.a) cls += ' right'; else if (i === chosen) cls += ' wrong'; }
    return `<button class="${cls}" data-o="${i}" ${locked || (hidden && hidden.has(i)) ? 'disabled' : ''}><b>${'ABCD'[i]}</b><span>${esc(o)}</span></button>`;
  }).join('')}</div>`;

  /* ============ 1. ОҚИҒАЛЫ КВЕСТ ============ */
  function quest(ctx) {
    const qs = GC.questions(ctx.pack, 10);
    if (qs.length < 3) return lack(ctx, 'кемінде 4 термин немесе сұрақ');
    const a = Math.max(1, Math.floor(qs.length * 0.3));
    const levels = [
      { name: 'Қақпа', emoji: '🚪', story: 'Қақпаны ашу үшін алғашқы сұрақтарға жауап беріңіз.', qs: qs.slice(0, a), mult: 1 },
      { name: 'Лабиринт', emoji: '🌀', story: 'Лабиринтте дұрыс жолды тек білім көрсетеді.', qs: qs.slice(a, a * 2), mult: 1 },
      { name: 'Бастық', emoji: '🐉', story: 'Соңғы шайқас! Сұрақтардың ұпайы екі есе.', qs: qs.slice(a * 2), mult: 2 }
    ];
    const S = { L: 0, I: 0, lives: 3, score: 0, combo: 0, help: 2, mistakes: 0, locked: false, chosen: -1, hidden: new Set(), correct: 0 };
    const total = qs.length;
    const cur = () => levels[S.L].qs[S.I];
    function render() {
      const lv = levels[S.L], q = cur(), done = levels.slice(0, S.L).reduce((n, l) => n + l.qs.length, 0) + S.I;
      ctx.mount.innerHTML = `<div class="g-top"><div class="g-hearts">${hearts(S.lives, 3)}</div><div class="g-path">${levels.map((l, i) => `<span class="${i < S.L ? 'done' : i === S.L ? 'on' : ''}">${l.emoji}</span>`).join('<i></i>')}</div><div class="g-score"><b>${S.score}</b> ұпай${S.combo > 1 ? ` · 🔥×${S.combo}` : ''}</div></div>
        <div class="progress" style="margin:12px 0 18px"><i style="width:${done / total * 100}%"></i></div>
        <p class="g-story"><b>${lv.emoji} ${esc(lv.name)}</b> · ${esc(lv.story)} <span class="pill">${S.I + 1}/${lv.qs.length}</span></p>
        ${qCard(q, S.hidden, S.locked, S.chosen)}
        <div class="g-foot"><button class="btn ghost sm" data-help ${S.help <= 0 || S.locked ? 'disabled' : ''}><i class="fa-solid fa-wand-magic-sparkles"></i> 50/50 (${S.help})</button>
        ${S.locked ? `<div class="g-fb ${S.chosen === q.a ? 'ok' : 'bad'}">${S.chosen === q.a ? '✅ Дұрыс!' : '❌ Қате.'} ${esc(q.ex)}</div><button class="btn sm" data-next>Әрі қарай <i class="fa-solid fa-arrow-right"></i></button>` : ''}</div>`;
    }
    function answer(i) {
      if (S.locked) return; const q = cur(); S.locked = true; S.chosen = i; if (window.Weak) Weak.noteQ(q, i === q.a);
      if (i === q.a) { S.combo++; S.correct++; S.score += (10 + Math.min(S.combo - 1, 3) * 2) * levels[S.L].mult; }
      else { S.lives--; S.combo = 0; S.mistakes++; }
      render();
    }
    function next() {
      if (!S.locked) return;
      if (S.lives <= 0) return end(false);
      S.I++; if (S.I >= levels[S.L].qs.length) { S.L++; S.I = 0; if (S.L >= levels.length) return end(true); }
      S.locked = false; S.chosen = -1; S.hidden = new Set(); render();
    }
    function end(win) {
      const xp = win ? S.score / 2 + S.lives * 5 + 10 : S.score / 4;
      finish(ctx, { game: 'quest', score: S.score, max: 0, perfect: win && S.mistakes === 0, xp, emoji: win ? '🏆' : '💀', title: win ? 'Квест табысты аяқталды!' : 'Өмір таусылды',
        lines: [`Дұрыс жауап: <b>${S.correct}</b> / ${total}. Қалған өмір: ${S.lives}.`, win ? '«' + esc(ctx.pack.short) + '» бойынша барлық деңгейден өттіңіз.' : 'Қателерді қарап, қайта көріңіз — әр әрекетте сұрақтар араласады.'] });
    }
    ctx.mount.onclick = e => {
      const o = e.target.closest('[data-o]'); if (o) return answer(+o.dataset.o);
      if (e.target.closest('[data-next]')) return next();
      if (e.target.closest('[data-help]') && S.help > 0 && !S.locked) { const q = cur(); const wrong = shuffle(q.o.map((_, i) => i).filter(i => i !== q.a)).slice(0, 2); S.hidden = new Set(wrong); S.help--; render(); }
    };
    render();
  }

  /* ============ 2. ПЕРСОНАЖ РӨЛІ ============ */
  function roles(ctx) {
    const terms = ctx.pack.terms;
    if (terms.length < 4) return lack(ctx, 'кемінде 4 термин');
    const CH = [
      { id: 'expert', e: '🎓', n: 'Сарапшы', r: 'Терең талдаушы', d: 'Анықтамаға қарап дұрыс терминді табады.', m: 'Миссия: 6 анықтаманы тиісті терминмен сәйкестендір.' },
      { id: 'student', e: '🌱', n: 'Студент', r: 'Ізденуші', d: 'Карточкалармен оқып, білімін өзі тексереді.', m: 'Миссия: терминдерді оқып шық, «білемін» дегендеріңнен сынақ тапсыр.' },
      { id: 'critic', e: '🧐', n: 'Критик', r: 'Скептик', d: 'Қателер мен жалған тұжырымдарды іздейді.', m: 'Миссия: әр раундта 4 тұжырымның ішінен қатесін тап.' }
    ];
    const menu = () => { ctx.mount.innerHTML = `<p class="g-story">Персонажды таңдаңыз — әрқайсысының өз миссиясы мен ойын механикасы бар.</p><div class="grid g3">${CH.map(c => `<button class="card lift g-char" data-c="${c.id}"><div class="g-emoji">${c.e}</div><h3 style="justify-content:center">${c.n}</h3><span class="pill b">${c.r}</span><p style="margin:10px 0 0;font-size:.86rem">${c.d}</p></button>`).join('')}</div>`; ctx.mount.onclick = e => { const b = e.target.closest('[data-c]'); if (b) mission(b.dataset.c); }; };
    function mission(id) {
      const ch = CH.find(c => c.id === id), done = (score, max, lines, extra) => finish(ctx, { game: 'roles', score, max, xp: 10 + score * 1.2, emoji: ch.e, title: `${ch.n}: миссия аяқталды`, lines, extra });
      const head = (html) => `<div class="g-top"><div><b>${ch.e} ${ch.n}</b> <span class="pill b">${ch.r}</span></div><div class="g-score">${html}</div></div><p class="g-story">${ch.m}</p>`;
      if (id === 'expert') {
        const picks = shuffle(terms).slice(0, 6); let i = 0, score = 0, locked = false, chosen = -1, opts = [];
        const round = () => { const t = picks[i]; opts = shuffle([t, ...shuffle(terms.filter(x => x !== t)).slice(0, 3)]); };
        const draw = () => { const t = picks[i]; ctx.mount.innerHTML = head(`${i + 1}/${picks.length} · <b>${score}</b>`) + `<div class="g-def">${esc(t[1])}</div><div class="g-opts">${opts.map((o, k) => `<button class="g-opt ${locked ? (o === t ? 'right' : k === chosen ? 'wrong' : '') : ''}" data-o="${k}" ${locked ? 'disabled' : ''}><b>${'ABCD'[k]}</b><span>${esc(o[0])}</span></button>`).join('')}</div>${locked ? `<div class="g-foot"><div class="g-fb ${opts[chosen] === t ? 'ok' : 'bad'}">${opts[chosen] === t ? '✅ Дұрыс' : '❌ Дұрыс жауап: ' + esc(t[0])}</div><button class="btn sm" data-next>Әрі қарай</button></div>` : ''}`; };
        ctx.mount.onclick = e => { const o = e.target.closest('[data-o]'); if (o && !locked) { locked = true; chosen = +o.dataset.o; if (opts[chosen] === picks[i]) score += 10; draw(); } if (e.target.closest('[data-next]')) { i++; if (i >= picks.length) return done(score, picks.length * 10, [`${score / 10} / ${picks.length} анықтама дұрыс сәйкестендірілді.`]); locked = false; chosen = -1; round(); draw(); } };
        round(); draw();
      } else if (id === 'student') {
        const picks = shuffle(terms).slice(0, 6), known = []; let i = 0, flipped = false, phase = 1, ci = 0, score = 0, locked = false, chosen = -1, opts = [];
        const card = () => { const t = picks[i]; ctx.mount.innerHTML = head(`Карточка ${i + 1}/${picks.length}`) + `<button class="g-flash ${flipped ? 'flip' : ''}" data-flip><span class="f">${esc(t[0])}<small>Анықтаманы көру үшін басыңыз</small></span><span class="b">${esc(t[1])}</span></button><div class="g-actions"><button class="btn" data-know="1" ${flipped ? '' : 'disabled'}><i class="fa-solid fa-check"></i> Білемін</button><button class="btn ghost" data-know="0" ${flipped ? '' : 'disabled'}><i class="fa-solid fa-rotate"></i> Қайталаймын</button></div>`; };
        const check = () => { const t = known[ci]; opts = shuffle([t[1], shuffle(terms.filter(x => x !== t))[0][1]]); ctx.mount.innerHTML = head(`Сынақ ${ci + 1}/${known.length} · <b>${score}</b>`) + `<div class="g-def">«${esc(t[0])}» — қайсысы дұрыс анықтама?</div><div class="g-opts">${opts.map((o, k) => `<button class="g-opt ${locked ? (o === t[1] ? 'right' : k === chosen ? 'wrong' : '') : ''}" data-o="${k}" ${locked ? 'disabled' : ''}><b>${k + 1}</b><span>${esc(o)}</span></button>`).join('')}</div>${locked ? '<div class="g-foot"><button class="btn sm" data-next>Әрі қарай</button></div>' : ''}`; };
        const finishS = () => done(score + (picks.length - known.length) * 4, picks.length * 10, [`«Білемін» дегендер: ${known.length}, оның ішінде сынақтан өткені: <b>${score / 10}</b>.`, `Қайталауға қалғаны: ${picks.length - known.length} термин.`]);
        ctx.mount.onclick = e => {
          if (phase === 1) {
            if (e.target.closest('[data-flip]')) { flipped = true; card(); const f = ctx.mount.querySelector('.g-flash'); if (f) f.classList.add('flip'); }
            const k = e.target.closest('[data-know]'); if (k && flipped) { if (k.dataset.know === '1') known.push(picks[i]); i++; flipped = false; if (i >= picks.length) { if (!known.length) return finishS(); phase = 2; return check(); } card(); }
          } else {
            const o = e.target.closest('[data-o]'); if (o && !locked) { locked = true; chosen = +o.dataset.o; if (opts[chosen] === known[ci][1]) score += 10; check(); }
            if (e.target.closest('[data-next]')) { ci++; locked = false; chosen = -1; if (ci >= known.length) return finishS(); check(); }
          }
        };
        card();
      } else {
        const rounds = Math.min(6, terms.length); let i = 0, score = 0, locked = false, chosen = -1, set = [], bad = -1;
        const make = () => { const four = shuffle(terms).slice(0, 4); const outsiders = shuffle(terms.filter(t => !four.includes(t))); bad = Math.floor(Math.random() * 4); set = four.map((t, k) => k === bad ? { t: t[0], d: (outsiders[0] || four[(k + 1) % 4])[1], ok: false, real: t[1] } : { t: t[0], d: t[1], ok: true }); };
        const draw = () => { ctx.mount.innerHTML = head(`${i + 1}/${rounds} · <b>${score}</b>`) + `<div class="g-stmts">${set.map((s, k) => `<button class="g-stmt ${locked ? (!s.ok ? 'right' : k === chosen ? 'wrong' : '') : ''}" data-s="${k}" ${locked ? 'disabled' : ''}><b>${esc(s.t)}</b> — ${esc(s.d)}</button>`).join('')}</div>${locked ? `<div class="g-foot"><div class="g-fb ${chosen === bad ? 'ok' : 'bad'}">${chosen === bad ? '✅ Қатені таптыңыз!' : '❌ Қате тұжырым басқа еді.'} Дұрыс анықтама: «${esc(set[bad].real)}»</div><button class="btn sm" data-next>Әрі қарай</button></div>` : ''}`; };
        ctx.mount.onclick = e => { const s = e.target.closest('[data-s]'); if (s && !locked) { locked = true; chosen = +s.dataset.s; if (chosen === bad) score += 10; draw(); } if (e.target.closest('[data-next]')) { i++; if (i >= rounds) return done(score, rounds * 10, [`${score / 10} / ${rounds} қателікті таптыңыз.`]); locked = false; chosen = -1; make(); draw(); } };
        make(); draw();
      }
    }
    menu();
  }

  /* ============ 3. ҰЯШЫҚ ТАҢДАУ (Jeopardy) ============ */
  function grid(ctx) {
    const qs = GC.questions(ctx.pack, 9);
    if (qs.length < 4) return lack(ctx, 'кемінде 4 термин немесе сұрақ');
    const cells = qs.map((q, i) => ({ q, v: [100, 200, 300][Math.min(2, Math.floor(i / Math.ceil(qs.length / 3)))], st: 0 })); // st: 0 жабық, 1 дұрыс, 2 қате
    const dd = Math.floor(Math.random() * cells.length), max = cells.reduce((n, c) => n + c.v, 0);
    let score = 0, open = -1, locked = false, chosen = -1;
    function draw() {
      const left = cells.filter(c => !c.st).length;
      ctx.mount.innerHTML = `<div class="g-top"><div class="g-story" style="margin:0">Ұяшықты таңдаңыз. Қиынырақ қатарда ұпай көп. 🎲 Бір ұяшықта <b>екі еселік бонус</b> жасырылған.</div><div class="g-score"><b>${score}</b> ұпай · қалды ${left}</div></div>
        <div class="g-board" style="--cols:${Math.min(3, cells.length)}">${cells.map((c, i) => `<button class="g-cell ${c.st === 1 ? 'ok' : c.st === 2 ? 'bad' : ''}" data-i="${i}" ${c.st || open >= 0 ? 'disabled' : ''}><b>${c.st === 1 ? '✓' : c.st === 2 ? '✗' : c.v}</b><small>#${i + 1}</small></button>`).join('')}</div>
        ${open >= 0 ? `<div class="g-panel-in"><span class="pill y">Ұяшық #${open + 1} · ${cells[open].v}${open === dd ? ' × 2 🎲' : ''}</span>${qCard(cells[open].q, null, locked, chosen)}${locked ? `<div class="g-foot"><div class="g-fb ${chosen === cells[open].q.a ? 'ok' : 'bad'}">${esc(cells[open].q.ex)}</div><button class="btn sm" data-close>Жалғастыру</button></div>` : ''}</div>` : ''}`;
    }
    ctx.mount.onclick = e => {
      const c = e.target.closest('[data-i]'); if (c && open < 0) { open = +c.dataset.i; locked = false; chosen = -1; draw(); return; }
      const o = e.target.closest('[data-o]'); if (o && open >= 0 && !locked) { locked = true; chosen = +o.dataset.o; const cell = cells[open], right = chosen === cell.q.a, val = cell.v * (open === dd ? 2 : 1); cell.st = right ? 1 : 2; score += right ? val : -Math.round(val / 4); if (score < 0) score = 0; draw(); return; }
      if (e.target.closest('[data-close]')) { open = -1; if (!cells.some(c => !c.st)) return finish(ctx, { game: 'grid', score, max, perfect: cells.every(c => c.st === 1), xp: score / 20 + 5, emoji: '🎰', title: 'Тақта толық ашылды!', lines: [`Дұрыс жауап: ${cells.filter(c => c.st === 1).length} / ${cells.length}.`] }); draw(); }
    };
    draw();
  }

  /* ============ 4. ТҮЙІНДІ АШУ (жад ойыны) ============ */
  function memory(ctx) {
    const terms = ctx.pack.terms;
    if (terms.length < 3) return lack(ctx, 'кемінде 3 термин');
    const picks = shuffle(terms).slice(0, 6);
    const tiles = shuffle(picks.flatMap((t, i) => [{ p: i, k: 'term', x: t[0] }, { p: i, k: 'def', x: t[1] }]));
    let first = -1, lock = false, matched = 0, moves = 0, sec = 0; const done = new Set();
    const timer = setInterval(() => { sec++; const e = ctx.mount.querySelector('[data-time]'); if (e) e.textContent = fmt(sec); }, 1000); ctx.cleanup(() => clearInterval(timer));
    const draw = () => { ctx.mount.innerHTML = `<div class="g-top"><p class="g-story" style="margin:0">Терминді оның анықтамасымен жұптаңыз. Барлық жұп табылғанда тақырыптың тіректері ашылады.</p><div class="g-score">Қадам: <b>${moves}</b> · ⏱ <b data-time>${fmt(sec)}</b> · ${matched}/${picks.length}</div></div><div class="g-memory">${tiles.map((t, i) => `<button class="g-mtile ${done.has(i) ? 'matched' : ''} ${first === i ? 'up' : ''}" data-i="${i}" ${done.has(i) ? 'disabled' : ''}><span class="back">🧩</span><span class="face ${t.k}">${esc(t.x)}</span></button>`).join('')}</div>`; };
    ctx.mount.onclick = e => {
      const b = e.target.closest('[data-i]'); if (!b || lock) return; const i = +b.dataset.i; if (i === first || done.has(i)) return;
      b.classList.add('up');
      if (first < 0) { first = i; return; }
      moves++; const a = tiles[first], c = tiles[i]; const mt = ctx.mount.querySelector(`[data-i="${first}"]`);
      if (a.p === c.p && a.k !== c.k) {
        done.add(first); done.add(i); matched++; mt.classList.add('matched'); b.classList.add('matched'); first = -1;
        const mv = ctx.mount.querySelector('.g-score'); if (mv) mv.innerHTML = `Қадам: <b>${moves}</b> · ⏱ <b data-time>${fmt(sec)}</b> · ${matched}/${picks.length}`;
        if (matched === picks.length) { clearInterval(timer); setTimeout(() => { const stars = moves <= picks.length + 3 ? 3 : moves <= picks.length * 2 + 2 ? 2 : 1;
          finish(ctx, { game: 'memory', score: stars, max: 3, xp: 15 + stars * 10, emoji: '🧩', title: 'Түйін ашылды!', lines: [`Қадам: ${moves}, уақыт: ${fmt(sec)} · ${'⭐'.repeat(stars)}`, `<b>«${esc(ctx.pack.short)}» тақырыбының тіректері:</b>`],
            extra: `<div class="g-concept">${picks.map((t, k) => `<div><span>Тірек ${k + 1}</span><b>${esc(t[0])}</b><small>${esc(t[1])}</small></div>`).join('')}</div>` }); }, 450); }
      } else { lock = true; setTimeout(() => { b.classList.remove('up'); mt.classList.remove('up'); first = -1; lock = false; }, 850); }
      const mv = ctx.mount.querySelector('.g-score'); if (mv) mv.innerHTML = `Қадам: <b>${moves}</b> · ⏱ <b data-time>${fmt(sec)}</b> · ${matched}/${picks.length}`;
    };
    draw();
  }

  /* ============ 5. РЕФЛЕКСИЯ ============ */
  function reflect(ctx) {
    const RK = 'portal_game_reflect_v1', LIGHTS = [['🟢', 'Жасыл', 'Толық түсіндім, қолдана аламын!'], ['🟡', 'Сары', 'Сұрақтарым бар, толықтыру керек'], ['🔴', 'Қызыл', 'Қайта қарап шығу керек']];
    let sel = -1;
    const all = () => store.get(RK, {}), mine = () => all()[ctx.pack.id] || [];
    function draw() {
      const s = GC.state(), L = GC.level(s.xp), list = mine();
      ctx.mount.innerHTML = `<p class="g-story">«Светофор» бағалауын таңдап, бүгінгі басты түйініңді жаз. Жазбалар осы құрылғыда сақталады.</p>
        <div class="grid g3" style="align-items:start"><div class="card" style="text-align:center"><label class="lbl" style="margin-top:0">🚦 «Светофор» бағалауы</label><div class="g-lights">${LIGHTS.map((l, i) => `<button class="${sel === i ? 'on' : ''}" data-l="${i}" aria-label="${l[1]}" title="${l[1]}">${l[0]}</button>`).join('')}</div><p class="g-lt">${sel >= 0 ? LIGHTS[sel][0] + ' ' + LIGHTS[sel][1] + ': ' + LIGHTS[sel][2] : 'Бағалауды таңдаңыз'}</p></div>
        <div class="card" style="grid-column:span 2"><label class="lbl" style="margin-top:0" for="rText">💡 Бүгінгі тақырыптан алған басты түйініңіз</label><textarea id="rText" class="field" rows="3" maxlength="500" placeholder="Мысалы: ..."></textarea><div class="g-actions" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-save><i class="fa-solid fa-floppy-disk"></i> Сақтау</button><button class="btn ghost" data-copy><i class="fa-regular fa-copy"></i> Нәтижені көшіру</button></div></div></div>
        <h4 class="g-sub">Қалдырылған жазбалар (${list.length})</h4><div class="g-list">${list.slice().reverse().map(r => `<div><b>${esc(r.status)}</b> ${esc(r.text || '—')}<small>${esc(r.when)}</small></div>`).join('') || '<p style="margin:0;font-size:.88rem">Әзірге жазба жоқ.</p>'}</div>
        <div class="g-summary"><span class="pill b">Деңгей ${L.level}</span><span class="pill">${s.xp} XP</span><span class="pill">Ойын саны: ${s.plays}</span><span class="pill">Осы тақырып: ${s.byPack[ctx.pack.id] || 0} ойын</span></div>`;
    }
    const text = () => { const s = GC.state(); return `🎯 ТАҚЫРЫП: ${ctx.pack.title}\n📊 Деңгей ${GC.level(s.xp).level}, ${s.xp} XP, осы тақырыпта ${s.byPack[ctx.pack.id] || 0} ойын\n📋 РЕФЛЕКСИЯ:\n` + mine().map((r, i) => `${i + 1}. ${r.status}: ${r.text || '—'} (${r.when})`).join('\n'); };
    ctx.mount.onclick = async e => {
      const l = e.target.closest('[data-l]'); if (l) { sel = +l.dataset.l; const t = ctx.mount.querySelector('#rText').value; draw(); ctx.mount.querySelector('#rText').value = t; return; }
      if (e.target.closest('[data-save]')) {
        const t = ctx.mount.querySelector('#rText').value.trim(); if (sel < 0 && !t) return toast('Светофорды таңдаңыз немесе түйін жазыңыз', 'fa-circle-exclamation');
        const a = all(), lst = a[ctx.pack.id] || [], day = new Date().toISOString().slice(0, 10), firstToday = !lst.some(r => r.day === day);
        lst.push({ status: sel >= 0 ? LIGHTS[sel][0] + ' ' + LIGHTS[sel][1] : '🟢 Бағаланды', text: t, when: new Date().toLocaleString('kk-KZ'), day }); a[ctx.pack.id] = lst.slice(-30); store.set(RK, a);
        if (firstToday) GC.record({ pack: ctx.pack.id, game: 'reflect', score: 1, max: 0, xp: 5 });
        sel = -1; draw(); toast(firstToday ? 'Сақталды · +5 XP' : 'Сақталды');
      }
      if (e.target.closest('[data-copy]')) { if (!mine().length) return toast('Алдымен жазба қалдырыңыз', 'fa-circle-exclamation'); try { await navigator.clipboard.writeText(text()); toast('Нәтиже көшірілді', 'fa-copy'); } catch (er) { const ta = document.createElement('textarea'); ta.value = text(); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Нәтиже көшірілді', 'fa-copy'); } catch (e2) { toast('Көшіру мүмкін болмады', 'fa-circle-exclamation'); } ta.remove(); } }
    };
    draw();
  }

  /* ============ 6. ТЕРМИНДІ ТАП (hangman) ============ */
  function hangman(ctx) {
    const isL = ch => /\p{L}/u.test(ch);
    const pool = ctx.pack.terms.filter(t => { const n = [...t[0]].filter(isL).length; return n >= 2 && n <= 16; });
    if (pool.length < 3) return lack(ctx, 'кемінде 3 термин');
    const picks = shuffle(pool).slice(0, 4), MAX = 6; let ri = 0, wrong = 0, guessed = new Set(), total = 0, solved = 0, state = 'play';
    const word = () => [...picks[ri][0].toUpperCase()];
    const alphabet = () => { const w = word(), kz = w.some(c => /[А-ЯӘҒҚҢӨҰҮҺІЁ]/.test(c)), en = w.some(c => /[A-Z]/.test(c)); return [...(kz ? LET_KZ : []), ...(en || !kz ? LET_EN : [])]; };
    function draw() {
      const t = picks[ri], w = word(), win = w.every(c => !isL(c) || guessed.has(c)), lose = wrong >= MAX; if (win && state === 'play') state = 'won'; if (lose && state === 'play') state = 'lost';
      ctx.mount.innerHTML = `<div class="g-top"><div class="g-hearts">${hearts(MAX - wrong, MAX)}</div><div class="g-score">Сөз ${ri + 1}/${picks.length} · <b>${total}</b> ұпай</div></div>
        <div class="g-def">💡 ${esc(t[1])}</div>
        <div class="g-word">${w.map(c => c === ' ' ? '<i class="sp"></i>' : `<span class="${!isL(c) || guessed.has(c) || state === 'lost' ? 'show' : ''} ${state === 'lost' && isL(c) && !guessed.has(c) ? 'miss' : ''}">${esc(!isL(c) || guessed.has(c) || state === 'lost' ? c : '')}</span>`).join('')}</div>
        ${state === 'play' ? `<div class="g-keys">${alphabet().map(c => `<button class="g-key ${guessed.has(c) ? (w.includes(c) ? 'hit' : 'miss') : ''}" data-k="${c}" ${guessed.has(c) ? 'disabled' : ''}>${c}</button>`).join('')}</div><div class="g-foot"><button class="btn ghost sm" data-hint><i class="fa-solid fa-lightbulb"></i> Әріп ашу (−1 ❤)</button><span style="font-size:.8rem;color:var(--faint)">Пернетақтамен де теруге болады</span></div>`
        : `<div class="g-foot"><div class="g-fb ${state === 'won' ? 'ok' : 'bad'}">${state === 'won' ? '✅ Дұрыс! +' + (10 + (MAX - wrong) * 2) : '❌ Жауап: ' + esc(t[0])}</div><button class="btn sm" data-next>${ri + 1 >= picks.length ? 'Нәтиже' : 'Келесі сөз'}</button></div>`}`;
    }
    function guess(c) {
      if (state !== 'play' || guessed.has(c)) return; guessed.add(c);
      if (!word().includes(c)) wrong++;
      if (word().every(x => !isL(x) || guessed.has(x))) { solved++; total += 10 + (MAX - wrong) * 2; state = 'won'; } else if (wrong >= MAX) state = 'lost';
      draw();
    }
    const onKey = e => { if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return; const c = e.key.length === 1 ? e.key.toUpperCase() : ''; if (c && alphabet().includes(c)) guess(c); };
    document.addEventListener('keydown', onKey); ctx.cleanup(() => document.removeEventListener('keydown', onKey));
    ctx.mount.onclick = e => {
      const k = e.target.closest('[data-k]'); if (k) return guess(k.dataset.k);
      if (e.target.closest('[data-hint]') && state === 'play') { const left = word().filter(c => isL(c) && !guessed.has(c)); if (left.length > 1) { guessed.add(left[0]); wrong++; if (wrong >= MAX) state = 'lost'; draw(); } else toast('Соңғы әріпті өзіңіз табыңыз', 'fa-circle-exclamation'); }
      if (e.target.closest('[data-next]')) { ri++; if (ri >= picks.length) return finish(ctx, { game: 'hangman', score: solved, max: picks.length, xp: total / 2 + 5, emoji: solved === picks.length ? '🏆' : '🔤', title: 'Ойын аяқталды', lines: [`Табылған терминдер: <b>${solved}</b> / ${picks.length}. Ұпай: ${total}.`] }); wrong = 0; guessed = new Set(); state = 'play'; draw(); }
    };
    draw();
  }

  /* ============ 7. ЖЫЛДАМДЫҚ СЫНАҒЫ (blitz) ============ */
  function blitz(ctx) {
    const terms = ctx.pack.terms; if (terms.length < 4) return lack(ctx, 'кемінде 4 термин');
    let left = 60, score = 0, combo = 0, right = 0, total = 0, cur = null, over = false, flash = '';
    const next = () => { const i = Math.floor(Math.random() * terms.length), t = terms[i]; if (Math.random() < 0.5) cur = { t: t[0], d: t[1], ok: true }; else { let j; do { j = Math.floor(Math.random() * terms.length); } while (j === i); cur = { t: t[0], d: terms[j][1], ok: false }; } };
    const mult = () => combo >= 10 ? 4 : combo >= 6 ? 3 : combo >= 3 ? 2 : 1;
    const draw = () => { ctx.mount.innerHTML = `<div class="g-top"><div class="g-score">⏱ <b data-t>${left.toFixed(0)}</b> с</div><div class="g-score"><b>${score}</b> ұпай · ×${mult()} ${combo >= 3 ? '🔥' : ''}</div></div>
      <div class="progress" style="margin:10px 0 18px"><i data-bar style="width:${left / 60 * 100}%"></i></div>
      <div class="g-blitz ${flash}"><b>${esc(cur.t)}</b><span>${esc(cur.d)}</span></div>
      <div class="g-actions" style="justify-content:center"><button class="btn danger g-big" data-a="0">✘ Бұрыс <small>←</small></button><button class="btn g-big" data-a="1">✔ Дұрыс <small>→</small></button></div>`; };
    const answer = v => {
      if (over) return; total++; const ok = (v === 1) === cur.ok;
      if (ok) { combo++; right++; score += 10 * mult(); flash = 'ok'; } else { combo = 0; score = Math.max(0, score - 5); left = Math.max(0, left - 2); flash = 'bad'; }
      next(); draw(); setTimeout(() => { const f = ctx.mount.querySelector('.g-blitz'); if (f) f.classList.remove('ok', 'bad'); }, 250);
    };
    const tick = setInterval(() => {
      left -= 0.1; const t = ctx.mount.querySelector('[data-t]'), b = ctx.mount.querySelector('[data-bar]'); if (t) t.textContent = Math.max(0, Math.ceil(left)); if (b) b.style.width = Math.max(0, left / 60 * 100) + '%';
      if (left <= 0 && !over) { over = true; clearInterval(tick); const best = GC.state().best[ctx.pack.id + ':blitz'] || 0; finish(ctx, { game: 'blitz', score, max: 0, xp: Math.min(60, score / 4), emoji: '⚡', title: 'Уақыт бітті!', lines: [`Дұрыс жауап: <b>${right}</b> / ${total}. Жаңа рекорд: ${score > best ? 'иә 🎉' : 'жоқ (рекорд: ' + best + ')'}`] }); }
    }, 100);
    ctx.cleanup(() => clearInterval(tick));
    const onKey = e => { if (e.key === 'ArrowRight') { e.preventDefault(); answer(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); answer(0); } };
    document.addEventListener('keydown', onKey); ctx.cleanup(() => document.removeEventListener('keydown', onKey));
    ctx.mount.onclick = e => { const b = e.target.closest('[data-a]'); if (b) answer(+b.dataset.a); };
    next(); draw();
  }

  const LIST = [
    { id: 'quest', n: 'Оқиғалы квест', ic: 'fa-dragon', c: '#7c5cff', t: '3 деңгей · өмір · бастық', d: 'Қақпа, лабиринт және бастық: сұрақтарға жауап беріп, өмірлеріңді сақта.', run: quest },
    { id: 'roles', n: 'Персонаж рөлі', ic: 'fa-masks-theater', c: '#f472b6', t: '3 рөл · 3 миссия', d: 'Сарапшы, Студент немесе Критик болып, өз миссияңды орында.', run: roles },
    { id: 'grid', n: 'Ұяшық таңдау', ic: 'fa-table-cells-large', c: '#facc15', t: 'Jeopardy · бонус', d: 'Ұяшық таңда, құны жоғары сұрақтарға тәуекел ет.', run: grid },
    { id: 'memory', n: 'Түйінді ашу', ic: 'fa-puzzle-piece', c: '#22d3ee', t: 'Жад ойыны', d: 'Термин мен анықтаманы жұптап, тақырыптың тіректерін аш.', run: memory },
    { id: 'hangman', n: 'Терминді тап', ic: 'fa-spell-check', c: '#34d399', t: 'Әріп табу', d: 'Анықтамаға қарап, терминді әріптен құрастыр.', run: hangman },
    { id: 'blitz', n: 'Жылдамдық сынағы', ic: 'fa-bolt', c: '#fb923c', t: '60 секунд · комбо', d: 'Тұжырым дұрыс па, бұрыс па? Комбо жинап рекорд орнат.', run: blitz },
    { id: 'reflect', n: 'Рефлексия', ic: 'fa-comment-dots', c: '#a78bfa', t: 'Светофор · күнделік', d: 'Білімді бағала, түйін жаз, нәтижені көшіріп ал.', run: reflect }
  ];

  const GAMES_API = {
    list: LIST, stop, finish, lack, qCard,
    start(id, pack, mount, menu) {
      stop(); const g = LIST.find(x => x.id === id); if (!g) return;
      mount.onclick = null; mount.innerHTML = '';
      current = { id, pack };
      g.run({ pack, mount, menu: menu || (() => { }), cleanup: f => cleanups.push(f) });
    }
  };
  window.PortalGames = GAMES_API;
})();
