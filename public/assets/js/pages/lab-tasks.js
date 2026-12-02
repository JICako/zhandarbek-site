/* Виртуалды зертхана: сахнаға тән тапсырмалар (ауа ағыны, жинау реті, қуат есептегіші, сценарий, сұлба байланысы).
   Режимдер window.LabModes ішіне тіркеледі; lab.js оларды start(API) арқылы іске қосады. */
(function () {
  'use strict';
  const M = window.LabModes = window.LabModes || {};
  const T = window.LAB_TASKS || {};
  let A = null;
  const bar = (pct, cls) => `<div class="pw-gauge"><i class="${cls || ''}" style="width:${Math.min(100, Math.max(0, pct))}%"></i></div>`;
  const once = (key, xp, label) => { if (A.st.tasks[key]) return 0; A.st.tasks[key] = true; A.save(); A.GC.award(xp, label); return xp; };

  /* ---------- Сұрақ карточкасы (бірнеше нұсқа) ---------- */
  function quizBlock(list, id, onDone, state) {
    const q = list[state.i];
    return `<div class="tk-q"><div class="g-chips"><span class="pill b">Сұрақ ${state.i + 1} / ${list.length}</span><span class="pill g">Ұпай: ${state.score}</span></div><h4 class="g-q" style="margin-top:12px">${A.esc(q.q)}</h4><div class="g-opts">${q.o.map((o, k) => `<button class="g-opt" data-qo="${k}"><b>${'ABCD'[k]}</b><span>${A.esc(o)}</span></button>`).join('')}</div><div id="tkFb"></div></div>`;
  }
  function wireQuiz(list, state, again, finish) {
    const panel = A.$('#panel');
    panel.onclick = e => {
      const o = e.target.closest('[data-qo]');
      if (o && !state.locked) {
        state.locked = true; const q = list[state.i], k = +o.dataset.qo, ok = k === q.a;
        A.$$('#panel [data-qo]').forEach((b, i) => { b.disabled = true; if (i === q.a) b.classList.add('right'); else if (i === k) b.classList.add('wrong'); });
        if (ok) state.score += 10; A.$('#tkFb').innerHTML = `<div class="g-fb ${ok ? 'ok' : 'bad'}" style="margin-top:12px">${A.esc(q.ex)}</div><div class="g-actions"><button class="btn sm" data-qn>${state.i + 1 >= list.length ? 'Нәтиже' : 'Келесі'} <i class="fa-solid fa-arrow-right"></i></button></div>`;
        return;
      }
      if (e.target.closest('[data-qn]')) { state.i++; state.locked = false; state.i >= list.length ? finish() : again(); }
    };
  }

  /* =====================================================
     1. АУА АҒЫНЫ ЖӘНЕ ҚУАТ ЖОЛДАРЫ  (built)
     ===================================================== */
  const FL = { air: true, power: false, q: null };
  function flowSVG() {
    const defs = `<defs>${[['c', '#22d3ee'], ['o', '#fb923c'], ['r', '#ef4444']].map(([k, c]) => `<marker id="mk-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${c}"/></marker>`).join('')}</defs>`;
    const line = (d, k) => `<path class="fl-p fl-${k}" d="${d}" marker-end="url(#mk-${k})"/>`;
    const lab = (x, y, t, c) => `<text class="fl-t" x="${x}" y="${y}" fill="${c}">${t}</text>`;
    let s = defs;
    if (FL.air) {
      s += ['M1030 240 L905 248', 'M1030 388 L905 384', 'M1030 520 L905 498'].map(d => line(d, 'c')).join('') + ['M890 305 C830 335 770 305 705 290', 'M890 440 C830 440 765 470 705 480', 'M705 290 C640 245 560 238 485 234', 'M705 480 C640 520 560 500 470 330'].map(d => line(d, 'c')).join('') + ['M445 232 L340 232', 'M560 120 L560 30', 'M720 120 L720 30'].map(d => line(d, 'o')).join('')
        + lab(930, 210, 'Салқын ауа кіреді', '#22d3ee') + lab(250, 205, 'Қызған ауа', '#fb923c') + lab(250, 232, 'шығады', '#fb923c') + lab(600, 22, 'Жоғары шығару', '#fb923c');
    }
    if (FL.power) {
      s += ['M610 632 C760 642 842 622 838 522 C834 470 780 482 742 516 C705 478 672 440 660 396', 'M620 626 C905 646 884 384 838 304 C818 274 802 258 792 250'].map(d => line(d, 'r')).join('')
        + lab(520, 675, 'Қорек көзі', '#ef4444') + lab(850, 285, '24-pin ATX', '#ef4444') + lab(770, 560, 'PCIe қуаты → GPU', '#ef4444');
    }
    return s;
  }
  function flowDraw() {
    A.overlay(flowSVG());
    A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-wind" style="color:var(--cyan)"></i> Ауа ағыны және қуат жолдары</h2>
      <p style="color:var(--muted)">Суретте компьютердің салқындатуы мен қуат таратуы сызбалық түрде көрсетіледі. Қажет қабатты қосыңыз.</p>
      <div class="fl-sw"><label class="switch"><input type="checkbox" data-fl="air" ${FL.air ? 'checked' : ''}><span class="tr"></span><span><b style="color:#22d3ee">●</b> Ауа ағыны (кіру / шығу)</span></label><label class="switch"><input type="checkbox" data-fl="power" ${FL.power ? 'checked' : ''}><span class="tr"></span><span><b style="color:#ef4444">●</b> Қуат жолдары (сызбалық)</span></label></div>
      <div class="lab-fact"><i class="fa-solid fa-lightbulb"></i><p><b style="color:#22d3ee">Көгілдір</b> — салқын ауа алдыңғы желдеткіштерден кіреді де, видеокарта мен кулер арқылы өтеді. <b style="color:#fb923c">Қызғылт сары</b> — қызған ауа артқы және үстіңгі желдеткіштермен шығады. Ауа ағынының дұрыс болуы компьютер салқынырақ әрі үнсіздеу жұмыс істеуіне әсер етеді.</p></div>
      <h4 class="g-sub" style="margin:16px 0 8px">Тексеру сұрақтары</h4><button class="btn" data-fq><i class="fa-solid fa-play"></i> Мини-тест (${T.flowQ.length} сұрақ)</button>
      <p class="hint" style="margin-top:12px">Қуат сызықтары — бағыттың схемасы: нақты кабельдер орны корпусқа байланысты.</p>`);
    const p = A.$('#panel'); p.onclick = e => { if (e.target.closest('[data-fq]')) flowQuiz(); };
    p.onchange = e => { const f = e.target.closest('[data-fl]'); if (f) { FL[f.dataset.fl] = f.checked; A.overlay(flowSVG()); } };
  }
  function flowQuiz() {
    const st = { i: 0, score: 0, locked: false }, list = T.flowQ.map(q => Object.assign({}, q));
    const show = () => { A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-wind" style="color:var(--cyan)"></i> Мини-тест</h2>${quizBlock(list, 'flow', null, st)}`); wireQuiz(list, st, show, end); A.progress({ txt: `Сұрақ ${st.i + 1}/${list.length}`, pct: st.i / list.length * 100 }); };
    const end = () => { const xp = Math.round(st.score / 4) + 4 + once('flow', 12, 'ауа ағыны'); A.GC.award(Math.round(st.score / 4) + 4, 'ауа ағыны тесті'); A.setPanel(`<div class="g-result"><div class="g-emoji">🌬️</div><h3>Мини-тест аяқталды</h3><div class="g-chips"><span class="pill b">${st.score} / ${list.length * 10}</span></div><div class="g-actions"><button class="btn" data-fr>Қайта</button><button class="btn ghost" data-fb>Схемаға оралу</button></div></div>`); A.$('#panel').onclick = e => { if (e.target.closest('[data-fr]')) flowQuiz(); if (e.target.closest('[data-fb]')) flowDraw(); }; };
    show();
  }
  M.flow = { start(api) { A = api; A.setTools(A.zoomTools()); flowDraw(); A.progress({ txt: 'Ауа ағыны және қуат жолдары', pct: 0 }); }, stop() { } };

  /* =====================================================
     2. ЖИНАУ РЕТІ  (kit)
     ===================================================== */
  let OR = null;
  function orderStart() {
    OR = { pool: A.shuffle(T.steps), done: [], mistakes: 0, t0: Date.now(), msg: '' }; A.setTools(A.zoomTools()); orderDraw();
  }
  function orderDraw() {
    const n = T.steps.length, next = T.steps[OR.done.length];
    A.progress({ txt: `Қадам ${OR.done.length}/${n}`, pct: OR.done.length / n * 100 });
    A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-list-ol" style="color:var(--green)"></i> Компьютерді жинау реті</h2>
      <div class="g-chips"><span class="pill b">${OR.done.length} / ${n}</span><span class="pill ${OR.mistakes ? 'r' : 'g'}">Қате: ${OR.mistakes}</span></div>
      <p style="color:var(--muted);margin:10px 0">Төмендегі қадамдарды компьютерді жинаудың <b>дұрыс ретімен</b> басыңыз: бірінші не істеледі? Қателессеңіз, түсініктеме көрсетіледі.</p>
      ${OR.msg ? `<div class="g-fb ${OR.ok ? 'ok' : 'bad'}">${OR.msg}</div>` : ''}
      ${OR.done.length ? `<ol class="or-done">${OR.done.map((s, i) => `<li><b>${i + 1}</b><span>${A.esc(s.t)}</span></li>`).join('')}</ol>` : ''}
      ${OR.done.length < n ? `<h4 class="g-sub" style="margin:14px 0 8px">Қалған қадамдар</h4><div class="or-pool">${OR.pool.filter(s => !OR.done.includes(s)).map(s => `<button class="or-card" data-st="${s.id}">${A.thumb(s.th, 64, 48, 1.4)}<span>${A.esc(s.t)}</span></button>`).join('')}</div><div class="g-actions"><button class="btn ghost sm" data-hint><i class="fa-solid fa-lightbulb"></i> Көмек</button><button class="btn ghost sm" data-ores>Қайта</button></div>` : ''}`);
    const p = A.$('#panel');
    p.onclick = e => {
      const c = e.target.closest('[data-st]');
      if (c) {
        const s = T.steps.find(x => x.id === c.dataset.st);
        if (s === next) { OR.done.push(s); OR.ok = true; OR.msg = `✅ ${A.esc(s.ex)}`; A.clearMarks(); if (A.item(s.th)) { A.mark(s.th, 'ok'); A.zoomTo(s.th, 2.4); } else A.zoomReset(); if (OR.done.length === n) return orderFinish(); }
        else { OR.mistakes++; OR.ok = false; const idx = T.steps.indexOf(s), cur = OR.done.length; OR.msg = `❌ «${A.esc(s.t)}» қадамы қазір емес${idx > cur ? ' — ол кейінірек орындалады' : ''}. Алдымен не істеу керек екенін ойланыңыз.`; }
        orderDraw(); return;
      }
      if (e.target.closest('[data-hint]')) { OR.mistakes++; A.zoomReset(); A.clearMarks(); OR.msg = `💡 Келесі қадам: <b>${A.esc(next.t)}</b>`; OR.ok = true; if (A.item(next.th)) { A.flash(next.th); } orderDraw(); return; }
      if (e.target.closest('[data-ores]')) orderStart();
    };
  }
  function orderFinish() {
    const sec = Math.round((Date.now() - OR.t0) / 1000), xp = Math.max(8, 30 - OR.mistakes * 3), bonus = once('order', 15, 'жинау реті');
    A.GC.award(xp, 'жинау реті'); A.progress({ txt: 'Аяқталды', pct: 100 }); A.confetti(); A.zoomReset(); A.clearMarks();
    A.setPanel(`<div class="g-result"><div class="g-emoji">🛠️</div><h3>Компьютер дұрыс жиналды!</h3><div class="g-chips"><span class="pill b">⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}</span><span class="pill ${OR.mistakes ? 'y' : 'g'}">Қате: ${OR.mistakes}</span><span class="pill g">+${xp + bonus} XP</span></div><ol class="or-done" style="text-align:left">${OR.done.map((s, i) => `<li><b>${i + 1}</b><span>${A.esc(s.t)}</span></li>`).join('')}</ol><div class="g-actions"><button class="btn" data-ores>Қайта</button></div></div>`);
    A.$('#panel').onclick = e => { if (e.target.closest('[data-ores]')) orderStart(); };
  }
  M.order = { start(api) { A = api; orderStart(); }, stop() { A && A.clearMarks(); } };

  /* =====================================================
     3. ҚУАТ ЕСЕПТЕГІШІ  (kit)
     ===================================================== */
  let PW = null;
  function powerStart() {
    PW = { qty: Object.fromEntries(T.watts.map(w => [w.id, w.q])), psu: T.psu };
    A.setTools(''); powerDraw();
  }
  function powerDraw() {
    const total = T.watts.reduce((n, w) => n + w.w * PW.qty[w.id], 0), pct = total / PW.psu * 100, rec = Math.ceil(total * 1.3 / 50) * 50;
    const [cls, verdict] = pct > 100 ? ['r', 'Қорек көзі жеткіліксіз! Компьютер өздігінен өшуі мүмкін.'] : pct > 80 ? ['r', 'Шекті жүктеме: қор жоқ, қорек көзі қызады және шу шығарады.'] : pct >= 40 ? ['g', 'Тамаша: қорек көзі ең тиімді (КПД жоғары) аймақта жұмыс істейді және қор бар.'] : ['y', 'Қор тым көп: жұмыс істейді, бірақ қорек көзі қажетінен қымбат.'];
    A.progress({ txt: `Жүктеме: ${total} / ${PW.psu} Вт`, pct });
    A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-bolt" style="color:var(--yellow)"></i> Қуат есептегіші</h2>
      <p style="color:var(--muted)">Құрылғылар санын өзгертіп, қорек көзі жеткілікті ме екенін тексеріңіз. Ұсыныс: қорек көзі есептелген қуаттан кемінде <b>30%</b> артық болуы керек.</p>
      <div class="pw-top"><label class="lbl" for="pwPsu" style="margin:0">Қорек көзі</label><select class="field" id="pwPsu" style="width:auto">${[450, 550, 650, 750, 850, 1000, 1200].map(v => `<option value="${v}" ${v === PW.psu ? 'selected' : ''}>${v} Вт${v === 850 ? ' (Corsair RM850x)' : ''}</option>`).join('')}</select></div>
      ${bar(pct, cls)}<div class="pw-sum"><b>${total} Вт</b><span>${Math.round(pct)}% жүктеме · ұсынылатын қор: ${rec} Вт</span></div><div class="g-fb ${cls === 'g' ? 'ok' : cls === 'y' ? '' : 'bad'}">${verdict}</div>
      <div class="pw-list">${T.watts.map(w => `<div class="pw-row">${A.thumb(w.th, 46, 36, 1.3)}<span class="pw-n">${A.esc(w.n)}<small>${w.w} Вт × ${PW.qty[w.id]} = ${w.w * PW.qty[w.id]} Вт</small></span><span class="pw-st"><button class="btn ghost sm" data-pw="${w.id}:-1" ${PW.qty[w.id] <= 0 ? 'disabled' : ''}>−</button><b>${PW.qty[w.id]}</b><button class="btn ghost sm" data-pw="${w.id}:1" ${PW.qty[w.id] >= w.max ? 'disabled' : ''}>+</button></span></div>`).join('')}</div>`);
    const p = A.$('#panel');
    p.onclick = e => { const b = e.target.closest('[data-pw]'); if (!b) return; const [id, d] = b.dataset.pw.split(':'); PW.qty[id] = Math.max(0, PW.qty[id] + +d); powerDraw(); if (PW.psu >= rec && pct >= 40 && pct <= 80 && PW.qty.gpu >= 1) once('power', 10, 'қуат есептегіші'); };
    p.onchange = e => { if (e.target.id === 'pwPsu') { PW.psu = +e.target.value; powerDraw(); } };
  }
  M.power = { start(api) { A = api; powerStart(); }, stop() { } };

  /* =====================================================
     4. СЦЕНАРИЙ: қандай компьютер жинаймыз?  (kit)
     ===================================================== */
  let SCN = null;
  function buildStart() { SCN = { sc: null, pick: new Set(), res: null }; A.setTools(''); buildDraw(); }
  function buildDraw() {
    A.progress({ txt: SCN.sc ? SCN.sc.n : 'Сценарий таңдаңыз', pct: SCN.res ? 100 : SCN.sc ? 50 : 0 });
    if (!SCN.sc) {
      A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-clipboard-check" style="color:var(--green)"></i> Сценарий</h2><p style="color:var(--muted)">Қандай компьютер жинау керек екенін таңдаңыз — содан кейін суреттегі жинақтан қажетті құрылғыларды белгілейсіз.</p>
        <div class="sc-list">${T.scenarios.map(s => `<button class="sc-card" data-sc="${s.id}"><span class="sc-ico"><i class="fa-solid ${s.icon}"></i></span><span><b>${A.esc(s.n)}</b><small>${A.esc(s.text)}</small></span></button>`).join('')}</div>
        <h4 class="g-sub" style="margin:18px 0 8px">Тағы</h4><button class="btn ghost" data-miss><i class="fa-solid fa-magnifying-glass-minus"></i> «Суретте не жетіспейді?» сұрақтары</button>`);
      A.$('#panel').onclick = e => { const s = e.target.closest('[data-sc]'); if (s) { SCN.sc = T.scenarios.find(x => x.id === s.dataset.sc); SCN.pick = new Set(); buildDraw(); } if (e.target.closest('[data-miss]')) buildMissing(); };
      return;
    }
    const sc = SCN.sc, items = A.items().filter(c => !['caseKit'].includes(c.id) || true);
    if (!SCN.res) {
      A.setPanel(`<h2 class="lab-h"><i class="fa-solid ${sc.icon}" style="color:var(--green)"></i> ${A.esc(sc.n)}</h2><p style="color:var(--muted)">${A.esc(sc.text)} Суреттегі жинақтан <b>осы жұмысқа қажет</b> құрылғыларды белгілеңіз.</p>
        <div class="ck-list">${items.map(c => `<label class="ck-row ${SCN.pick.has(c.id) ? 'on' : ''}"><input type="checkbox" data-ck="${c.id}" ${SCN.pick.has(c.id) ? 'checked' : ''}>${A.thumb(c.id, 54, 40, 1.5)}<span>${A.esc(c.n)}</span></label>`).join('')}</div>
        <div class="g-actions"><button class="btn" data-check><i class="fa-solid fa-check"></i> Тексеру (${SCN.pick.size})</button><button class="btn ghost" data-back>Сценарийлер</button></div>`);
      const p = A.$('#panel');
      p.onchange = e => { const c = e.target.closest('[data-ck]'); if (!c) return; c.checked ? SCN.pick.add(c.dataset.ck) : SCN.pick.delete(c.dataset.ck); c.closest('.ck-row').classList.toggle('on', c.checked); A.$('[data-check]').innerHTML = `<i class="fa-solid fa-check"></i> Тексеру (${SCN.pick.size})`; A.clearMarks(); SCN.pick.forEach(id => A.mark(id, 'ok')); };
      p.onclick = e => { if (e.target.closest('[data-check]')) buildCheck(); if (e.target.closest('[data-back]')) { SCN.sc = null; A.clearMarks(); buildDraw(); } };
      return;
    }
    const r = SCN.res, nm = id => (A.item(id) || {}).n || id;
    A.setPanel(`<div class="g-result" style="text-align:left"><div class="g-emoji" style="text-align:center">${r.pct >= 90 ? '🏆' : r.pct >= 60 ? '👍' : '🧩'}</div><h3 style="justify-content:center">${A.esc(sc.n)}: ${r.pct}%</h3>
      <div class="g-chips" style="justify-content:center"><span class="pill g">Дұрыс: ${r.good.length}</span><span class="pill ${r.miss.length ? 'r' : 'g'}">Жетіспейді: ${r.miss.length}</span><span class="pill ${r.bad.length ? 'r' : 'g'}">Қажетсіз: ${r.bad.length}</span><span class="pill g">+${r.xp} XP</span></div>
      ${r.miss.length ? `<h4 class="g-sub">Жетіспейтіндер</h4><ul class="lab-list">${r.miss.map(id => `<li>${A.esc(nm(id))}</li>`).join('')}</ul>` : ''}
      ${r.bad.length ? `<h4 class="g-sub">Бұл сценарийге қажет емес</h4><ul class="lab-list">${r.bad.map(id => `<li><b>${A.esc(nm(id))}</b> — ${A.esc(sc.why[id] || 'Бұл құрылғы осы жұмысқа міндетті емес.')}</li>`).join('')}</ul>` : ''}
      <div class="lab-fact"><i class="fa-solid fa-triangle-exclamation"></i><p><b>Ескерту:</b> суреттегі жинақта <b>жедел жад (RAM)</b> жоқ — оны бөлек сатып алу керек. Онсыз компьютер қосылмайды!</p></div>
      <div class="g-actions"><button class="btn" data-sc2>Басқа сценарий</button><button class="btn ghost" data-miss>Жетіспейтінді табу</button></div></div>`);
    A.$('#panel').onclick = e => { if (e.target.closest('[data-sc2]')) { SCN.sc = null; SCN.res = null; A.clearMarks(); buildDraw(); } if (e.target.closest('[data-miss]')) buildMissing(); };
  }
  function buildCheck() {
    const sc = SCN.sc, pk = SCN.pick, good = sc.need.filter(id => pk.has(id)), miss = sc.need.filter(id => !pk.has(id)), bad = [...pk].filter(id => sc.bad.includes(id));
    const pct = Math.max(0, Math.round((good.length / sc.need.length - bad.length * .1) * 100)), xp = Math.round(pct / 10) + 2 + once('sc:' + sc.id, 8, 'сценарий: ' + sc.n);
    A.GC.award(Math.round(pct / 10) + 2, 'сценарий'); SCN.res = { good, miss, bad, pct, xp };
    A.clearMarks(); good.forEach(id => A.mark(id, 'ok')); [...bad, ...miss].forEach(id => A.mark(id, 'bad')); buildDraw();
  }
  function buildMissing() {
    const st = { i: 0, score: 0, locked: false }, list = T.missing.map(q => Object.assign({}, q));
    const show = () => { A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-magnifying-glass-minus" style="color:var(--yellow)"></i> Суретте не жетіспейді?</h2>${quizBlock(list, 'miss', null, st)}`); wireQuiz(list, st, show, end); };
    const end = () => { A.GC.award(Math.round(st.score / 4) + 4, 'жетіспейтінді табу'); A.setPanel(`<div class="g-result"><div class="g-emoji">🔎</div><h3>Аяқталды</h3><div class="g-chips"><span class="pill b">${st.score} / ${list.length * 10}</span></div><div class="g-actions"><button class="btn" data-sc2>Сценарийлерге</button></div></div>`); A.$('#panel').onclick = e => { if (e.target.closest('[data-sc2]')) { SCN.sc = null; SCN.res = null; buildDraw(); } }; };
    show();
  }
  M.build = { start(api) { A = api; buildStart(); }, stop() { A && A.clearMarks(); } };

  /* =====================================================
     5. СҰЛБА БАЙЛАНЫСЫ  (board)
     ===================================================== */
  let LK = null;
  function linkLine(a, b, cls) {
    const sc = A.scene(), P = id => { const c = A.item(id); return [c.x / 100 * sc.w, c.y / 100 * sc.h]; }, [x1, y1] = P(a), [x2, y2] = P(b), my = Math.min(y1, y2) - 70;
    return `<path class="lk-line ${cls || ''}" d="M${x1} ${y1} C${x1 + 120} ${my}, ${x2 - 120} ${my}, ${x2} ${y2}"/><circle class="lk-dot" cx="${x1}" cy="${y1}" r="8"/><circle class="lk-dot" cx="${x2}" cy="${y2}" r="8"/>`;
  }
  const legend = () => `<div class="lk-leg"><span><i style="background:#ef4444"></i> Қуат</span><span><i style="background:#3b82f6"></i> Деректер</span><span><i style="background:#22c55e"></i> Сигнал</span></div>`;
  function linkStart(api) { A = api; LK = { game: false }; A.setTools(A.zoomTools() + `<div class="lt-grp"><button class="btn sm" data-lk="study">Зерттеу</button><button class="btn ghost sm" data-lk="game"><i class="fa-solid fa-gamepad"></i> Жұптау ойыны</button></div>`); A.setHot(linkHot); linkIntro(); }
  function linkIntro() {
    LK.game = false; LK.sel = null; A.overlay(''); A.clearMarks(); A.zoomReset(); A.progress({ txt: 'Плата бөлігін басыңыз', pct: 0 });
    A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-link" style="color:var(--cyan)"></i> Сұлба байланысы</h2><p style="color:var(--muted)">Суреттің <b>сол жағында</b> бөлшектелген аналық плата, <b>оң жағында</b> оның функционалды сұлбасы. Плата бөлігін (сол жақта) басыңыз — сұлбадағы сәйкес түйін жарқырап, олардың арасында сызық жүргізіледі. Сұлба түйінін басуға да болады.</p>${legend()}<div class="lab-hintbox"><i class="fa-solid fa-circle-info"></i> «Жұптау ойыны» — бөліктің сұлбадағы орнын табу тапсырмасы.</div>`);
    A.$('#panel').onclick = null;
  }
  function linkHot(id) {
    if (LK.game) return linkGuess(id);
    const c = A.item(id); if (!c) return; const other = A.item(c.pair) || A.items().find(x => x.pair === id); LK.sel = id;
    A.clearMarks(); A.mark(id, 'on'); if (other) A.mark(other.id, 'pair');
    const left = c.group === 'scheme' ? other : c, right = c.group === 'scheme' ? c : other;
    A.overlay(left && right ? linkLine(left.id, right.id, right.kind) : '');
    const card = (x, tag) => x ? `<div class="lk-card"><div class="lk-tag">${tag}</div><h4><i class="fa-solid ${x.ic}" style="color:${x.c}"></i> ${A.esc(x.n)}</h4>${x.kind ? `<span class="pill ${A.KIND[x.kind][1]}">${A.KIND[x.kind][0]}</span>` : ''}<p>${A.esc(x.d)}</p><ul class="lab-list">${x.f.map(f => `<li>${A.esc(f)}</li>`).join('')}</ul></div>` : '';
    A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-link" style="color:var(--cyan)"></i> Бөлік ↔ сұлба</h2>${legend()}${card(left, 'Аналық платада')}<div class="lk-arrow"><i class="fa-solid fa-arrows-up-down"></i> сұлбада</div>${card(right, 'Функционалды сұлбада')}${left ? `<div class="lab-fact"><i class="fa-solid fa-lightbulb"></i><p>${A.esc(left.fact)}</p></div>` : ''}`);
    A.zoomReset(); A.progress({ txt: left ? left.n : c.n, pct: 100 });
  }
  function linkGameStart() {
    const L = A.items().filter(c => c.group !== 'scheme' && c.pair);
    LK = { game: true, list: A.shuffle(L).slice(0, 8), i: 0, score: 0, tries: 0, locked: false, right: 0 }; A.overlay(''); A.clearMarks(); A.zoomReset(); linkGameDraw();
  }
  function linkGameDraw() {
    const g = LK, c = g.list[g.i]; A.clearMarks(); A.mark(c.id, 'on'); A.progress({ txt: `Сұрақ ${g.i + 1}/${g.list.length}`, pct: g.i / g.list.length * 100 });
    A.setPanel(`<h2 class="lab-h"><i class="fa-solid fa-gamepad" style="color:var(--pink)"></i> Жұптау ойыны</h2><div class="g-chips"><span class="pill b">Сұрақ ${g.i + 1} / ${g.list.length}</span><span class="pill g">Ұпай: ${g.score}</span></div>
      <p style="margin:14px 0 6px;color:var(--text);font-weight:600">Сол жақта белгіленген бөлік: <b>${A.esc(c.n)}</b></p><p style="color:var(--muted)">Сұлбадан (оң жақтан) осы бөлікті көрсететін түйінді басыңыз. Бірінші әрекетте — 10 ұпай, екіншіде — 5.</p><div id="lkFb"></div><div class="g-actions"><button class="btn ghost sm" data-lkx>Ойынды тоқтату</button></div>`);
    A.$('#panel').onclick = e => { if (e.target.closest('[data-lkx]')) { A.setTools(A.zoomTools() + `<div class="lt-grp"><button class="btn sm" data-lk="study">Зерттеу</button><button class="btn ghost sm" data-lk="game"><i class="fa-solid fa-gamepad"></i> Жұптау ойыны</button></div>`); linkIntro(); } };
  }
  function linkGuess(id) {
    const g = LK; if (g.locked) return; const c = g.list[g.i], hit = A.item(id); if (!hit) return;
    if (hit.group !== 'scheme') { A.toast('Оң жақтағы сұлбадан түйінді таңдаңыз', 'fa-circle-exclamation'); return; }
    if (id === c.pair) { g.locked = true; g.score += g.tries === 0 ? 10 : 5; if (!g.tries) g.right++; A.mark(id, 'ok'); A.overlay(linkLine(c.id, id, hit.kind)); A.$('#lkFb').innerHTML = `<div class="g-fb ok">✅ Дұрыс! ${A.esc(hit.n)} — ${A.esc(c.n)} бөлігіне сәйкес.</div>`; setTimeout(linkNext, 1500); }
    else { g.tries++; A.mark(id, 'bad'); setTimeout(() => { const h = A.$(`#zoomLayer .hotspot[data-id="${id}"]`); if (h) h.classList.remove('bad'); }, 600); if (g.tries >= 2) { g.locked = true; A.mark(c.pair, 'ok'); A.overlay(linkLine(c.id, c.pair, (A.item(c.pair) || {}).kind)); A.$('#lkFb').innerHTML = `<div class="g-fb bad">❌ Дұрыс жауап белгіленді: ${A.esc((A.item(c.pair) || {}).n)}.</div>`; setTimeout(linkNext, 1700); } else A.toast('Қате, тағы бір рет көріңіз', 'fa-circle-exclamation'); }
  }
  function linkNext() {
    const g = LK; g.i++; g.tries = 0; g.locked = false; A.overlay('');
    if (g.i >= g.list.length) {
      const xp = Math.round(g.score / 4) + 4 + once('link', 12, 'сұлба байланысы'); A.GC.award(Math.round(g.score / 4) + 4, 'сұлба жұптау'); A.clearMarks(); A.confetti();
      A.setPanel(`<div class="g-result"><div class="g-emoji">${g.score >= 64 ? '🏆' : '🔗'}</div><h3>Ойын аяқталды</h3><div class="g-chips"><span class="pill b">${g.score} / ${g.list.length * 10}</span><span class="pill g">+${xp} XP</span></div><p>Бірінші әрекетте дұрыс: <b>${g.right}</b> / ${g.list.length}.</p><div class="g-actions"><button class="btn" data-lkr>Қайта</button><button class="btn ghost" data-lkb>Зерттеу</button></div></div>`);
      A.$('#panel').onclick = e => { if (e.target.closest('[data-lkr]')) linkGameStart(); if (e.target.closest('[data-lkb]')) linkIntro(); };
      return;
    }
    linkGameDraw();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lk]'); if (!b || !A || !LK) return;
    b.dataset.lk === 'game' ? linkGameStart() : linkIntro();
    A.$$('#labTools [data-lk]').forEach(x => x.classList.toggle('ghost', x !== b));
  });
  M.link = { start: linkStart, stop() { if (A) { A.setHot(null); A.overlay(''); A.clearMarks(); } } };
})();
