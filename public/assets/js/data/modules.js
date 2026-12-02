/* Модульдер метадеректері. Тақырыптар мен сілтемелер modules-raw.js ішінде (MODULE_CONTENT). */
window.PORTAL_MODULES = [
  {
    id: 'scratch', code: 'ОН 3.4', icon: 'fa-gamepad', color: '#fb923c',
    title: 'Scratch программалау ортасында ойынды жобалау',
    short: 'Scratch ортасы',
    desc: 'Визуалды программалау негіздері: Scratch ортасында ойын және анимациялық жобалар жасау. Логикалық ойлау, шығармашылық және алгоритмдік мәдениет дамиды.'
  },
  {
    id: 'komp', code: 'ОН 2.2', icon: 'fa-microchip', color: '#22d3ee',
    title: 'Дербес компьютер құралдарының жұмыс жасау принципін, программалық қамсыздандыру қызметін жүзеге асыру',
    short: 'Компьютер құрылымы',
    desc: 'ДК құрылымы, жұмыс принципі, операциялық жүйе, қолданбалы және жүйелік бағдарламалар. Аппараттық және программалық бөліктердің өзара байланысы.'
  },
  {
    id: 'akt', code: 'ОН 2.1', icon: 'fa-laptop-code', color: '#7c5cff',
    title: 'Ақпараттық коммуникациялық технологиялар негіздерін меңгеру',
    short: 'АКТ негіздері',
    desc: 'АКТ-ның негізгі ұғымдары, Word, Excel, Canva, онлайн тестілеу, виртуалды тақталар және жасанды интеллектті білім беруде қолдану.'
  },
  {
    id: 'web', code: 'ОН 2.2', icon: 'fa-globe', color: '#34d399',
    title: 'Ақпараттық-анықтамалық және интерактивті веб-порталдардың қызметтерін пайдалану',
    short: 'Веб-порталдар',
    desc: 'Веб-порталдардың құрылымы мен қызметтері; деректерді іздеу, өңдеу, қауіпсіз сақтау және онлайн-қызметтер арқылы интерактивті жұмыс.'
  },
  {
    id: 'inf', code: 'Информатика', icon: 'fa-network-wired', color: '#f472b6',
    title: 'Информатика',
    short: 'Информатика',
    desc: 'Ақпаратты өңдеу, сақтау, беру тәсілдері; бағдарламалау, алгоритмдеу, жасанды интеллект, Big Data және IT Startup — цифрлық сауаттылық пен кәсіби құзыреттілік.'
  },
  /* ИФ-415 тобының пәндері (тек сол топқа көрінеді; оқытушыға — бәрі) */
  {
    id: 'cpp', code: 'ОН 3.6', icon: 'fa-code', color: '#38bdf8', groups: ['ИФ-415'],
    title: 'C++, HTML тілдерінде программалар құру',
    short: 'C++ және HTML',
    desc: 'HTML негіздері мен семантикалық веб-бет, формалар; C++ синтаксисі, басқару құрылымдары, функциялар, массивтер мен жолдар. 72 сағат: 1-семестр — HTML (24), 2-семестр — C++ (48).'
  },
  {
    id: 'net', code: 'ОН 5.1', icon: 'fa-server', color: '#f59e0b', groups: ['ИФ-415'],
    title: 'Желілік технологиялар және жүйелік басқаруды ұйымдастыру',
    short: 'Желілік технологиялар',
    desc: 'Желілік жабдықтар мен хаттамалар, желі түрлері, жүйелік әкімшілендіру, мониторинг, резервтік көшіру, брандмауэр, VPN, шифрлау және TCP/IP утилиталары.'
  },
  {
    id: 'webdev', code: 'ОН 5.4', icon: 'fa-display', color: '#10b981', groups: ['ИФ-415'],
    title: 'Web (веб) технологияларды қолдану',
    short: 'Web технологиялары',
    desc: 'Web-технологиялар негіздері: CSS (селекторлар, box model, Flexbox, Grid, адаптивті дизайн, анимация), JavaScript және DOM, Git/GitHub. 48 сағат.'
  }
];
/* ---------- Оқытушының теория өңдеулері ----------
   Кілт: portal_theory_v1 (PortalSync арқылы басқа құрылғыларға да жетеді). Жазба түрлері (kind):
   'mod'   — жаңа пән (модуль): { mid, code, title, short, desc, icon, color, groups }
   'sec'   — жаңа бөлім: { m, title }                      → бар бөлімдерден кейін қосылады
   'topic' — жаңа тақырып: { m, sec: 'b<i>' | 'c<uid>', title }
   'ovr'   — бар бөлімді/тақырыпты өзгерту не жасыру: { m, ref: 's<i>' | '<i>-<j>', title?, hidden? }
   'mat'   — тақырыпқа мәтіндік материал: { m, key: '<i>-<j>', type: 'lec' | 'prac' | 'mat', title, text, url }
   Өшірілген бөлім/тақырып жасырылады (hidden) — басқа тақырыптардың нөмірі мен прогресі сақталады, қайта қалпына келтіруге болады. */
window.TheoryEdits = {
  KEY: 'portal_theory_v1',
  raw() { try { return (JSON.parse(localStorage.getItem(this.KEY)) || []).filter(r => r && !r.del); } catch (e) { return []; } },
  of(m, kind) { return this.raw().filter(r => (m == null || r.m === m) && (!kind || r.kind === kind)).sort((a, b) => (a.ts || 0) - (b.ts || 0)); },
  mats(m, key, type) { return this.of(m, 'mat').filter(r => r.key === key && (!type || r.type === type) && !r.hidden); },
  save(rec) {
    if (window.PortalSync) return window.PortalSync.upsert(this.KEY, rec);
    const a = (() => { try { return JSON.parse(localStorage.getItem(this.KEY)) || []; } catch (e) { return []; } })();
    rec.uid = rec.uid || ('t_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)); rec.upd = Date.now(); rec.ts = rec.ts || rec.upd;
    const i = a.findIndex(x => x.uid === rec.uid); if (i >= 0) a[i] = rec; else a.push(rec);
    try { localStorage.setItem(this.KEY, JSON.stringify(a)); } catch (e) { }
    return rec;
  },
  get(uid) { return this.raw().find(r => r.uid === uid) || null; },
  uid(p) { return (p || 't') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
};
/* Оқытушы қосқан пәндер (модульдер) және бар пәндерді өзгерту/өшіру.
   'mod' жазбасы: жаңа пән (custom) немесе бар пәннің өзгертулері (builtin: true). hidden — пән порталдың барлық бөлімінен алынады. */
window.PORTAL_HIDDEN_MODULES = new Set();
window.PORTAL_BUILTIN_MODULE_IDS = window.PORTAL_MODULES.map(m => m.id);
window.TheoryEdits.of(null, 'mod').forEach(r => {
  if (!r.mid) return;
  const ex = window.PORTAL_MODULES.find(m => m.id === r.mid);
  if (r.hidden) { window.PORTAL_HIDDEN_MODULES.add(r.mid); return; }
  const f = {}; ['code', 'title', 'short', 'desc', 'icon', 'color', 'sem', 'hours'].forEach(k => { if (r[k] !== undefined && r[k] !== '') f[k] = r[k]; }); if (Array.isArray(r.groups) && (!ex || r.builtin)) f.groups = r.groups;
  if (ex) { Object.assign(ex, f, { edited: r.uid }); return; }
  window.PORTAL_MODULES.push(Object.assign({ id: r.mid, code: 'Пән', icon: 'fa-book', color: '#7c5cff', groups: [], title: r.title, short: r.title, desc: '' }, f, { custom: r.uid }));
});
window.PORTAL_MODULES = window.PORTAL_MODULES.filter(m => !window.PORTAL_HIDDEN_MODULES.has(m.id));
/* Тест, ойын, тапсырма генераторындағы пән тізімінен де өшірілген пәндерді алып тастау (layout.js шақырады) */
window.portalApplyHiddenSubjects = function () {
  const H = window.PORTAL_HIDDEN_MODULES; if (!H || !H.size) return;
  [window.TEST_SUBJECTS].forEach(a => { if (Array.isArray(a)) for (let i = a.length - 1; i >= 0; i--) if (H.has(a[i].id)) a.splice(i, 1); });
};
/* Білім алушыға тек өз тобының пәндері көрінеді (groups өрісі бар модульдер). Толық тізім — PORTAL_MODULES_ALL. */
window.PORTAL_MODULES_ALL = window.PORTAL_MODULES.slice();
window.portalUserGroup = function () { try { const u = JSON.parse(localStorage.getItem('portal_current_user_v1')); return u && u.v === 2 && u.role === 'student' ? (u.group || '') : null; } catch (e) { return null; } };
window.groupAllowed = function (groups) { const g = window.portalUserGroup(); return g === null || !groups || !groups.length || groups.includes(g); };
window.PORTAL_MODULES = window.PORTAL_MODULES_ALL.filter(m => window.groupAllowed(m.groups));

/* Жаңа модульдердің құрылымы (тақырыптар оқу жұмыс бағдарламасы бойынша). Дәріс мазмұны — data/lectures/<id>.js */
(function () {
  const T = (pref, arr) => arr.map((t, i) => ({ title: pref + '.' + (i + 1) + ' ' + t, links: [] }));
  const S = (title, pref, arr) => ({ title, topics: T(pref, arr) });
  window.MODULE_CONTENT = window.MODULE_CONTENT || {};
  Object.assign(window.MODULE_CONTENT, {
    cpp: { code: 'ОН 3.6', title: 'C++, HTML тілдерінде программалар құру', sections: [
      S('HTML негіздері', 1, ['HTML құрылымы, тегтер және атрибуттар', 'Мәтіндік элементтер (тақырыптар, абзацтар, форматтау)', 'Тізімдер (ul, ol) және сілтемелер (a)', 'Кестелер (table)', 'Медиа элементтер (img, video, audio)', 'Веб-бетті құрылымдау және семантикалық HTML', 'Семантикалық тегтермен жұмыс (header, nav, section, footer)', 'Формалар және негізгі элементтер', 'Формалармен жұмыс (input, select, textarea)', 'Веб-бет макетін құрастыру және мазмұнды құрылымдау (өз бетінше жұмыс)', 'HTML5 семантикасы, accessibility және SEO негіздері', 'Қорытынды практикалық жұмыс: көпбетті веб-сайт']),
      S('C++ бағдарламалау негіздері', 2, ['C++ тіліне кіріспе, бағдарламаның құрылымы', 'Айнымалылар және деректер типтері', 'Арифметикалық, салыстыру және логикалық операторлар', 'Енгізу және шығару (cin, cout)', 'Өрнектер мен операторларды қолданып есептер шығару', 'C++ негіздері бойынша есептер шығару']),
      S('Басқару құрылымдары және функциялар', 3, ['Шартты операторлар: if/else, switch', 'Циклдер: for, while, do-while', 'Функцияларды құру және шақыру', 'Шартты операторлар бойынша есептер', 'Циклдер бойынша есептер', 'Функция параметрлері және қайтарылатын мән', 'Функцияларды қолданып есептер шығару', 'Шарттар, циклдер және функциялар бойынша қосымша тапсырмалар', 'Рекурсияның негізгі ұғымдары']),
      S('Массивтер және жолдар', 4, ['Бір өлшемді массивтер', 'Бір өлшемді массив элементтерімен жұмыс', 'Массивтегі қосынды, орташа мән, максимум және минимум', 'Екі өлшемді массивтер', 'Екі өлшемді массивтермен есептер шығару', 'Жолдар (string) және негізгі операциялар', 'Массивтер мен жолдар бойынша есептер']),
      S('Қорытындылау және бақылау', 5, ['Курстық тақырыптар бойынша кешенді практикалық есептер', 'Қорытынды бақылау жұмысы'])
    ] },
    net: { code: 'ОН 5.1', title: 'Желілік технологиялар және жүйелік басқаруды ұйымдастыру', sections: [
      S('Желілік технологиялар', 1, ['Желілік жабдықтар', 'Желілік хаттамалар', 'Желілердің түрлері', 'Кабельдік және сымсыз байланыс']),
      S('Жүйелік басқаруды ұйымдастыру', 2, ['Жүйелік әкімшілендіру', 'Қауіпсіздік саясатын енгізу', 'Желілік мониторинг және ақауларды табу', 'Резервтік көшіру және қалпына келтіру']),
      S('Желілік инфрақұрылымның қауіпсіздігін қамтамасыз ету', 3, ['Брандмауэрлер мен VPN пайдалану', 'Антивирустық бағдарламалар мен зиянды кодты анықтау жүйелері', 'Шифрлау және аутентификация']),
      S('Компьютерлік желілер', 4, ['Қазіргі заманғы желілік технологиялар', 'Желілік программалық қамтамасыздандырудың құрылу принциптері', 'Желілер қызметі, желіні топтастыру және негізгі сипаттамалары', 'Хаттаманы сипаттаудағы келісімдер. FDM және TDM мультиплексирлеу', 'Қайталауыштар және концентраторлар', 'Маршрутизация принциптері мен алгоритмдері', 'TCP/IP утилиталары']),
      S('Практикалық сабақтар', 5, ['Маршрутизаторлар мен коммутаторлардың концепциялары', 'TCP/IP, HTTP, FTP, DNS хаттамаларының түрлері', 'Операциялық жүйелерді (Linux, Windows Server) және серверлік қосымшаларды басқару', 'Мәліметтерді қорғау және апаттық жағдайларда қалпына келтіру процедуралары', 'Қазіргі заманғы желілік технологиялар түрлері', 'Желілік программалық қамтамасыздандырудың құрылу принциптері', 'Антивирустық бағдарламалар мен зиянды кодты анықтау жүйелерінің қызметі'])
    ] },
    webdev: { code: 'ОН 5.4', title: 'Web (веб) технологияларды қолдану', sections: [
      S('CSS негіздері', 1, ['CSS қосу тәсілдері және селекторлар', 'Box model: margin, padding, border', 'Flexbox негіздері', 'Позициялау (position) және display қасиеті', 'CSS Grid негіздері', 'Адаптивті дизайн, media query', 'Түстер, фон және қаріп қасиеттері', 'Box model бойынша практикалық жұмыс', 'Flexbox бойынша практикалық жұмыс', 'CSS Grid бойынша практикалық жұмыс', 'Адаптивті дизайн бойынша практикалық жұмыс', 'CSS қорытынды практикалық жұмыс (transition, animation, pseudo-class)']),
      S('JavaScript негіздері', 2, ['JavaScript тілінің негіздері, айнымалылар, деректер түрлері', 'Функциялар', 'DOM құрылымымен танысу, элементтерді табу', 'Оқиғалар (events): click, submit', 'Шартты құрылымдар (if/else) және циклдер (for, while)', 'Массивтермен жұмыс', 'DOM элементтерін өзгерту', 'JavaScript қорытынды практикалық жұмыс (форманы валидациялау)']),
      S('Git / GitHub негіздері', 3, ['Git негіздері: repository, commit', 'GitHub: remote repository, push/pull', 'Git бойынша практикалық жұмыс (init, add, commit)', 'GitHub-қа жобаны жүктеу бойынша практикалық жұмыс'])
    ] }
  });
})();

window.getModule = function (id) {
  const meta = (window.PORTAL_MODULES_ALL || window.PORTAL_MODULES).find(m => m.id === id);
  if (!meta) return null;
  const content = (window.MODULE_CONTENT || {})[id] || { sections: [] };
  /* Оқытушы өңдеулері: жаңа бөлім/тақырып, атауын өзгерту, жасыру, мәтіндік материалдар */
  const E = window.TheoryEdits.of(id), ovr = {};
  E.filter(r => r.kind === 'ovr').forEach(r => { ovr[r.ref] = r; });
  const raw = content.sections.map((s, i) => ({ ref: 'b' + i, title: s.title, topics: (s.topics || []).map(t => ({ title: t.title, links: t.links || [] })) }));
  E.filter(r => r.kind === 'sec').forEach(r => raw.push({ ref: 'c' + r.uid, title: r.title, custom: r.uid, hidden: !!r.hidden, topics: [] }));
  E.filter(r => r.kind === 'topic').forEach(r => { const s = raw.find(x => x.ref === r.sec); if (s) s.topics.push({ title: r.title, links: r.links || [], custom: r.uid, hidden: !!r.hidden }); });
  const hasMat = (key, type) => E.some(r => r.kind === 'mat' && !r.hidden && r.key === key && r.type === type);
  /* Әр тақырыпқа бірдей 4 батырма: Дәріс, Практикалық жұмыс, Кері байланыс, Бағалау.
     Материал сілтемесі жоқ болса, батырма «жақында» күйінде көрінеді; кері байланыс пен бағалау әрқашан жұмыс істейді.
     «Кері байланыс» — сайт ішіндегі оқытушы ↔ білім алушы байланыс құралы (keri.html). */
  const sections = raw.map((s, i) => {
    const so = ovr['s' + i] || {};
    return {
      title: so.title || s.title, ref: s.ref, custom: s.custom, hidden: !!(s.hidden || so.hidden),
      topics: s.topics.map((t, j) => {
        const key = i + '-' + j, to = ovr[key] || {};
        /* Google Drive / Docs / Forms сілтемелері қолданылмайды: материалдар сайт ішінде сақталып, сол жерде ашылады */
        const G = /(^https?:\/\/)?([\w-]+\.)*(drive\.google\.com|docs\.google\.com|forms\.gle|forms\.google\.com)/i;
        const L = (t.links || []).filter(l => !G.test(l.href || '')), find = re => L.find(l => re.test(l.label));
        const lec = find(/^дәріс/i) || find(/^з?сабақты бастау/i), prac = find(/^практ/i);
        const used = [lec, prac, find(/кері байланыс/i)].filter(Boolean);
        const extras = L.filter(l => !used.includes(l) && !/бағалау|^жүктеу$/i.test(l.label));
        const hadTest = (t.links || []).some(l => /тест/i.test(l.label) && G.test(l.href || ''));
        /* «Дәріс» және «Практикалық жұмыс» — сайт ішіндегі дәріс беті (dars.html); тек оқытушы өзі қосқан тақырыпта оның сыртқы сілтемесі сақталады */
        const own = 'dars.html?m=' + id + '&s=' + i + '&t=' + j;
        const lecHref = t.custom && lec && lec.href ? lec.href : own;
        const pracHref = t.custom && prac && prac.href ? prac.href : own + '&tab=prac';
        return { title: to.title || t.title, key, custom: t.custom, hidden: !!(t.hidden || to.hidden || so.hidden || s.hidden), links: [
          { label: 'Дәріс', href: lecHref },
          { label: 'Практикалық жұмыс', href: pracHref },
          { label: 'Кері байланыс', href: `keri.html?m=${id}&s=${i}&t=${j}` },
          { label: 'Бағалау', href: `bagalau.html?m=${id}&s=${i}&t=${j}` },
          ...extras,
          ...(hadTest ? [{ label: 'Қорытынды тест', href: 'test.html?s=' + id }] : [])
        ] };
      })
    };
  });
  return Object.assign({}, meta, { sections });
};
/* Көрінетін тақырыптар (жасырылғандарсыз): [{ i, j, s, t }] — i, j бастапқы нөмірлер (сілтеме, прогресс кілті) */
window.visibleTopics = function (m) { const out = []; if (m) m.sections.forEach((s, i) => { if (!s.hidden) s.topics.forEach((t, j) => { if (!t.hidden) out.push({ i, j, s, t }); }); }); return out; };

/* Оқу прогресі (браузерде сақталады): { moduleId: { "секция-тақырып": true } } */
window.ModuleProgress = {
  KEY: 'portal_progress_v1',
  all() { try { return JSON.parse(localStorage.getItem(this.KEY)) || {}; } catch (e) { return {}; } },
  save(all) { try { localStorage.setItem(this.KEY, JSON.stringify(all)); } catch (e) { } },
  toggle(id, key) { const a = this.all(); a[id] = a[id] || {}; if (a[id][key]) delete a[id][key]; else a[id][key] = true; this.save(a); return !!a[id][key]; },
  isDone(id, key) { return !!(this.all()[id] || {})[key]; },
  total(id) { return window.visibleTopics(window.getModule(id)).length; },
  done(id) { const m = window.getModule(id); if (!m) return 0; const a = this.all()[id] || {}; return window.visibleTopics(m).filter(x => a[x.i + '-' + x.j]).length; }
};

/* Бетті іздеу (Ctrl+K) үшін беттер тізімі */
window.PORTAL_PAGES = [
  { t: 'Басты бет',          u: 'index.html',     ic: 'fa-house',        k: 'home басты' },
  { t: 'Мазмұны',            u: 'mazmuny.html',   ic: 'fa-list-ul',      k: 'мазмұны кіріспе мақсат' },
  { t: 'Теория',             u: 'teoria.html',    ic: 'fa-book-open',    k: 'теория модуль дәріс' },
  { t: 'Жасанды интеллект құралдары', u: 'ai-tools.html', ic: 'fa-robot', k: 'ai жи chatgpt құрал тегін' },
  { t: 'Интерактивті сабақ',  u: 'interaktiv.html', ic: 'fa-lightbulb',    k: 'интерактив сабақ квест рөл ұяшық рефлексия светофор тестсіз' },
  { t: 'Ойындар орталығы',   u: 'oyyndar.html',   ic: 'fa-gamepad',      k: 'ойын квест jeopardy жад терминді тап xp деңгей game' },
  { t: 'Қосымша',            u: 'dop.html',       ic: 'fa-layer-group',  k: 'қосымша платформа' },
  { t: 'Жаңа бағыт (оқу жоспары)', u: 'dop.html#bagyt', ic: 'fa-compass', k: 'жаңа бағыт оқу жоспар' },
  { t: 'Сабақ кестесі',      u: 'keste.html',     ic: 'fa-calendar-days',k: 'кесте сабақ' },
  { t: 'Топтар және электронды журнал', u: 'toptar.html', ic: 'fa-people-group', k: 'топ журнал баға студент мамандық' },
  { t: 'Тапсырмалар',        u: 'tapsyrma.html',  ic: 'fa-list-check',   k: 'тапсырма жүктеу' },
  { t: 'Тест генераторы',    u: 'test.html',      ic: 'fa-square-poll-horizontal', k: 'тест сұрақ пән сертификат' },
  { t: 'Электронды журнал (бағаларым)', u: 'journal.html', ic: 'fa-table-list', k: 'журнал бағалар бағаларым оценки' },
  { t: 'Сынып жарысы (live)', u: 'live.html', ic: 'fa-people-group', k: 'сынып жарысы live қр код qr викторина kahoot турнир командалық бастық' },
  { t: 'Менің оқу жолым', u: 'jolym.html', ic: 'fa-route', k: 'оқу жолы қателер қайталау бейімделу прогресс жол weak path' },
  { t: 'Жеке кабинет (баптаулар)', u: 'kabinet.html', ic: 'fa-user-gear', k: 'кабинет баптаулар құпиясөз пароль ауыстыру тақырып тіл көшірме' },
  { t: 'Менің профилім',    u: 'profil.html',    ic: 'fa-id-card',      k: 'профиль прогресс жетістік' },
  { t: 'Тапсырма генераторы', u: 'tapsyrma.html', ic: 'fa-wand-magic-sparkles', k: 'тапсырма генератор практика' },
  { t: 'Сабақты бағалау',    u: 'bagalau.html',   ic: 'fa-chart-column', k: 'бағалау рефлексия' },
  { t: 'AI Кеңсе (көмекшілер)', u: 'aikense.html', ic: 'fa-robot', k: 'ai кеңсе агент көмекші көпір bridge kense agents' },
  { t: 'Іс-шаралар', u: 'isshara.html', ic: 'fa-trophy', k: 'іс-шара ашық сабақ конкурс хакатон олимпиада жетістік галерея сурет мероприятие' },
  { t: 'Кері байланыс', u: 'keri.html', ic: 'fa-comments', k: 'кері байланыс сұрақ өтініш хабарлама жазу оқытушыға ұсыныс пікір feedback обратная связь' },
  { t: 'AI ассистент', u: 'assistent.html', ic: 'fa-wand-magic-sparkles', k: 'ассистент көмекші чат сұрақ жауап ai' },
  { t: 'Сабақ жоспарлары', u: 'zhosparlar.html', ic: 'fa-clipboard-list', k: 'сабақ жоспар жоспары план урока lesson plan docx' },
  { t: 'Сұрақ банкі', u: 'suraktar.html', ic: 'fa-clipboard-check', k: 'сұрақ банкі бекіту тексеру түзету тест сұрақ question bank approve' },
  { t: 'Тарификация', u: 'tarif.html', ic: 'fa-scale-balanced', k: 'тарификация сағат жүктеме орындалған сабақ журнал тарификация нагрузка часы' },
  { t: 'Жылдық жұмыс жоспарлары', u: 'zhyldyk.html', ic: 'fa-calendar-days', k: 'жылдық жұмыс жоспар оқу бағдарлама рп ктп күнтізбелік тақырыптық годовой план docx' },
  { t: 'Топқа бөлу генераторы', u: 'bolu.html', ic: 'fa-shuffle', k: 'топқа бөлу команда кездейсоқ генератор' },
  { t: 'Виртуалды зертхана', u: 'zertkhana.html', ic: 'fa-flask',        k: 'зертхана жүйелік блок процессор жад аналық плата құрылғы' },
  { t: 'Портал авторы',      u: 'avtor.html',     ic: 'fa-user-tie',     k: 'автор құрастырушы абылаев жандарбек оқытушы педагог' },
  { t: 'Кіру',               u: 'kiru.html',      ic: 'fa-right-to-bracket', k: 'кіру login шығу' }
];

window.PORTAL_GROUPS = ['Бк-220', 'Бк-221', 'И-205', 'И-215', 'И-220', 'Кт-205', 'Кт-220', 'Шт-205', 'Шт-206', 'МД-215', 'Ктх-215', 'Дт-205', 'Дт-207'];
window.PORTAL_SPECIALTIES = [
  'Мектепке дейінгі, бастауыш және негізгі орта білім берудің музыка мұғалімі',
  'Дене тәрбиесі мұғалімі',
  'Бастауыш білім беру мұғалімі',
  'Қазақ тілі мен әдебиеті мұғалімі',
  'Шетел тілі мұғалімі',
  'Мектепке дейінгі тәрбие және оқыту ұйымдарының тәрбиешісі',
  'Педагог-ұйымдастырушы',
  'Бастауыш және негізгі орта білім берудің информатика мұғалімі',
  'Көркемөнерпаздар хореографиялық ұжымының жетекшісі, оқытушы',
  'Кітапханашы'
];
window.PORTAL_SUBJECTS = [
  'ОН 2.1 Ақпараттық коммуникациялық технологиялар негіздерін меңгеру',
  'ОН 2.2 Ақпараттық-анықтамалық және интерактивті веб-порталдардың қызметтерін пайдалану',
  'ОН 2.2 Дербес компьютер құралдарының жұмыс жасау принципін, программалық қамсыздандыру қызметін жүзеге асыру',
  'ОН 3.4 Scratch программалау ортасында ойынды жобалау',
  'Информатика'
];

window.PORTAL_LINKS = {
  feedback: 'https://docs.google.com/spreadsheets/d/1gsCUjFFA1EsXRXcgmnp5ZFW4BAkTVCfnuyVGnUvEEMU/edit?usp=sharing',
  workPlan: 'zhyldyk.html',   /* «Оқу жұмыс жоспары» — порталдағы «Жылдық жұмыс жоспарлары» бөлімі (Google Drive орнына) */
  daraBilim: 'https://college1.nitc.kz/Auth/Login?ReturnUrl=%2FCollege%2FJournals',
  extra:    'https://drive.google.com/file/d/1NPSYL-Lv5zxBBBV7JPWXdJzKdl4muOQD/view?usp=sharing'
};
