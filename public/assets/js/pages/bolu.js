(function () {
  const { $, $$, esc, store, toast, Auth, reveal, reduceMotion } = Portal;
  const me = Auth.require(['teacher']); if (!me) return;
  const HK = 'portal_split_hist_v1';
  const STYLES = {
    ai:      { n: 'AI', e: '🤖', items: [['Нейрон', 'fa-brain'], ['Алгоритм', 'fa-diagram-project'], ['Пиксель', 'fa-border-all'], ['Байт', 'fa-microchip'], ['Сервер', 'fa-server'], ['Бұлт', 'fa-cloud'], ['Дерек', 'fa-database'], ['Код', 'fa-code'], ['Робот', 'fa-robot'], ['Матрица', 'fa-table-cells'], ['Сигнал', 'fa-wifi'], ['Кванттар', 'fa-atom']] },
    animals: { n: 'Жануарлар', e: '🦁', items: [['Арыстан', 'fa-cat'], ['Бүркіт', 'fa-dove'], ['Барыс', 'fa-paw'], ['Қасқыр', 'fa-dog'], ['Түлкі', 'fa-fox'], ['Аю', 'fa-paw'], ['Дельфин', 'fa-fish'], ['Жылқы', 'fa-horse'], ['Көгершін', 'fa-dove'], ['Жолбарыс', 'fa-cat'], ['Бұғы', 'fa-paw'], ['Тау ешкі', 'fa-paw']] },
    planets: { n: 'Ғарыш', e: '🪐', items: [['Меркурий', 'fa-circle'], ['Шолпан', 'fa-star'], ['Жер', 'fa-earth-asia'], ['Марс', 'fa-circle'], ['Юпитер', 'fa-circle-dot'], ['Сатурн', 'fa-ring'], ['Уран', 'fa-circle'], ['Нептун', 'fa-water'], ['Ай', 'fa-moon'], ['Күн', 'fa-sun'], ['Комета', 'fa-meteor'], ['Галактика', 'fa-galaxy']] },
    colors:  { n: 'Түстер', e: '🎨', items: [['Қызыл', 'fa-heart'], ['Көк', 'fa-droplet'], ['Жасыл', 'fa-leaf'], ['Сары', 'fa-sun'], ['Күлгін', 'fa-gem'], ['Қызғылт', 'fa-spa'], ['Сарғыш', 'fa-fire'], ['Көгілдір', 'fa-cloud'], ['Қоңыр', 'fa-mug-hot'], ['Алтын', 'fa-crown'], ['Күміс', 'fa-medal'], ['Қара', 'fa-moon']] },
    num:     { n: 'Нөмір', e: '#️⃣', items: Array.from({ length: 16 }, (_, i) => ['Топ ' + (i + 1), 'fa-hashtag']) }
  };
  const PAL = ['#7c5cff', '#22d3ee', '#f472b6', '#34d399', '#fb923c', '#facc15', '#60a5fa', '#f87171', '#a78bfa', '#2dd4bf', '#e879f9', '#4ade80', '#38bdf8', '#fbbf24', '#fb7185', '#c084fc'];
  const S = { src: 'text', mode: 'teams', n: 3, style: 'ai', last: null };

  /* ---------- Тізімді оқу ---------- */
  const parse = txt => { const seen = new Set(), out = []; txt.split(/[\n;,]+/).map(s => s.replace(/^\s*\d+[.)]\s*/, '').replace(/\s+/g, ' ').trim()).filter(Boolean).forEach(s => { const k = s.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(s); } }); return out; };
  const names = () => parse($('#names').value);
  const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function hint() {
    const n = names().length; $('#cnt').textContent = n + ' аты';
    const teams = S.mode === 'teams' ? S.n : Math.ceil(n / S.n) || 0;
    $('#num').textContent = S.n; $('#numLbl').textContent = S.mode === 'teams' ? 'топ' : 'адам / топ';
    const per = teams ? Math.floor(n / teams) : 0, extra = teams ? n % teams : 0;
    $('#hint').innerHTML = n ? (teams > n ? '<span style="color:var(--red)">Топ саны аттар санынан көп болмауы керек.</span>' : `<i class="fa-solid fa-circle-info"></i> ${teams} топ: ${extra ? `${extra} топта ${per + 1}, қалғанында ${per}` : `әрқайсысында ${per}`} адам`) : 'Алдымен тізімді енгізіңіз.';
  }

  /* ---------- Басқару ---------- */
  $('#names').addEventListener('input', hint);
  $$('[data-src]').forEach(b => b.onclick = () => { S.src = b.dataset.src; $$('[data-src]').forEach(x => x.classList.toggle('on', x === b)); $('#srcText').classList.toggle('hidden', S.src !== 'text'); $('#srcGroup').classList.toggle('hidden', S.src !== 'group'); });
  $$('[data-mode]').forEach(b => b.onclick = () => { S.mode = b.dataset.mode; S.n = S.mode === 'teams' ? 3 : 4; $$('[data-mode]').forEach(x => x.classList.toggle('on', x === b)); hint(); });
  $('#minus').onclick = () => { S.n = Math.max(2, S.n - 1); hint(); }; $('#plus').onclick = () => { S.n = Math.min(S.mode === 'teams' ? 16 : 30, S.n + 1); hint(); };
  $('#styles').innerHTML = Object.entries(STYLES).map(([k, v]) => `<button type="button" class="chip ${k === S.style ? 'on' : ''}" data-st="${k}">${v.e} ${v.n}</button>`).join('');
  $('#styles').onclick = e => { const b = e.target.closest('[data-st]'); if (!b) return; S.style = b.dataset.st; $$('#styles .chip').forEach(c => c.classList.toggle('on', c === b)); };
  $('#sample').onclick = () => { $('#names').value = ['Аманова Еркежан', 'Алдаберген Аружан', 'Акимов Нұрдаулет', 'Бержан Еркеназ', 'Жұмабек Аяулым', 'Бақтыкереева Инабат', 'Абдрахманова Нұрсила', 'Жанзақ Аружан', 'Еркінғали Сабина', 'Есқазина Дана', 'Аман Әсем', 'Қанатқызы Мерей', 'Нұрсұлтан Нұрайлы', 'Сатыбалды Мадина'].join('\n'); hint(); };
  $('#clear').onclick = () => { $('#names').value = ''; hint(); };
  const groups = window.PORTAL_GROUPS_INFO || [];
  $('#grp').innerHTML = groups.filter(g => g.students).map(g => `<option value="${esc(g.id)}">${esc(g.id)} · ${g.students} білім алушы</option>`).join('') || '<option value="">Топ жоқ</option>';
  $('#loadGrp').onclick = () => { const id = $('#grp').value, list = Auth.students().filter(s => s.group === id).map(s => s.name); if (!list.length) return toast('Тізім бос', 'fa-circle-exclamation'); $('#names').value = list.join('\n'); $$('[data-src]')[0].click(); hint(); toast(`${id}: ${list.length} білім алушы жүктелді`); };

  /* ---------- Бөлу алгоритмі ---------- */
  function build() {
    const all = names(), n = all.length; if (n < 2) throw new Error('Кемінде 2 аты енгізіңіз.');
    const k = S.mode === 'teams' ? S.n : Math.ceil(n / S.n); if (k < 2) throw new Error('Кемінде 2 топ болуы керек.'); if (k > n) throw new Error('Топ саны аттар санынан көп.');
    const pairs = $('#apart').value.split('\n').map(l => l.split(/\s+[-–—]\s+/).map(s => s.trim().toLowerCase())).filter(p => p.length === 2 && p[0] && p[1]);
    const key = s => s.toLowerCase();
    let best = null, tries = 0;
    for (; tries < 800; tries++) {
      const sh = shuffle(all), teams = Array.from({ length: k }, () => []);
      sh.forEach((nm, i) => teams[i % k].push(nm));
      const bad = pairs.filter(([a, b]) => teams.some(t => t.some(x => key(x) === a) && t.some(x => key(x) === b))).length;
      if (!best || bad < best.bad) best = { teams, bad }; if (!bad) break;
    }
    return { teams: shuffle(best.teams).sort(() => 0), bad: best.bad, n, k };
  }

  /* ---------- Анимациялы көрсету ---------- */
  const stageEl = $('#stage'); let busy = false;
  async function run() {
    if (busy) return; $('#msg').textContent = '';
    let r; try { r = build(); } catch (e) { return $('#msg').textContent = e.message; }
    busy = true; $('#go').disabled = true; $('#empty').classList.add('hidden'); $('#teams').innerHTML = ''; $('#bar').classList.add('hidden');
    const st = STYLES[S.style], cap = $('#cap').checked;
    S.last = { teams: r.teams.map((t, i) => ({ name: st.items[i % st.items.length][0] + (i >= st.items.length ? ' ' + (Math.floor(i / st.items.length) + 1) : ''), icon: st.items[i % st.items.length][1], color: PAL[i % PAL.length], members: t, cap: cap ? t[rnd(t.length)] : null })), ts: Date.now() };

    /* 1) Араластыру бұлты */
    const cloud = $('#cloud'); cloud.classList.remove('hidden');
    cloud.innerHTML = shuffle(names()).slice(0, 40).map((nm, i) => `<span style="--x:${(Math.random() - .5) * 90}%;--y:${(Math.random() - .5) * 80}%;--r:${(Math.random() - .5) * 50}deg;animation-delay:${i * 25}ms;background:${PAL[i % PAL.length]}33;border-color:${PAL[i % PAL.length]}">${esc(nm.split(' ').slice(0, 2).join(' '))}</span>`).join('') + '<div class="sp-spin"><i class="fa-solid fa-dice fa-spin-pulse"></i><b>Араластырылуда…</b></div>';
    await wait(reduceMotion ? 100 : 1700); cloud.classList.add('hidden'); cloud.innerHTML = '';

    /* 2) Топ карталары */
    const box = $('#teams'); box.innerHTML = S.last.teams.map((t, i) => `<div class="sp-team" style="--c:${t.color};--i:${i}"><div class="sp-th"><span class="sp-ic"><i class="fa-solid ${t.icon}"></i></span><h3 contenteditable="true" spellcheck="false" title="Атауын өзгертуге болады">${esc(t.name)}</h3><span class="pill">${t.members.length}</span></div><ul id="tm${i}"></ul></div>`).join('');
    const cards = $$('.sp-team', box); cards.forEach((c, i) => setTimeout(() => c.classList.add('in'), reduceMotion ? 0 : i * 90));
    await wait(reduceMotion ? 50 : cards.length * 90 + 250);

    /* 3) Аттарды бір-бірлеп тарату */
    const queue = []; const max = Math.max(...S.last.teams.map(t => t.members.length));
    for (let j = 0; j < max; j++) S.last.teams.forEach((t, i) => { if (t.members[j]) queue.push([i, t.members[j], t.members[j] === t.cap]); });
    const step = reduceMotion ? 0 : Math.max(35, Math.min(120, 2400 / queue.length));
    for (const [i, nm, isCap] of queue) { const li = document.createElement('li'); li.className = 'deal' + (isCap ? ' cap' : ''); li.innerHTML = (isCap ? '<i class="fa-solid fa-crown"></i>' : '<i class="fa-solid fa-user"></i>') + `<span>${esc(nm)}</span>`; $('#tm' + i).appendChild(li); if (step) await wait(step); }

    /* 4) Қорытынды */
    $('#bar').classList.remove('hidden'); $('#bar').innerHTML = `<span class="pill g"><i class="fa-solid fa-circle-check"></i> ${r.n} білім алушы · ${r.k} топ</span>${r.bad ? `<span class="pill y">Кейбір жұптарды бөлу мүмкін болмады: ${r.bad}</span>` : ''}
      <span style="flex:1"></span><button class="btn sm" id="again"><i class="fa-solid fa-shuffle"></i> Қайта араластыру</button><button class="btn ghost sm" id="copy"><i class="fa-regular fa-copy"></i> Көшіру</button><button class="btn ghost sm" id="csv"><i class="fa-solid fa-file-csv"></i> CSV</button><button class="btn ghost sm" id="prt"><i class="fa-solid fa-print"></i> Басып шығару</button><button class="btn ghost sm" id="full"><i class="fa-solid fa-expand"></i> Экран</button>`;
    pushHist(); confetti(); busy = false; $('#go').disabled = false;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* Нәтижені алу (атауларды өңдеген болса, DOM-нан) */
  const current = () => S.last ? S.last.teams.map((t, i) => ({ ...t, name: ($$('.sp-team h3')[i] || {}).textContent || t.name })) : [];
  const asText = () => current().map(t => `${t.name} (${t.members.length}):\n` + t.members.map((m, i) => `  ${i + 1}. ${m}${m === t.cap ? ' 👑' : ''}`).join('\n')).join('\n\n');
  $('#stage').addEventListener('click', async e => {
    if (e.target.closest('#again')) return run();
    if (e.target.closest('#copy')) { try { await navigator.clipboard.writeText(asText()); toast('Көшірілді', 'fa-copy'); } catch (er) { const ta = document.createElement('textarea'); ta.value = asText(); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Көшірілді', 'fa-copy'); } catch (e2) { toast('Көшіру мүмкін болмады', 'fa-circle-exclamation'); } ta.remove(); } }
    if (e.target.closest('#csv')) { const rows = [['Топ', '№', 'Аты-жөні', 'Капитан']]; current().forEach(t => t.members.forEach((m, i) => rows.push([t.name, i + 1, m, m === t.cap ? 'иә' : '']))); const csv = '﻿' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'toptar.csv'; a.click(); URL.revokeObjectURL(a.href); }
    if (e.target.closest('#prt')) { document.body.classList.add('print-split'); window.print(); }
    if (e.target.closest('#full')) { const el = $('#stage'); (document.fullscreenElement ? document.exitFullscreen() : (el.requestFullscreen ? el.requestFullscreen() : Promise.reject())).catch(() => toast('Толық экран қолдау таппады', 'fa-circle-exclamation')); }
  });
  addEventListener('afterprint', () => document.body.classList.remove('print-split'));
  $('#go').onclick = run;

  /* ---------- Тарих ---------- */
  function pushHist() { const h = store.get(HK, []); h.unshift({ ts: S.last.ts, names: names(), n: S.last.teams.length, style: S.style, label: `${names().length} адам · ${S.last.teams.length} топ` }); store.set(HK, h.slice(0, 6)); histUI(); }
  function histUI() { const h = store.get(HK, []); $('#hist').innerHTML = h.length ? h.map((x, i) => `<button class="chip" data-h="${i}" title="Тізімді қайта жүктеу"><i class="fa-regular fa-clock"></i>${new Date(x.ts).toLocaleTimeString('kk-KZ', { hour: '2-digit', minute: '2-digit' })} · ${esc(x.label)}</button>`).join('') : '<span style="font-size:.82rem;color:var(--faint)">Әзірге жоқ</span>'; }
  $('#hist').onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; const x = store.get(HK, [])[+b.dataset.h]; if (!x) return; $('#names').value = x.names.join('\n'); S.mode = 'teams'; S.n = x.n; S.style = x.style; $$('[data-mode]').forEach(m => m.classList.toggle('on', m.dataset.mode === 'teams')); $$('#styles .chip').forEach(c => c.classList.toggle('on', c.dataset.st === x.style)); hint(); toast('Тізім жүктелді'); };
  $('#histClear').onclick = () => { store.del(HK); histUI(); };

  /* ---------- Конфетти ---------- */
  function confetti() {
    if (reduceMotion) return; const cv = $('#confetti'), ctx = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight; cv.style.display = 'block';
    const P = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .55, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 4, s: 5 + Math.random() * 7, c: PAL[Math.floor(Math.random() * PAL.length)], r: Math.random() * 6, vr: (Math.random() - .5) * .4 }));
    let f = 0; (function tick() { ctx.clearRect(0, 0, cv.width, cv.height); P.forEach(p => { p.vy += .38; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); ctx.restore(); }); if (++f < 110) requestAnimationFrame(tick); else { ctx.clearRect(0, 0, cv.width, cv.height); cv.style.display = 'none'; } })();
  }

  hint(); histUI(); reveal();
})();
