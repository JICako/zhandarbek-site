/* ==========================================================
   AI ассистент.
   1) Жергілікті режим (әрқашан жұмыс істейді, интернетсіз де): портал материалдарынан іздеп жауап береді —
      терминдер, тест сұрақтары, модуль тақырыптары, AI құралдары, зертхана, портал нұсқаулығы — және есептейді
      (санау жүйелері, байт, IP/желі маскасы, өрнектер). Дереккөздері көрсетіледі.
   2) Онлайн режим (оқытушы қосады): өз Anthropic API кілтімен (Claude) немесе жергілікті Ollama арқылы;
      жергілікті іздеу нәтижесі контекст ретінде беріледі.
   ========================================================== */
(function () {
  'use strict';
  if (window.PortalAssistant) return;
  const P = window.Portal; if (!P) return;
  const { esc, store, toast, Auth } = P, D = document;
  const LS = { chat: 'portal_ai_chat_v1', cfg: 'portal_ai_cfg_v1', fb: 'portal_ai_fb_v1' };
  const lang = () => D.documentElement.lang || 'kk';
  const T = (kk, ru, en) => ({ kk, ru, en }[lang()] || kk);
  const $ = (s, r) => (r || D).querySelector(s);

  /* ---------- Деректерді қажет болғанда жүктеу ---------- */
  const NEED = [
    ['MODULE_CONTENT', 'assets/js/data/modules-raw.js'], ['getModule', 'assets/js/data/modules.js'], ['AI_TOOLS', 'assets/js/data/ai-tools.js'],
    ['TEST_QUESTIONS', 'assets/js/data/test-questions.js'], ['TEST_BANKS_EXTRA', 'assets/js/data/test-banks.js'], ['GAME_TERMS', 'assets/js/data/game-data.js'], ['LAB_COMPONENTS', 'assets/js/data/lab-data.js'],
    ['INFO_KB1', 'assets/js/data/kb-info-1.js'], ['INFO_KB2', 'assets/js/data/kb-info-2.js'], ['INFO_KB3', 'assets/js/data/kb-info-3.js'], ['INFO_KB4', 'assets/js/data/kb-info-4.js'], ['QBANK_PUBLISHED', 'assets/js/data/qbank-published.js'], ['QBank', 'assets/js/qbank.js'], ['IF415_READY', 'assets/js/data/subjects-if415.js'], ['AssistantPlus', 'assets/js/assistant-plus.js']
  ];
  const LECS = ['cpp', 'net', 'webdev', 'common'].map(n => 'assets/js/data/lectures/' + n + '.js');
  const loaded = new Set([...D.scripts].map(s => (s.getAttribute('src') || '').split('?')[0]));
  const load = src => new Promise(res => { loaded.add(src); const s = D.createElement('script'); s.src = src; s.onload = s.onerror = () => res(); D.head.appendChild(s); });
  async function ensureData() { window.__AS = AS; for (const [g, src] of NEED) if (window[g] === undefined && !loaded.has(src)) await load(src); for (const src of LECS) if (!loaded.has(src)) await load(src); }

  /* ---------- Мәтінді өңдеу ---------- */
  const STOP = new Set('пен бен пен немесе дегеніміз ұғым неге қайсы кім қашан барлық жайында тақырыбы туралы ма ме деген не қандай қалай неше үшін және бар бұл ол мен сен біз сіз туралы айтып бер түсіндір түсіндіріп жайлы да де ма ме ба бе па пе что это как такое для и в на по о об расскажи объясни what is the a an of to how do does about tell me explain нің ның дің дың тің тың нен нан'.split(' '));
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-z0-9а-яәғқңөұүһіе\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const stem = w => w.length > 5 ? w.slice(0, 5) : w;
  const toks = s => norm(s).split(' ').filter(w => w.length > 1 && !STOP.has(w)).map(stem);
  /* құжат жағы: 5 таңбалы түбірге 4 таңбалы префикс қосылады («цикл» ↔ «циклдер», «жад» ↔ «жадтар») */
  const docToks = s => { const a = toks(s), out = a.slice(); a.forEach(w => { if (w.length === 5) out.push(w.slice(0, 4)); }); return out; };
  const ALIAS = [['ож|ос|os', 'операциялық жүйе'], ['оперативная память|оперативка|ram|memory', 'жедел жад'], ['процессор|cpu|центральный процессор', 'процессор'], ['видеокарта|gpu|graphics card', 'видеокарта gpu'], ['материнская плата|motherboard', 'аналық плата'], ['жесткий диск|hdd|hard drive', 'қатты диск hdd'], ['блок питания|power supply|psu', 'қорек көзі'], ['ssd|твердотельный', 'ssd'], ['операционная система|operating system', 'операциялық жүйе'], ['искусственный интеллект|artificial intelligence|нейросеть|ии', 'жасанды интеллект'], ['нейронная сеть|neural network', 'нейрондық желі'], ['машинное обучение|machine learning', 'машиналық оқыту'], ['база данных|database', 'дерекқор'], ['шифрование|encryption', 'шифрлау'], ['облачн|cloud', 'бұлттық'], ['сеть|network', 'желі'], ['алгоритм|algorithm', 'алгоритм'], ['переменная|variable', 'айнымалы'], ['цикл|loop', 'цикл'], ['условие|condition', 'шарт'], ['спрайт|sprite', 'спрайт'], ['пароль|password', 'құпиясөз'], ['фишинг|phishing', 'фишинг'], ['браузер|browser', 'браузер'], ['сайт|website', 'сайт веб'], ['вектор|vector', 'вектор'], ['растр|raster', 'растр'], ['игра|game', 'ойын'], ['задание|task|assignment', 'тапсырма'], ['журнал|gradebook', 'журнал'], ['расписание|schedule|timetable', 'кесте'], ['группа|group', 'топ'], ['вход|login|sign in', 'кіру'], ['язык|language', 'тіл'], ['промпт|prompt', 'промпт'], ['токен|token', 'токен'], ['галлюцинац|hallucination', 'галлюцинация'], ['дипфейк|deepfake', 'дипфейк'], ['big data|большие данные', 'big data']];
  const expand = q => { const n = norm(q); let extra = ''; ALIAS.forEach(([keys, v]) => { if (keys.split('|').some(k => new RegExp('(^|\\s)' + k).test(n))) extra += ' ' + v; }); return q + ' ' + extra; };

  /* ---------- Білім қоры ---------- */
  let KB = null, DF = {};
  function buildKB() {
    const kb = [], add = (kind, title, body, link, meta) => kb.push({ kind, title, body: body || '', link, meta: meta || {}, tt: new Set(docToks(title)), bt: new Set(docToks(title + ' ' + (body || ''))) });
    const seen = new Set();
    /* терминдер */
    Object.entries(window.GAME_TERMS || {}).forEach(([id, arr]) => arr.forEach(([t, d]) => { const k = t + d; if (!seen.has(k)) { seen.add(k); add('term', t, d, `oyyndar.html?pack=${id}`, { pack: id }); } }));
    (window.GAME_SAMPLES || []).forEach(s => s.terms.forEach(([t, d]) => add('term', t, d, `oyyndar.html?pack=sample-${s.id}`)));
    /* зертхана */
    (window.LAB_COMPONENTS || []).forEach(c => add('lab', (c.ru.replace(/\s*\(.*\)/, '').toLowerCase() === c.n.toLowerCase() ? c.n : `${c.n} — ${c.ru.replace(/\s*\(.*\)/, '')}`), `${c.d} ${c.f.join('. ')}. ${c.fact}`, 'zertkhana.html', { c }));
    /* тест сұрақтары → жауап */
    (window.TEST_QUESTIONS || []).filter(q => !window.QBank || QBank.visible('akt', q.text)).forEach(q => add('qa', q.text, q.options[q.answer], 'test.html?s=akt', { a: q.options[q.answer] }));
    Object.entries(window.TEST_BANKS_EXTRA || {}).forEach(([id, arr]) => arr.filter(r => !window.QBank || QBank.visible(id, r[0])).forEach(r => add('qa', r[0], r[1], `test.html?s=${id}`, { a: r[1] })));
    /* модуль тақырыптары */
    (window.PORTAL_MODULES || []).forEach(m => { const mm = window.getModule(m.id); window.visibleTopics(mm).forEach(({ i, j, s, t }) => add('topic', t.title, `${m.short} ${m.code} ${s.title}`, `module.html?m=${m.id}#t-${i}-${j}`, { m, s: s.title })); });
    /* AI құралдары */
    const cats = Object.fromEntries((window.AI_CATEGORIES || []).map(c => [c.id, c]));
    (window.AI_TOOLS || []).forEach(t => add('tool', t.n, `${t.d} ${(t.tags || []).join(' ')} ${(cats[t.c] || {}).name || ''} ${(cats[t.c] || {}).a || ''}`, t.u, { t, cat: cats[t.c] }));
    /* портал нұсқаулығы */
    FAQ.forEach(f => add('faq', f.q, f.a, f.u, { a: f.a }));
    /* информатика энциклопедиясы */
    [].concat(window.INFO_KB1 || [], window.INFO_KB2 || [], window.INFO_KB3 || [], window.INFO_KB4 || []).forEach(([t, k, a, x, c]) => {
      kb.push({ kind: 'info', title: t, body: a, link: '', meta: { x, cat: c, k }, tt: new Set(docToks(t + ' ' + k)), bt: new Set(docToks(t + ' ' + k + ' ' + a)), titleOnly: new Set(docToks(t)) });
    });
    /* дәрістер (ОН 3.6, 5.1, 5.4 және т.б.) */
    if (window.AssistantPlus) try { window.__AS = AS; window.AssistantPlus.kb(add); } catch (e) { }
    DF = {}; kb.forEach(d => d.bt.forEach(t => DF[t] = (DF[t] || 0) + 1));
    return kb;
  }
  const FAQ = [
    { q: 'Порталға қалай кіремін? логин пароль кіру аккаунт', a: 'Басты беттегі «Кіру» батырмасын басыңыз. Білім алушы: логин — аты-жөніңіз (тізімдегідей), құпиясөз — атыңыз. Оқытушы: өз логині мен құпиясөзі. Тіркелу жоқ — аккаунттар топ тізімі бойынша дайын.', u: 'kiru.html' },
    { q: 'Тапсырманы қалай орындап жүктеймін? жіберу файл жүктеу', a: '«Кабинет → Тапсырмалар» бетінде тобыңыздың тапсырмалары көрінеді. Файлды таңдап, «Жіберу» батырмасын басыңыз. Жіберілген жауап тапсырма карточкасында көрсетіледі.', u: 'tapsyrma.html' },
    { q: 'Тестті қалай тапсырамын? тест сұрақ саны пән таңдау', a: '«Кабинет → Тест генераторы» бетінде пәнді, сұрақ санын және уақытты таңдап, «Тестті бастау» батырмасын басыңыз. 70%-дан жоғары нәтижеге сертификат беріледі, қателермен жұмыс істеуге болады.', u: 'test.html' },
    { q: 'Электронды журнал қайда? бағам баға көру топтар', a: '«Топтар» бөлімінде топты таңдаңыз — сол топтың электронды журналы ашылады. Білім алушы тек өз бағаларын көреді, оқытушы барлық бағаны өңдей алады.', u: 'toptar.html' },
    { q: 'Ойындарды қалай ойнаймын? XP деңгей жетістік', a: '«Интерактив → Ойындар орталығы» бетінде пәнді таңдап, 7 ойынның бірін ашыңыз. Әр ойын үшін XP беріледі, деңгейіңіз өседі, жетістіктер ашылады.', u: 'oyyndar.html' },
    { q: 'Виртуалды зертхана деген не? жүйелік блок', a: 'Жүйелік блоктың суретіндегі нүктелерді басып, құрылғылармен (процессор, жедел жад, аналық плата, видеокарта т.б.) танысатын интерактив бөлім. «Тексеру» режимі де бар.', u: 'zertkhana.html' },
    { q: 'Топқа бөлу генераторы қайда? команда бөлу', a: 'Оқытушыға арналған «Интерактив → Топқа бөлу». Тізімді енгізіп (немесе портал тобынан жүктеп), топ санын таңдайсыз — генератор тең және кездейсоқ бөледі.', u: 'bolu.html' },
    { q: 'Тілді қалай ауыстырамын? қазақша орысша ағылшынша тіл', a: 'Жоғарғы мәзірдегі тіл батырмасын (ҚАЗ / РУС / ENG) басыңыз. Интерфейс сол тілге ауысады; оқу материалдарының мәтіні қазақша қалады.', u: 'index.html' },
    { q: 'Сабақ кестесі қайда? расписание', a: '«Кабинет → Сабақ кестесі» бетінде топ, күн және ауысым бойынша кестені көресіз.', u: 'keste.html' },
    { q: 'Құпиясөзімді ұмыттым ауыстыру', a: 'Құпиясөзді оқытушы береді. Білім алушы үшін құпиясөз — өз атыңыз (аты-жөнінің екінші сөзі). Кіре алмасаңыз, оқытушыға хабарласыңыз.', u: 'kiru.html' },
    { q: 'Теория бөлімінде не бар? модуль дәріс практикалық жұмыс', a: 'Теория бөлімінде пәндер модульдері бар. Әр тақырыпта 4 батырма: Дәріс, Практикалық жұмыс, Кері байланыс, Бағалау. Оқыған тақырыбыңызды белгілеп, прогресті бақылай аласыз.', u: 'teoria.html' },
    { q: 'Тақырыпты қалай бағалаймын? бағалау пікір', a: 'Тақырып астындағы «Бағалау» батырмасын басыңыз: жұлдыз, критерийлер, түсіну деңгейі және пікір қалдырасыз. Нәтижелер диаграммада көрінеді.', u: 'teoria.html' },
    { q: 'AI құралдарын қалай таңдаймын? тегін құрал каталог', a: '«AI құралдары» бетінде мақсатты (сурет, бейне, код, аударма…) таңдап, «Тек тегін» сүзгісін қосыңыз. Әр құралда баға түрі көрсетілген.', u: 'ai-tools.html' },
    { q: 'Портал авторы кім? құрастырушы', a: 'Портал авторы — Абылаев Жандарбек Наренович, Ақтөбе жоғары гуманитарлық колледжінің информатика және арнайы пәндер оқытушысы, педагог-модератор; 2025 жыл облыстық кәсіби шеберлік байқауының жеңімпазы.', u: 'avtor.html' },
    { q: 'Кері байланыс қалай жіберемін? ұсыныс пікір', a: 'Төменгі мәзірдегі немесе авторлар бетіндегі «Кері байланыс» сілтемесі арқылы ұсынысыңызды жібере аласыз.', u: 'avtor.html' },
    { q: 'Ассистент не істей алады? көмек мүмкіндіктер', a: 'Портал материалдары бойынша сұрақтарға жауап беремін: терминдер, тест сұрақтары, модуль тақырыптары, AI құралдарын ұсыну. Сонымен қатар санау жүйелерін, байт өлшемдерін, IP-желі параметрлерін және өрнектерді есептеймін.', u: 'assistent.html' }
  ];

  function search(q, opts) {
    opts = opts || {}; if (!KB) KB = buildKB();
    const qt = [...new Set(toks(expand(q)))]; if (!qt.length) return [];
    const N = KB.length, boost = { info: 1.4, lec: 1.3, faq: 1.25, term: 1.2, lab: 1.1, qa: 1.0, tool: 1.0, topic: .9 }, qn = norm(q), out = [];
    KB.forEach(d => {
      if (opts.kinds && !opts.kinds.includes(d.kind)) return;
      let sc = 0, hit = 0, th = 0;
      qt.forEach(t => { const idf = Math.log(1 + N / (DF[t] || 1)); if (d.tt.has(t)) { sc += idf * 3; hit++; th++; } else if (d.bt.has(t)) { sc += idf; hit++; } });
      if (!hit) return;
      const cov = hit / qt.length; if (!opts.loose && cov < (qt.length > 2 || th ? .5 : .99)) return;
      if (opts.loose && !th) return;
      const nt = norm(d.title);
      if (nt === qn || nt.startsWith(qn + ' ')) sc *= 1.6;
      else if (nt.length > 3 && (' ' + qn + ' ').includes(' ' + nt + ' ')) sc *= 1.5;
      if (d.titleOnly) { const own = qt.filter(t => d.titleOnly.has(t)).length; if (own) sc *= 1 + .35 * own / d.titleOnly.size; }
      out.push({ d, s: sc * (.4 + cov) * (boost[d.kind] || 1) * (th ? 1.15 : 1) });
    });
    out.sort((a, b) => b.s - a.s);
    /* анықтама сұрағында энциклопедия жазбасы терминнен/сұрақтан толық болғандықтан, жақын болса, алдыңғы орынға шығады */
    if (out.length > 1 && out[0].d.kind !== 'info' && !opts.kinds) { const i = out.findIndex(x => x.d.kind === 'info'); if (i > 0 && out[i].s >= out[0].s * .55) out.unshift(out.splice(i, 1)[0]); }
    return out.slice(0, opts.n || 6);
  }

  /* ---------- Есептеуіштер ---------- */
  const BASES = [[2, /екілік|двоичн|binary|\bbin\b/], [8, /сегіздік|восьмеричн|octal|\boct\b/], [10, /ондық|десятичн|decimal|\bdec\b/], [16, /он\s?алтылық|шестнадцатерич|hexadecimal|\bhex\b/]];
  const BN = { 2: 'екілік', 8: 'сегіздік', 10: 'ондық', 16: 'он алтылық' };
  function baseConv(q) {
    const n = norm(q).replace(/он алтылық|шестнадцатеричн\w*/g, 'hex');
    const found = []; BASES.forEach(([b, re]) => { const m = n.match(re); if (m) found.push([b, m.index]); }); found.sort((a, b) => a[1] - b[1]);
    const pre = q.match(/\b(0x[0-9a-f]+|0b[01]+|0o[0-7]+)\b/i);
    const numM = pre ? pre[0] : (q.match(/(?:^|[^\w])([0-9a-f]+)(?=\s|$|[^\w])/gi) || []).map(s => s.trim()).find(s => /^[0-9]+$/.test(s) || (/[0-9]/.test(s) && /^[0-9a-f]+$/i.test(s)));
    if (!numM || !found.length) return null;
    let src = 10, tgt; let digits = numM;
    if (/^0x/i.test(numM)) { src = 16; digits = numM.slice(2); } else if (/^0b/i.test(numM)) { src = 2; digits = numM.slice(2); } else if (/^0o/i.test(numM)) { src = 8; digits = numM.slice(2); }
    if (found.length >= 2) { src = found[0][0]; tgt = found[found.length - 1][0]; } else { tgt = found[0][0]; if (src === tgt && src !== 10) src = 10; }
    if (src === tgt) { return null; }
    const valid = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^[0-9]+$/, 16: /^[0-9a-f]+$/i }[src];
    if (!valid.test(digits)) return { html: T(`«${esc(digits)}» саны ${BN[src]} жүйеде дұрыс емес.`, `Число «${esc(digits)}» некорректно для системы с основанием ${src}.`, `“${esc(digits)}” is not valid in base ${src}.`) };
    const v = parseInt(digits, src); if (!Number.isFinite(v) || v > Number.MAX_SAFE_INTEGER) return { html: T('Сан тым үлкен.', 'Число слишком большое.', 'Number is too large.') };
    const res = v.toString(tgt).toUpperCase();
    const steps = (tgt === 2 || tgt === 8 || tgt === 16) && src === 10 && v < 65536 ? '\n' + T('Қадамдар (2-ге бөлу тәсілі):', 'Шаги (деление):', 'Steps (repeated division):') + '\n' + (() => { let x = v, r = []; while (x > 0 && r.length < 20) { r.push(`${x} ÷ ${tgt} = ${Math.floor(x / tgt)} (${T('қалдық', 'остаток', 'rem')} ${(x % tgt).toString(16).toUpperCase()})`); x = Math.floor(x / tgt); } return r.map(s => '• ' + s).join('\n'); })() : '';
    return { html: `**${digits}** (${BN[src]}, ${src}) = **${res}** (${BN[tgt]}, ${tgt})\n${T('Ондық мәні', 'Десятичное значение', 'Decimal value')}: ${v}${steps}`, chips: [{ t: T('Ойын: Жылдамдық', 'Игры', 'Games'), u: 'oyyndar.html?pack=komp' }] };
  }
  const U = { 'бит': .125, 'bit': .125, 'байт': 1, 'byte': 1, 'b': 1, 'кбайт': 1024, 'кб': 1024, 'kb': 1024, 'килобайт': 1024, 'мбайт': 1048576, 'мб': 1048576, 'mb': 1048576, 'мегабайт': 1048576, 'гбайт': 1073741824, 'гб': 1073741824, 'gb': 1073741824, 'гигабайт': 1073741824, 'тбайт': 1099511627776, 'тб': 1099511627776, 'tb': 1099511627776, 'терабайт': 1099511627776 };
  const UN = [['бит', .125], ['байт', 1], ['КБ', 1024], ['МБ', 1048576], ['ГБ', 1073741824], ['ТБ', 1099511627776]];
  function units(q) {
    const m = norm(q).match(/(\d+(?:[.,]\d+)?)\s*(бит|bit|байт|byte|килобайт|кбайт|кб|kb|мегабайт|мбайт|мб|mb|гигабайт|гбайт|гб|gb|терабайт|тбайт|тб|tb)(?![а-яәғқңөұүһіa-z])/); if (!m) return null;
    if (!/неше|сколько|в\s|to|in|convert|ауда|перевед|=|гб|мб|кб|тб|байт/.test(norm(q))) return null;
    const val = parseFloat(m[1].replace(',', '.')), bytes = val * U[m[2]], fmt = x => Number.isInteger(x) ? x.toLocaleString('ru-RU') : (x < .001 && x > 0 ? x.toExponential(3) : (+x.toPrecision(7)).toLocaleString('ru-RU'));
    const rest = norm(q).slice(m.index + m[0].length), second = rest.match(/(бит|bit|байт|byte|килобайт|кбайт|кб|kb|мегабайт|мбайт|мб|mb|гигабайт|гбайт|гб|gb|терабайт|тбайт|тб|tb)(?![а-яәғқңөұүһіa-z])/);
    const head = second ? `**${m[1]} ${m[2].toUpperCase()} = ${fmt(bytes / U[second[1]])} ${second[1].toUpperCase()}**\n` : '';
    return { html: head + `${second ? '' : `**${m[1]} ${m[2].toUpperCase()}** `}${T('барлық бірлікпен (1 КБ = 1024 байт):', 'во всех единицах (1 КБ = 1024 байта):', 'in all units (1 KB = 1024 bytes):')}\n` + UN.map(([n, f]) => `• ${fmt(bytes / f)} ${n}`).join('\n') };
  }
  function subnet(q) {
    const m = q.match(/(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*(?:\/\s*(\d{1,2})|(?:маска|mask|маскасы)?\s*(255\.\d{1,3}\.\d{1,3}\.\d{1,3}))?/i); if (!m) return null;
    const o = m.slice(1, 5).map(Number); if (o.some(x => x > 255)) return { html: T('IP-адрес дұрыс емес (әр сан 0–255).', 'Некорректный IP-адрес.', 'Invalid IP address.') };
    let pre = m[5] !== undefined ? +m[5] : null; if (pre === null && m[6]) { const bits = m[6].split('.').map(Number).map(x => x.toString(2).padStart(8, '0')).join(''); if (/^1*0*$/.test(bits)) pre = bits.indexOf('0') < 0 ? 32 : bits.indexOf('0'); }
    if (pre === null) return /желі|сеть|network|ip|subnet|маска/i.test(q) ? { html: T('Желі параметрлерін есептеу үшін маска керек, мысалы: 192.168.1.10/24', 'Для расчёта нужна маска, например 192.168.1.10/24', 'A mask is needed, e.g. 192.168.1.10/24') } : null;
    if (pre < 0 || pre > 32) return { html: T('Префикс 0–32 аралығында болуы керек.', 'Префикс должен быть 0–32.', 'Prefix must be 0–32.') };
    const ip = ((o[0] << 24) | (o[1] << 16) | (o[2] << 8) | o[3]) >>> 0, mask = pre === 0 ? 0 : (0xFFFFFFFF << (32 - pre)) >>> 0, net = (ip & mask) >>> 0, bc = (net | ~mask) >>> 0;
    const s = x => [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255].join('.'), hosts = pre >= 31 ? (pre === 32 ? 1 : 2) : Math.pow(2, 32 - pre) - 2;
    const first = pre >= 31 ? net : net + 1, last = pre >= 31 ? bc : bc - 1;
    return { html: `**${s(ip)}/${pre}**\n• ${T('Желі адресі', 'Адрес сети', 'Network')}: ${s(net)}\n• ${T('Маска', 'Маска', 'Mask')}: ${s(mask)}\n• Broadcast: ${s(bc)}\n• ${T('Хост диапазоны', 'Диапазон хостов', 'Host range')}: ${s(first >>> 0)} – ${s(last >>> 0)}\n• ${T('Хост саны', 'Количество хостов', 'Hosts')}: ${hosts}` };
  }
  function calc(q) {
    let e = q.toLowerCase().replace(/^(есепте|санау|calc(?:ulate)?|сколько будет|посчитай|=|нәтижесі|қанша)\s*/i, '').replace(/[?=]+$/, '').replace(/,/g, '.').replace(/×|х/g, '*').replace(/÷/g, '/').replace(/\^/g, '**').replace(/\s+/g, '');
    if (!/^[0-9+\-*/().%a-z]+$/.test(e) || !/[0-9]/.test(e) || !/[+\-*/%]|sqrt/.test(e) || /^\d+(\.\d+)?$/.test(e)) return null;
    if (/[a-z]/.test(e.replace(/sqrt|sin|cos|tan|log|abs|pi/g, ''))) return null;
    try {
      const r = Function('"use strict";const sqrt=Math.sqrt,sin=Math.sin,cos=Math.cos,tan=Math.tan,log=Math.log10,abs=Math.abs,pi=Math.PI;return (' + e + ')')();
      if (typeof r !== 'number' || !Number.isFinite(r)) return { html: T('Нәтиже анықталмады (мысалы, нөлге бөлу).', 'Результат не определён.', 'Result is undefined.') };
      return { html: `${esc(q.replace(/[?=]+$/, '').trim())} = **${+r.toPrecision(12)}**` };
    } catch (er) { return null; }
  }

  /* ---------- Информатика есептері: ақпарат көлемі, жылдамдық, логика, сандар ---------- */
  const nf = s => parseFloat(String(s).replace(',', '.'));
  const clean = x => +x.toPrecision(12);
  const r2 = x => +x.toFixed(2);
  const bytesTxt = b => { for (const [n, v] of [['ТБ', 1099511627776], ['ГБ', 1073741824], ['МБ', 1048576], ['КБ', 1024]]) if (b >= v) return `${r2(b / v)} ${n}`; return `${clean(b)} ${T('байт', 'байт', 'bytes')}`; };
  const volTxt = bits => `**${clean(bits)} ${T('бит', 'бит', 'bits')}** = ${clean(bits / 8)} ${T('байт', 'байт', 'bytes')} = ${bytesTxt(bits / 8)}`;
  const timeTxt = s => s < 60 ? `${r2(s)} ${T('с', 'с', 's')}` : s < 3600 ? `${r2(s / 60)} ${T('мин', 'мин', 'min')} (${r2(s)} ${T('с', 'с', 's')})` : `${r2(s / 3600)} ${T('сағ', 'ч', 'h')} (${r2(s)} ${T('с', 'с', 's')})`;
  const SIZE_RE = '(тбайт|гбайт|мбайт|кбайт|терабайт|гигабайт|мегабайт|килобайт|тб|гб|мб|кб|tb|gb|mb|kb)(?!ит|it)';
  const SIZE_MUL = { т: 1099511627776, г: 1073741824, м: 1048576, к: 1024, t: 1099511627776, g: 1073741824, m: 1048576, k: 1024 };
  function infoTask(q) {
    const n = norm(q); if (!/\d/.test(n)) return null;
    /* 1) файл жүктеу уақыты: көлем және Мбит/с */
    const sp = q.match(/(\d+(?:[.,]\d+)?)\s*([кмгkmg])?\s*(?:бит|bit)\s*(?:\/|в\s|в\s*)?\s*(?:с|сек|s|sec)(?![а-яa-z])/i);
    if (sp) {
      const rest = q.replace(sp[0], ' '), sz = rest.toLowerCase().match(new RegExp('(\\d+(?:[.,]\\d+)?)\\s*' + SIZE_RE));
      if (sz) {
        const bytes = nf(sz[1]) * SIZE_MUL[sz[2][0]], bps = nf(sp[1]) * ({ к: 1e3, k: 1e3, м: 1e6, m: 1e6, г: 1e9, g: 1e9 }[(sp[2] || '').toLowerCase()] || 1), t = bytes * 8 / bps;
        return { html: `${T('Жүктеу уақыты', 'Время передачи', 'Transfer time')}: t = ${T('көлем (бит)', 'объём (бит)', 'size (bits)')} / ${T('жылдамдық (бит/с)', 'скорость (бит/с)', 'speed (bit/s)')}\n${clean(bytes)} ${T('байт', 'байт', 'bytes')} · 8 = ${clean(bytes * 8)} ${T('бит', 'бит', 'bits')}; ${T('жылдамдық', 'скорость', 'speed')} = ${clean(bps)} ${T('бит/с', 'бит/с', 'bit/s')}\n**t = ${timeTxt(t)}**`, chips: [{ t: T('Желі жылдамдығы', 'Скорость сети', 'Network speed'), q: 'желі жылдамдығы Мбит/с және МБ/с' }] };
      }
    }
    /* 2) дыбыс көлемі */
    const hz = q.match(/(\d+(?:[.,]\d+)?)\s*(к?гц|khz|hz)/i), bd = q.match(/(\d+)\s*(?:бит|bit)(?!\s*\/)/i);
    if (hz && bd && /дыбыс|звук|sound|аудио|audio|стерео|моно|stereo|mono|дискрет|жазба|запис/.test(n)) {
      const f = nf(hz[1]) * (/^[кk]/i.test(hz[2]) ? 1000 : 1), depth = +bd[1], ch = /стерео|stereo/.test(n) ? 2 : /моно|mono/.test(n) ? 1 : (+((n.match(/(\d+)\s*(?:арна|канал|channel)/) || [])[1]) || 1);
      const rest = q.replace(hz[0], ' ').replace(bd[0], ' '), tm = rest.match(/(\d+(?:[.,]\d+)?)\s*(сағат|час\w*|hour\w*|минут\w*|мин|min\w*|секунд\w*|сек|sec\w*|с)(?![а-яa-z])/i);
      if (tm) {
        const u = tm[2].toLowerCase(), sec = nf(tm[1]) * (/^(сағат|час|hour)/.test(u) ? 3600 : /^(мин|min)/.test(u) ? 60 : 1), bits = f * depth * ch * sec;
        return { html: `${T('Дыбыс көлемі', 'Объём звука', 'Sound size')}: V = ${T('жиілік', 'частота', 'rate')} · ${T('разрядтылық', 'разрядность', 'depth')} · ${T('арна', 'каналы', 'channels')} · t\n${clean(f)} · ${depth} · ${ch} · ${clean(sec)} = ${volTxt(bits)}${ch === 1 && !/моно|mono|1\s*(арна|канал)/.test(n) ? '\n' + T('(арна саны көрсетілмегендіктен моно деп алынды)', '(каналы не указаны — принято моно)', '(channels not given — mono assumed)') : ''}`, chips: [{ t: T('Дыбысты кодтау', 'Кодирование звука', 'Sound coding'), q: 'дыбысты кодтау' }] };
      }
    }
    /* 3) растрлық сурет көлемі */
    const dim = q.match(/(\d+)\s*[x×х*]\s*(\d+)/i);
    if (dim && /сурет|изображен|image|picture|пиксел|pixel|растр|кадр|фото|экран|монитор/.test(n)) {
      const w = +dim[1], h = +dim[2], rest = q.replace(dim[0], ' '), b = rest.match(/(\d+)\s*(?:бит|bit)/i), cl = rest.match(/(\d+)\s*(?:түс|цвет|color)/i);
      let i = b ? +b[1] : cl ? Math.ceil(Math.log2(+cl[1])) : null;
      if (i) return { html: `${T('Сурет көлемі', 'Объём изображения', 'Image size')}: V = ${T('ені', 'ширина', 'width')} · ${T('биіктігі', 'высота', 'height')} · ${T('түс тереңдігі', 'глубина цвета', 'color depth')}\n${w} · ${h} · ${i}${cl && !b ? ` (${cl[1]} ${T('түс', 'цветов', 'colors')} → 2^${i})` : ''} = ${volTxt(w * h * i)}`, chips: [{ t: T('Графикалық ақпаратты кодтау', 'Кодирование графики', 'Image coding'), q: 'графикалық ақпаратты кодтау' }] };
    }
    /* 4) мәтін көлемі / алфавит қуаты / Хартли */
    if (/алфавит|символ|таңба|знак|хабарлам|сообщен|нұсқа|вариант|ақпарат мөлшері|количество информации|information|хартли/.test(n)) {
      const alph = q.match(/(\d+)\s*[- ]?(?:символдық|символьн\w*|символдан\s+тұратын|таңбалық)\s*алфавит/i) || q.match(/алфавит\w*\s*(?:қуаты|қуат|мощность\w*|power|size)?\s*(?:[:=—-]|тең|равна|равен)?\s*(\d+)/i);
      const direct = q.match(/(\d+)\s*(?:бит|bit)\s*(?:\/\s*символ|символға|на символ|per char)/i);
      const rest = alph ? q.replace(alph[0], ' ') : q, kM = rest.match(/(\d+)\s*(?:символ\w*|таңба\w*|знак\w*|char\w*)/i);
      if ((alph || direct) && kM) {
        const N = alph ? +alph[1] : null, i = direct ? +direct[1] : Math.ceil(Math.log2(N)), K = +kM[1];
        return { html: `${N ? `N = 2^i → i = ⌈log₂${N}⌉ = **${i} ${T('бит', 'бит', 'bits')}** (${T('бір символға', 'на один символ', 'per symbol')})\n` : ''}I = K · i = ${K} · ${i} = ${volTxt(K * i)}`, chips: [{ t: T('Хартли формуласы', 'Формула Хартли', 'Hartley formula'), q: 'ақпарат мөлшерін есептеу формулалары' }] };
      }
      const v = q.match(/(\d+)\s*(?:түрлі|мүмкін|нұсқа|вариант|хабарлама|сообщен|событи|вариантов|equally|possible)/i);
      if (v && +v[1] > 1) { const N = +v[1], i = Math.log2(N); return { html: `N = 2^i → i = log₂${N} = **${Number.isInteger(i) ? i : clean(i)} ${T('бит', 'бит', 'bits')}**${Number.isInteger(i) ? '' : ` (≈ ${Math.ceil(i)} ${T('бит бүтін санға дейін', 'бит с округлением вверх', 'bits rounded up')})`}`, chips: [{ t: T('Хартли формуласы', 'Формула Хартли', 'Hartley formula'), q: 'ақпарат мөлшерін есептеу формулалары' }] }; }
    }
    return null;
  }

  /* Екілік арифметика: «1011 + 110 екілік» */
  function binArith(q) {
    if (!/екілік|двоичн|binary|\bbin\b/i.test(q)) return null;
    const m = q.match(/\b([01]+)\s*([+\-*×x÷/])\s*([01]+)\b/i); if (!m) return null;
    const a = parseInt(m[1], 2), b = parseInt(m[3], 2), op = m[2] === 'x' || m[2] === '×' ? '*' : m[2] === '÷' ? '/' : m[2];
    const r = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : (b ? a / b : NaN);
    if (!Number.isFinite(r)) return { html: T('Нәтиже анықталмады.', 'Результат не определён.', 'Result is undefined.') };
    const bin = Number.isInteger(r) ? (r < 0 ? '-' : '') + Math.abs(r).toString(2) : null;
    return { html: `${m[1]}₂ ${m[2]} ${m[3]}₂ = ${bin ? `**${bin}₂**` : `**${clean(r)}**`}\n${T('Тексеру ондық жүйеде', 'Проверка в десятичной', 'Check in decimal')}: ${a} ${op} ${b} = ${clean(r)}`, chips: [{ t: T('Екілік арифметика', 'Двоичная арифметика', 'Binary arithmetic'), q: 'екілік арифметика' }] };
  }

  /* Логикалық өрнек → шындық кестесі */
  function truthTable(q) {
    const nq = norm(q), kw = /шындық кестес|таблица истинност|truth table|логикалық өрнек|логическ\w* выражен|ақиқат кестес/.test(nq);
    const WORD = { and: '&', және: '&', и: '&', or: '|', немесе: '|', или: '|', xor: '^', not: '!', емес: '!', нет: '!', 'не': '!' };
    const raw = q.match(/<->|<=>|->|=>|&&|\|\||==|[()¬!&|^⊕∧∨→≡~=]|[A-Za-zА-Яа-яәғқңөұүһіӘҒҚҢӨҰҮҺІ]+|[01]/g) || [];
    const kinds = raw.map(t => {
      const l = t.toLowerCase();
      if (/^[()]$/.test(t) || /^(<->|<=>|->|=>|&&|\|\||==|[¬!&|^⊕∧∨→≡~=])$/.test(t)) return 'o';
      if (/^[01]$/.test(t)) return 'c';
      if (/^[A-D]$/.test(t) || (kw && /^[a-d]$/.test(l))) return 'v';
      if (WORD[l] && (l !== 'не' || kw)) return 'o';
      return 'x';
    });
    let best = [0, 0], i = 0;
    while (i < raw.length) { if (kinds[i] === 'x') { i++; continue; } let j = i; while (j < raw.length && kinds[j] !== 'x') j++; if (j - i > best[1] - best[0]) best = [i, j]; i = j; }
    const toks = raw.slice(best[0], best[1]), tk = kinds.slice(best[0], best[1]);
    if (!tk.includes('v') || !tk.includes('o') || toks.length < 2) return null;
    if (!kw && toks.length / raw.length < .75) return null;
    const norms = toks.map(t => { const l = t.toLowerCase(), m = { '&&': '&', '∧': '&', '∨': '|', '||': '|', '¬': '!', '~': '!', '⊕': '^', '→': '>', '->': '>', '=>': '>', '≡': '=', '==': '=', '<->': '=', '<=>': '=' }; return WORD[l] || m[t] || t.toUpperCase(); });
    let p = 0; const vars = [...new Set(norms.filter(t => /^[A-D]$/.test(t)))].sort();
    if (!vars.length || vars.length > 4) return null;
    const parse = {
      eq() { let l = this.imp(); while (norms[p] === '=') { p++; const r = this.imp(); const a = l; l = e => a(e) === r(e); } return l; },
      imp() { const l = this.or(); if (norms[p] === '>') { p++; const r = this.imp(); return e => !l(e) || r(e); } return l; },
      or() { let l = this.and(); while (norms[p] === '|' || norms[p] === '^') { const op = norms[p++], r = this.and(), a = l; l = op === '|' ? e => a(e) || r(e) : e => a(e) !== r(e); } return l; },
      and() { let l = this.not(); while (norms[p] === '&') { p++; const r = this.not(), a = l; l = e => a(e) && r(e); } return l; },
      not() { if (norms[p] === '!') { p++; const x = this.not(); return e => !x(e); } return this.atom(); },
      atom() { const t = norms[p++]; if (t === '(') { const x = this.eq(); if (norms[p++] !== ')') throw 0; return x; } if (/^[A-D]$/.test(t)) return e => e[t]; if (t === '0') return () => false; if (t === '1') return () => true; throw 0; }
    };
    let f; try { f = parse.eq(); if (p !== norms.length) return null; } catch (e) { return null; }
    const rows = [], vals = [];
    for (let m = 0; m < (1 << vars.length); m++) { const env = {}; vars.forEach((v, k) => env[v] = !!(m >> (vars.length - 1 - k) & 1)); const r = f(env); vals.push(r); rows.push(vars.map(v => +env[v]).join(' ') + ' | ' + +r); }
    const kind = vals.every(Boolean) ? T('Өрнек әрдайым ақиқат (тавтология).', 'Выражение всегда истинно (тавтология).', 'Always true (tautology).') : vals.every(v => !v) ? T('Өрнек әрдайым жалған (қайшылық).', 'Выражение всегда ложно (противоречие).', 'Always false (contradiction).') : T(`Ақиқат жолдар саны: ${vals.filter(Boolean).length} / ${vals.length}.`, `Истинных строк: ${vals.filter(Boolean).length} / ${vals.length}.`, `True rows: ${vals.filter(Boolean).length} / ${vals.length}.`);
    return { html: `**F = ${esc(toks.join(' '))}**\n\`\`\`\n${vars.join(' ')} | F\n${'-'.repeat(vars.length * 2 - 1)}-+--\n${rows.join('\n')}\n\`\`\`\n${kind}`, chips: [{ t: T('Логикалық амалдар', 'Логические операции', 'Logic operations'), q: 'логикалық амалдар' }] };
  }

  /* Сандар теориясы: ЕҮОБ, ЕКЕ, жай сан, факториал, Фибоначчи */
  function mathSmall(q) {
    const n = ' ' + norm(q) + ' ', nums = (q.match(/\d+/g) || []).map(s => BigInt(s)), N0 = nums.length ? Number(nums[0]) : NaN, has = re => re.test(n);
    const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
    if (nums.length >= 2 && has(/ нод | еүоб | gcd |ең үлкен ортақ бөлгіш|наибольш\w* общ\w* делител/)) { const g = nums.slice(1).reduce(gcd, nums[0]); return { html: `${T('ЕҮОБ', 'НОД', 'GCD')}(${nums.join(', ')}) = **${g}**\n${T('Евклид алгоритмі: үлкен санды кішісіне бөліп, қалдықпен алмастырады.', 'Алгоритм Евклида: делим большее на меньшее и заменяем остатком.', 'Euclid: replace the pair by (smaller, remainder) until the remainder is 0.')}`, chips: [{ t: T('Евклид алгоритмі', 'Алгоритм Евклида', 'Euclid algorithm'), q: 'Евклид алгоритмі' }] }; }
    if (nums.length >= 2 && has(/ нок | lcm |ең кіші ортақ еселік|наименьш\w* общ\w* кратн/)) { const l = nums.slice(1).reduce((a, b) => a / gcd(a, b) * b, nums[0]); return { html: `${T('ЕКЕ', 'НОК', 'LCM')}(${nums.join(', ')}) = **${l}**\n${T('Формула: ЕКЕ(a, b) = a·b / ЕҮОБ(a, b).', 'Формула: НОК(a, b) = a·b / НОД(a, b).', 'Formula: LCM(a, b) = a·b / GCD(a, b).')}` }; }
    if (nums.length === 1 && N0 <= 1e12 && has(/ жай сан| простое число| простое | prime|көбейткішке жікте|разложи|множители|factor/)) {
      let m = N0, f = [], d = 2; while (d * d <= m) { while (m % d === 0) { f.push(d); m /= d; } d++; } if (m > 1) f.push(m);
      const prime = N0 > 1 && f.length === 1;
      return { html: `**${N0}** — ${N0 < 2 ? T('жай да, құрама да емес', 'не простое и не составное', 'neither prime nor composite') : prime ? T('жай сан ✅', 'простое число ✅', 'a prime number ✅') : T('құрама сан', 'составное число', 'a composite number')}${!prime && N0 > 1 ? `\n${T('Жай көбейткіштер', 'Простые множители', 'Prime factors')}: ${N0} = ${f.join(' · ')}` : ''}`, chips: [{ t: T('Жай санды тексеру алгоритмі', 'Проверка простоты', 'Primality test'), q: 'жай санды тексеру' }] };
    }
    if (nums.length === 1 && N0 <= 170 && has(/ факториал| factorial/)) { let r = 1n; for (let k = 2n; k <= nums[0]; k++) r *= k; return { html: `${N0}! = **${r}**` }; }
    if (nums.length === 1 && N0 <= 300 && has(/ фибоначчи| fibonacci/)) { let a = 1n, b = 1n; for (let k = 2; k < N0; k++) [a, b] = [b, a + b]; return { html: `F(${N0}) = **${N0 < 2 ? 1 : b}** ${T('(1, 1, 2, 3, 5, 8, …)', '(1, 1, 2, 3, 5, 8, …)', '(1, 1, 2, 3, 5, 8, …)')}`, chips: [{ t: 'Python: Фибоначчи', q: 'python фибоначчи' }] }; }
    return null;
  }

  /* ---------- Мақсат бойынша құрал ұсыну ---------- */
  const PURPOSE = [['image', /сурет|картин|иллюстрац|image|picture|draw/], ['photo', /фото|фон жою|удалить фон|upscale|retouch/], ['video', /бейне|видео|video|анимац|animation/], ['vedit', /монтаж|montage|video edit/], ['audio', /музыка|ән\b|дауыс|песн|музык|music|voice|audio|транскрип/], ['slides', /презентац|слайд|slides|presentation/], ['design', /дизайн|логотип|постер|design|logo|ui\b/], ['edu', /оқу|сабақ|мұғалім|тест жас|урок|учител|teach|learn|lesson/], ['code', /код|бағдарлама|программир|code|coding|ide\b/], ['ml', /машиналық|нейрон|дерек талдау|machine learning|dataset/], ['research', /зерттеу|мақала|ғылыми|исследов|research|paper|іздеу жүйесі/], ['write', /аудар|грамматик|мәтін жаз|перевод|translate|grammar|эссе|essay/], ['web', /сайт|веб|website|web app|қосымша жаса/], ['3d', /3d|ойын жаса|game dev|модель/], ['work', /жиналыс|өнімділік|автоматтандыр|meeting|automation|productiv/], ['chat', /чат|chat|көмекші|ассистент|assistant/]];
  function toolRec(q) {
    const n = norm(q); if (!/құрал|tool|инструмент|сервис|ұсын|посоветуй|recommend|suggest|қайсысы|какой|which|нейросет|ai/.test(n) && !PURPOSE.some(([, re]) => re.test(n))) return null;
    if (!/құрал|tool|инструмент|сервис|ұсын|посоветуй|recommend|suggest|ai\b|нейросет|тегін|бесплатн|free/.test(n)) return null;
    const cat = (PURPOSE.find(([, re]) => re.test(n)) || [])[0], free = /тегін|бесплатн|free/.test(n);
    let list = (window.AI_TOOLS || []).filter(t => (!cat || t.c === cat) && (!free || t.p !== 'paid'));
    if (!cat && !free) return null;
    const rank = { free: 0, open: 1, freemium: 2, paid: 3 }; list = list.sort((a, b) => rank[a.p] - rank[b.p]).slice(0, 5);
    if (!list.length) return null;
    const PL = { free: T('тегін', 'бесплатно', 'free'), open: T('ашық код', 'open source', 'open source'), freemium: 'freemium', paid: T('ақылы', 'платно', 'paid') };
    const c = (window.AI_CATEGORIES || []).find(x => x.id === cat);
    return { html: `${T('Сұранысыңызға сай құралдар', 'Подходящие инструменты', 'Suggested tools')}${c ? ` — **${esc(c.name)}**` : ''}${free ? ` (${T('тек тегін', 'только бесплатные', 'free only')})` : ''}:\n` + list.map(t => `• **${esc(t.n)}** [${PL[t.p]}] — ${esc(t.d)}`).join('\n'), chips: [...list.slice(0, 3).map(t => ({ t: t.n, u: t.u, ext: 1 })), { t: T('Барлық құралдар', 'Все инструменты', 'All tools'), u: 'ai-tools.html' + (cat ? '' : '') }] };
  }

  /* ---------- Жеке прогресс ---------- */
  function myStats(q) {
    if (!/менің|мой|мои|my\b|мне/.test(norm(q)) || !/прогрес|xp|нәтиже|результат|деңгей|level|уровень|баға|оценк|grade/.test(norm(q))) return null;
    const me = Auth.user(); if (!me) return { html: T('Жеке нәтижелеріңізді көру үшін алдымен порталға кіріңіз.', 'Войдите в портал, чтобы увидеть результаты.', 'Please sign in to see your results.'), chips: [{ t: T('Кіру', 'Войти', 'Sign in'), u: 'kiru.html' }] };
    const g = store.get('portal_game_v1', {}), xp = g.xp || 0; let lvl = 1, need = 100, left = xp; while (left >= need) { left -= need; lvl++; need = Math.round(need * 1.35); }
    const tests = store.get('portal_grades_v1', []).filter(x => x.user === me.fullname), avg = tests.length ? Math.round(tests.reduce((a, x) => a + x.pct, 0) / tests.length) : null;
    const tg = store.get('portal_tgrades_v1', []).filter(x => x.sid === me.id && !x.del), tavg = tg.length ? Math.round(tg.reduce((a, x) => a + x.score, 0) / tg.length) : null;
    const pr = store.get('portal_progress_v1', {}); const mods = (window.PORTAL_MODULES || []).map(m => { const d = Object.keys(pr[m.id] || {}).length, t = window.getModule(m.id).sections.reduce((n, s) => n + s.topics.length, 0); return `• ${esc(m.short)}: ${d}/${t}`; });
    return { html: `**${esc(me.fullname)}**\n• XP: ${xp} · ${T('деңгей', 'уровень', 'level')} ${lvl}\n• ${T('Тест', 'Тесты', 'Tests')}: ${tests.length}${avg !== null ? ` (${T('орташа', 'среднее', 'avg')} ${avg}%)` : ''}\n• ${T('Оқытушы бағалары', 'Оценки преподавателя', 'Teacher grades')}: ${tg.length}${tavg !== null ? ` (${T('орташа', 'среднее', 'avg')} ${tavg})` : ''}\n${T('Оқыған тақырыптар', 'Изучено тем', 'Topics read')}:\n${mods.join('\n')}`, chips: [{ t: T('Профиль', 'Профиль', 'Profile'), u: 'profil.html' }] };
  }

  /* ---------- Навигация / генераторларға бағыттау ---------- */
  const NAVQ = [[/топқа бөл|команда|split into teams|разбить на группы|разделить на команды/, T('Топқа бөлу генераторы', 'Генератор команд', 'Team splitter'), 'bolu.html'], [/тест жас|тест тап|тест|quiz|test\b/, T('Тест генераторы', 'Генератор тестов', 'Test generator'), 'test.html'], [/ойын|игр|game/, T('Ойындар орталығы', 'Центр игр', 'Games'), 'oyyndar.html'], [/зертхана|лаборатор|lab\b/, T('Виртуалды зертхана', 'Виртуальная лаборатория', 'Virtual lab'), 'zertkhana.html'], [/тапсырма|задани|assignment|task/, T('Тапсырмалар', 'Задания', 'Tasks'), 'tapsyrma.html'], [/журнал|баға|gradebook|оценк/, T('Топтар және журнал', 'Группы и журнал', 'Groups & journal'), 'toptar.html'], [/кесте|расписан|schedule|timetable/, T('Сабақ кестесі', 'Расписание', 'Timetable'), 'keste.html'], [/автор|құрастырушы|author/, T('Портал авторы', 'Автор портала', 'Author'), 'avtor.html']];
  function navigate(q) {
    const n = norm(q); if (!/қайда|где|where|ашу|открой|open|көрсет|покажи|show|бер\b|жасап|создай|make|generate|жасау/.test(n)) return null;
    const hit = NAVQ.find(([re]) => re.test(n)); if (!hit) return null;
    if (window.PortalAccess && !PortalAccess.can(hit[2])) return { html: T('Бұл бөлім сіздің рөліңізге қолжетімсіз. Қолжетімді бөлімдер: теория, ойындар, виртуалды зертхана, бағалау, тапсырмалар, тест, AI құралдары.', 'Этот раздел вам недоступен.', 'This section is not available for your role.') };
    return { html: T(`Сізге «${hit[1]}» бөлімі керек сияқты.`, `Вам, вероятно, нужен раздел «${hit[1]}».`, `You probably need “${hit[1]}”.`), chips: [{ t: hit[1], u: hit[2] }] };
  }

  /* «A мен B айырмашылығы» — екі ұғымды қатар көрсету */
  function compare(q) {
    if (!/айырма|салыстыр|разниц|отличи|сравни|difference|compare|\bvs\b|versus/.test(norm(q))) return null;
    const parts = q.replace(/айырмашылығы?|салыстыр\w*|разница|отличия?|между|сравни\w*|difference|compare|between|\?/gi, ' ').split(/\s+(?:мен|бен|пен|және|и|and|vs|versus|против)\s+|\s*[\/,]\s*/i).map(s => s.trim()).filter(Boolean);
    if (parts.length < 2) return null; const docs = [];
    parts.slice(0, 3).forEach(p => { const h = search(p, { kinds: ['term', 'lab', 'tool'], n: 1 })[0]; if (h && !docs.some(d => d.title === h.d.title)) docs.push(h.d); });
    if (docs.length < 2) return null;
    const nm = d => d.title.replace(/\s*[—(].*$/, '');
    return { html: T('Салыстыру:', 'Сравнение:', 'Comparison:') + '\n' + docs.map(d => `• **${esc(nm(d))}** — ${esc(d.kind === 'lab' ? d.meta.c.d : d.body)}`).join('\n'), chips: docs.slice(0, 3).map(d => ({ t: nm(d), u: d.link, ext: d.kind === 'tool' ? 1 : 0, kind: d.kind })) };
  }

  /* ---------- Негізгі жауап құрастыру ---------- */
  const AS = { T, esc, norm, store, Auth, search: (q, o) => search(q, o) };
  const INTENTS = [
    q => window.AssistantPlus ? window.AssistantPlus.handle(q) : null,
    q => /^(сәлем|салем|привет|здравствуй|hello|hi|hey|ассалаума)/i.test(q.trim()) ? { html: T('Сәлем! 👋 Мен портал ассистентімін. Терминдерді түсіндіремін, тест сұрақтарына жауап беремін, құрал ұсынамын, санау жүйелерін, байт пен IP-желіні есептеймін. Сұрағыңызды жазыңыз.', 'Привет! 👋 Я ассистент портала: объясняю термины, отвечаю на вопросы, советую инструменты, считаю системы счисления, байты и IP-сети. Задайте вопрос.', 'Hi! 👋 I am the portal assistant: I explain terms, answer questions, suggest tools and calculate number bases, bytes and IP networks. Ask me anything.') } : null,
    q => /^(рахмет|спасибо|thanks|thank you|саған рахмет)/i.test(q.trim()) ? { html: T('Оқасы жоқ! Тағы сұрақ болса, жазыңыз 😊', 'Пожалуйста! Если есть ещё вопросы — пишите 😊', 'You are welcome! Ask me more 😊') } : null,
    q => /кімсің|кто ты|who are you|не істей аласың|что ты умеешь|what can you do|көмек$|help$/i.test(q.trim()) ? { html: T('Мен — информатика бойынша ассистентпін. Аппараттық құрал, ОЖ, желілер, қауіпсіздік, кодтау, логика, алгоритмдер, Python/C++/Scratch, веб, дерекқор, офис, графика, ЖИ тақырыптары бойынша жауап беремін және портал материалдарын қолданамын. Не істей аламын:\n• Тақырыптарды түсіндіру, код мысалдарын көрсету\n• Тест сұрақтарына жауап\n• Шындық кестесін құру («A and not B»)\n• Ақпарат көлемі (сурет, дыбыс, мәтін), жүктеу уақыты\n• ЕҮОБ, жай сан, факториал\n• Мақсат бойынша AI құралын ұсыну («тегін сурет жасау құралы»)\n• Санау жүйесін аудару («101101 екілікті ондыққа»)\n• Байт есептеу («2 ГБ неше МБ»)\n• IP-желі («192.168.1.10/24»)\n• Өрнек есептеу («(15+5)*3»)\n• Жеке прогресіңізді көрсету («менің прогресім»)', 'Я ассистент на основе материалов портала. Умею: объяснять термины, отвечать на вопросы, советовать ИИ-инструменты, переводить системы счисления, считать байты, IP-сети и выражения, показывать ваш прогресс.', 'I am an assistant based on the portal materials. I explain terms, answer questions, recommend AI tools, convert number bases, bytes, IP networks and expressions, and show your progress.') } : null,
    q => followUp(q), q => compare(q), q => myStats(q), q => truthTable(q), q => binArith(q), q => infoTask(q), q => mathSmall(q), q => baseConv(q), q => units(q), q => subnet(q), q => calc(q), q => toolRec(q), q => navigate(q)
  ];
  /* «мысал», «толығырақ» сияқты қысқа сұрақтар — соңғы тақырыпқа жалғасады */
  let lastInfo = null;
  function followUp(q) {
    if (!lastInfo || !/^(мысал|код|пример|example|толығырақ|подробнее|more|тағы|ещё|еще|қосымша|дополни\w*)(\s|$)/.test(norm(q)) || norm(q).split(' ').length > 4) return null;
    const x = lastInfo.meta.x;
    return { html: x ? `**${esc(lastInfo.title)}**\n${esc(x)}` : T(`«${lastInfo.title}» бойынша қосымша мысал жоқ. Басқа тақырыпты сұраңыз.`, `Дополнительного примера по «${lastInfo.title}» нет.`, `No extra example for “${lastInfo.title}”.`) };
  }
  const SRC = { lec: ['fa-chalkboard-user', 'Дәріс'], info: ['fa-book', 'Информатика'], term: ['fa-spell-check', 'Термин'], lab: ['fa-flask', 'Зертхана'], qa: ['fa-circle-question', 'Тест'], topic: ['fa-book-open', 'Теория'], tool: ['fa-robot', 'AI құрал'], faq: ['fa-circle-info', 'Нұсқаулық'] };
  function localAnswer(q) {
    for (const h of INTENTS) { const r = h(q); if (r) return r; }
    const hits = search(q, { n: 8 });
    if (!hits.length) {
      const near = search(q, { loose: true, n: 4, kinds: ['info', 'term', 'lab'] });
      if (near.length) return { html: T('Нақты жауап таппадым, бірақ мына тақырыптар жақын болуы мүмкін — бірін таңдаңыз немесе сұрақты нақтылаңыз:', 'Точного ответа не нашёл, но близкие темы — выберите одну или уточните вопрос:', 'No exact answer, but these topics may be close — pick one or refine your question:'), chips: near.map(h => ({ t: h.d.title.length > 38 ? h.d.title.slice(0, 36) + '…' : h.d.title, q: h.d.title })), none: true };
      return { html: T('Бұл сұрақ бойынша нақты жауап таппадым. Мен информатика бойынша көмектесемін: аппараттық құрал, ОЖ, желілер, қауіпсіздік, кодтау және санау жүйелері, логика, алгоритмдер, бағдарламалау (Python, C++, Scratch), веб, дерекқор, офис, графика, жасанды интеллект. Сұрақты негізгі сөзбен жазып көріңіз, мысалы: «процессор деген не», «Python цикл», «SQL JOIN». Кең немесе информатикадан тыс сұрақтарға оқытушы онлайн AI режимін қоса алады.', 'Точного ответа не нашёл. Я помогаю по информатике: железо, ОС, сети, безопасность, кодирование и системы счисления, логика, алгоритмы, программирование (Python, C++, Scratch), веб, базы данных, офис, графика, ИИ. Попробуйте ключевые слова, например: «процессор», «Python цикл», «SQL JOIN».', 'I could not find an exact answer. I help with informatics: hardware, OS, networks, security, coding and number systems, logic, algorithms, programming (Python, C++, Scratch), web, databases, office, graphics and AI. Try keywords such as “processor”, “Python loop”, “SQL JOIN”.'), none: true };
    }
    const top = hits[0].d, chips = []; let html = '';
    const link = d => d.kind === 'tool' ? { t: d.title, u: d.link, ext: 1 } : { t: d.title.length > 38 ? d.title.slice(0, 36) + '…' : d.title, u: d.link };
    if (top.kind === 'info') {
      lastInfo = top;
      html = `**${esc(top.title)}**${top.meta.cat ? ` · ${esc(top.meta.cat)}` : ''}\n${esc(top.body)}`;
      const x = top.meta.x; if (x) html += /```/.test(x) ? `\n\n${esc(x)}` : (x.includes('\n') && /[;{}<>()]/.test(x)) ? `\n\n\`\`\`\n${esc(x)}\n\`\`\`` : `\n\n💡 ${esc(x)}`;
      const rel = hits.slice(1).filter(h => h.d.kind === 'info' && h.s > hits[0].s * .35).slice(0, 3).map(h => ({ t: h.d.title.length > 38 ? h.d.title.slice(0, 36) + '…' : h.d.title, q: h.d.title }));
      const tp = hits.filter(h => h.d.kind === 'topic').slice(0, 2).map(h => ({ ...link(h.d), kind: 'topic' }));
      return { html, chips: [...rel, ...tp] };
    }
    if (top.kind === 'lec') {
      const L = top.meta.L, t = top.meta.t, ex = top.meta.x;
      html = `**${esc(top.title)}** · ${esc(top.meta.m.short)}\n${esc(L.sum || '')}` + ((L.pts || []).length ? '\n\n' + L.pts.slice(0, 5).map(p => '• ' + esc(p)).join('\n') : '') + (ex ? `\n\n\`\`\`\n${esc(ex)}\n\`\`\`` : '');
      const lk = [{ t: T('Дәрісті ашу', 'Открыть лекцию', 'Open lecture'), u: top.link, kind: 'lec' }]; if (L.task) lk.push({ t: T('Практика', 'Практика', 'Practice'), u: top.link + '&tab=prac', kind: 'lec' });
      const rel = hits.slice(1).filter(h => h.d.kind === 'lec' || h.d.kind === 'info').slice(0, 2).map(h => ({ t: h.d.title.length > 38 ? h.d.title.slice(0, 36) + '…' : h.d.title, q: h.d.title }));
      return { html, chips: [...lk, ...rel] };
    }
    if (top.kind === 'term') {
      html = `**${esc(top.title)}** — ${esc(top.body)}`;
      const rel = hits.slice(1).filter(h => h.d.kind === 'term' || h.d.kind === 'lab').slice(0, 2); if (rel.length) html += `\n\n${T('Байланысты ұғымдар', 'Связанные понятия', 'Related')}: ` + rel.map(h => `**${esc(h.d.title)}**`).join(', ');
    } else if (top.kind === 'lab') {
      const c = top.meta.c; html = `**${esc(c.n)}** (${esc(c.ru.replace(/\s*\(.*\)/, ''))}) — ${esc(c.d)}\n` + c.f.map(x => '• ' + esc(x)).join('\n') + `\n💡 ${esc(c.fact)}`;
    } else if (top.kind === 'qa') {
      html = `${esc(top.title)}\n**${T('Жауап', 'Ответ', 'Answer')}:** ${esc(top.meta.a)}`;
      const more = hits.slice(1).filter(h => h.d.kind === 'qa').slice(0, 2); if (more.length) html += `\n\n${T('Ұқсас сұрақтар', 'Похожие вопросы', 'Similar')}:\n` + more.map(h => `• ${esc(h.d.title)} → **${esc(h.d.meta.a)}**`).join('\n');
    } else if (top.kind === 'faq') { html = esc(top.meta.a); }
    else if (top.kind === 'tool') {
      const t = top.meta.t, PL = { free: T('тегін', 'бесплатно', 'free'), open: T('ашық код', 'open source', 'open source'), freemium: 'freemium', paid: T('ақылы', 'платно', 'paid') };
      html = `**${esc(t.n)}** [${PL[t.p]}] — ${esc(t.d)}\n${T('Санаты', 'Категория', 'Category')}: ${esc((top.meta.cat || {}).name || '')}`;
    } else {
      const ts = hits.filter(h => h.d.kind === 'topic').slice(0, 4);
      html = T('Бұл тақырып порталда мына жерде бар:', 'Эта тема есть в портале:', 'This topic is covered here:') + '\n' + ts.map(h => `• **${esc(h.d.title.length > 90 ? h.d.title.slice(0, 88) + '…' : h.d.title)}** — ${esc(h.d.meta.m.short)}`).join('\n') + '\n' + T('Әр тақырыпта: Дәріс, Практикалық жұмыс, Кері байланыс, Бағалау.', 'В каждой теме: лекция, практика, обратная связь, оценка.', 'Each topic has lecture, practice, feedback and rating.');
    }
    const seen = new Set(); hits.slice(0, 4).forEach(h => { const k = h.d.kind + h.d.link; if (!seen.has(k)) { seen.add(k); chips.push({ ...link(h.d), kind: h.d.kind }); } });
    return { html, chips: chips.slice(0, 4) };
  }

  /* ---------- Онлайн режим (Anthropic / Ollama) ---------- */
  const cfg = () => Object.assign({ mode: 'local', key: '', model: 'claude-sonnet-5-5', ollama: 'http://localhost:11434', omodel: 'llama3.1', ubase: 'https://openrouter.ai/api/v1', ukey: '', umodel: 'meta-llama/llama-3.3-70b-instruct:free' }, store.get(LS.cfg, {}));
  const SYS = () => T('Сен — Ақтөбе жоғары гуманитарлық колледжінің информатика порталындағы оқу көмекшісісің. Нақты, дәл және қысқа жауап бер. Пайдаланушы қай тілде жазса, сол тілде жауап бер (әдепкі — қазақша). Төмендегі «Портал материалдары» бөлімін негізгі дереккөз ретінде қолдан; онда жауап жоқ болса, жалпы білімің бойынша жауап бер және ол порталдан емес екенін айт. Білмесең, «білмеймін» де. Жауабыңда қысқа тізімдер қолдануға болады.', 'Ты — учебный помощник портала информатики Актюбинского высшего гуманитарного колледжа. Отвечай точно и кратко на языке пользователя. Используй раздел «Материалы портала» как основной источник; если ответа там нет, отвечай по общим знаниям и скажи об этом. Если не знаешь — так и скажи.', 'You are a study assistant for the informatics portal of Aktobe Higher Humanitarian College. Answer precisely and concisely in the user\'s language. Use the "Portal materials" section as the main source; if it has no answer, use general knowledge and say so. If you do not know, say so.');
  async function onlineAnswer(q, history) {
    const c = cfg(), ctx = search(q, { n: 6 }).map(h => `- [${h.d.kind}] ${h.d.title}: ${h.d.body}`.slice(0, 500)).join('\n');
    const pc = window.AssistantPlus ? window.AssistantPlus.ctxText() : '';
    const sys = SYS() + (pc ? '\n\n' + pc : '') + '\n\n' + (lang() === 'ru' ? 'Материалы портала' : lang() === 'en' ? 'Portal materials' : 'Портал материалдары') + ':\n' + (ctx || '(—)');
    const msgs = history.slice(-8).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })).filter(m => m.content);
    msgs.push({ role: 'user', content: q });
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 45000);
    try {
      if (c.mode === 'anthropic') {
        if (!c.key) throw new Error(T('API кілті енгізілмеген', 'Не указан API-ключ', 'API key is missing'));
        const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: c.model, max_tokens: 1024, system: sys, messages: msgs }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
        return { html: esc((j.content || []).map(x => x.text || '').join('')).replace(/\n/g, '\n'), online: true };
      }
      if (c.mode === 'openai') {
        if (!c.ukey) throw new Error(T('API кілті енгізілмеген', 'Не указан API-ключ', 'API key is missing'));
        const r = await fetch(c.ubase.replace(/\/$/, '') + '/chat/completions', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.ukey }, body: JSON.stringify({ model: c.umodel, max_tokens: 1024, messages: [{ role: 'system', content: sys }, ...msgs] }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || ('HTTP ' + r.status));
        return { html: esc(((j.choices || [])[0] || {}).message ? j.choices[0].message.content : ''), online: true };
      }
      if (c.mode === 'ollama') {
        const r = await fetch(c.ollama.replace(/\/$/, '') + '/api/chat', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: c.omodel, stream: false, messages: [{ role: 'system', content: sys }, ...msgs] }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status));
        return { html: esc((j.message && j.message.content) || ''), online: true };
      }
    } finally { clearTimeout(timer); }
    return null;
  }

  /* ---------- Жауапты көрсету (минималды markdown) ---------- */
  const md = html => {
    const blocks = [];
    let s = String(html).replace(/```(\w*)\n?([\s\S]*?)```/g, (m, l, c) => { blocks.push(`<pre class="as-code"><button type="button" class="as-cp" data-code title="${T('Көшіру', 'Копировать', 'Copy')}"><i class="fa-regular fa-copy"></i></button><code>${c.replace(/\n$/, '')}</code></pre>`); return `\u0000${blocks.length - 1}\u0000`; });
    s = s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
    return s.replace(/\u0000(\d+)\u0000/g, (m, i) => blocks[+i]);
  };

  /* ---------- Интерфейс ---------- */
  const POOL = [
    ['Процессор деген не?', 'Что такое процессор?', 'What is a processor?'], ['101101 екілікті ондыққа аудар', '101101 двоичное в десятичное', 'Convert 101101 binary to decimal'],
    ['Тегін сурет жасау құралын ұсын', 'Посоветуй бесплатный ИИ для картинок', 'Suggest a free image AI tool'], ['192.168.1.10/24 желісі қандай?', 'Параметры сети 192.168.1.10/24', 'Network of 192.168.1.10/24'],
    ['2 ГБ неше МБ?', 'Сколько МБ в 2 ГБ?', 'How many MB in 2 GB?'], ['Менің прогресім', 'Мой прогресс', 'My progress'],
    ['Шындық кестесі A and not B', 'Таблица истинности A and not B', 'Truth table A and not B'], ['800x600 сурет 24 бит көлемі қанша?', 'Объём изображения 800x600, 24 бит', 'Size of an 800x600 24-bit image'],
    ['500 МБ файл 50 Мбит/с жылдамдықпен қанша уақытта жүктеледі?', 'Время загрузки 500 МБ при 50 Мбит/с', 'Download time of 500 MB at 50 Mbit/s'], ['Python-да цикл қалай жазылады?', 'Как написать цикл в Python?', 'How to write a loop in Python?'],
    ['SQL JOIN деген не?', 'Что такое SQL JOIN?', 'What is SQL JOIN?'], ['Фишингтен қалай қорғанамын?', 'Как защититься от фишинга?', 'How to avoid phishing?'],
    ['RAM мен SSD айырмашылығы', 'Разница между RAM и SSD', 'RAM vs SSD'], ['Көпіршік сұрыптау алгоритмі', 'Сортировка пузырьком', 'Bubble sort algorithm'],
    ['Нейрондық желі деген не?', 'Что такое нейронная сеть?', 'What is a neural network?'], ['Excel-де IF функциясы қалай жұмыс істейді?', 'Как работает функция IF в Excel?', 'How does IF work in Excel?'],
    ['Растр мен вектор айырмашылығы', 'Растровая и векторная графика', 'Raster vs vector graphics'], ['HTML бет құрылымын көрсет', 'Структура HTML-страницы', 'HTML page structure'],
    ['Евклид алгоритмі', 'Алгоритм Евклида', 'Euclid algorithm'], ['НОД(48, 18) есепте', 'Найди НОД(48, 18)', 'GCD(48, 18)'],
    ['Промпт қалай жазады?', 'Как писать промпт?', 'How to write a good prompt?'], ['Блокчейн деген не?', 'Что такое блокчейн?', 'What is blockchain?']
  ];
  const SUGG = () => { const ctx = window.AssistantPlus ? (window.__AS = AS, window.AssistantPlus.suggestions(T)).slice(0, 3) : []; return [...ctx, ...SUGG0()].slice(0, 6); };
  const SUGG0 = () => { const a = POOL.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 6).map(([k, r, e]) => T(k, r, e)); };
  let hist = store.get(LS.chat, []).slice(-40), root = null, busy = false;
  const save = () => store.set(LS.chat, hist.slice(-40));
  const modeLabel = () => { const c = cfg(); return c.mode === 'anthropic' ? 'Claude · онлайн' : c.mode === 'openai' ? c.umodel.split('/').pop() + ' · онлайн' : c.mode === 'ollama' ? 'Ollama · жергілікті модель' : T('Портал базасы · офлайн', 'База портала · офлайн', 'Portal knowledge · offline'); };
  const canCfg = () => Auth.isTeacher && Auth.isTeacher();

  function render(panel) {
    const box = $('.as-msgs', panel);
    box.innerHTML = (hist.length ? hist : [{ role: 'bot', html: T('Сәлем! 👋 Мен портал ассистентімін. Сұрағыңызды жазыңыз немесе төмендегі ұсыныстардың бірін таңдаңыз.', 'Привет! 👋 Я ассистент портала. Задайте вопрос или выберите подсказку ниже.', 'Hi! 👋 I am the portal assistant. Ask a question or pick a suggestion below.') }]).map((m, i) => msgHTML(m, i)).join('');
    box.scrollTop = box.scrollHeight;
  }
  function msgHTML(m, i) {
    if (m.role === 'user') return `<div class="as-m user"><div class="as-b">${esc(m.text)}</div></div>`;
    const chips = (m.chips || []).filter(c => c.q || !c.u || /^https?:/i.test(c.u) || !window.PortalAccess || PortalAccess.can(c.u)).map(c => c.q ? `<button type="button" class="as-chip" data-q="${esc(c.q)}"><i class="fa-solid fa-circle-question"></i>${esc(c.t)}</button>` : `<a class="as-chip" href="${esc(c.u)}"${c.ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${SRC[c.kind] ? `<i class="fa-solid ${SRC[c.kind][0]}"></i>` : '<i class="fa-solid fa-arrow-up-right-from-square"></i>'}${esc(c.t)}</a>`).join('');
    return `<div class="as-m bot"><span class="as-av sm">AI</span><div class="as-b">${md(m.html)}${chips ? `<div class="as-chips">${chips}</div>` : ''}<div class="as-act"><button data-copy="${i}" title="${T('Көшіру', 'Копировать', 'Copy')}"><i class="fa-regular fa-copy"></i></button><button data-fb="up" data-i="${i}" title="👍"><i class="fa-regular fa-thumbs-up"></i></button><button data-fb="down" data-i="${i}" title="👎"><i class="fa-regular fa-thumbs-down"></i></button>${m.online ? '<span class="as-tag">AI</span>' : ''}</div></div></div>`;
  }
  async function ask(panel, text) {
    text = text.trim(); if (!text || busy) return; busy = true;
    hist.push({ role: 'user', text }); render(panel); $('.as-msgs', panel).insertAdjacentHTML('beforeend', '<div class="as-m bot typing"><span class="as-av sm">AI</span><div class="as-b"><i></i><i></i><i></i></div></div>'); $('.as-msgs', panel).scrollTop = 1e6;
    try {
      await ensureData(); await new Promise(r => setTimeout(r, 250));
      let r = null; const c = cfg();
      if (c.mode !== 'local') { try { r = await onlineAnswer(text, hist.slice(0, -1)); } catch (e) { const loc = localAnswer(text); r = { ...loc, html: `⚠️ ${esc(T('Онлайн AI қолжетімсіз', 'Онлайн-ИИ недоступен', 'Online AI unavailable'))}: ${esc(e.message || e)}\n\n${T('Жергілікті жауап', 'Локальный ответ', 'Local answer')}:\n${loc.html}` }; } }
      if (!r) r = localAnswer(text);
      hist.push({ role: 'bot', html: r.html, chips: r.chips || [], text: String(r.html).replace(/\*\*|<[^>]+>/g, ''), online: r.online });
    } catch (e) { hist.push({ role: 'bot', html: T('Қате болды, қайта көріңіз.', 'Произошла ошибка, попробуйте ещё раз.', 'Something went wrong, please try again.'), text: '' }); }
    busy = false; save(); render(panel); const inp = $('.as-in', panel); if (inp) inp.focus();
  }

  function settingsHTML() {
    const c = cfg();
    return `<div class="as-set-in"><h4>${T('Ассистент баптаулары', 'Настройки ассистента', 'Assistant settings')}</h4>
      <label class="lbl" style="margin-top:0">${T('Режим', 'Режим', 'Mode')}</label>
      <select class="field" data-s="mode"><option value="local" ${c.mode === 'local' ? 'selected' : ''}>${T('Портал базасы (офлайн, кілтсіз)', 'База портала (офлайн)', 'Portal knowledge (offline)')}</option><option value="anthropic" ${c.mode === 'anthropic' ? 'selected' : ''}>Claude (Anthropic API)</option><option value="openai" ${c.mode === 'openai' ? 'selected' : ''}>OpenAI-үйлесімді (OpenRouter, Gemini, Groq…)</option><option value="ollama" ${c.mode === 'ollama' ? 'selected' : ''}>Ollama (${T('жергілікті модель', 'локальная модель', 'local model')})</option></select>
      <div data-grp="openai" class="${c.mode === 'openai' ? '' : 'hidden'}"><label class="lbl">API URL</label><input class="field" data-s="ubase" value="${esc(c.ubase)}"><label class="lbl">API ${T('кілті', 'ключ', 'key')}</label><input class="field" type="password" data-s="ukey" value="${esc(c.ukey)}" autocomplete="off"><label class="lbl">${T('Модель', 'Модель', 'Model')}</label><input class="field" data-s="umodel" value="${esc(c.umodel)}"></div>
      <div data-grp="anthropic" class="${c.mode === 'anthropic' ? '' : 'hidden'}"><label class="lbl">API ${T('кілті', 'ключ', 'key')}</label><input class="field" type="password" data-s="key" value="${esc(c.key)}" placeholder="sk-ant-…" autocomplete="off"><label class="lbl">${T('Модель', 'Модель', 'Model')}</label><select class="field" data-s="model">${['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'].map(m => `<option ${m === c.model ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div data-grp="ollama" class="${c.mode === 'ollama' ? '' : 'hidden'}"><label class="lbl">Ollama URL</label><input class="field" data-s="ollama" value="${esc(c.ollama)}"><label class="lbl">${T('Модель', 'Модель', 'Model')}</label><input class="field" data-s="omodel" value="${esc(c.omodel)}"></div>
      <p class="as-note"><i class="fa-solid fa-shield-halved"></i> ${T('Кілт тек осы құрылғының браузерінде сақталады. Онлайн режимде сұрағыңыз мен портал үзінділері сыртқы қызметке (Anthropic) жіберіледі. Ортақ компьютерде кілтті қалдырмаңыз.', 'Ключ хранится только в браузере этого устройства. В онлайн-режиме вопрос и фрагменты портала отправляются внешнему сервису. Не оставляйте ключ на общем компьютере.', 'The key is stored only in this device\'s browser. In online mode your question and portal snippets are sent to the external service. Do not leave the key on a shared computer.')}</p>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost sm" data-s-close type="button">${T('Жабу', 'Закрыть', 'Close')}</button><button class="btn sm" data-s-save type="button">${T('Сақтау', 'Сохранить', 'Save')}</button></div></div>`;
  }

  function build(mountEl) {
    const page = !!mountEl, panel = D.createElement('section'); panel.className = 'as-panel' + (page ? ' as-page' : ' hidden');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'AI ассистент');
    const paint = () => {
      panel.innerHTML = `<header class="as-head"><div class="as-title"><span class="as-av">AI</span><div><b>${T('AI ассистент', 'ИИ-ассистент', 'AI assistant')}</b><small class="as-mode">${esc(modeLabel())}</small></div></div><div class="as-hb">${canCfg() ? `<button data-gear title="${T('Баптаулар', 'Настройки', 'Settings')}"><i class="fa-solid fa-gear"></i></button>` : ''}<button data-clear title="${T('Тазалау', 'Очистить', 'Clear')}"><i class="fa-solid fa-broom"></i></button>${page ? '' : '<button data-x title="Esc"><i class="fa-solid fa-xmark"></i></button>'}</div></header>
        <div class="as-msgs" aria-live="polite"></div>
        <div class="as-sugg">${SUGG().map(s => `<button type="button">${esc(s)}</button>`).join('')}</div>
        <form class="as-form"><textarea class="as-in" rows="1" maxlength="600" placeholder="${T('Сұрағыңызды жазыңыз…', 'Напишите вопрос…', 'Type your question…')}"></textarea><button class="as-send" type="submit" aria-label="${T('Жіберу', 'Отправить', 'Send')}"><i class="fa-solid fa-paper-plane"></i></button></form>
        <div class="as-set hidden"></div>`;
      render(panel);
      if (window.AssistantPlus) { window.__AS = AS; window.AssistantPlus.voice(panel, T); }
    };
    paint();
    if (!window.AssistantPlus) load('assets/js/assistant-plus.js').then(() => { if (window.AssistantPlus) { const un = $('.as-form', panel); if (un && !un.querySelector('.as-mic')) paint(); } });
    panel.addEventListener('click', e => {
      if (e.target.closest('[data-x]')) return toggle(false);
      if (e.target.closest('[data-clear]')) { hist = []; save(); render(panel); return; }
      const sg = e.target.closest('.as-sugg button'); if (sg) return ask(panel, sg.textContent);
      const ch = e.target.closest('.as-chip[data-q]'); if (ch) return ask(panel, ch.dataset.q);
      const cc = e.target.closest('[data-code]'); if (cc) { const code = cc.parentElement.querySelector('code'); navigator.clipboard && navigator.clipboard.writeText(code ? code.textContent : '').then(() => toast(T('Код көшірілді', 'Код скопирован', 'Code copied'), 'fa-copy')).catch(() => { }); return; }
      const cp = e.target.closest('[data-copy]'); if (cp) { const m = hist[+cp.dataset.copy]; navigator.clipboard && navigator.clipboard.writeText(m ? m.text : '').then(() => toast(T('Көшірілді', 'Скопировано', 'Copied'), 'fa-copy')).catch(() => { }); return; }
      const fb = e.target.closest('[data-fb]'); if (fb) { const f = store.get(LS.fb, { up: 0, down: 0 }); f[fb.dataset.fb]++; store.set(LS.fb, f); fb.classList.add('on'); toast(T('Бағаңыз үшін рахмет', 'Спасибо за оценку', 'Thanks for the feedback'), 'fa-heart'); return; }
      if (e.target.closest('[data-gear]')) { const s = $('.as-set', panel); s.innerHTML = settingsHTML(); s.classList.toggle('hidden'); return; }
      if (e.target.closest('[data-s-close]')) { $('.as-set', panel).classList.add('hidden'); return; }
      if (e.target.closest('[data-s-save]')) { const s = $('.as-set', panel), c = {}; s.querySelectorAll('[data-s]').forEach(i => c[i.dataset.s] = i.value.trim()); store.set(LS.cfg, Object.assign(cfg(), c)); $('.as-mode', panel).textContent = modeLabel(); s.classList.add('hidden'); toast(T('Баптаулар сақталды', 'Настройки сохранены', 'Settings saved')); return; }
    });
    panel.addEventListener('change', e => { const s = e.target.closest('[data-s="mode"]'); if (s) panel.querySelectorAll('[data-grp]').forEach(g => g.classList.toggle('hidden', g.dataset.grp !== s.value)); });
    panel.addEventListener('submit', e => { e.preventDefault(); const i = $('.as-in', panel); const v = i.value; i.value = ''; i.style.height = ''; ask(panel, v); });
    panel.addEventListener('keydown', e => { if (e.target.classList.contains('as-in') && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); panel.requestSubmit(); } });
    panel.addEventListener('input', e => { if (e.target.classList.contains('as-in')) { e.target.style.height = 'auto'; e.target.style.height = Math.min(120, e.target.scrollHeight) + 'px'; } });
    window.addEventListener('portal-lang', paint);
    return panel;
  }

  let fab = null;
  function toggle(open) {
    if (!root) return; const show = open === undefined ? root.classList.contains('hidden') : open;
    root.classList.toggle('hidden', !show); if (fab) fab.classList.toggle('on', show);
    if (show) { ensureData(); setTimeout(() => { const i = $('.as-in', root); if (i) i.focus(); }, 60); }
  }
  function init() {
    if (!Auth.user()) return;                                   // кірмегенге ассистент көрсетілмейді
    if (D.querySelector('[data-as-mount]')) { const m = D.querySelector('[data-as-mount]'); root = build(m); m.appendChild(root); ensureData(); return; }
    if (/(^|\/)kiru\.html$/.test(location.pathname)) return;
    fab = D.createElement('button'); fab.className = 'as-fab'; fab.setAttribute('aria-label', 'AI ассистент'); fab.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i><span>AI</span>';
    root = build(); D.body.appendChild(root); D.body.appendChild(fab);
    fab.onclick = () => toggle();
    D.addEventListener('keydown', e => { if (e.key === 'Escape' && !root.classList.contains('hidden')) toggle(false); if ((e.ctrlKey || e.metaKey) && e.key === '/') { e.preventDefault(); toggle(); } });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
  window.PortalAssistant = { ask: async q => { await ensureData(); return localAnswer(q); }, open: () => toggle(true), search: async (q, o) => { await ensureData(); return search(q, o); }, _t: { baseConv, units, subnet, calc } };
})();
