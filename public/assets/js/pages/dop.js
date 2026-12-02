(function () {
  const { $, $$, esc, reveal } = Portal;
  const P = { free: 'тегін', freemium: 'freemium', open: 'ашық код' };

  /* p: баға түрі; платформа деректері */
  const PLATFORM_GROUPS = [
    { t: 'Бейнемонтаж', ic: 'fa-film', c: '#fb923c', items: [
      ['DaVinci Resolve', 'https://www.blackmagicdesign.com/products/davinciresolve', 'free', 'Кәсіби монтаж, түс түзету және дыбыспен жұмыс — тегін нұсқасы да өте күшті.'],
      ['CapCut', 'https://www.capcut.com/', 'freemium', 'Бастаушыларға ыңғайлы онлайн/мобильді монтаж, автоматты субтитр мен шаблондар.'],
      ['Clipchamp', 'https://clipchamp.com/', 'freemium', 'Microsoft-тың браузердегі бейнемонтажы, дауыс беру мен субтитр құралдарымен.'],
      ['Kdenlive', 'https://kdenlive.org/', 'open', 'Көп тректі сызықтық емес монтаждың ашық кодты бағдарламасы.'],
      ['Shotcut', 'https://shotcut.org/', 'open', 'Жеңіл, көп форматты қолдайтын тегін бейне редактор.'],
      ['OpenShot', 'https://www.openshot.org/', 'open', 'Қарапайым интерфейсті ашық кодты бейне редактор.']
    ] },
    { t: 'Графикалық дизайн', ic: 'fa-palette', c: '#f472b6', items: [
      ['Canva', 'https://www.canva.com/', 'freemium', 'Постер, презентация, әлеуметтік желі контентін жасайтын қарапайым онлайн платформа.'],
      ['Figma', 'https://www.figma.com/', 'freemium', 'UI/UX дизайн және бірлесіп жұмыс істеуге арналған заманауи құрал.'],
      ['Photopea', 'https://www.photopea.com/', 'freemium', 'Браузердегі Photoshop-қа ұқсас редактор; PSD файлдарын ашады.'],
      ['GIMP', 'https://www.gimp.org/', 'open', 'Растрлық суретті өңдеуге арналған ашық кодты редактор.'],
      ['Krita', 'https://krita.org/', 'open', 'Цифрлық сурет салу мен иллюстрацияға арналған тегін бағдарлама.'],
      ['Inkscape', 'https://inkscape.org/', 'open', 'Векторлық графика, логотип және иллюстрация жасауға арналған ашық кодты редактор.'],
      ['Penpot', 'https://penpot.app/', 'open', 'Дизайнер мен әзірлеушіге арналған ашық кодты дизайн және прототип платформасы.']
    ] },
    { t: 'Веб-дизайн және веб-әзірлеу', ic: 'fa-globe', c: '#22d3ee', items: [
      ['Visual Studio Code', 'https://code.visualstudio.com/', 'free', 'Кез келген тілде код жазуға арналған ең танымал тегін код редакторы.'],
      ['GitHub Pages', 'https://pages.github.com/', 'free', 'Статикалық сайтты (HTML/CSS/JS) тегін жариялау қызметі.'],
      ['Wix', 'https://www.wix.com/', 'freemium', 'Сайтты тез әрі оңай құруға мүмкіндік беретін конструктор, AI-көмекшісі бар.'],
      ['WordPress', 'https://wordpress.org/', 'open', 'Сайт жасаудың кең тараған әрі икемді жүйесі (ашық код).'],
      ['Webflow', 'https://webflow.com/', 'freemium', 'Дизайн мен кодтауды біріктіретін визуалды веб-платформа.'],
      ['CodePen', 'https://codepen.io/', 'freemium', 'HTML/CSS/JS-ті браузерде жазып, нәтижесін бірден көру ортасы.'],
      ['Netlify', 'https://www.netlify.com/', 'freemium', 'Сайтты бірнеше минутта жариялауға арналған хостинг платформасы.']
    ] },
    { t: '3D модельдеу', ic: 'fa-cube', c: '#34d399', items: [
      ['Blender', 'https://www.blender.org/', 'open', 'Тегін әрі кәсіби деңгейдегі 3D модельдеу, анимация және визуализация бағдарламасы.'],
      ['Tinkercad', 'https://www.tinkercad.com/', 'free', 'Бастаушыларға арналған қарапайым 3D модельдеу онлайн-платформасы.'],
      ['SketchUp Free', 'https://app.sketchup.com/', 'freemium', 'Архитектура мен интерьер дизайнына арналған 3D құралдың веб-нұсқасы.'],
      ['Spline', 'https://spline.design/', 'freemium', 'Браузерде интерактивті 3D сахналар жасау.'],
      ['Meshy', 'https://www.meshy.ai/', 'freemium', 'Мәтіннен немесе суреттен 3D модель жасайтын AI-құрал.']
    ] },
    { t: 'Бұлттық технологиялар және бірлесіп жұмыс', ic: 'fa-cloud', c: '#7c5cff', items: [
      ['Google Workspace', 'https://workspace.google.com/', 'freemium', 'Drive, Docs, Sheets, Slides, Forms — құжаттарды бұлтта бірлесіп өңдеу.'],
      ['Microsoft 365 (веб)', 'https://www.microsoft365.com/', 'freemium', 'Word, Excel, PowerPoint және OneDrive-тың тегін веб-нұсқалары.'],
      ['Notion', 'https://www.notion.so/', 'freemium', 'Жазба, жоба және білім қорын бір жерде жүргізуге арналған жұмыс кеңістігі.'],
      ['Miro', 'https://miro.com/', 'freemium', 'Ой картасы мен командалық жұмысқа арналған виртуалды тақта.'],
      ['Trello', 'https://trello.com/', 'freemium', 'Канбан тақтасы арқылы тапсырмаларды басқару.']
    ] }
  ];

  const LEARN_GROUPS = [
    { t: 'Интерактивті тапсырма, тест және тақта', ic: 'fa-puzzle-piece', c: '#34d399', items: [
      ['LearningApps', 'https://learningapps.org/', 'free', 'Интерактивті оқу-әдістемелік қосымшалар жасау және дайындарын қолдану.'],
      ['Padlet', 'https://padlet.com/', 'freemium', 'Онлайн сабақтарға арналған виртуалды тақта.'],
      ['Xmind', 'https://xmind.ai/', 'freemium', 'Ой карталарын жасайтын онлайн тақта, AI көмекшісімен.'],
      ['Kahoot!', 'https://kahoot.com/', 'freemium', 'Викторина түріндегі интерактивті тест және сынып ойындары.'],
      ['Quizizz (Wayground)', 'https://wayground.com/', 'freemium', 'Ойын форматындағы тапсырмалар мен нәтижелер талдауы.'],
      ['Wordwall', 'https://wordwall.net/', 'freemium', 'Сөзжұмбақ, лото, жұптау — интерактивті ойын шаблондары.'],
      ['Genially', 'https://genially.com/', 'freemium', 'Интерактивті презентация, инфографика және ойындар.']
    ] },
    { t: 'Оқу үдерісін басқару және бейне байланыс', ic: 'fa-video', c: '#22d3ee', items: [
      ['Google Classroom', 'https://classroom.google.com/', 'free', 'Тапсырма беру, жинау, бағалау және кері байланыс орнату.'],
      ['Moodle', 'https://moodle.org/', 'open', 'Ашық кодты оқыту жүйесі (LMS): курстар, тесттер, форумдар.'],
      ['Microsoft Teams', 'https://www.microsoft.com/microsoft-teams/', 'freemium', 'Сабақ, чат және файл алмасуды біріктіретін платформа.'],
      ['Google Meet', 'https://meet.google.com/', 'freemium', 'Онлайн сабақ пен кездесуге арналған бейне байланыс.'],
      ['Zoom', 'https://zoom.us/', 'freemium', 'Бейнеконференция мен вебинарлар.']
    ] },
    { t: 'AI негізіндегі білім беру құралдары', ic: 'fa-robot', c: '#a78bfa', items: [
      ['Gamma', 'https://gamma.app/', 'freemium', 'Презентация, құжат және веб-бет жасайтын AI-дизайн платформасы.'],
      ['NotebookLM', 'https://notebooklm.google/', 'freemium', 'Құжат бойынша сұрақ-жауап, конспект және аудио-түйіндеме.'],
      ['Mindsmith', 'https://www.mindsmith.ai/', 'freemium', 'AI арқылы интерактивті оқу модульдерін құрастыру.'],
      ['D-ID', 'https://www.d-id.com/', 'freemium', 'Суретті сөйлейтін аватарға айналдыру; бет-әлпет анимациясы.'],
      ['Renderforest', 'https://www.renderforest.com/', 'freemium', 'Бейне, анимация, логотип және сайт жасауға арналған платформа.'],
      ['Kling AI', 'https://klingai.com/', 'freemium', 'Анимация мен бейне жасауға арналған AI-платформа.'],
      ['Nano Banana (Gemini)', 'https://gemini.google.com/', 'freemium', 'Gemini ішіндегі сурет жасау және суретке өзгеріс енгізу мүмкіндігі (толық тізім — «AI құралдары» бетінде).']
    ] },
    { t: 'Бағдарламалау және ойын жобалау', ic: 'fa-gamepad', c: '#fb923c', items: [
      ['Scratch', 'https://scratch.mit.edu/', 'free', 'Визуалды бағдарламалау ортасы: ойын мен анимация жобалау.'],
      ['MIT App Inventor', 'https://appinventor.mit.edu/', 'free', 'Блоктар арқылы Android қосымшасын жасау.'],
      ['Code.org', 'https://code.org/', 'free', 'Бағдарламалау мен AI негіздері бойынша тегін сабақтар.'],
      ['freeCodeCamp', 'https://www.freecodecamp.org/', 'free', 'Веб-әзірлеу, Python және деректер бойынша тегін курстар.']
    ] },
    { t: 'Қазақстандық білім ресурстары', ic: 'fa-flag', c: '#facc15', items: [
      ['Bilimland', 'https://bilimland.kz/', 'freemium', 'Қазақстандық білім беру платформасы: оқу материалдары мен курстар.'],
      ['Daryn Online', 'https://daryn.online/', 'freemium', 'Қазақстандық онлайн-мектеп және оқу материалдары.'],
      ['Күнделік (Kundelik)', 'https://kundelik.kz/', 'free', 'Электронды күнделік пен журнал жүйесі.'],
      ['eGov.kz', 'https://egov.kz/', 'free', 'Электрондық үкімет порталы: мемлекеттік қызметтер.']
    ] }
  ];

  const ALT = [
    ['Adobe Premiere Pro', 'Кәсіби бейнемонтаж', 'DaVinci Resolve, Kdenlive, Shotcut'],
    ['Final Cut Pro', 'macOS бейнемонтажы', 'DaVinci Resolve, CapCut'],
    ['Adobe Photoshop', 'Фото өңдеу және графика', 'Photopea, GIMP, Krita'],
    ['CorelDRAW / Illustrator', 'Векторлық графика', 'Inkscape, Penpot, Figma'],
    ['Autodesk Maya', '3D модельдеу және анимация', 'Blender, Tinkercad'],
    ['Microsoft Office (ақылы)', 'Мәтін, кесте, презентация', 'Google Docs/Sheets/Slides, LibreOffice'],
    ['Adobe Express / Premium Canva', 'Дизайн шаблондары', 'Canva (тегін жоспар), Penpot']
  ];

  const group = g => `<div class="cat-title reveal"><div class="ico sm" style="--c:${g.c}"><i class="fa-solid ${g.ic}"></i></div><h3>${esc(g.t)}</h3></div>
    <div class="grid auto-grid" data-stagger>${g.items.map(([n, u, p, d]) => `
      <a class="card plat lift" href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="color:inherit">
        <div class="ico sm" style="--c:${g.c}"><i class="fa-solid ${g.ic}"></i></div>
        <div><h4>${esc(n)}</h4><p>${esc(d)}</p><div class="meta"><span class="badge ${p}">${P[p]}</span></div></div></a>`).join('')}</div>`;

  $('#platGroups').innerHTML = PLATFORM_GROUPS.map(group).join('');
  $('#learnGroups').innerHTML = LEARN_GROUPS.map(group).join('');
  $('#altBody').innerHTML = ALT.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('');

  const L = window.PORTAL_LINKS;
  $('#linkGrid').innerHTML = [
    ['fa-envelope', '#fb923c', 'Кері байланыс', 'Пікір, ұсыныс және сұрақтарды Google кестесі арқылы жіберіңіз.', L.feedback, true],
    ['fa-file-lines', '#7c5cff', 'Оқу жұмыс жоспары', 'Жылдық жұмыс жоспарлары бөлімі (порталда).', 'zhyldyk.html', false],
    ['fa-building-columns', '#22d3ee', 'Dara Bilim', 'Колледждің электронды журнал жүйесі: бағалар, оқу үлгерімі.', L.daraBilim, true],
    ['fa-folder-open', '#34d399', 'Қосымша материал', 'Қосымша оқу материалдары (Google Drive).', L.extra, true],
    ['fa-robot', '#f472b6', 'AI құралдары каталогы', 'Тегін жасанды интеллект құралдары, промпттар, қауіпсіздік ережелері.', 'ai-tools.html', false],
    ['fa-square-poll-horizontal', '#facc15', 'Тест генераторы', 'Пән мен сұрақ санын таңдап, тест тапсырыңыз.', 'test.html', false],
    ['fa-wand-magic-sparkles', '#38bdf8', 'Тапсырма генераторы', 'Пән, сан және деңгей бойынша практикалық жұмыс құрастыру.', 'tapsyrma.html', false]
  ].map(([ic, c, t, d, u, ext]) => `<a class="card plat lift" href="${esc(u)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''} style="color:inherit"><div class="ico sm" style="--c:${c}"><i class="fa-solid ${ic}"></i></div><div><h4>${t}</h4><p>${d}</p></div></a>`).join('');

  /* Табтар (+ #bagyt хэш) */
  function show(id) {
    $$('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
    $$('.tab-panel').forEach(p => p.classList.toggle('on', p.id === 'p-' + id));
    reveal();
  }
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; show(b.dataset.tab); history.replaceState(null, '', '#' + b.dataset.tab); });
  const h = location.hash.slice(1); if (['plat', 'learn', 'bagyt', 'links'].includes(h)) show(h);
  reveal();
})();
