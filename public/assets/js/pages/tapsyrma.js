(function () {
  const { $, esc, store, toast, Auth, reveal } = Portal;
  const me = Auth.require(); if (!me) return;
  const TASKS = 'portal_tasks_v1', SUBS = 'portal_submissions_v1', isT = me.role === 'teacher';
  let tasks = store.get(TASKS, []), subs = store.get(SUBS, []);

  $('#who').innerHTML = `<b style="color:var(--text)">${esc(me.fullname)}</b> — ${isT ? 'оқытушы' : 'білім алушы' + (me.group ? ' · ' + esc(me.group) : '')}`;
  if (isT) { $('#tTools').classList.remove('hidden'); $('#tGroup').innerHTML = '<option value="">Топты таңдаңыз</option>' + window.PORTAL_GROUPS.map(g => `<option>${esc(g)}</option>`).join(''); }

  if (!isT) $('#gen').classList.add('hidden');
  if (isT) { $('#aiBtn').classList.remove('hidden'); $('#aiBtn').onclick = () => window.AICheck && AICheck.toggle(); document.addEventListener('aicheck-done', () => { subs = store.get(SUBS, []); }); }   // генератор мен қосу формасы — тек оқытушыға

  /* Файлды браузер жадына сақтау (≤1,2 МБ). Ірі файлдың тек аты сақталады. */
  const MAX = 1.2 * 1024 * 1024;
  const readFile = f => new Promise(res => {
    if (!f) return res(null);
    if (f.size > MAX) return res({ name: f.name, size: f.size, data: null });
    const r = new FileReader(); r.onload = () => res({ name: f.name, size: f.size, data: r.result }); r.onerror = () => res({ name: f.name, size: f.size, data: null }); r.readAsDataURL(f);
  });
  const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ';
  const fileLink = (name, data) => data ? `<a class="lk go" href="${esc(data)}" download="${esc(name)}"><i class="fa-solid fa-download"></i>${esc(name)}</a>` : `<span class="pill">${esc(name)} <small>(файл сақталмаған)</small></span>`;

  const daysLeft = d => Math.ceil((new Date(d + 'T23:59:59') - new Date()) / 864e5);
  const dl = d => { const n = daysLeft(d); return n < 0 ? '<span class="pill r">мерзімі өтті</span>' : n <= 2 ? `<span class="pill y">${n} күн қалды</span>` : `<span class="pill g">${n} күн қалды</span>`; };

  function render() {
    const mine = tasks.filter(t => isT ? t.teacher === me.fullname : t.group === me.group).sort((a, b) => a.deadline.localeCompare(b.deadline));
    if (!mine.length) { $('#list').innerHTML = `<div class="empty"><i class="fa-regular fa-clipboard"></i><h3>Тапсырмалар жоқ</h3><p>${isT ? 'Жоғарыдағы форма арқылы бірінші тапсырманы қосыңыз.' : 'Оқытушы тапсырма қосқанда осында көрінеді.'}</p></div>`; return; }
    $('#list').innerHTML = mine.map(t => {
      const mySub = subs.find(s => s.taskId === t.id && s.student === me.fullname);
      const count = subs.filter(s => s.taskId === t.id).length;
      return `<article class="card" data-id="${t.id}">
        <div style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;align-items:flex-start"><h3 style="margin:0">${esc(t.title)}</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><span class="pill b">${esc(t.group)}</span>${dl(t.deadline)}</div></div>
        <p style="margin:12px 0;white-space:pre-line">${esc(t.desc)}</p>
        <p style="font-size:.82rem;color:var(--faint)"><i class="fa-solid fa-user-tie"></i> ${esc(t.teacher)} · мерзімі: ${esc(t.deadline)}</p>${t.file ? `<div class="links" style="margin-bottom:12px">${fileLink(t.file, t.fileData)}</div>` : ''}
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
        ${isT ? `<button class="btn ghost sm" data-view="${t.id}"><i class="fa-solid fa-inbox"></i> Жауаптар (${count})</button><button class="btn ghost sm" data-del="${t.id}"><i class="fa-solid fa-trash"></i> Жою</button>`
          : mySub ? `<span class="pill g"><i class="fa-solid fa-circle-check"></i> Жіберілді: ${esc(mySub.file || 'мәтіндік жауап')} · ${esc(mySub.date)}</span>`
            : `<div style="display:grid;gap:8px;width:100%"><textarea class="field" data-text="${t.id}" rows="4" placeholder="Жауабыңызды осында жазыңыз (міндетті емес, файл да тіркеуге болады)"></textarea><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><input class="field" type="file" data-file="${t.id}" style="max-width:320px"><button class="btn sm" data-send="${t.id}"><i class="fa-solid fa-paper-plane"></i> Жіберу</button></div></div>`}
        </div><div data-subs="${t.id}" style="margin-top:14px"></div></article>`;
    }).join('');
    reveal();
  }

  /* ---- Тапсырма генераторы (пән + сан + деңгей) ---- */
  const PRK = 'portal_practice_v1', DOTS = ['', 'оңай', 'орташа', 'күрделі'], DTONE = ['', 'g', 'y', 'r'];
  const gsubs = [{ id: 'mix', short: 'Аралас', icon: 'fa-shuffle', color: '#a78bfa', name: 'Барлық пәннен' }, ...window.TEST_SUBJECTS];
  const gpool = (id, lvl) => (id === 'mix' ? Object.entries(window.TASK_BANK).flatMap(([s, a]) => a.map(t => [...t, s])) : window.TASK_BANK[id].map(t => [...t, id])).filter(t => !lvl || t[0] === lvl);
  const gst = { s: 'akt', n: 5 };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let gen = store.get(PRK + '_' + me.fullname, null);

  function gSetup() {
    const total = gpool(gst.s, +$('#gLevel').value).length;
    if (gst.n > total) gst.n = total;
    $('#gSubj').innerHTML = gsubs.map(s => `<button class="${gst.s === s.id ? 'on' : ''}" data-s="${s.id}" style="--c:${s.color}"><span class="pi"><i class="fa-solid ${s.icon}"></i></span><span><b>${esc(s.short)}</b><small>${esc(s.id === 'mix' ? s.name : s.name.slice(0, 46) + (s.name.length > 46 ? '…' : ''))}</small></span><span class="cnt">${gpool(s.id, 0).length}</span></button>`).join('');
    const opts = [3, 5, 7, 10].filter(n => n < total).concat([total]);
    $('#gCount').innerHTML = opts.map(n => `<button class="chip ${gst.n === n ? 'on' : ''}" data-n="${n}">${n === total ? 'Барлығы · ' + n : n}</button>`).join('');
  }
  function gShow() {
    const box = $('#gOut'); if (!gen) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const done = gen.items.filter(i => i.done).length;
    box.innerHTML = `<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:12px"><div><h4 style="margin:0">${esc(gen.title)}</h4><span style="font-size:.82rem;color:var(--muted)">Орындалды: ${done}/${gen.items.length}</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${isT ? '<button class="btn sm" id="gAssign"><i class="fa-solid fa-paper-plane"></i> Топқа беру</button>' : ''}<button class="btn ghost sm" id="gCopy"><i class="fa-regular fa-copy"></i> Көшіру</button><button class="btn ghost sm" id="gClear"><i class="fa-solid fa-xmark"></i> Тазалау</button></div></div>
      <div class="progress" style="margin-bottom:14px"><i style="width:${gen.items.length ? done / gen.items.length * 100 : 0}%"></i></div>
      ${gen.items.map((it, i) => `<div class="topic ${it.done ? 'done' : ''}" data-gi="${i}" style="padding:14px 6px"><button class="chk" aria-label="Орындалды"><i class="fa-solid fa-check"></i></button><div style="flex:1"><div class="tn" style="font-weight:500;margin-bottom:6px">${i + 1}. ${esc(it.t)}</div><span class="pill ${DTONE[it.l]}">${DOTS[it.l]}</span></div></div>`).join('')}`;
  }
  const gText = () => gen.items.map((it, i) => `${i + 1}. ${it.t}`).join('\n');
  $('#gSubj').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { gst.s = b.dataset.s; gSetup(); } });
  $('#gCount').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) { gst.n = +b.dataset.n; gSetup(); } });
  $('#gLevel').addEventListener('change', gSetup);
  $('#gMake').onclick = () => {
    const picked = shuffle(gpool(gst.s, +$('#gLevel').value)).slice(0, gst.n);
    if (!picked.length) return toast('Бұл деңгейде тапсырма жоқ', 'fa-circle-exclamation');
    const sj = gsubs.find(s => s.id === gst.s);
    gen = { title: `Практикалық жұмыс: ${sj.short}`, subject: sj.short, items: picked.map(p => ({ l: p[0], t: p[1], done: false })) };
    store.set(PRK + '_' + me.fullname, gen); gShow(); $('#gOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  $('#gOut').addEventListener('click', e => {
    const chk = e.target.closest('.chk');
    if (chk) { const i = +chk.closest('[data-gi]').dataset.gi; gen.items[i].done = !gen.items[i].done; store.set(PRK + '_' + me.fullname, gen); gShow(); return; }
    if (e.target.closest('#gClear')) { gen = null; store.del(PRK + '_' + me.fullname); gShow(); }
    if (e.target.closest('#gCopy')) { navigator.clipboard?.writeText(gen.title + '\n' + gText()).then(() => toast('Көшірілді', 'fa-copy')).catch(() => toast('Көшіру мүмкін болмады', 'fa-circle-exclamation')); }
    if (e.target.closest('#gAssign')) {
      $('#tTitle').value = gen.title; $('#tDesc').value = gText(); $('#tTools').scrollIntoView({ behavior: 'smooth', block: 'center' }); toast('Форма толтырылды: топ пен мерзімді таңдаңыз', 'fa-pen');
    }
  });
  gSetup(); gShow();

  $('#tForm').addEventListener('submit', async e => {
    e.preventDefault(); if (!isT) return;
    const f = await readFile($('#tFile').files[0]);
    const t = { id: Date.now(), title: $('#tTitle').value.trim(), desc: $('#tDesc').value.trim(), group: $('#tGroup').value, deadline: $('#tDeadline').value, teacher: me.fullname, file: f ? f.name : '', fileData: f ? f.data : null };
    if (!t.title || !t.desc || !t.group || !t.deadline) return $('#tMsg').textContent = 'Барлық міндетті өрістерді толтырыңыз.';
    $('#tMsg').textContent = ''; tasks.push(t);
    if (!store.set(TASKS, tasks)) { t.fileData = null; if (!store.set(TASKS, tasks)) { tasks.pop(); return toast('Жад толы, тапсырма сақталмады', 'fa-circle-exclamation'); } toast('Файл ауырлау: тек аты сақталды', 'fa-circle-exclamation'); }
    e.target.reset(); render(); toast('Тапсырма қосылды');
  });

  $('#list').addEventListener('click', async e => {
    const aic = e.target.closest('[data-aicheck]'); if (aic && isT && window.AICheck) { AICheck.open({ subIndex: +aic.dataset.aicheck }); return; }
    const send = e.target.closest('[data-send]'), view = e.target.closest('[data-view]'), del = e.target.closest('[data-del]');
    /* Жауаптарды өшіру / тазалау (оқытушы): жад босайды */
    const sdel = e.target.closest('[data-sdel]'), sfile = e.target.closest('[data-sfile]'), sclr = e.target.closest('[data-sclr]'), sclrf = e.target.closest('[data-sclrf]');
    if (isT && (sdel || sfile || sclr || sclrf)) {
      const reopen = tid => { store.set(SUBS, subs); render(); const b = document.querySelector(`[data-view="${tid}"]`); if (b) b.click(); };
      if (sdel) { const s = subs[+sdel.dataset.sdel]; if (s && confirm(`${s.student}: жауабын өшіресіз бе? Қайтару мүмкін емес.`)) { subs.splice(+sdel.dataset.sdel, 1); reopen(s.taskId); toast('Жауап өшірілді', 'fa-trash'); } }
      if (sfile) { const s = subs[+sfile.dataset.sfile]; if (s && confirm(`«${s.file}» файлын өшіресіз бе? Жазба мен баға қалады.`)) { s.data = null; reopen(s.taskId); toast('Файл өшірілді', 'fa-file-circle-minus'); } }
      if (sclrf) { const tid = +sclrf.dataset.sclrf, l = subs.filter(s => s.taskId === tid && s.data); if (confirm(`Осы тапсырманың ${l.length} файлын өшіресіз бе? Жазбалар мен бағалар қалады.`)) { l.forEach(s => s.data = null); reopen(tid); toast('Файлдар өшірілді', 'fa-file-circle-minus'); } }
      if (sclr) { const tid = +sclr.dataset.sclr, n = subs.filter(s => s.taskId === tid).length; if (confirm(`Осы тапсырманың барлық ${n} жауабын өшіресіз бе? Қайтару мүмкін емес.`)) { subs = subs.filter(s => s.taskId !== tid); reopen(tid); toast('Жауаптар тазаланды', 'fa-eraser'); } }
      return;
    }
    if (send && !isT) {
      const id = +send.dataset.send, input = document.querySelector(`[data-file="${id}"]`);
      const txt = (document.querySelector(`[data-text="${id}"]`) || {}).value; const answer = String(txt || '').trim();
      if (!input.files[0] && !answer) return toast('Жауап жазыңыз немесе файл таңдаңыз', 'fa-circle-exclamation');
      send.disabled = true; const f = input.files[0] ? await readFile(input.files[0]) : { name: '', size: 0, data: null }; const t = tasks.find(x => x.id === id);
      const rec = { taskId: id, student: me.fullname, studentId: me.id, group: me.group, teacher: t.teacher, file: f.name, size: f.size, data: f.data, text: answer, date: new Date().toLocaleString('kk-KZ') };
      subs.push(rec);
      if (!store.set(SUBS, subs)) { rec.data = null; if (!store.set(SUBS, subs)) { subs.pop(); send.disabled = false; return toast('Жад толы, жауап сақталмады', 'fa-circle-exclamation'); } toast('Файл ауырлау: тек аты сақталды', 'fa-circle-exclamation'); }
      render(); toast('Тапсырма жіберілді');
    }
    if (view && isT) {
      const id = +view.dataset.view, box = document.querySelector(`[data-subs="${id}"]`), list = subs.filter(s => s.taskId === id);
      box.innerHTML = list.length ? `<div class="table-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Білім алушы</th><th>Тобы</th><th>Жауап</th><th>Күні</th><th>ЖИ бағасы</th><th></th></tr></thead><tbody>${list.map(s => `<tr><td>${esc(s.student)}</td><td>${esc(s.group)}</td><td>${s.file ? fileLink(s.file, s.data) + ` <small style="color:var(--faint)">${s.size ? kb(s.size) : ''}</small>` : ''}${s.text ? `<details style="margin-top:4px"><summary style="cursor:pointer;font-size:.84rem;color:var(--cyan)">Мәтіндік жауап</summary><div style="white-space:pre-wrap;font-size:.86rem;max-width:520px">${esc(s.text)}</div></details>` : ''}</td><td>${esc(s.date)}</td><td>${s.ai ? `<span class="pill ${s.ai.score >= 75 ? 'g' : s.ai.score >= 50 ? 'y' : 'r'}">${s.ai.score}/100</span> ` : ''}<button class="btn ghost sm" data-aicheck="${subs.indexOf(s)}"><i class="fa-solid fa-robot"></i> ${s.ai ? 'Қайта' : 'ЖИ тексеру'}</button></td><td style="white-space:nowrap">${s.data ? `<button class="icon-btn" data-sfile="${subs.indexOf(s)}" title="Тек файлын өшіру (жад босайды, жазба қалады)" aria-label="Файлды өшіру"><i class="fa-solid fa-file-circle-minus"></i></button> ` : ''}<button class="icon-btn" data-sdel="${subs.indexOf(s)}" title="Жауапты өшіру" aria-label="Жауапты өшіру"><i class="fa-solid fa-trash"></i></button></td></tr>`).join('')}</tbody></table></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center"><small style="color:var(--faint)">Жадта: ${kb(list.reduce((n, s) => n + JSON.stringify(s).length, 0))}</small><span style="flex:1"></span>${list.some(s => s.data) ? `<button class="btn ghost sm" data-sclrf="${id}"><i class="fa-solid fa-file-circle-minus"></i> Барлық файлдарды өшіру</button>` : ''}<button class="btn ghost sm" data-sclr="${id}"><i class="fa-solid fa-eraser"></i> Барлық жауаптарды тазалау</button></div>` : '<p style="font-style:italic">Жіберілген жауаптар жоқ.</p>';
    }
    if (del && isT && confirm('Тапсырманы және оның жауаптарын жоясыз ба?')) {
      const id = +del.dataset.del; tasks = tasks.filter(t => t.id !== id); subs = subs.filter(s => s.taskId !== id); store.set(TASKS, tasks); store.set(SUBS, subs); render(); toast('Жойылды', 'fa-trash');
    }
  });
  render();
})();
