/* Wordwall үлгісіндегі 9 ойын шаблоны: бір мазмұн (пән/тақырып пакеті) — әртүрлі ойын.
   Сәйкестендіру, Сөз іздеу, Анаграмма, Бақыт доңғалағы, Шарлар, Теру, Қораптар, Жаттау карточкалары, Миллионер.
   Әр ойын 3 кезеңнен тұрады; суреттер TopicArt арқылы; қателер «Менің оқу жолым» үшін тіркеледі. */
(function () {
  'use strict';
  const PG = window.PortalGames, GC = window.GameCore, TA = window.TopicArt; if (!PG || !GC) return;
  const { esc, toast } = Portal, shuffle = GC.shuffle;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[Math.floor(Math.random() * a.length)];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const img = (t, p) => TA ? TA.forText(t, p.art || p.id) : '';
  const imgTag = (k, cls = '') => k && TA ? `<img class="${cls}" src="${TA.uri(k)}" alt="" draggable="false">` : '';
  const note = (q, ok) => { if (window.Weak) Weak.noteQ(q, ok); };

  /* Мазмұн: термин–анықтама жұптары (терминдер жетпесе — сұрақ банкінен) */
  function pairsOf(pack, n) {
    let ps = shuffle((pack.terms || []).map(t => ({ a: t[0], b: t[1], img: img(t[0] + ' ' + t[1], pack) })));
    if (ps.length < n) ps = ps.concat(shuffle((pack.bank || []).map(r => ({ a: r.c, b: r.q, img: img(r.q + ' ' + r.c, pack) }))));
    return ps.slice(0, n);
  }
  /* Тек нақты терминдер (сөз ойындары үшін: сөйлем-жауаптар жарамайды) */
  const termPairs = (pack, n) => shuffle((pack.terms || []).map(t => ({ a: t[0], b: t[1], img: img(t[0] + ' ' + t[1], pack) }))).slice(0, n);
  const wordOf = t => { const s = String(t).replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim(), ws = s.split(/[\s-]+/).filter(w => w.length >= 3); return ws.length ? ws.sort((a, b) => b.length - a.length)[0].toUpperCase() : ''; };
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, '');
  const seqQ = (pack, n) => { let out = [], cur = []; while (out.length < n) { if (!cur.length) cur = GC.questions(pack); if (!cur.length) break; out.push(cur.pop()); } return out; };

  /* ---------- Ортақ интерфейс ---------- */
  function ui(ctx) {
    ctx.mount.innerHTML = `<div class="ww"><div class="g-top"><div><b data-st>Кезең 1</b><small data-sub style="display:block;color:var(--muted)"></small></div><div style="display:flex;gap:14px;align-items:center"><span class="g-hearts" data-hp></span><div class="g-score"><b data-sc>0</b> ұпай</div></div></div><div class="progress" style="margin:10px 0 14px"><i data-pr style="width:0"></i></div><div data-body></div></div>`;
    const $ = s => ctx.mount.querySelector(s), U = { body: $('[data-body]'), score: 0, lives: 0, maxLives: 0 };
    U.stage = (i, n, sub) => { $('[data-st]').textContent = `Кезең ${i + 1}/${n}`; $('[data-sub]').textContent = sub || ''; };
    U.add = n => { U.score = Math.max(0, U.score + n); $('[data-sc]').textContent = U.score; };
    U.prog = f => { $('[data-pr]').style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; };
    U.hearts = (n, max) => { U.lives = n; U.maxLives = max || U.maxLives; $('[data-hp]').innerHTML = U.maxLives ? Array.from({ length: U.maxLives }, (_, i) => `<span class="g-heart ${i < n ? '' : 'lost'}">❤</span>`).join('') : ''; };
    U.intro = (i, n, name, sub) => new Promise(res => { U.stage(i, n, name); U.body.innerHTML = `<div class="g-panel-in" style="text-align:center"><small style="color:var(--muted);letter-spacing:.14em">КЕЗЕҢ ${i + 1} / ${n}</small><h3 style="margin:8px 0">${esc(name)}</h3><p style="color:var(--muted)">${esc(sub || '')}</p><button class="btn" data-go>${i === 0 ? 'Бастау' : 'Жалғастыру'}</button></div>`; U.body.querySelector('[data-go]').onclick = res; });
    U.end = (r) => PG.finish(ctx, Object.assign({ score: U.score, max: 0 }, r));
    U.alive = () => ctx.mount.contains(U.body);
    return U;
  }
  const shakeEl = el => { if (!el) return; el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 280 }); };
  const flashCls = (el, c) => { if (!el) return; el.classList.add(c); setTimeout(() => el.classList.remove(c), 450); };
  /* Бір сұрақты көрсетіп, жауапты күтеді → Promise<boolean> */
  function ask(host, q, extra) {
    return new Promise(res => {
      let done = false; host.innerHTML = PG.qCard(q, null, false) + (extra || '');
      host.onclick = e => { const b = e.target.closest('[data-o]'); if (!b || done) return; done = true; const i = +b.dataset.o, ok = i === q.a; note(q, ok); host.innerHTML = PG.qCard(q, null, true, i) + `<div class="g-fb ${ok ? 'ok' : 'bad'}" style="margin-top:10px">${ok ? '✅ Дұрыс!' : '❌ Қате.'} ${esc(q.ex || '')}</div>`; host.onclick = null; setTimeout(() => res(ok), 1500); };
    });
  }
  const need = (ctx, ok, what) => { if (!ok) { PG.lack(ctx, what); return false; } return true; };

  /* ============ 1. СӘЙКЕСТЕНДІРУ (Match up) ============ */
  async function matchup(ctx) {
    const all = pairsOf(ctx.pack, 20); if (!need(ctx, all.length >= 5, 'кемінде 5 термин')) return;
    const U = ui(ctx), sizes = [4, Math.min(6, all.length), Math.min(8, all.length)]; let mistakes = 0, max = 0, used = 0;
    for (let si = 0; si < 3; si++) {
      await U.intro(si, 3, ['Жылыну', 'Негізгі кезең', 'Шебер деңгей'][si], `${sizes[si]} жұпты сәйкестендір`); if (!U.alive()) return;
      const set = all.slice(used, used + sizes[si]).concat(all.slice(0, Math.max(0, used + sizes[si] - all.length))); used += sizes[si]; max += set.length; let left = set.length, sel = null;
      const L = set.map((p, i) => ({ i, t: p.a, img: p.img })), R = shuffle(set.map((p, i) => ({ i, t: p.b })));
      U.body.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div style="display:grid;gap:8px">${L.map(x => `<button class="g-opt" data-l="${x.i}">${imgTag(x.img, 'g-qimg')}<span>${esc(x.t)}</span></button>`).join('')}</div><div style="display:grid;gap:8px">${R.map(x => `<button class="g-opt" data-r="${x.i}"><span style="font-size:.9rem">${esc(x.t)}</span></button>`).join('')}</div></div>`;
      U.stage(si, 3, 'Термин мен анықтаманы қос'); U.prog(0);
      await new Promise(res => {
        U.body.onclick = e => {
          const l = e.target.closest('[data-l]'), r = e.target.closest('[data-r]');
          if (l && !l.disabled) { U.body.querySelectorAll('[data-l]').forEach(b => b.classList.remove('sel')); sel = l; l.classList.add('right'); U.body.querySelectorAll('[data-l]:not(:disabled)').forEach(b => { if (b !== l) b.classList.remove('right'); }); }
          else if (r && !r.disabled && sel) {
            if (sel.dataset.l === r.dataset.r) { sel.disabled = r.disabled = true; sel.classList.add('right'); r.classList.add('right'); U.add(10); left--; U.prog(1 - left / set.length); sel = null; if (!left) res(); }
            else { U.add(-3); mistakes++; shakeEl(r); r.classList.add('wrong'); setTimeout(() => r.classList.remove('wrong'), 500); }
          }
        };
      });
    }
    U.end({ game: 'matchup', max: max * 10, xp: Math.max(6, 8 + Math.round(U.score / 6) - mistakes), perfect: mistakes === 0, emoji: mistakes === 0 ? '🏆' : '🧩', title: 'Барлық жұп табылды!', lines: [`Қате әрекет: ${mistakes}`] });
  }

  /* ============ 2. СӨЗ ІЗДЕУ (Word search) ============ */
  async function wsearch(ctx) {
    const base = termPairs(ctx.pack, 40).map(p => Object.assign(p, { w: wordOf(p.a) })).filter(p => p.w.length >= 4 && p.w.length <= 12);
    const uniq = []; base.forEach(p => { if (!uniq.some(u => u.w === p.w)) uniq.push(p); }); if (!need(ctx, uniq.length >= 5, 'кемінде 5 бір сөзді термин')) return;
    const U = ui(ctx), cfg = [{ n: 9, k: 4, rev: false, hint: 'word' }, { n: 11, k: Math.min(6, uniq.length), rev: false, hint: 'def' }, { n: 13, k: Math.min(8, uniq.length), rev: true, hint: 'def' }]; let max = 0;
    for (let si = 0; si < 3; si++) {
      await U.intro(si, 3, ['Жасырын сөздер', 'Анықтама бойынша', 'Диагональ және кері'][si], si === 0 ? 'Тізімдегі сөздерді торда тап' : 'Анықтамаға сәйкес сөзді тап'); if (!U.alive()) return;
      const N = cfg[si].n, words = shuffle(uniq).slice(0, cfg[si].k); max += words.length; const g = Array.from({ length: N }, () => Array(N).fill('')), dirs = cfg[si].rev ? [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]] : [[1, 0], [0, 1], [1, 1]], placed = [];
      words.slice().sort((a, b) => b.w.length - a.w.length).forEach(wd => { for (let t = 0; t < 400; t++) { const [dx, dy] = pick(dirs), L = wd.w.length, x0 = rnd(0, N - 1), y0 = rnd(0, N - 1), x1 = x0 + dx * (L - 1), y1 = y0 + dy * (L - 1); if (x1 < 0 || y1 < 0 || x1 >= N || y1 >= N) continue; let ok = true; for (let k = 0; k < L; k++) { const c = g[y0 + dy * k][x0 + dx * k]; if (c && c !== wd.w[k]) { ok = false; break; } } if (!ok) continue; for (let k = 0; k < L; k++) g[y0 + dy * k][x0 + dx * k] = wd.w[k]; placed.push({ wd, x0, y0, dx, dy }); break; } });
      const alpha = [...new Set(words.join('').split(''))].join('') + (/[А-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]/.test(words[0].w) ? 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЫЭЮЯӘҒҚҢӨҰҮҺІ' : 'ABCDEFGHIKLMNOPRSTUWY');
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!g[y][x]) g[y][x] = alpha[rnd(0, alpha.length - 1)];
      const found = new Set(); let start = null;
      const draw = () => {
        U.body.innerHTML = `<div class="ws-wrap"><div class="ws-grid" style="--n:${N}">${g.map((row, y) => row.map((c, x) => `<button class="ws-c" data-x="${x}" data-y="${y}">${c}</button>`).join('')).join('')}</div><div class="ws-list">${words.map(wd => `<div class="ws-w ${found.has(wd.w) ? 'done' : ''}">${imgTag(wd.img, 'g-qimg')}<span>${cfg[si].hint === 'word' || found.has(wd.w) ? '<b>' + esc(wd.w) + '</b>' : esc(wd.b)}</span></div>`).join('')}</div></div>`;
        placed.forEach(p => { if (found.has(p.wd.w)) for (let k = 0; k < p.wd.w.length; k++) { const c = U.body.querySelector(`[data-x="${p.x0 + p.dx * k}"][data-y="${p.y0 + p.dy * k}"]`); if (c) c.classList.add('ok'); } });
        if (start) { const c = U.body.querySelector(`[data-x="${start.x}"][data-y="${start.y}"]`); if (c) c.classList.add('start'); }
      };
      U.stage(si, 3, `${found.size}/${words.length} сөз`); U.prog(0); draw();
      await new Promise(res => {
        const pickCell = (x, y) => {
          if (!start) { start = { x, y }; draw(); return; }
          const dx = x - start.x, dy = y - start.y; if (!(dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) || (!dx && !dy)) { start = { x, y }; draw(); return; }
          const L = Math.max(Math.abs(dx), Math.abs(dy)) + 1, sx = Math.sign(dx), sy = Math.sign(dy); let s = ''; for (let k = 0; k < L; k++) s += g[start.y + sy * k][start.x + sx * k];
          const hit = words.find(wd => !found.has(wd.w) && (wd.w === s || wd.w === s.split('').reverse().join(''))); start = null;
          if (hit) { found.add(hit.w); U.add(15); U.stage(si, 3, `${found.size}/${words.length} сөз`); U.prog(found.size / words.length); draw(); if (found.size === words.length) res(); } else { U.add(-2); draw(); }
        };
        U.body.onclick = e => { const c = e.target.closest('.ws-c'); if (c) pickCell(+c.dataset.x, +c.dataset.y); };
      });
    }
    U.end({ game: 'wsearch', max: max * 15, xp: 8 + Math.round(U.score / 8), emoji: '🔎', title: 'Барлық сөз табылды!' });
  }

  /* ============ 3. АНАГРАММА (Unjumble) ============ */
  async function anagram(ctx) {
    const uniq = []; termPairs(ctx.pack, 40).forEach(p => { p.w = wordOf(p.a); if (p.w.length >= 4 && p.w.length <= 12 && !uniq.some(u => u.w === p.w)) uniq.push(p); });
    if (!need(ctx, uniq.length >= 6, 'кемінде 6 бір сөзді термин')) return; uniq.sort((a, b) => a.w.length - b.w.length);
    const U = ui(ctx), third = Math.ceil(uniq.length / 3), tiers = [uniq.slice(0, third), uniq.slice(third, third * 2), uniq.slice(third * 2)], per = 4; let max = 0, hints = 0;
    for (let si = 0; si < 3; si++) {
      await U.intro(si, 3, ['Қысқа сөздер', 'Орташа сөздер', 'Ұзын сөздер'][si], 'Әріптерді дұрыс ретке қой'); if (!U.alive()) return;
      const words = shuffle(tiers[si].length ? tiers[si] : uniq).slice(0, per); max += words.length;
      for (let wi = 0; wi < words.length; wi++) {
        const wd = words[wi]; U.stage(si, 3, `${wi + 1}/${words.length}`); U.prog(wi / words.length);
        let letters = wd.w.split(''); let tiles = shuffle(letters.map((c, i) => ({ c, i }))); if (tiles.map(t => t.c).join('') === wd.w) tiles = tiles.reverse();
        let slots = [], hintN = 0;
        await new Promise(res => {
          const draw = () => { U.body.innerHTML = `<div style="text-align:center">${imgTag(wd.img, 'g-qimg')}<p style="margin:8px 0 16px;color:var(--text)">${esc(wd.b)}</p><div class="an-slots">${letters.map((_, i) => `<button class="an-s ${slots[i] ? 'f' : ''}" data-s="${i}">${slots[i] ? slots[i].c : ''}</button>`).join('')}</div><div class="an-tiles">${tiles.map(t => `<button class="an-t" data-t="${t.i}" ${slots.some(s => s && s.i === t.i) ? 'disabled' : ''}>${t.c}</button>`).join('')}</div><div style="margin-top:14px"><button class="btn ghost sm" data-hint>💡 Кеңес (−5)</button> <button class="btn ghost sm" data-clear>Тазалау</button></div></div>`; };
          const check = async () => { if (slots.filter(Boolean).length < letters.length) return; const w = slots.map(s => s.c).join(''); if (w === wd.w) { U.add(Math.max(5, 15 - hintN * 5)); U.body.querySelectorAll('.an-s').forEach(b => b.classList.add('ok')); await sleep(700); res(); } else { U.add(-2); U.body.querySelectorAll('.an-s').forEach(b => b.classList.add('bad')); shakeEl(U.body.querySelector('.an-slots')); await sleep(600); slots = slots.map((s, i) => (i < hintN ? s : null)); draw(); } };
          U.body.onclick = e => {
            const t = e.target.closest('[data-t]'), s = e.target.closest('[data-s]');
            if (t && !t.disabled) { const k = slots.findIndex((x, i) => !x); const idx = k < 0 ? slots.length : k; if (idx < letters.length) { slots[idx] = tiles.find(x => x.i === +t.dataset.t); draw(); check(); } }
            else if (s) { const i = +s.dataset.s; if (slots[i] && i >= hintN) { slots[i] = null; draw(); } }
            else if (e.target.closest('[data-clear]')) { slots = slots.map((x, i) => (i < hintN ? x : null)); draw(); }
            else if (e.target.closest('[data-hint]')) { if (hintN >= letters.length - 1) return; hints++; const t2 = tiles.find(x => x.i === hintN && !slots.some(s2 => s2 && s2.i === x.i)) || tiles.find(x => x.c === letters[hintN] && !slots.some(s2 => s2 && s2.i === x.i)); slots = []; for (let k = 0; k <= hintN; k++) slots[k] = tiles.find(x => x.c === letters[k] && !slots.some(s2 => s2 && s2.i === x.i)); hintN++; draw(); U.add(-5); void t2; }
          }; draw();
        });
      }
    }
    U.end({ game: 'anagram', max: max * 15, xp: 8 + Math.round(U.score / 8) - hints, perfect: hints === 0, emoji: '🔤', title: 'Барлық сөз жиналды!', lines: [`Кеңес: ${hints}`] });
  }

  /* ============ 4. БАҚЫТ ДОҢҒАЛАҒЫ (Random wheel) ============ */
  async function wheel(ctx) {
    const qs = seqQ(ctx.pack, 12); if (!need(ctx, qs.length >= 4 && GC.questions(ctx.pack).length >= 4, 'кемінде 4 сұрақ')) return;
    const U = ui(ctx), SEG = [{ t: '100', v: 100, c: '#7c5cff' }, { t: '200', v: 200, c: '#22d3ee' }, { t: '×2', v: 'x2', c: '#f472b6' }, { t: '300', v: 300, c: '#34d399' }, { t: '50', v: 50, c: '#fb923c' }, { t: '500', v: 500, c: '#facc15' }, { t: '💣', v: 0, c: '#ef4444' }, { t: '150', v: 150, c: '#6366f1' }]; let qi = 0, correct = 0, ang = 0;
    for (let si = 0; si < 3; si++) {
      await U.intro(si, 3, ['Бірінші айналым', 'Екінші айналым', 'Соңғы айналым'][si], 'Доңғалақты айналдыр, сегмент ұпайын сұраққа жауап беріп ал'); if (!U.alive()) return;
      for (let sp = 0; sp < 4; sp++) {
        U.stage(si, 3, `${sp + 1}/4 айналу`); U.prog((si * 4 + sp) / 12);
        U.body.innerHTML = `<div style="text-align:center"><div class="wh-wrap"><div class="wh-pin">▼</div><canvas id="whC" width="320" height="320" style="max-width:100%"></canvas></div><button class="btn" id="whGo">🎡 Айналдыру</button></div>`;
        const cv = U.body.querySelector('#whC'), cx = cv.getContext('2d');
        const paint = a => { cx.clearRect(0, 0, 320, 320); const n = SEG.length, r = 150; SEG.forEach((s, i) => { cx.beginPath(); cx.moveTo(160, 160); cx.arc(160, 160, r, a + i * 2 * Math.PI / n, a + (i + 1) * 2 * Math.PI / n); cx.closePath(); cx.fillStyle = s.c; cx.fill(); cx.strokeStyle = '#0b1020'; cx.lineWidth = 3; cx.stroke(); cx.save(); cx.translate(160, 160); cx.rotate(a + (i + .5) * 2 * Math.PI / n); cx.fillStyle = '#fff'; cx.font = '800 22px Inter,Arial'; cx.textAlign = 'right'; cx.fillText(s.t, r - 14, 8); cx.restore(); }); cx.beginPath(); cx.arc(160, 160, 22, 0, 7); cx.fillStyle = '#0b1020'; cx.fill(); };
        paint(ang);
        const seg = await new Promise(res => { U.body.querySelector('#whGo').onclick = e => { e.currentTarget.disabled = true; const n = SEG.length, target = rnd(0, n - 1), turns = 5 + rnd(0, 2), a0 = ang, end = -Math.PI / 2 - (target + .5) * 2 * Math.PI / n + turns * 2 * Math.PI, t0 = performance.now(); const step = now => { const k = Math.min(1, (now - t0) / 3200), e2 = 1 - Math.pow(1 - k, 3); ang = a0 + (end - a0) * e2; paint(ang); if (k < 1) requestAnimationFrame(step); else res(SEG[target]); }; requestAnimationFrame(step); }; });
        if (!U.alive()) return; await sleep(400);
        const q = qs[qi++ % qs.length], mult = si + 1; U.body.innerHTML = `<div style="text-align:center;margin-bottom:8px"><span class="pill" style="background:${seg.c};color:#fff;font-size:1rem">${seg.t}</span></div><div id="whQ"></div>`;
        const ok = await ask(U.body.querySelector('#whQ'), q); if (!U.alive()) return;
        if (ok) { correct++; U.add(seg.v === 'x2' ? Math.min(U.score, 400 * mult) : seg.v * mult); } else if (seg.v === 0) U.add(-100);
      }
    }
    U.end({ game: 'wheel', max: 12, score: correct, xp: 8 + correct * 3, perfect: correct === 12, emoji: '🎡', title: 'Доңғалақ тоқтады!', lines: [`Жиналған ұпай: ${U.score}`] });
  }

  /* ============ 5. ШАРЛАРДЫ ЖАРУ (Balloon pop) ============ */
  async function balloon(ctx) {
    const qs = seqQ(ctx.pack, 9); if (!need(ctx, qs.length >= 4 && GC.questions(ctx.pack).length >= 4, 'кемінде 4 сұрақ')) return;
    const U = ui(ctx), speeds = [38, 52, 68], COLORS = ['#e11d48', '#2563eb', '#ca8a04', '#16a34a']; U.hearts(3, 3); let qi = 0, correct = 0, dead = false, raf = 0; ctx.cleanup(() => cancelAnimationFrame(raf));
    for (let si = 0; si < 3 && !dead; si++) {
      await U.intro(si, 3, ['Баяу шарлар', 'Жылдам шарлар', 'Дауыл!'][si], 'Дұрыс жауап жазылған шарды жар'); if (!U.alive()) return;
      for (let k = 0; k < 3 && !dead; k++) {
        const q = qs[qi++]; U.stage(si, 3, `${k + 1}/3`); U.prog((si * 3 + k) / 9);
        U.body.innerHTML = `<div class="bl-q">${imgTag(q.img, 'g-qimg')}<b>${esc(q.q)}</b></div><div class="bl-sky" id="sky"></div>`; const sky = U.body.querySelector('#sky');
        const bs = q.o.map((o, i) => { const el = document.createElement('button'); el.className = 'bl'; el.style.setProperty('--c', COLORS[i]); el.innerHTML = `<span>${esc(o)}</span>`; el.style.left = (4 + i * 24) + '%'; sky.appendChild(el); return { el, y: -10 - i * 14, i, x: 4 + i * 24, ph: Math.random() * 6 }; });
        const res = await new Promise(resolve => {
          let fin = false; const finish = v => { if (!fin) { fin = true; cancelAnimationFrame(raf); resolve(v); } };
          sky.onclick = e => { const b = e.target.closest('.bl'); if (!b) return; const bb = bs.find(x => x.el === b); b.classList.add('pop'); finish({ i: bb.i, ok: bb.i === q.a }); };
          let last = performance.now(); const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; const H = sky.clientHeight || 300; let escaped = false; bs.forEach(b => { b.y += speeds[si] * dt * (H / 260) * (1 + b.i * .06); b.el.style.bottom = b.y + 'px'; b.el.style.left = (b.x + Math.sin(now / 700 + b.ph) * 2) + '%'; if (b.y > H - 50) escaped = true; }); if (escaped) finish({ i: -1, ok: false }); else raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
        });
        if (!U.alive()) return; note(q, res.ok);
        sky.querySelectorAll('.bl').forEach((b, i) => { if (i === q.a) b.classList.add('right'); });
        if (res.ok) { correct++; U.add(100 + si * 25); } else { U.hearts(U.lives - 1); if (U.lives <= 0) dead = true; }
        U.body.insertAdjacentHTML('beforeend', `<div class="g-fb ${res.ok ? 'ok' : 'bad'}" style="margin-top:10px">${res.ok ? '✅ Дұрыс!' : '❌ ' + (res.i < 0 ? 'Шар ұшып кетті.' : 'Қате.')} ${esc(q.ex || '')}</div>`); await sleep(1600);
      }
    }
    U.end({ game: 'balloon', max: 9, score: correct, xp: 6 + correct * 4, perfect: correct === 9, emoji: dead ? '💥' : '🎈', title: dead ? 'Өмірлер таусылды' : 'Барлық шар жарылды!', lines: [`Ұпай: ${U.score}`] });
  }

  /* ============ 6. ТЕРУ (Type the answer) ============ */
  async function typeit(ctx) {
    const ps = termPairs(ctx.pack, 12); if (!need(ctx, ps.length >= 6, 'кемінде 6 термин')) return;
    const U = ui(ctx), per = [3, 4, 5]; let used = 0, correct = 0, total = 0, hints = 0;
    const variants = t => { const o = new Set([norm(t)]); const bare = t.replace(/\s*\(.*?\)\s*/g, ' ').trim(), inner = (t.match(/\((.+?)\)/) || [])[1]; if (bare) o.add(norm(bare)); if (inner) o.add(norm(inner)); const w = wordOf(t); if (w && w.length >= 5) o.add(norm(w)); o.delete(''); return [...o]; };
    for (let si = 0; si < 3; si++) {
      await U.intro(si, 3, ['Қарапайым', 'Орташа', 'Қиын'][si], si === 0 ? 'Анықтамаға сәйкес терминді жаз (әріпті көрсетеді)' : si === 1 ? 'Тек бірінші әріп беріледі' : 'Ешқандай көмексіз'); if (!U.alive()) return;
      for (let k = 0; k < per[si]; k++) {
        const p = ps[(used++) % ps.length]; total++; U.stage(si, 3, `${k + 1}/${per[si]}`); U.prog((total - 1) / 12);
        const vs = variants(p.a); let tries = 0, shown = si === 0 ? Math.ceil(p.a.length / 3) : si === 1 ? 1 : 0;
        await new Promise(res => {
          const draw = () => { U.body.innerHTML = `<div style="text-align:center">${imgTag(p.img, 'g-qimg')}<p style="margin:8px 0 12px">${esc(p.b)}</p>${shown ? `<div class="ty-hint">${esc(p.a.slice(0, shown))}${'•'.repeat(Math.max(0, Math.min(p.a.length - shown, 14)))}</div>` : ''}<form id="tyF" style="display:flex;gap:8px;max-width:460px;margin:8px auto"><input class="field" id="tyI" autocomplete="off" placeholder="Терминді жаз…" aria-label="Жауап"><button class="btn">Тексеру</button></form><div class="msg" id="tyM"></div><button class="btn ghost sm" id="tyH">💡 Әріп ашу (−5)</button></div>`; const f = U.body.querySelector('#tyF'), inp = U.body.querySelector('#tyI'); inp.focus();
            f.onsubmit = async e => { e.preventDefault(); const v = norm(inp.value); if (!v) return; if (vs.includes(v)) { correct++; U.add(Math.max(5, 20 - tries * 5 - (si === 0 ? 5 : 0))); U.body.querySelector('#tyM').textContent = '✅ Дұрыс! ' + p.a; U.body.querySelector('#tyM').className = 'msg ok'; await sleep(1100); res(); } else { tries++; U.add(-2); shakeEl(f); U.body.querySelector('#tyM').textContent = tries >= 3 ? 'Дұрыс жауап: ' + p.a : 'Қате, қайталап көр'; U.body.querySelector('#tyM').className = 'msg err'; if (tries >= 3) { await sleep(1700); res(); } } };
            U.body.querySelector('#tyH').onclick = () => { shown = Math.min(p.a.length - 1, shown + 1); hints++; U.add(-5); draw(); }; };
          draw();
        });
      }
    }
    U.end({ game: 'typeit', max: total, score: correct, xp: 8 + correct * 3 - hints, perfect: correct === total && !hints, emoji: '⌨️', title: 'Терудің шебері!', lines: [`Ұпай: ${U.score}`] });
  }

  /* ============ 7. ҚОРАПТАР (Open the box) ============ */
  async function boxes(ctx) {
    const qs = seqQ(ctx.pack, 20); if (!need(ctx, qs.length >= 4 && GC.questions(ctx.pack).length >= 4, 'кемінде 4 сұрақ')) return;
    const U = ui(ctx), cfg = [{ n: 6, bomb: 1, bonus: 1 }, { n: 9, bomb: 2, bonus: 1 }, { n: 12, bomb: 3, bonus: 2 }]; let qi = 0, correct = 0, asked = 0;
    for (let si = 0; si < 3; si++) {
      await U.intro(si, 3, ['Кішкентай қораптар', 'Орташа қораптар', 'Үлкен қораптар'][si], 'Қорап аш: сұрақ, бонус не бомба шығуы мүмкін'); if (!U.alive()) return;
      const c = cfg[si], st = shuffle([...Array(c.bomb).fill('bomb'), ...Array(c.bonus).fill('bonus'), ...Array(c.n - c.bomb - c.bonus).fill('q')]).map(k => ({ k, done: false, res: '' })); let open = 0;
      const draw = sel => { U.body.innerHTML = `<div class="bx-grid">${st.map((s, i) => `<button class="bx ${s.done ? 'open' : ''} ${sel === i ? 'sel' : ''}" data-b="${i}" ${s.done || sel !== undefined ? 'disabled' : ''}>${s.done ? s.res : '🎁'}</button>`).join('')}</div><div id="bxQ" style="margin-top:14px"></div>`; };
      U.stage(si, 3, `${open}/${c.n} ашылды`); U.prog(si / 3); draw();
      await new Promise(res => {
        const onBox = async e => {
          const b = e.target.closest('[data-b]'); if (!b || b.disabled) return; U.body.onclick = null; const i = +b.dataset.b, s = st[i];
          if (s.k === 'bomb') { U.add(-50); s.res = '💣'; } else if (s.k === 'bonus') { U.add(50 + si * 25); s.res = '⭐'; }
          else { const q = qs[qi++ % qs.length]; asked++; draw(i); const ok = await ask(U.body.querySelector('#bxQ'), q); if (!U.alive()) return; s.res = ok ? '✅' : '❌'; if (ok) { correct++; U.add(100 + si * 50); } }
          s.done = true; open++; U.stage(si, 3, `${open}/${c.n} ашылды`); U.prog((si + open / c.n) / 3); draw();
          if (open === c.n) { await sleep(700); res(); } else U.body.onclick = onBox;
        };
        U.body.onclick = onBox;
      });
    }
    U.end({ game: 'boxes', max: asked, score: correct, xp: 6 + correct * 3, perfect: asked > 0 && correct === asked, emoji: '🎁', title: 'Барлық қорап ашылды!', lines: [`Ұпай: ${U.score}`] });
  }

  /* ============ 8. ЖАТТАУ КАРТОЧКАЛАРЫ (Leitner 3 қорап) ============ */
  async function flash(ctx) {
    const ps = pairsOf(ctx.pack, 10); if (!need(ctx, ps.length >= 5, 'кемінде 5 термин')) return;
    const U = ui(ctx), deck = ps.map(p => Object.assign({ box: 1 }, p)); let known = 0, again = 0, steps = 0;
    await U.intro(0, 3, 'Жаттау карточкалары', 'Әр карточканы 3 қорапқа көтер: білсең — алға, білмесең — 1-қорапқа қайта'); if (!U.alive()) return;
    while (deck.some(c => c.box < 4) && steps < 80) {
      const boxN = deck.filter(c => c.box < 4).reduce((m, c) => Math.min(m, c.box), 3), cur = shuffle(deck.filter(c => c.box === boxN))[0] || shuffle(deck.filter(c => c.box < 4))[0];
      steps++; const cnt = b => deck.filter(c => c.box === b).length; U.stage(Math.min(2, boxN - 1), 3, `1-қорап: ${cnt(1)} · 2-қорап: ${cnt(2)} · 3-қорап: ${cnt(3)} · меңгерілді: ${cnt(4)}`); U.prog(deck.reduce((n, c) => n + (c.box - 1), 0) / (deck.length * 3));
      const ok = await new Promise(res => {
        U.body.innerHTML = `<div class="fc"><div class="fc-card" id="fc"><div class="fc-f">${imgTag(cur.img, 'g-qimg')}<b>${esc(cur.a)}</b><small>Анықтамасын ойла, басып аудар</small></div></div><div id="fcB" style="display:none;gap:10px;justify-content:center;margin-top:14px"><button class="btn danger" data-n>✘ Қайталау</button><button class="btn" data-y>✔ Білемін</button></div></div>`;
        const card = U.body.querySelector('#fc'); card.onclick = () => { card.classList.add('flip'); card.querySelector('.fc-f').innerHTML = `<p style="margin:0;font-size:1.05rem">${esc(cur.b)}</p>`; const b = U.body.querySelector('#fcB'); b.style.display = 'flex'; card.onclick = null; };
        U.body.onclick = e => { if (e.target.closest('[data-y]')) res(true); else if (e.target.closest('[data-n]')) res(false); };
      });
      if (!U.alive()) return; if (ok) { cur.box++; known++; U.add(cur.box === 4 ? 20 : 5); } else { cur.box = 1; again++; U.add(-1); }
    }
    const mastered = deck.filter(c => c.box >= 4).length;
    U.end({ game: 'flash', max: deck.length, score: mastered, xp: 6 + mastered * 3 - Math.floor(again / 3), perfect: false, emoji: '🗂️', title: mastered === deck.length ? 'Барлық карточка меңгерілді!' : 'Жаттау аяқталды', lines: [`Меңгерілді: ${mastered}/${deck.length}`, `Қайталау: ${again}`] });
  }

  /* ============ 9. МИЛЛИОНЕР (Gameshow) ============ */
  async function million(ctx) {
    const qs = GC.questions(ctx.pack).slice(0, 15); if (!need(ctx, qs.length >= 6, 'кемінде 6 сұрақ')) return;
    const N = qs.length, per = Math.ceil(N / 3), PR = Array.from({ length: N }, (_, i) => [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000][Math.round(i * 14 / Math.max(1, N - 1))]);
    const U = ui(ctx); let lv = 0, safe = -1, life = { f: true, s: true, a: true }, over = false;
    for (let si = 0; si < 3 && !over && lv < N; si++) {
      await U.intro(si, 3, ['Бірінші саты', 'Екінші саты', 'Миллион сатысы'][si], 'Әр кезең соңы — сақталған сома. Көмек: 50:50, ауыстыру, сынып көмегі'); if (!U.alive()) return;
      const end = Math.min(N, (si + 1) * per);
      while (lv < end && !over) {
        let q = qs[lv], hid = new Set(); U.stage(si, 3, `${lv + 1}/${N} сұрақ · ${PR[lv]} ₸`); U.prog(lv / N);
        const ladder = () => `<div class="ml-lad">${PR.map((p, i) => `<span class="${i === lv ? 'now' : i < lv ? 'done' : ''} ${(i + 1) % per === 0 ? 'safe' : ''}">${p}</span>`).reverse().join('')}</div>`;
        const ok = await new Promise(res => {
          const draw = (locked, ch, aud) => { U.body.innerHTML = `<div class="ml">${ladder()}<div>${PG.qCard(q, hid, locked, ch)}${aud ? `<div class="ml-aud">${aud.map((v, i) => `<div><i style="height:${v}%"></i><b>${'ABCD'[i]}</b><small>${v}%</small></div>`).join('')}</div>` : ''}<div class="g-actions" style="margin-top:12px"><button class="btn ghost sm" data-l="f" ${life.f ? '' : 'disabled'}>50:50</button><button class="btn ghost sm" data-l="s" ${life.s ? '' : 'disabled'}>🔄 Ауыстыру</button><button class="btn ghost sm" data-l="a" ${life.a ? '' : 'disabled'}>👥 Сынып</button></div></div></div>`; };
          let aud = null; draw(false, null, null);
          U.body.onclick = e => {
            const l = e.target.closest('[data-l]'), o = e.target.closest('[data-o]');
            if (l && !l.disabled) { const t = l.dataset.l; life[t] = false; if (t === 'f') { const wr = shuffle([0, 1, 2, 3].filter(i => i !== q.a && !hid.has(i))).slice(0, 2); wr.forEach(i => hid.add(i)); } else if (t === 's') { const alt = GC.questions(ctx.pack).find(x => !qs.some(y => y.q === x.q)); if (alt) { q = qs[lv] = alt; hid = new Set(); } } else if (t === 'a') { const base = [0, 0, 0, 0]; let rest = 100, good = rnd(45, 75); base[q.a] = good; rest -= good; [0, 1, 2, 3].filter(i => i !== q.a).forEach((i, k, arr) => { const v = k === arr.length - 1 ? rest : rnd(0, rest); base[i] = v; rest -= v; }); aud = base; } draw(false, null, aud); return; }
            if (o && !o.disabled) { const i = +o.dataset.o, good = i === q.a; note(q, good); draw(true, i, aud); U.body.onclick = null; setTimeout(() => res(good), 1400); }
          };
        });
        if (!U.alive()) return;
        if (ok) { U.score = PR[lv]; U.add(0); lv++; if (lv % per === 0) safe = lv - 1; } else { over = true; U.score = safe >= 0 ? PR[safe] : 0; U.add(0); }
      }
    }
    const won = !over && lv >= N;
    U.end({ game: 'million', max: N, score: lv, xp: 6 + lv * 3, perfect: won, emoji: won ? '💰' : '🎤', title: won ? 'Миллионер болдың!' : 'Ойын аяқталды', lines: [`Жеңіп алған сома: ${over ? (safe >= 0 ? PR[safe] : 0) : PR[Math.max(0, N - 1)]} ₸`, `Жеткен сұрақ: ${lv}/${N}`] });
  }

  const NEW = [
    { id: 'matchup', n: 'Сәйкестендіру', ic: 'fa-diagram-successor', c: '#38bdf8', t: 'Wordwall · 3 кезең · жұптау', d: 'Терминді анықтамасымен қос. Әр кезеңде жұп саны артады.', ww: true, run: matchup },
    { id: 'wsearch', n: 'Сөз іздеу', ic: 'fa-magnifying-glass-chart', c: '#a3e635', t: 'Wordwall · 3 кезең · тор', d: 'Торда жасырылған терминдерді тап: алдымен тізім, кейін тек анықтама.', ww: true, run: wsearch },
    { id: 'anagram', n: 'Анаграмма', ic: 'fa-shuffle', c: '#f472b6', t: 'Wordwall · 3 кезең · әріптер', d: 'Араласқан әріптерден терминді құрастыр. Кеңес — ұпай шығыны.', ww: true, run: anagram },
    { id: 'wheel', n: 'Бақыт доңғалағы', ic: 'fa-circle-notch', c: '#facc15', t: 'Wordwall · 3 кезең · доңғалақ', d: 'Доңғалақты айналдыр, шыққан сегмент ұпайын сұраққа жауап беріп ал.', ww: true, run: wheel },
    { id: 'balloon', n: 'Шарларды жару', ic: 'fa-cloud', c: '#fb7185', t: 'Wordwall · 3 кезең · шарлар', d: 'Ұшып бара жатқан шарлардан дұрыс жауабын жар. Шар ұшып кетсе — өмір кемиді.', ww: true, run: balloon },
    { id: 'typeit', n: 'Теру', ic: 'fa-keyboard', c: '#2dd4bf', t: 'Wordwall · 3 кезең · жазу', d: 'Анықтамаға сәйкес терминді өзің жаз. Кезеңдер өткен сайын көмек азаяды.', ww: true, run: typeit },
    { id: 'boxes', n: 'Қораптарды ашу', ic: 'fa-gift', c: '#fb923c', t: 'Wordwall · 3 кезең · қораптар', d: 'Қорап ішінде сұрақ, бонус не бомба бар. Тәуекелге бар!', ww: true, run: boxes },
    { id: 'flash', n: 'Жаттау карточкалары', ic: 'fa-clone', c: '#818cf8', t: 'Wordwall · 3 қорап · жаттау', d: 'Лейтнер әдісі: білгенің алға, білмегенің басына оралады.', ww: true, run: flash },
    { id: 'million', n: 'Миллионер', ic: 'fa-sack-dollar', c: '#34d399', t: 'Wordwall · 3 саты · көмектер', d: '15 сұрақтан тұратын баспалдақ. 50:50, ауыстыру және сынып көмегі бар.', ww: true, run: million }
  ];
  const i3 = PG.list.findIndex(g => !g.d3); NEW.forEach(g => { if (!PG.list.find(x => x.id === g.id)) PG.list.splice(i3 < 0 ? PG.list.length : i3 + 0, 0, g); });
  /* Жетістік */
  if (!GC.BADGES.find(b => b.id === 'ww')) GC.BADGES.push({ id: 'ww', n: 'Шаблондар шебері', ic: 'fa-shapes', c: '#a3e635', d: 'Wordwall үлгісіндегі 5 түрлі ойынды ойна', t: s => ['matchup', 'wsearch', 'anagram', 'wheel', 'balloon', 'typeit', 'boxes', 'flash', 'million'].filter(g => (s.byGame || {})[g]).length >= 5 });
})();
