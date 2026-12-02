/* AI ассистенттің кеңейтімі (assistant.js жүктейді): дәрістер индексі, викторина, оқу жоспары, қателермен жұмыс,
   код талдау, ағымдағы дәріс контексті, оқытушы құралдары (тест/сабақ жоспары). Барлығы жергілікті — кілтсіз, интернетсіз. */
(function () {
  'use strict';
  const X = () => window.__AS; /* assistant.js ұсынатын көмекші функциялар */
  const D = document, W = window;
  const $q = new URLSearchParams(location.search);
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const isT = () => { const A = X().Auth; return !!(A && A.isTeacher && A.isTeacher()); };

  /* ---------- Дәріс деректері ---------- */
  function mods() { return (W.PORTAL_MODULES || []).filter(m => W.getModule); }
  function topicsOf(id) {
    const m = W.getModule && W.getModule(id); if (!m) return [];
    const L = (W.LECTURES || {})[id] || { t: {}, sec: {} }, out = [];
    window.visibleTopics(m).forEach(({ i, j, s, t }) => out.push({ id, i, j, title: t.title, sec: s.title, lec: (L.t || {})[i + '-' + j] || null, m }));
    return out;
  }
  const lecLink = t => `dars.html?m=${t.id}&s=${t.i}&t=${t.j}`;

  /* ---------- Білім қорына қосу (assistant.js buildKB шақырады) ---------- */
  function kb(add) {
    mods().forEach(m => topicsOf(m.id).forEach(t => {
      if (!t.lec) return; const L = t.lec;
      const body = [L.sum || '', ...(L.pts || [])].join('. ');
      add('lec', t.title, body, lecLink(t), { m: t.m, t, L, x: L.code && L.code.src ? L.code.src : '' });
      (L.q || []).forEach(([q, a]) => add('qa', q, a, lecLink(t), { a }));
    }));
  }

  /* ---------- Ағымдағы бет (дәріс/модуль контексті) ---------- */
  function current() {
    const p = (location.pathname.split('/').pop() || '').replace('.html', ''), m = $q.get('m');
    if (!m || (p !== 'dars' && p !== 'module')) return null;
    const s = +$q.get('s'), t = +$q.get('t'); const all = topicsOf(m);
    const one = all.find(x => x.i === s && x.j === t) || (p === 'dars' ? all[0] : null);
    return one ? one : { id: m, m: (W.getModule(m) || {}), title: ((W.getModule(m) || {}).title || m), mod: true, all };
  }
  const ctxText = () => { const c = current(); if (!c) return ''; const L = c.lec; return c.mod ? `Пән: ${c.title}` : `Ашық тақырып: ${c.title} (${c.m.short || c.id}). ${L ? L.sum : ''}`; };

  /* ---------- Викторина ---------- */
  let quiz = null;
  const SUBJ_ALIAS = [[/c\+\+|cpp|с\+\+|плюс/i, 'cpp'], [/желі|network|сет|желіл|cisco|жүйелік басқару/i, 'net'], [/веб|web|html|css|сайт/i, 'webdev'], [/scratch|скретч/i, 'scratch'], [/жасанды|\bai\b|интеллект/i, 'ai'], [/компьютер құрылым|аппарат|жабдық/i, 'komp'], [/акт|ақпараттық коммуникац/i, 'akt'], [/информатика|қауіпсіздік/i, 'inf']];
  function subjOf(q) {
    for (const [re, id] of SUBJ_ALIAS) if (re.test(q) && (W.TEST_BANKS_EXTRA || {})[id]) return id;
    const c = current(); if (c && (W.TEST_BANKS_EXTRA || {})[c.id]) return c.id;
    return null;
  }
  function bank(id) {
    const QB = W.QBank, out = [];
    if (id === 'akt') (W.TEST_QUESTIONS || []).forEach(x => { if (!QB || QB.visible('akt', x.text)) out.push({ q: x.text, c: x.options[x.answer], w: x.options.filter((_, i) => i !== x.answer) }); });
    ((W.TEST_BANKS_EXTRA || {})[id] || []).forEach(r => { if (!QB || QB.visible(id, r[0])) out.push({ q: r[0], c: r[1], w: r.slice(2), subj: id }); });
    return out;
  }
  function nextQ() {
    const { T, esc } = X(); const it = quiz.items[quiz.i];
    quiz.cur = it; quiz.opts = shuffle([it.c, ...it.w.slice(0, 3)]);
    return { html: `**${T('Сұрақ', 'Вопрос', 'Question')} ${quiz.i + 1}/${quiz.items.length}**\n${esc(it.q)}`, chips: quiz.opts.map(o => ({ t: o.length > 46 ? o.slice(0, 44) + '…' : o, q: o })), quizStep: true };
  }
  function startQuiz(q) {
    const { T, esc } = X(); const id = subjOf(q);
    if (!id) {
      const list = (W.TEST_SUBJECTS || []).filter(s => (W.TEST_BANKS_EXTRA || {})[s.id]);
      return { html: T('Қай пән бойынша сұрақ қояйын? Пәнді таңдаңыз:', 'По какому предмету задать вопросы?', 'Which subject should I quiz you on?'), chips: list.map(s => ({ t: s.short, q: 'викторина ' + s.short })) };
    }
    let items = shuffle(bank(id)); const n = (q.match(/\b(\d{1,2})\b/) || [])[1]; items = items.slice(0, Math.max(3, Math.min(15, +n || 5)));
    if (items.length < 3) return { html: T('Бұл пән бойынша сұрақ жеткіліксіз.', 'По этому предмету мало вопросов.', 'Not enough questions for this subject.') };
    quiz = { id, items, i: 0, score: 0, wrong: [] };
    const sn = ((W.TEST_SUBJECTS || []).find(s => s.id === id) || {}).short || id;
    const r = nextQ(); r.html = `🎯 ${T('Викторина', 'Викторина', 'Quiz')}: **${esc(sn)}** (${items.length} ${T('сұрақ', 'вопросов', 'questions')}). ${T('Жауап нұсқасын басыңыз. Тоқтату үшін «стоп» деп жазыңыз.', 'Нажмите вариант ответа. Для остановки напишите «стоп».', 'Tap an option. Type “stop” to quit.')}\n\n` + r.html; return r;
  }
  function answerQuiz(q) {
    const { T, esc, norm } = X();
    if (/^(стоп|тоқта|тоқтат|stop|бітір|exit)$/i.test(q.trim())) { const s = quiz; quiz = null; return { html: T(`Викторина тоқтатылды. Нәтиже: ${s.score}/${s.i}.`, `Викторина остановлена: ${s.score}/${s.i}.`, `Quiz stopped: ${s.score}/${s.i}.`) }; }
    const hit = quiz.opts.find(o => norm(o) === norm(q) || o === q); if (!hit) return null;
    const ok = hit === quiz.cur.c; if (ok) quiz.score++; else quiz.wrong.push(quiz.cur);
    if (W.Weak && quiz.cur.subj) { try { W.Weak.note(quiz.cur.subj, quiz.cur.q, ok); } catch (e) { } }
    const fb = ok ? '✅ ' + rnd([T('Дұрыс!', 'Верно!', 'Correct!'), T('Тамаша!', 'Отлично!', 'Great!'), T('Керемет!', 'Супер!', 'Excellent!')]) : `❌ ${T('Қате. Дұрыс жауап', 'Неверно. Правильный ответ', 'Wrong. Correct answer')}: **${esc(quiz.cur.c)}**`;
    quiz.i++;
    if (quiz.i >= quiz.items.length) {
      const s = quiz, pct = Math.round(s.score / s.items.length * 100); quiz = null;
      const note = pct >= 80 ? T('Өте жақсы нәтиже! 🏆', 'Отличный результат! 🏆', 'Excellent result! 🏆') : pct >= 50 ? T('Жаман емес, қателерді қайталаңыз.', 'Неплохо, повторите ошибки.', 'Not bad, review the mistakes.') : T('Тақырыпты қайта оқып шығыңыз.', 'Перечитайте тему.', 'Please review the topic.');
      let more = ''; if (s.wrong.length) more = `\n\n${T('Қателер', 'Ошибки', 'Mistakes')}:\n` + s.wrong.map(w => `• ${esc(w.q)} → **${esc(w.c)}**`).join('\n');
      return { html: `${fb}\n\n🏁 **${T('Нәтиже', 'Результат', 'Result')}: ${s.score}/${s.items.length} (${pct}%)**\n${note}${more}`, chips: [{ t: T('Тағы викторина', 'Ещё викторина', 'Quiz again'), q: 'викторина ' + s.id }, { t: T('Ойын ойнау', 'Играть', 'Play games'), u: 'oyyndar.html' }] };
    }
    const nx = nextQ(); nx.html = fb + '\n\n' + nx.html; return nx;
  }

  /* ---------- Менің қателерім / оқу жоспары ---------- */
  function myMistakes(q) {
    const { T, esc, Auth } = X(); if (!/қатем|қателер|ошибк|my mistakes|weak|әлсіз|мен қай/.test(X().norm(q))) return null;
    const me = Auth.user(); if (!me || me.role !== 'student') return { html: T('Қателермен жұмыс білім алушыға арналған: тест тапсырып, ойын ойнаған соң мұнда жиналады.', 'Работа над ошибками доступна студентам.', 'Mistake review is for students.') };
    const l = W.Weak ? W.Weak.list() : [];
    if (!l.length) return { html: T('Әзірге қате жазылмаған — тест тапсырыңыз не викторина ойнаңыз, қателеріңіз осында жиналады. 👍', 'Пока ошибок нет — пройдите тест или викторину.', 'No mistakes yet — take a test or quiz.'), chips: [{ t: T('Викторина бастау', 'Начать викторину', 'Start quiz'), q: 'викторина' }] };
    const by = W.Weak.bySubject(), nm = id => ((W.TEST_SUBJECTS || []).find(s => s.id === id) || {}).short || id;
    const sub = Object.entries(by).filter(([, o]) => o.weak).sort((a, b) => b[1].weak - a[1].weak).map(([id, o]) => `• ${esc(nm(id))}: ${o.weak} ${T('әлсіз тақырып', 'слабых', 'weak')}${o.pct != null ? ` (${o.pct}%)` : ''}`).join('\n');
    return { html: `${T('Қайта қарауға тұрарлық сұрақтар', 'Стоит повторить', 'Worth reviewing')} (${l.length}):\n` + l.slice(0, 5).map(x => `• ${esc(x.q)} → **${esc(x.c)}**`).join('\n') + `\n\n${T('Пәндер бойынша', 'По предметам', 'By subject')}:\n${sub}`, chips: [{ t: T('Қателермен жаттығу', 'Тренировка', 'Practice'), u: 'oyyndar.html?pack=weak' }] };
  }
  function plan(q) {
    const { T, esc, store, Auth } = X(); if (!/келесі не|не оқи|оқу жоспар|жоспар құр|what next|next topic|study plan|что дальше|что изучать|план обучения|ұсыныс/.test(X().norm(q))) return null;
    const me = Auth.user(); if (!me) return { html: T('Жоспар құру үшін порталға кіріңіз.', 'Войдите в портал.', 'Please sign in.') };
    const pr = store.get('portal_progress_v1', {}), dars = store.get('portal_dars_v1', {}), rows = [], chips = [];
    mods().forEach(m => { const ts = topicsOf(m.id), done = ts.filter(t => (pr[m.id] || {})[t.i + '-' + t.j] || (pr[m.id] || {})[t.i + '_' + t.j]).length; const next = ts.find(t => !(pr[m.id] || {})[t.i + '-' + t.j] && !(pr[m.id] || {})[t.i + '_' + t.j]); rows.push({ m, done, total: ts.length, next }); });
    rows.sort((a, b) => (a.done / (a.total || 1)) - (b.done / (b.total || 1)));
    const take = rows.filter(r => r.next).slice(0, 3);
    take.forEach(r => chips.push({ t: (r.next.title.length > 34 ? r.next.title.slice(0, 32) + '…' : r.next.title), u: r.next.lec ? lecLink(r.next) : `module.html?m=${r.id || r.m.id}` }));
    const wk = W.Weak && me.role === 'student' ? W.Weak.list().length : 0;
    return { html: `📚 **${T('Сізге арналған жоспар', 'Ваш план', 'Your plan')}**\n` + take.map((r, k) => `${k + 1}. **${esc(r.m.short)}** — ${r.done}/${r.total}. ${T('Келесі', 'Далее', 'Next')}: ${esc(r.next.title)}`).join('\n') + (wk ? `\n${take.length + 1}. ${T('Қателермен жұмыс', 'Работа над ошибками', 'Review mistakes')}: ${wk} ${T('сұрақ', 'вопр.', 'items')}` : '') + `\n\n${T('Күніне 1 тақырып + 5 минуттық викторина — ең тиімді ырғақ.', 'Лучший ритм: 1 тема в день + 5-минутная викторина.', 'Best rhythm: 1 topic a day + a 5-minute quiz.')}`, chips: [...chips, { t: T('Викторина', 'Викторина', 'Quiz'), q: 'викторина' }] };
  }

  /* ---------- Ағымдағы дәріс: қысқаша / сұрақ / тапсырма ---------- */
  function thisLecture(q) {
    const { T, esc, norm } = X(); const n = norm(q);
    if (!/осы|бұл|ағымдағы|this|эта|этот|текущ/.test(n) || !/дәріс|тақырып|лекци|тема|lecture|topic|қысқаша|кратко|summary|тапсырма|задани|task/.test(n)) return null;
    const c = current(); if (!c || c.mod) return { html: T('Алдымен дәріс бетін (Теория → тақырып → Дәріс) ашыңыз, содан кейін «осы дәрісті қысқаша айт» деп сұраңыз.', 'Сначала откройте страницу лекции.', 'Open a lecture page first.') };
    const L = c.lec; if (!L) return { html: T(`«${c.title}» тақырыбында сайт ішіндегі дәріс әзірше жоқ.`, 'Лекции пока нет.', 'No lecture yet.') };
    if (/тапсырма|задани|task/.test(n) && L.task) return { html: `📝 **${esc(L.task.t)}**\n` + L.task.s.map((s, i) => `${i + 1}. ${esc(s)}`).join('\n'), chips: [{ t: T('Дәрісте ашу', 'Открыть', 'Open'), u: lecLink(c) + '&tab=prac' }] };
    return { html: `**${esc(c.title)}**\n${esc(L.sum)}\n\n` + (L.pts || []).map(p => '• ' + esc(p)).join('\n'), chips: [{ t: T('Өзімді тексеру', 'Проверить себя', 'Quiz me'), q: 'осы тақырып бойынша сұрақ қой' }, { t: T('Тапсырма', 'Задание', 'Task'), q: 'осы тақырыптың тапсырмасы' }] };
  }
  function lectureQuiz(q) {
    const { T, esc, norm } = X(); const n = norm(q);
    if (!/осы тақырып|осы дәріс|this topic|эта тема/.test(n) || !/сұрақ|викторин|тексер|quiz|вопрос/.test(n)) return null;
    const c = current(); if (!c || c.mod || !c.lec || !(c.lec.q || []).length) return null;
    const qs = c.lec.q, reveal = /жауап|answer|ответ/.test(n);
    return { html: `❓ **${esc(c.title)}** — ${T('өзін-өзі тексеру сұрақтары', 'вопросы для самопроверки', 'self-check')}:\n\n` + qs.map(([a, b], i) => `${i + 1}. ${esc(a)}` + (reveal ? `\n   **${T('Жауап', 'Ответ', 'Answer')}:** ${esc(b)}` : '')).join('\n\n') + (reveal ? '' : `\n\n${T('Алдымен өзіңіз жауап беріп көріңіз 🙂', 'Сначала попробуйте ответить сами 🙂', 'Try to answer first 🙂')}`), chips: reveal ? [] : [{ t: T('Жауаптарын көрсет', 'Показать ответы', 'Show answers'), q: 'осы тақырып сұрақтарының жауаптары' }] };
  }

  /* ---------- Код талдау: түсіндіру және қателерді іздеу ---------- */
  const CONS = {
    cpp: [[/#include\s*<iostream>/, '#include <iostream> — енгізу/шығару кітапханасын қосады'], [/using namespace std/, 'using namespace std; — std:: префиксін жазбауға мүмкіндік береді'], [/int main\s*\(/, 'int main() — программаның кіру нүктесі'], [/\bcout\b/, 'cout << — экранға шығару'], [/\bcin\b/, 'cin >> — пернетақтадан енгізу'], [/\bfor\s*\(/, 'for — санауышы бар цикл'], [/\bwhile\s*\(/, 'while — шарт ақиқат болғанша қайталайды'], [/\bif\s*\(/, 'if — шартты тексереді'], [/\bvector\s*</, 'vector — өлшемі өзгеретін массив'], [/\bstring\b/, 'string — мәтіндік тип'], [/\breturn\b/, 'return — функциядан мән қайтарады/аяқтайды']],
    html: [[/<!doctype html>/i, '<!DOCTYPE html> — HTML5 құжат'], [/<head>/i, '<head> — мета-деректер мен тақырып'], [/<body>/i, '<body> — көрінетін мазмұн'], [/<h[1-6]/i, 'h1–h6 — тақырыптар'], [/<p[ >]/i, '<p> — абзац'], [/<a\s/i, '<a href> — сілтеме'], [/<img\s/i, '<img src alt> — сурет'], [/<(ul|ol)/i, 'ul/ol — тізім'], [/<table/i, '<table> — кесте'], [/<form/i, '<form> — форма'], [/<style/i, '<style> — ішкі CSS'], [/<script/i, '<script> — JavaScript']],
    py: [[/\bprint\s*\(/, 'print() — экранға шығару'], [/\binput\s*\(/, 'input() — енгізу'], [/\bfor\s+\w+\s+in\b/, 'for … in — тізбек бойынша цикл'], [/\bwhile\b/, 'while — шарт цикл'], [/\bdef\s+\w+/, 'def — функция жариялау'], [/\bif\b/, 'if — шарт']],
    js: [[/\blet\b|\bconst\b/, 'let/const — айнымалы жариялау'], [/\bfunction\b|=>/, 'функция'], [/document\.|querySelector/, 'DOM-мен жұмыс'], [/addEventListener/, 'оқиға тыңдаушысы'], [/console\.log/, 'консольға шығару']],
    css: [[/\{[^}]*\}/, 'селектор { қасиет: мән } ережесі'], [/display\s*:\s*flex/, 'Flexbox орналасуы'], [/display\s*:\s*grid/, 'Grid орналасуы'], [/@media/, 'адаптивті media query']]
  };
  function lang(code) {
    if (/#include|int\s+main|cout\s*<</.test(code)) return 'cpp'; if (/<\/?[a-z][\s\S]*>/i.test(code) && /<(html|body|div|p|h1|a|ul|head|form)/i.test(code)) return 'html';
    if (/^\s*(def |import |print\(|for .+ in .+:)/m.test(code)) return 'py'; if (/\b(let|const|var)\s+\w+|=>|console\.log|document\./.test(code)) return 'js'; if (/[.#]?[\w-]+\s*\{[^}]*:[^}]*\}/.test(code)) return 'css'; return null;
  }
  function lint(code, lg) {
    const prob = [], bal = (o, c, nm) => { const a = (code.match(new RegExp('\\' + o, 'g')) || []).length, b = (code.match(new RegExp('\\' + c, 'g')) || []).length; if (a !== b) prob.push(`${nm} «${o}${c}» ${a} ≠ ${b}: жабылмаған не артық жақша бар`); };
    bal('(', ')', 'Жақшалар'); if (lg !== 'py') bal('{', '}', 'Үтір-жақшалар');
    if (lg === 'cpp') {
      if (/cout|cin|endl/.test(code) && !/#include\s*<iostream>/.test(code)) prob.push('cout/cin қолданылады, бірақ #include <iostream> жоқ');
      if (/\b(cout|cin|endl|string|vector)\b/.test(code) && !/using namespace std/.test(code) && !/std::/.test(code)) prob.push('std:: префиксі де, using namespace std; те жоқ — компиляция қатесі болады');
      if (!/\bmain\s*\(/.test(code)) prob.push('main() функциясы жоқ');
      code.split('\n').forEach((l, i) => { const t = l.trim(); if (t && !/[;{}:,)]$/.test(t) && !/^(#|\/\/|\/\*|\*|else\b|do$)/.test(t) && !/^(if|for|while|switch)\b.*\)$/.test(t) && !/^[)}]/.test(t) && /[\w\]")]$/.test(t)) prob.push(`${i + 1}-жол: соңында «;» жоқ болуы мүмкін → ${t.slice(0, 40)}`); if (/\bif\s*\([^=!<>]*[^=!<>]=[^=]/.test(t) && !/==/.test(t)) prob.push(`${i + 1}-жол: if ішінде «=» (меншіктеу) тұр, салыстыру үшін «==» қажет`); });
    }
    if (lg === 'html') {
      const pairs = ['div', 'p', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th', 'h1', 'h2', 'h3', 'a', 'span', 'body', 'head', 'html', 'form', 'button', 'section', 'nav', 'header', 'footer'];
      pairs.forEach(t => { const o = (code.match(new RegExp('<' + t + '(\\s[^>]*)?>', 'gi')) || []).length, c = (code.match(new RegExp('</' + t + '>', 'gi')) || []).length; if (o !== c) prob.push(`<${t}> ашылған ${o}, жабылған ${c} рет — жабылмаған тег`); });
      (code.match(/<img\b[^>]*>/gi) || []).forEach(t => { if (!/\balt=/i.test(t)) prob.push('<img> тегінде alt атрибуты жоқ (қолжетімділік үшін қажет)'); });
      if (!/<!doctype html>/i.test(code) && /<html/i.test(code)) prob.push('<!DOCTYPE html> жоқ');
      if (/<html/i.test(code) && !/<meta[^>]*charset/i.test(code)) prob.push('<meta charset="UTF-8"> жоқ — қазақ әріптері бұрмалануы мүмкін');
    }
    if (lg === 'py') code.split('\n').forEach((l, i) => { const t = l.trim(); if (/^(if|elif|else|for|while|def|class)\b/.test(t) && !/:\s*(#.*)?$/.test(t) && !/^(if|elif|for|while).*:\s*\S/.test(t)) prob.push(`${i + 1}-жол: соңында «:» жоқ → ${t.slice(0, 40)}`); });
    return [...new Set(prob)].slice(0, 8);
  }
  function codeHelp(q) {
    const { T, esc, norm } = X(); const fence = q.match(/```(\w*)\n?([\s\S]*?)```/); let code = fence ? fence[2] : null;
    if (!code && /[;{}<>]/.test(q) && q.split('\n').length >= 2) code = q;
    if (!code || code.trim().length < 12) return null;
    const wantFix = /қате|ошибк|error|debug|тексер|check|неге жұмыс істемейді|не работает/.test(norm(q.replace(code, ''))), lg = (fence && { cpp: 'cpp', 'c++': 'cpp', html: 'html', python: 'py', py: 'py', js: 'js', javascript: 'js', css: 'css' }[fence[1].toLowerCase()]) || lang(code);
    if (!lg) return { html: T('Кодтың тілін анықтай алмадым. Код блогын ```cpp, ```html, ```py т.с.с. деп белгілеп жіберіңіз.', 'Не удалось определить язык кода.', 'Could not detect the language.') };
    const names = { cpp: 'C++', html: 'HTML', py: 'Python', js: 'JavaScript', css: 'CSS' }, found = (CONS[lg] || []).filter(([re]) => re.test(code)).map(([, d]) => '• ' + esc(d)), probs = lint(code, lg);
    let html = `🧩 **${names[lg]}** ${T('коды талданды', 'код проанализирован', 'code analysed')} (${code.split('\n').length} ${T('жол', 'строк', 'lines')})\n`;
    html += probs.length ? `\n⚠️ **${T('Мүмкін қателер', 'Возможные ошибки', 'Possible issues')}:**\n` + probs.map(p => '• ' + esc(p)).join('\n') : `\n✅ ${T('Айқын синтаксис қатесі табылмады (толық тексеру — компилятор/браузерде).', 'Явных ошибок не найдено.', 'No obvious syntax errors found.')}`;
    if (found.length && (!wantFix || !probs.length)) html += `\n\n📖 **${T('Код не істейді', 'Что делает код', 'What the code does')}:**\n` + found.join('\n');
    const chips = lg === 'cpp' ? [{ t: 'OnlineGDB', u: 'https://www.onlinegdb.com/online_c++_compiler', ext: 1 }] : lg === 'html' || lg === 'css' || lg === 'js' ? [{ t: 'CodePen', u: 'https://codepen.io/pen/', ext: 1 }] : lg === 'py' ? [{ t: 'Python Tutor', u: 'https://pythontutor.com/', ext: 1 }] : [];
    return { html, chips };
  }

  /* ---------- Оқытушыға: тест жобасы және сабақ жоспары ---------- */
  function findTopic(q) {
    const { norm } = X(); const c = current(); const h = X().search(q, { kinds: ['lec', 'topic'], n: 1 })[0];
    if (h && h.d.meta.t) return h.d.meta.t; if (h && h.d.kind === 'topic') return { title: h.d.title, m: h.d.meta.m, lec: null, id: h.d.meta.m.id };
    return c && !c.mod ? c : null;
  }
  function teacherTools(q) {
    const { T, esc, norm } = X(); const n = norm(q);
    const wantTest = /тест (жаса|дайында|құр)|сұрақтар (жаса|дайында)|generate (a )?quiz|составь тест/.test(n), wantPlan = /сабақ жоспар|урок план|lesson plan|жоспар жаса.*сабақ/.test(n);
    if (!wantTest && !wantPlan) return null;
    if (!isT()) return { html: T('Бұл функция оқытушыға арналған.', 'Эта функция для преподавателя.', 'This feature is for teachers.') };
    const t = findTopic(q); if (!t) return { html: T('Тақырыпты нақтылаңыз, мысалы: «сабақ жоспары: CSS Flexbox» не дәріс бетін ашыңыз.', 'Уточните тему.', 'Please specify the topic.') };
    const L = t.lec || {};
    if (wantPlan) {
      const pts = (L.pts || []).slice(0, 4), task = L.task;
      return { html: `📋 **${T('Сабақ жоспары', 'План урока', 'Lesson plan')}: ${esc(t.title)}** (45 ${T('мин', 'мин', 'min')})\n\n**${T('Мақсаты', 'Цель', 'Goal')}:** ${esc(L.sum || t.title)}\n\n1. ⏱ 5 мин — ${T('Ұйымдастыру, өткенді қайталау (бұрынғы тақырыптан 3 сұрақ)', 'Орг. момент, повторение', 'Warm-up, recap')}\n2. ⏱ 10 мин — ${T('Жаңа материал: ', 'Новый материал: ', 'New material: ')}${pts.map(p => esc(p.split(' — ')[0])).join('; ') || esc(t.title)}\n3. ⏱ 10 мин — ${T('Демонстрация (код/схема), қадамдап орындау', 'Демонстрация', 'Demo')}\n4. ⏱ 15 мин — ${T('Практика', 'Практика', 'Practice')}: ${task ? esc(task.t) : T('практикалық тапсырма', 'практическое задание', 'practical task')}${task ? '\n   ' + task.s.map((s, i) => `${i + 1}) ${esc(s)}`).join('\n   ') : ''}\n5. ⏱ 5 мин — ${T('Рефлексия: «Бүгін не білдім?», Теория → Бағалау', 'Рефлексия', 'Reflection')}\n\n**${T('Бағалау критерийі', 'Критерии', 'Criteria')}:** ${T('түсіну (0–2), орындау (0–2), дұрыстық (0–1)', 'понимание, выполнение, точность', 'understanding, execution, accuracy')}`, chips: [{ t: T('Дәрісті ашу', 'Открыть лекцию', 'Open lecture'), u: t.lec ? lecLink(t) : 'teoria.html' }] };
    }
    const qs = (L.q || []).map(([a, b]) => `• ${esc(a)} → ${esc(b)}`);
    const bk = bank(t.id).filter(r => X().norm(r.q).split(' ').some(w => w.length > 4 && X().norm(t.title).includes(w))).slice(0, 5).map(r => `• ${esc(r.q)}\n   A) ${esc(r.c)} ✔  B) ${esc(r.w[0] || '')}  C) ${esc(r.w[1] || '')}  D) ${esc(r.w[2] || '')}`);
    const tips = (L.pts || []).slice(0, 3).map(p => `• ${T('Дұрыс/бұрыс', 'Верно/неверно', 'True/false')}: «${esc(p)}»`);
    return { html: `📝 **${T('Тест жобасы', 'Черновик теста', 'Quiz draft')}: ${esc(t.title)}**\n\n${qs.length ? '**' + T('Дәріс сұрақтары', 'Вопросы лекции', 'Lecture questions') + '**\n' + qs.join('\n') + '\n\n' : ''}${bk.length ? '**' + T('Банктен', 'Из банка', 'From the bank') + '**\n' + bk.join('\n') + '\n\n' : ''}${tips.length ? '**' + T('Тұжырымдардан', 'Из тезисов', 'From key points') + '**\n' + tips.join('\n') + '\n\n' : ''}${T('Дайын сұрақтарды «Кабинет → Сұрақтар банкі» бөлімінде бекітіп, «Тестілер» бөлімінен тапсырма беріңіз.', 'Утвердите вопросы в банке вопросов и выдайте тест.', 'Approve questions in the question bank and assign a test.')}`, chips: [{ t: T('Сұрақтар банкі', 'Банк вопросов', 'Question bank'), u: 'suraktar.html' }, { t: T('Тест беру', 'Выдать тест', 'Assign test'), u: 'tapsyrma.html' }] };
  }

  /* ---------- Басқа пәндер: «менде не бар» және құралдар ---------- */
  function subjectsInfo(q) {
    const { T, esc, norm } = X(); if (!/қандай пән|қай пәндер|пәндер тізім|what subjects|какие предметы|менің пәндерім/.test(norm(q))) return null;
    return { html: `📚 **${T('Сізге қолжетімді пәндер', 'Доступные предметы', 'Your subjects')}:**\n` + mods().map(m => `• **${esc(m.short)}** — ${esc(m.code || '')} · ${topicsOf(m.id).filter(t => t.lec).length}/${topicsOf(m.id).length} ${T('тақырыпта дәріс бар', 'тем с лекциями', 'topics with lectures')}`).join('\n'), chips: mods().slice(0, 4).map(m => ({ t: m.short, u: 'module.html?m=' + m.id })) };
  }

  /* ---------- Негізгі өңдеуші: assistant.js INTENTS-тің басында шақырады ---------- */
  function handle(q) {
    const { norm } = X();
    if (quiz) { const r = answerQuiz(q); if (r) return r; if (!/викторин|quiz|сұрақ қой/.test(norm(q))) return null; }
    if (/^(викторина|квиз|quiz)(\s|$)|мені тексер|сұрақ қой|сұра\b|quiz me|проверь меня|задай вопрос|тест бер\b/.test(norm(q))) { const lq = lectureQuiz(q); if (lq) return lq; return startQuiz(q); }
    for (const f of [codeHelp, teacherTools, lectureQuiz, thisLecture, myMistakes, plan, subjectsInfo]) { const r = f(q); if (r) return r; }
    return null;
  }

  /* ---------- Дауыспен енгізу (Web Speech API, бар болса) ---------- */
  function voice(panel, T) {
    const SR = W.SpeechRecognition || W.webkitSpeechRecognition; if (!SR) return;
    const form = panel.querySelector('.as-form'), inp = panel.querySelector('.as-in'); if (!form || form.querySelector('.as-mic')) return;
    const b = D.createElement('button'); b.type = 'button'; b.className = 'as-send as-mic'; b.setAttribute('aria-label', T('Дауыспен енгізу', 'Голосовой ввод', 'Voice input')); b.style.cssText = 'background:var(--surface-2);color:var(--text);margin-right:6px'; b.innerHTML = '<i class="fa-solid fa-microphone"></i>';
    let rec = null; b.onclick = () => {
      if (rec) { rec.stop(); return; } rec = new SR(); rec.lang = { kk: 'kk-KZ', ru: 'ru-RU', en: 'en-US' }[D.documentElement.lang] || 'kk-KZ'; rec.interimResults = false;
      rec.onresult = e => { inp.value = (e.results[0] || [])[0].transcript; inp.dispatchEvent(new Event('input', { bubbles: true })); };
      rec.onend = () => { rec = null; b.classList.remove('on'); b.style.outline = ''; inp.focus(); }; rec.onerror = () => { rec = null; };
      b.classList.add('on'); b.style.outline = '2px solid var(--cyan)'; try { rec.start(); } catch (e) { rec = null; }
    };
    form.insertBefore(b, form.querySelector('.as-send'));
  }

  /* Ұсыныстар (suggestion chips) контекстке байланысты */
  function suggestions(T) {
    const c = current(), out = [];
    if (c && !c.mod) out.push(T('Осы дәрісті қысқаша айт', 'Кратко об этой лекции', 'Summarise this lecture'), T('Осы тақырып бойынша сұрақ қой', 'Задай вопросы по теме', 'Quiz me on this topic'));
    out.push(T('Викторина', 'Викторина', 'Quiz'), T('Келесі не оқимын?', 'Что изучать дальше?', 'What should I study next?'), T('Менің қателерім', 'Мои ошибки', 'My mistakes'));
    if (isT()) out.push(T('Сабақ жоспары: ' + ((c && !c.mod && c.title) || 'CSS Flexbox'), 'План урока', 'Lesson plan'), T('Тест жаса: ' + ((c && !c.mod && c.title) || 'желі хаттамалары'), 'Составь тест', 'Make a quiz'));
    return out;
  }

  W.AssistantPlus = { kb, handle, voice, suggestions, ctxText, current };
})();
