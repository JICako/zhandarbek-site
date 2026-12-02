/* Оқытушының жеке кабинеті: «Шолу» (құралдарға жылдам өту) және «Баптаулар»
   (құпиясөзді ауыстыру, тақырып/тіл/анимация, деректер көшірмесі, жүйеден шығу).
   Құпиясөз логикасы — layout.js (Portal.Auth.changeTeacherPw, tRec): құпиясөз тек PBKDF2 хэш түрінде сақталады. */
(function () {
  const { $, $$, esc, store, toast, Auth, Theme, reveal } = Portal;
  const me = Auth.require(['teacher']); if (!me) return;
  const S = window.PortalSync;

  /* ---------- Қойындылар (#settings сілтемесі бірден Баптауларды ашады) ---------- */
  function openTab(id) {
    if (!$('#p-' + id)) id = 'overview';
    $$('.tabs .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
    $$('.tab-panel').forEach(p => p.classList.toggle('on', p.id === 'p-' + id));
    try { history.replaceState(null, '', id === 'overview' ? location.pathname : '#' + id); } catch (e) { }
  }
  $$('.tabs .tab').forEach(b => b.onclick = () => openTab(b.dataset.tab));
  addEventListener('hashchange', () => openTab(location.hash.slice(1)));
  openTab(location.hash.slice(1) || 'overview');

  /* ---------- Шолу ---------- */
  const ini = (me.fullname || '?').trim().charAt(0).toUpperCase();
  $('#who').innerHTML = `<span class="cab-av">${esc(ini)}</span>
    <div><h1 style="font-size:clamp(1.6rem,3.6vw,2.6rem);margin-bottom:6px">${esc(me.fullname)}</h1><span class="pill b">Оқытушы</span> <span class="pill">Жеке кабинет</span></div>`;

  const studs = Auth.students(), groups = new Set(studs.map(s => s.group).filter(Boolean));
  const L = k => { try { return S ? S.list(k).length : 0; } catch (e) { return 0; } };
  const un = (() => { try { return S ? S.unread(me) : { msgs: 0, fb: 0 }; } catch (e) { return { msgs: 0, fb: 0 }; } })();
  $('#kpi').innerHTML = [[studs.length, 'білім алушы'], [groups.size, 'топ'], [L('portal_events_v1'), 'іс-шара'], [(un.msgs || 0) + (un.fb || 0), 'жаңа хабарлама']]
    .map(([v, l]) => `<div class="card stat"><b class="grad-text">${v}</b><span>${l}</span></div>`).join('');

  const can = f => window.PortalAccess ? PortalAccess.can(f) : true;
  $('#tiles').innerHTML = [
    ['toptar.html', 'fa-people-group', '#22d3ee', 'Топтар және журнал', 'Бағалар, қатысу, сабақ күндері'],
    ['keste.html', 'fa-calendar-days', '#7c5cff', 'Сабақ кестесі', 'Сабақ қосу, өзгерту'],
    ['tapsyrma.html', 'fa-list-check', '#34d399', 'Тапсырмалар', 'Беру, тексеру, AI бағалау'],
    ['test.html', 'fa-square-poll-horizontal', '#facc15', 'Тест генераторы', 'Тест құру және тағайындау'],
    ['zhosparlar.html', 'fa-clipboard-list', '#f472b6', 'Сабақ жоспарлары', 'Жаңа жоспар қосу'],
    ['zhyldyk.html', 'fa-calendar-check', '#22d3ee', 'Жылдық жұмыс жоспарлары', 'Жоспар құру, файл жүктеу'],
    ['tarif.html', 'fa-scale-balanced', '#7c5cff', 'Тарификация', 'Сағат жүктемесі'],
    ['oqushylar.html', 'fa-users', '#34d399', 'Білім алушылар', 'Аккаунттар мен прогресс'],
    ['isshara.html', 'fa-trophy', '#facc15', 'Іс-шаралар', 'Ашық сабақ, байқау, олимпиада'],
    ['keri.html', 'fa-comments', '#f472b6', 'Кері байланыс', un.fb ? un.fb + ' жаңа өтініш' : 'Өтініштер мен ұсыныстар']
  ].filter(t => can(t[0])).map(([u, ic, c, t, d]) => `<a class="card cab-tile" href="${u}"><i class="fa-solid ${ic}" style="color:${c}"></i><span><b>${t}</b><small>${esc(d)}</small></span></a>`).join('');

  /* ---------- Баптаулар: құпиясөзді ауыстыру ---------- */
  const fmt = ts => { if (!ts) return ''; const d = new Date(ts), p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  function paintSec() {
    const o = Auth.tRec(me.login);
    $('#secState').innerHTML = `<div class="sec-row"><i class="fa-solid ${o ? 'fa-circle-check" style="color:#34d399' : 'fa-circle-info" style="color:#facc15'}"></i><span>${o ? 'Құпиясөз соңғы рет ауыстырылған: ' + esc(fmt(o.at)) : 'Бастапқы құпиясөз қолданылуда. Оны жаңа, күшті құпиясөзге ауыстыруды ұсынамыз.'}</span></div>`;
  }
  const strength = pw => { let s = 0; if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (/[a-zа-яәғқңөұүһі]/.test(pw) && /[A-ZА-ЯӘҒҚҢӨҰҮҺІ]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^\wа-яәғқңөұүһіА-ЯӘҒҚҢӨҰҮҺІ]/.test(pw)) s++; return Math.min(4, s); };
  const SL = [['Өте әлсіз', '#ef4444'], ['Әлсіз', '#f97316'], ['Орташа', '#facc15'], ['Жақсы', '#22d3ee'], ['Күшті', '#34d399']];
  $('#npw').addEventListener('input', e => { const v = e.target.value, l = SL[strength(v)]; $('#pwBar').style.width = (v ? (strength(v) + 1) * 20 : 0) + '%'; $('#pwBar').style.background = l[1]; $('#pwTxt').textContent = v ? l[0] : ''; });
  $('#pwShow').onchange = e => ['cpw', 'npw', 'npw2'].forEach(id => $('#' + id).type = e.target.checked ? 'text' : 'password');
  $('#pwForm').addEventListener('submit', async e => {
    e.preventDefault(); const msg = (t, ok) => { $('#pwMsg').textContent = t; $('#pwMsg').className = 'msg ' + (ok ? 'ok' : 'err'); };
    const cur = $('#cpw').value, n1 = $('#npw').value, n2 = $('#npw2').value;
    if (!cur || !n1) return msg('Барлық өрісті толтырыңыз.');
    if (n1 !== n2) return msg('Жаңа құпиясөздер сәйкес келмейді.');
    const btn = $('#pwForm [type=submit]'); btn.disabled = true;
    try {
      await Auth.changeTeacherPw(me.login, cur, n1);
      ['cpw', 'npw', 'npw2'].forEach(id => $('#' + id).value = ''); $('#pwBar').style.width = '0'; $('#pwTxt').textContent = '';
      msg('Құпиясөз ауыстырылды. Келесі кіргенде жаңа құпиясөзді қолданыңыз.', true); toast('Құпиясөз ауыстырылды', 'fa-lock'); paintSec();
    } catch (er) { msg(er.message); }
    btn.disabled = false;
  });
  paintSec();

  /* ---------- Көрініс: тақырып, тіл, анимация ---------- */
  const mark = (box, v) => $$('#' + box + ' button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  mark('themeSeg', Theme.get());
  $('#themeSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; Theme.set(b.dataset.v); mark('themeSeg', b.dataset.v); };
  mark('langSeg', window.I18N ? I18N.lang : 'kk');
  $('#langSeg').onclick = e => { const b = e.target.closest('button'); if (!b || !window.I18N) return; I18N.set(b.dataset.v); mark('langSeg', b.dataset.v); };
  $('#motion').checked = store.get('portal_motion_off', false) !== true;
  $('#motion').onchange = e => { store.set('portal_motion_off', !e.target.checked); toast('Сақталды. Бет қайта жүктеледі…', 'fa-check'); setTimeout(() => location.reload(), 700); };

  /* ---------- Деректер көшірмесі ---------- */
  try { let n = 0, b = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('portal_')) { n++; b += (localStorage.getItem(k) || '').length; } } $('#usage').textContent = `Осы браузерде: ${n} жазба, шамамен ${(b * 2 / 1048576).toFixed(1)} МБ.`; } catch (e) { }
  $('#exp').onclick = () => {
    const out = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('portal_') && k !== Auth.SESSION) out[k] = localStorage.getItem(k); } } catch (e) { }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
    a.download = 'infoqadam-koshirme-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  $('#imp').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    if (!confirm('Көшірмедегі деректер осы браузердегі деректердің үстіне жазылады. Жалғастырасыз ба?')) { e.target.value = ''; return; }
    try {
      const data = JSON.parse(await f.text()); let n = 0;
      Object.entries(data).forEach(([k, v]) => { if (k.startsWith('portal_') && k !== Auth.SESSION && typeof v === 'string') { try { localStorage.setItem(k, v); n++; } catch (er) { } } });
      toast(`Қалпына келтірілді: ${n} жазба`); setTimeout(() => location.reload(), 900);
    } catch (er) { toast('Файл дұрыс емес', 'fa-circle-exclamation'); }
  });

  /* ---------- Жадты басқару ---------- */
  const LIMIT = 5 * 1048576;                                       // localStorage: шамамен 5 млн таңба
  const chars = k => { try { const v = localStorage.getItem(k); return v ? v.length + k.length : 0; } catch (e) { return 0; } };
  const mb = n => n >= 1048576 ? (n / 1048576).toFixed(2) + ' МБ' : Math.max(n ? 1 : 0, Math.round(n / 1024)) + ' КБ';
  const raw = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } };
  const live = k => S ? S.list(k) : raw(k).filter(r => r && !r.del);
  const ask = (t, fn) => { if (confirm(t + '\nҚайтару мүмкін емес.')) { fn(); toast('Тазаланды', 'fa-eraser'); paintMem(); } };
  const CATS = [
    { k: 'portal_submissions_v1', n: 'Тапсырма жауаптары', d: () => { const a = raw('portal_submissions_v1'); return a.length + ' жауап, файлы бар: ' + a.filter(s => s.data).length; },
      acts: [['Файлдарын өшіру', 'fa-file-circle-minus', () => { const a = raw('portal_submissions_v1'), n = a.filter(s => s.data).length; if (!n) return toast('Файл жоқ', 'fa-circle-info'); ask(`Тапсырма жауаптарының ${n} файлын өшіресіз бе? Жазбалар мен бағалар қалады.`, () => { a.forEach(s => s.data = null); store.set('portal_submissions_v1', a); }); }],
             ['Барлығын өшіру', 'fa-trash', () => { const n = raw('portal_submissions_v1').length; if (!n) return toast('Жауап жоқ', 'fa-circle-info'); ask(`Барлық ${n} тапсырма жауабын өшіресіз бе?`, () => store.set('portal_submissions_v1', [])); }]] },
    { k: 'portal_msgs_v1', n: 'Хабарламалар (оқытушы ↔ білім алушы)', d: () => live('portal_msgs_v1').length + ' хат',
      acts: [['Барлығын өшіру', 'fa-trash', () => { const ids = live('portal_msgs_v1').map(x => x.uid); if (!ids.length) return toast('Хат жоқ', 'fa-circle-info'); ask(`Барлық ${ids.length} хатты өшіресіз бе?`, () => S.removeMany('portal_msgs_v1', ids)); }]] },
    { k: 'portal_fb_v1', n: 'Кері байланыс өтініштері', d: () => { const a = live('portal_fb_v1').filter(r => r.kind === 'th'); return a.length + ' өтініш, шешілгені: ' + a.filter(t => t.status === 'closed').length; },
      acts: [['Шешілгендерін өшіру', 'fa-eraser', () => { const a = live('portal_fb_v1'), set = new Set(a.filter(r => r.kind === 'th' && r.status === 'closed').map(r => r.uid)); if (!set.size) return toast('Шешілген өтініш жоқ', 'fa-circle-info'); ask(`Шешілген ${set.size} өтінішті және хаттарын өшіресіз бе?`, () => S.removeMany('portal_fb_v1', a.filter(r => set.has(r.uid) || (r.kind === 'msg' && set.has(r.th))).map(r => r.uid))); }]] },
    { k: 'portal_tresults_v1', n: 'Тест нәтижелері', d: () => { const tids = new Set(live('portal_tests_v1').map(t => t.uid)), a = live('portal_tresults_v1'); return a.length + ' нәтиже, жойылған тесттердікі: ' + a.filter(r => !tids.has(r.tid)).length; },
      acts: [['Жойылған тесттердікін өшіру', 'fa-eraser', () => { const tids = new Set(live('portal_tests_v1').map(t => t.uid)), ids = live('portal_tresults_v1').filter(r => !tids.has(r.tid)).map(r => r.uid); if (!ids.length) return toast('Ондай нәтиже жоқ', 'fa-circle-info'); ask(`Жойылған тесттердің ${ids.length} нәтижесін өшіресіз бе?`, () => S.removeMany('portal_tresults_v1', ids)); }]] },
    { k: 'portal_aichecks_v1', n: 'ЖИ тексеру тарихы', d: () => live('portal_aichecks_v1').length + ' жазба',
      acts: [['Тарихты өшіру', 'fa-trash', () => { const ids = live('portal_aichecks_v1').map(x => x.uid); if (!ids.length) return toast('Тарих бос', 'fa-circle-info'); ask(`ЖИ тексеру тарихының ${ids.length} жазбасын өшіресіз бе? (Жауаптардағы ЖИ бағасы қалады.)`, () => S.removeMany('portal_aichecks_v1', ids)); }]] },
    { k: 'portal_tasks_v1', n: 'Тапсырмалар (тіркелген файлдарымен)', d: () => raw('portal_tasks_v1').length + ' тапсырма', acts: [['Тапсырмалар бетіне өту', 'fa-arrow-right', () => { location.href = 'tapsyrma.html'; }]] }
  ];
  function paintMem() {
    let total = 0; try { for (let i = 0; i < localStorage.length; i++) total += chars(localStorage.key(i)); } catch (e) { }
    const p = Math.min(100, total / LIMIT * 100), f = $('#memFill');
    f.style.width = p.toFixed(1) + '%'; f.className = p > 85 ? 'full' : p > 60 ? 'warn' : '';
    $('#memTxt').textContent = `Пайдаланылды: ${mb(total)} (шектің шамамен ${Math.round(p)}%-ы)` + (p > 85 ? ' — жад толуға жақын, тазалаңыз!' : '');
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { if (e && e.usage) $('#memTxt').textContent += ` · Жүктелген файлдар мен материалдар (IndexedDB): ${mb(e.usage)}`; }).catch(() => { });
    $('#memList').innerHTML = CATS.map((c, i) => { let d = ''; try { d = c.d(); } catch (e) { } return `<div class="mem-row"><span class="nm"><b>${esc(c.n)}</b><small>${esc(d)}</small></span><span class="sz">${mb(chars(c.k))}</span>${c.acts.map((a, j) => `<button class="btn ghost sm" data-mem="${i}-${j}"><i class="fa-solid ${a[1]}"></i> ${esc(a[0])}</button>`).join('')}</div>`; }).join('');
  }
  $('#memList').addEventListener('click', e => { const b = e.target.closest('[data-mem]'); if (!b) return; const [i, j] = b.dataset.mem.split('-').map(Number); CATS[i].acts[j][2](); });
  paintMem();

  /* ---------- Сессия ---------- */
  $('#outBtn').onclick = () => { Auth.logout(); toast('Жүйеден шықтыңыз', 'fa-right-from-bracket'); setTimeout(() => location.href = 'kiru.html', 500); };
  reveal();
})();
