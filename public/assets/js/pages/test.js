(function () {
  const { $, $$, esc, store, toast, Auth } = Portal;
  const me = Auth.require(); if (!me) return;
  const KEY = 'portal_grades_v1', LET = ['A', 'B', 'C', 'D'];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---- Банктерді біріздендіру: {t, c (дұрыс), w[] (қате), s (пән id)} ---- */
  const norm = {};
  window.TEST_SUBJECTS.forEach(s => norm[s.id] = []);
  window.TEST_QUESTIONS.forEach(q => norm.akt.push({ t: q.text, c: q.options[q.answer], w: q.options.filter((_, i) => i !== q.answer), s: 'akt' }));
  Object.entries(window.TEST_BANKS_EXTRA).forEach(([id, arr]) => norm[id] && arr.forEach(r => norm[id].push({ t: r[0], c: r[1], w: r.slice(2), s: id })));
  if (window.QBank) Object.keys(norm).forEach(id => { norm[id] = QBank.filterTest(id, norm[id]); });   // студентке тек бекітілген сұрақтар
  const weakItems = window.Weak ? Weak.testItems() : [];
  if (weakItems.length >= 4) norm.weak = weakItems;   // «Менің қателерім»
  const subjects = [{ id: 'mix', name: 'Аралас тест (барлық пәннен)', short: 'Аралас', icon: 'fa-shuffle', color: '#a78bfa' }, ...(norm.weak ? [{ id: 'weak', name: 'Менің қателерім: бұрын қате жауап берген сұрақтар', short: 'Менің қателерім', icon: 'fa-bug', color: '#f87171' }] : []), ...window.TEST_SUBJECTS];
  const pool = id => id === 'mix' ? Object.entries(norm).filter(([k]) => k !== 'weak').flatMap(([, v]) => v) : (norm[id] || []);
  const subj = id => subjects.find(s => s.id === id);

  const state = { s: 'akt', n: 10 };
  const wantS = new URLSearchParams(location.search).get('s'); if (wantS && subjects.some(x => x.id === wantS)) state.s = wantS;
  let totalSec = 0, current = [], answers = {}, left = 0, tick = null, finished = false, instant = false, lastMeta = null;

  /* ---- Баптау экраны ---- */
  const STEPS = [5, 10, 15, 20, 25, 30, 40];
  function setup() {
    const total = pool(state.s).length;
    if (state.n > total) state.n = total;
    $('#subjects').innerHTML = subjects.map(s => `<button class="${state.s === s.id ? 'on' : ''}" data-s="${s.id}" style="--c:${s.color}"><span class="pi"><i class="fa-solid ${s.icon}"></i></span><span><b>${esc(s.short)}</b><small>${esc(s.id === 'mix' ? 'Барлық пәннен кездейсоқ' : s.name.slice(0, 54) + (s.name.length > 54 ? '…' : ''))}</small></span><span class="cnt">${pool(s.id).length}</span></button>`).join('');
    const opts = STEPS.filter(n => n < total).concat([total]);
    $('#counts').innerHTML = opts.map(n => `<button class="chip ${state.n === n ? 'on' : ''}" data-n="${n}">${n === total ? 'Барлығы · ' + n : n}</button>`).join('');
    $('#limit').value = Math.max(2, Math.round(state.n * 1));
    $('#summary').textContent = `${subj(state.s).short} · ${state.n} сұрақ · ~${$('#limit').value} минут`;
    $('#startBtn').disabled = total === 0; if (total === 0) $('#summary').textContent = 'Бұл пәннің сұрақтарын оқытушы әлі бекітпеген. Басқа пәнді таңдаңыз не оқытушыдан сұраңыз.';
  }
  $('#subjects').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { state.s = b.dataset.s; setup(); } });
  $('#counts').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { state.n = +b.dataset.n; setup(); } });
  $('#limit').addEventListener('input', () => $('#summary').textContent = `${subj(state.s).short} · ${state.n} сұрақ · ${$('#limit').value || 0} минут`);

  const hist = () => store.get(KEY, []).filter(g => g.user === me.fullname).slice(-6).reverse();
  function showHist() {
    const h = hist();
    $('#hist').innerHTML = h.length ? `<h4 style="font-size:.78rem;text-transform:uppercase;letter-spacing:.08em;color:var(--faint)">Соңғы әрекеттер</h4><div style="display:flex;gap:10px;flex-wrap:wrap">${h.map(g => `<span class="pill ${g.pct >= 70 ? 'g' : g.pct >= 50 ? 'y' : 'r'}">${esc(g.test)} · ${g.score}/${g.total} · ${g.pct}% · ${esc(g.date)}</span>`).join('')}</div>` : '';
  }

  /* ---- Тест құрастыру және өту ---- */
  const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  function make(questions) {
    return questions.map(q => { const o = shuffle([q.c, ...q.w]); return { t: q.t, o, a: o.indexOf(q.c), c: q.c, w: q.w, s: q.s, qid: q.qid }; });
  }
  function begin(qs, meta) {
    current = qs; lastMeta = meta; answers = {}; finished = false; instant = meta.instant !== undefined ? meta.instant : $('#instant').checked;
    left = Math.max(1, meta.limit || +$('#limit').value || qs.length) * 60; totalSec = left;
    $('#qs').innerHTML = current.map((q, i) => `<div class="card q-card" id="q${i}"><h4><span class="mono" style="color:var(--cyan)">${i + 1}.</span> ${esc(q.t)}</h4>
      ${q.o.map((o, k) => `<label class="opt" data-k="${k}"><input type="radio" name="q${i}" value="${k}"><span><b class="mono" style="color:var(--muted)">${LET[k]}</b> &nbsp;${esc(o)}</span></label>`).join('')}</div>`).join('');
    $('#uname').textContent = me.fullname; $('#meta').textContent = meta.title;
    $('#start').classList.add('hidden'); $('#result').classList.add('hidden'); $('#review').classList.add('hidden'); $('#area').classList.remove('hidden');
    $('#timer').textContent = fmt(left); $('#timer').classList.remove('low'); upd();
    clearInterval(tick);
    tick = setInterval(() => { left--; $('#timer').textContent = fmt(Math.max(left, 0)); $('#timer').classList.toggle('low', left <= 60); if (left <= 0) finish(true); }, 1000);
    scrollTo({ top: 0, behavior: 'smooth' });
  }
  function upd() { const n = Object.keys(answers).length; $('#pbar').style.width = (n / current.length * 100) + '%'; $('#meta').textContent = `${lastMeta.title} · жауап: ${n}/${current.length}`; }

  $('#startBtn').onclick = () => {
    const picked = shuffle(pool(state.s)).slice(0, state.n);
    begin(make(picked), { title: `${subj(state.s).short} · ${picked.length} сұрақ`, subject: subj(state.s).short });
  };

  $('#qs').addEventListener('change', e => {
    const r = e.target.closest('input[type=radio]'); if (!r || finished) return;
    const i = +r.name.slice(1); if (instant && answers[i] !== undefined) return;
    answers[i] = +r.value; const card = $('#q' + i);
    $$('.opt', card).forEach(o => { const k = +o.dataset.k; o.classList.toggle('sel', k === answers[i]); if (instant) { o.classList.toggle('right', k === current[i].a); o.classList.toggle('wrong', k === answers[i] && k !== current[i].a); o.querySelector('input').disabled = true; } });
    upd();
  });

  function finish(auto) {
    if (finished) return;
    const un = current.length - Object.keys(answers).length;
    if (!auto && un > 0 && !confirm(`Жауап берілмеген сұрақ: ${un}. Бәрібір жібересіз бе?`)) return;
    finished = true; clearInterval(tick);
    const total = current.length, score = current.reduce((n, q, i) => n + (answers[i] === q.a ? 1 : 0), 0), pct = Math.round(score / total * 100);
    const entry = { user: me.fullname, group: me.group || '', test: lastMeta.subject, score, total, pct, date: new Date().toLocaleString('kk-KZ'), ts: Date.now() };
    const g = store.get(KEY, []); g.push(entry); store.set(KEY, g);
    lastMeta.entry = entry;
    if (window.Weak) current.forEach((q, i) => { if (q.s && q.s !== 'weak') Weak.note(q.s, q.t, answers[i] === q.a, q.qid); });
    $('#area').classList.add('hidden'); $('#result').classList.remove('hidden');
    $('#pct').textContent = pct + '%'; requestAnimationFrame(() => $('#ring').style.setProperty('--p', pct));
    $('#rTitle').textContent = pct >= 90 ? 'Тамаша нәтиже! 🎉' : pct >= 70 ? 'Жақсы нәтиже!' : pct >= 50 ? 'Қанағаттанарлық' : 'Тақырыпты қайталаңыз';
    $('#rText').textContent = `${score} / ${total} сұраққа дұрыс жауап берілді.` + (auto ? ' Уақыт аяқталды.' : '');
    const wrong = current.filter((q, i) => answers[i] !== q.a).length;
    $('#retryWrong').classList.toggle('hidden', wrong === 0); $('#retryWrong').innerHTML = `<i class="fa-solid fa-bug"></i> Қателермен жұмыс (${wrong})`;
    $('#certBtn').classList.toggle('hidden', pct < 70);
    const gid = subj(state.s) && state.s !== 'mix' ? state.s : ''; $('#toGame').classList.toggle('hidden', !gid); $('#toGame').href = 'oyyndar.html?pack=' + gid;
    $('#review').innerHTML = current.map((q, i) => `<div class="card q-card"><h4><span class="mono" style="color:var(--cyan)">${i + 1}.</span> ${esc(q.t)}</h4>${q.o.map((o, k) => `<div class="opt ${k === q.a ? 'right' : answers[i] === k ? 'wrong' : ''}"><span><b class="mono">${LET[k]}</b> &nbsp;${esc(o)}${k === q.a ? ' <i class="fa-solid fa-check" style="color:var(--green)"></i>' : answers[i] === k ? ' <i class="fa-solid fa-xmark" style="color:var(--red)"></i>' : ''}</span></div>`).join('')}${answers[i] === undefined ? '<p style="margin:8px 0 0;color:var(--yellow);font-size:.85rem">Жауап берілмеген</p>' : ''}</div>`).join('');
    window.dispatchEvent(new CustomEvent('test-finished', { detail: { meta: lastMeta, entry, score, total, pct, current, answers: Object.assign({}, answers), spent: Math.max(0, totalSec - Math.max(left, 0)) } }));
    scrollTo({ top: 0, behavior: 'smooth' });
  }

  $('#submit').onclick = () => finish(false);
  $('#again').onclick = () => { $('#result').classList.add('hidden'); $('#review').classList.add('hidden'); $('#start').classList.remove('hidden'); showHist(); setup(); window.dispatchEvent(new Event('test-back')); };
  $('#toggleRev').onclick = () => { const r = $('#review'); r.classList.toggle('hidden'); if (!r.classList.contains('hidden')) r.scrollIntoView({ behavior: 'smooth' }); };
  $('#retryWrong').onclick = () => {
    const wrongQs = current.filter((q, i) => answers[i] !== q.a).map(q => ({ t: q.t, c: q.c, w: q.w, s: q.s }));
    $('#limit').value = Math.max(1, wrongQs.length);
    begin(make(wrongQs), { title: `Қателермен жұмыс · ${wrongQs.length} сұрақ`, subject: lastMeta.subject + ' (қателер)' });
  };

  /* ---- Сертификат ---- */
  $('#certBtn').onclick = () => {
    const e = lastMeta.entry;
    $('#cName').textContent = me.fullname; $('#cSubj').textContent = lastMeta.subject; $('#cScore').textContent = `${e.score}/${e.total} · ${e.pct}%`; $('#cDate').textContent = e.date.split(',')[0];
    $('#certOv').classList.add('open');
  };
  $('#cClose').onclick = () => $('#certOv').classList.remove('open');
  $('#certOv').addEventListener('mousedown', e => { if (e.target.id === 'certOv') $('#certOv').classList.remove('open'); });
  $('#cPrint').onclick = () => { document.body.classList.add('print-cert'); window.print(); };
  addEventListener('afterprint', () => document.body.classList.remove('print-cert'));

  addEventListener('beforeunload', e => { if (!finished && tick) { e.preventDefault(); e.returnValue = ''; } });
  window.PortalTest = { begin, make, shuffle, pool, subjects, subj, norm };
  setup(); showHist();
  window.dispatchEvent(new Event('test-ready'));
})();
