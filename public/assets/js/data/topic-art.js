/* Тақырыптық суреттер: компьютер құрылғылары, Scratch, АКТ, веб-портал, информатика, AI.
   Әр сурет — 200×200 векторлық (SVG) плитка. Ойындар (2D және 3D) терминге/сұраққа қарай сурет таңдайды:
   TopicArt.forText(мәтін, пакет) → сурет кілті; TopicArt.uri(кілт) → data-URI; TopicArt.image(кілт) → Promise<Image>. */
(function () {
  'use strict';
  const W = '#ffffff', R = (x, y, w, h, f, rx = 0, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${o}/>`;
  const C = (x, y, r, f, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${o}/>`;
  const P = (d, f, o = '') => `<path d="${d}" fill="${f}"${o}/>`;
  const S = (d, s, w = 6, o = '') => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o}/>`;
  const T = (x, y, t, s, f = W, o = '') => `<text x="${x}" y="${y}" font-size="${s}" fill="${f}" text-anchor="middle" font-family="Consolas,Menlo,monospace" font-weight="800"${o}>${t}</text>`;
  const rows = (x, y, n, w, gap, h, f, rx = 3) => Array.from({ length: n }, (_, i) => R(x, y + i * gap, i === n - 1 ? w * 0.6 : w, h, f, rx)).join('');

  /* [түс1, түс2, ішкі сурет] */
  const A = {
    /* ---- Компьютер құрылғылары ---- */
    monitor: ['#38bdf8', '#1d4ed8', R(38, 42, 124, 86, '#e2e8f0', 10) + R(46, 50, 108, 66, '#0f172a', 5) + rows(54, 60, 4, 60, 12, 6, '#22d3ee') + R(92, 128, 16, 20, '#cbd5e1') + R(66, 146, 68, 9, '#e2e8f0', 4)],
    keyboard: ['#a78bfa', '#6d28d9', R(20, 66, 160, 74, '#f1f5f9', 10) + [0, 1, 2].map(r => Array.from({ length: 8 }, (_, i) => R(30 + i * 18, 76 + r * 18, 14, 13, '#64748b', 3)).join('')).join('') + R(52, 130, 96, 8, '#64748b', 3)],
    mouse: ['#34d399', '#047857', R(62, 40, 76, 118, '#f1f5f9', 38) + R(98, 40, 4, 48, '#94a3b8') + R(90, 58, 20, 30, '#475569', 10) + S('M62 88 H138', '#94a3b8', 3)],
    cpu: ['#f59e0b', '#b45309', Array.from({ length: 6 }, (_, i) => R(60 + i * 15, 34, 7, 14, '#fde68a') + R(60 + i * 15, 152, 7, 14, '#fde68a') + R(34, 60 + i * 15, 14, 7, '#fde68a') + R(152, 60 + i * 15, 14, 7, '#fde68a')).join('') + R(50, 50, 100, 100, '#1e293b', 12) + R(66, 66, 68, 68, '#475569', 8) + T(100, 108, 'CPU', 26, '#fde68a')],
    ram: ['#10b981', '#065f46', R(16, 66, 168, 66, '#0f172a', 6) + R(16, 66, 168, 66, '#059669', 6) + [0, 1, 2, 3].map(i => R(30 + i * 38, 76, 30, 34, '#111827', 4) + R(34 + i * 38, 82, 22, 4, '#6b7280')).join('') + Array.from({ length: 16 }, (_, i) => R(20 + i * 10, 122, 6, 12, '#fde68a')).join('') + R(94, 122, 8, 12, '#059669')],
    mb: ['#22c55e', '#166534', R(30, 30, 140, 140, '#15803d', 10) + R(60, 54, 44, 44, '#cbd5e1', 6) + R(68, 62, 28, 28, '#475569', 4) + [0, 1, 2, 3].map(i => R(118 + i * 10, 44, 6, 62, '#111827', 2)).join('') + R(46, 126, 108, 10, '#111827', 3) + R(46, 144, 108, 10, '#111827', 3) + C(52, 80, 7, '#fde68a') + R(110, 116, 40, 6, '#94a3b8')],
    gpu: ['#ef4444', '#7f1d1d', R(14, 66, 172, 66, '#1f2937', 10) + C(66, 99, 26, '#0f172a') + C(66, 99, 9, '#ef4444') + C(134, 99, 26, '#0f172a') + C(134, 99, 9, '#ef4444') + S('M66 78 V120 M45 99 H87', '#ef4444', 3) + S('M134 78 V120 M113 99 H155', '#ef4444', 3) + R(14, 130, 172, 8, '#fde68a', 2)],
    hdd: ['#64748b', '#1e293b', R(34, 38, 132, 124, '#cbd5e1', 12) + C(94, 96, 42, '#475569') + C(94, 96, 24, '#94a3b8') + C(94, 96, 7, '#1e293b') + S('M150 56 L112 92', '#1e293b', 6) + C(150, 56, 6, '#ef4444')],
    ssd: ['#06b6d4', '#155e75', R(40, 56, 120, 88, '#1e293b', 10) + R(52, 68, 38, 24, '#0ea5e9', 4) + R(96, 68, 52, 24, '#0ea5e9', 4) + T(100, 128, 'SSD', 22, '#67e8f9') + R(40, 138, 120, 6, '#fde68a')],
    psu: ['#eab308', '#a16207', R(34, 56, 132, 88, '#cbd5e1', 10) + C(86, 100, 30, '#334155') + C(86, 100, 8, '#e2e8f0') + S('M86 72 V128 M58 100 H114', '#94a3b8', 3) + P('M140 74 L124 104 H138 L130 128 L150 94 H136 Z', '#f59e0b')],
    case: ['#8b5cf6', '#4c1d95', R(58, 28, 84, 144, '#1e293b', 10) + R(68, 40, 64, 56, '#312e81', 6) + C(100, 68, 14, '#a78bfa') + R(68, 108, 64, 8, '#475569', 3) + R(68, 122, 64, 8, '#475569', 3) + C(100, 150, 8, '#34d399')],
    router: ['#0ea5e9', '#0369a1', S('M60 112 V56 M140 112 V56', '#e2e8f0', 7) + R(26, 112, 148, 38, '#f1f5f9', 10) + [0, 1, 2, 3].map(i => C(54 + i * 24, 131, 5, i < 3 ? '#22c55e' : '#f59e0b')).join('') + S('M82 44 q18 -16 36 0 M92 34 q8 -7 16 0', '#fde68a', 5)],
    printer: ['#f97316', '#9a3412', R(56, 40, 88, 38, '#f1f5f9', 4) + R(30, 76, 140, 54, '#e2e8f0', 10) + R(54, 112, 92, 46, '#fff', 3) + rows(62, 120, 3, 76, 10, 4, '#94a3b8') + C(150, 92, 5, '#22c55e')],
    laptop: ['#6366f1', '#3730a3', R(46, 46, 108, 74, '#e2e8f0', 8) + R(54, 54, 92, 58, '#0f172a', 4) + rows(60, 62, 3, 50, 12, 5, '#a5b4fc') + P('M30 128 H170 L160 148 H40 Z', '#cbd5e1')],
    usb: ['#14b8a6', '#0f766e', R(72, 32, 56, 52, '#e2e8f0', 6) + R(80, 42, 14, 10, '#475569') + R(106, 42, 14, 10, '#475569') + R(66, 84, 68, 78, '#0f172a', 12) + C(100, 126, 9, '#2dd4bf')],
    /* ---- АКТ ---- */
    cloud: ['#38bdf8', '#2563eb', P('M56 136 a30 30 0 0 1 4 -60 a40 40 0 0 1 76 -8 a32 32 0 0 1 6 68 Z', '#f8fafc') + S('M100 142 V96 M80 114 L100 94 L120 114', '#2563eb', 9)],
    spreadsheet: ['#22c55e', '#15803d', R(30, 36, 140, 128, '#f8fafc', 10) + R(30, 36, 140, 26, '#16a34a', 10) + S('M30 88 H170 M30 114 H170 M30 140 H170 M78 62 V164 M124 62 V164', '#cbd5e1', 3) + R(84, 118, 14, 18, '#22c55e') + R(130, 98, 14, 38, '#f59e0b')],
    chart: ['#f472b6', '#be185d', R(30, 34, 140, 132, '#fdf2f8', 12) + R(48, 108, 20, 42, '#ec4899', 3) + R(78, 82, 20, 68, '#a855f7', 3) + R(108, 96, 20, 54, '#6366f1', 3) + R(138, 60, 20, 90, '#14b8a6', 3) + S('M46 96 L84 68 L118 82 L156 46', '#f59e0b', 5)],
    document: ['#3b82f6', '#1e3a8a', P('M50 28 H114 L152 66 V172 H50 Z', '#f8fafc') + P('M114 28 V66 H152 Z', '#93c5fd') + rows(64, 82, 5, 74, 18, 8, '#94a3b8')],
    presentation: ['#f97316', '#c2410c', R(26, 36, 148, 96, '#fff7ed', 8) + C(70, 84, 26, '#fb923c') + P('M70 84 V58 A26 26 0 0 1 96 84 Z', '#c2410c') + R(110, 66, 50, 8, '#fdba74', 3) + R(110, 84, 40, 8, '#fdba74', 3) + R(110, 102, 30, 8, '#fdba74', 3) + S('M100 132 V164 M80 166 H120', '#fff7ed', 7)],
    mindmap: ['#a855f7', '#6b21a8', S('M100 100 L42 50 M100 100 L162 48 M100 100 L40 152 M100 100 L162 150 M100 100 L100 36', '#e9d5ff', 5) + C(100, 100, 22, '#f5d0fe') + [[42, 50], [162, 48], [40, 152], [162, 150], [100, 36]].map(p => C(p[0], p[1], 13, '#fff')).join('')],
    email: ['#ef4444', '#b91c1c', R(30, 52, 140, 96, '#fff', 12) + S('M34 60 L100 112 L166 60', '#ef4444', 8) + C(158, 56, 14, '#fde68a')],
    shield: ['#10b981', '#047857', P('M100 26 L158 48 V100 C158 138 130 160 100 174 C70 160 42 138 42 100 V48 Z', '#f0fdf4') + S('M72 100 L94 124 L132 78', '#059669', 12)],
    folder: ['#fbbf24', '#b45309', P('M26 64 q0 -12 12 -12 H78 L92 68 H162 q12 0 12 12 V148 q0 12 -12 12 H38 q-12 0 -12 -12 Z', '#fff7ed') + R(26, 82, 148, 78, '#fde68a', 12)],
    search: ['#64748b', '#0f172a', C(88, 88, 40, 'none', ` stroke="#fff" stroke-width="12"`) + S('M118 118 L162 162', '#fde68a', 16) + S('M70 80 a22 22 0 0 1 20 -14', '#7dd3fc', 6)],
    /* ---- Веб ---- */
    browser: ['#6366f1', '#312e81', R(22, 34, 156, 132, '#f8fafc', 12) + R(22, 34, 156, 28, '#c7d2fe', 12) + C(40, 48, 5, '#ef4444') + C(56, 48, 5, '#f59e0b') + C(72, 48, 5, '#22c55e') + R(88, 41, 78, 14, '#fff', 7) + R(36, 76, 60, 48, '#a5b4fc', 6) + rows(106, 78, 4, 56, 14, 7, '#94a3b8') + R(36, 134, 128, 18, '#c7d2fe', 6)],
    globe: ['#0ea5e9', '#075985', C(100, 100, 62, '#e0f2fe') + S('M38 100 H162 M100 38 q-34 62 0 124 M100 38 q34 62 0 124 M48 70 H152 M48 130 H152', '#0284c7', 4)],
    code: ['#0f766e', '#0f172a', S('M70 66 L34 100 L70 134', '#5eead4', 12) + S('M130 66 L166 100 L130 134', '#5eead4', 12) + S('M112 52 L88 148', '#fde68a', 11)],
    link: ['#8b5cf6', '#5b21b6', R(24, 78, 84, 44, 'none', 22, ` stroke="#fff" stroke-width="12" transform="rotate(-30 66 100)"`) + R(92, 78, 84, 44, 'none', 22, ` stroke="#fde68a" stroke-width="12" transform="rotate(-30 134 100)"`)],
    server: ['#475569', '#0f172a', [0, 1, 2].map(i => R(34, 36 + i * 44, 132, 36, '#e2e8f0', 8) + C(54, 54 + i * 44, 5, i === 1 ? '#f59e0b' : '#22c55e') + R(86, 50 + i * 44, 60, 8, '#94a3b8', 3)).join('')],
    wifi: ['#06b6d4', '#0e7490', S('M36 84 q64 -56 128 0 M58 108 q42 -36 84 0 M80 132 q20 -16 40 0', '#fff', 11) + C(100, 152, 9, '#fde68a')],
    wireframe: ['#ec4899', '#9d174d', R(26, 34, 148, 132, '#fdf2f8', 10) + R(36, 44, 128, 22, '#f9a8d4', 5) + R(36, 76, 36, 80, '#fbcfe8', 5) + R(80, 76, 84, 36, '#f9a8d4', 5) + R(80, 120, 38, 36, '#fbcfe8', 5) + R(126, 120, 38, 36, '#fbcfe8', 5)],
    cursor: ['#f43f5e', '#9f1239', P('M58 34 L58 150 L88 122 L110 168 L132 158 L110 114 L150 114 Z', '#fff') + S('M58 34 L58 150 L88 122 L110 168 L132 158 L110 114 L150 114 Z', '#fde68a', 4)],
    /* ---- Scratch ---- */
    cat: ['#fb923c', '#c2410c', P('M52 82 L58 34 L88 62 Z M148 82 L142 34 L112 62 Z', '#fbbf24') + C(100, 104, 52, '#fbbf24') + C(80, 98, 8, '#1e293b') + C(120, 98, 8, '#1e293b') + P('M92 116 L108 116 L100 126 Z', '#be123c') + S('M100 126 q-8 12 -20 8 M100 126 q8 12 20 8', '#1e293b', 4) + S('M60 112 L28 106 M60 122 L30 130 M140 112 L172 106 M140 122 L170 130', '#fff', 3)],
    blocks: ['#4c97ff', '#2759c9', R(36, 38, 108, 34, '#ffab19', 8) + R(50, 64, 28, 12, '#ffab19', 3) + R(36, 84, 128, 34, '#4c97ff', 8, ` stroke="#fff" stroke-width="3"`) + R(50, 110, 28, 12, '#4c97ff', 3) + R(36, 130, 100, 34, '#59c059', 8) + T(90, 56, 'жүр', 18, '#fff') + T(100, 106, 'айтады', 18, '#fff') + T(86, 152, 'қайтала', 18, '#fff')],
    flag: ['#22c55e', '#166534', R(56, 34, 8, 134, '#f1f5f9', 3) + P('M64 40 H150 L128 70 L150 100 H64 Z', '#fff') + P('M64 40 H146 L126 70 L146 100 H64 Z', '#4ade80')],
    loop: ['#f59e0b', '#b45309', S('M52 100 a48 48 0 0 1 90 -22', '#fff', 11) + P('M158 56 V100 H116 Z', '#fff') + S('M148 100 a48 48 0 0 1 -90 22', '#fde68a', 11) + P('M42 144 V100 H84 Z', '#fde68a')],
    palette: ['#ec4899', '#7e22ce', P('M100 32 C54 32 28 66 30 104 C32 142 62 168 100 168 C118 168 122 156 114 146 C106 136 112 124 128 124 H146 C164 124 174 110 170 92 C164 56 138 32 100 32 Z', '#fdf4ff') + C(66, 88, 11, '#ef4444') + C(96, 66, 11, '#f59e0b') + C(130, 74, 11, '#22c55e') + C(70, 126, 11, '#3b82f6')],
    music: ['#0ea5e9', '#7c3aed', S('M84 128 V50 L146 38 V116', '#fff', 10) + C(70, 130, 18, '#fff') + C(132, 118, 18, '#fde68a')],
    /* ---- Информатика ---- */
    binary: ['#0f172a', '#1e1b4b', T(100, 76, '0 1 0 1', 34, '#22d3ee') + T(100, 116, '1 0 1 1', 34, '#a78bfa') + T(100, 156, '0 0 1 0', 34, '#34d399')],
    flowchart: ['#14b8a6', '#115e59', R(66, 30, 68, 30, '#fff', 15) + S('M100 60 V76', '#fff', 5) + P('M100 76 L146 104 L100 132 L54 104 Z', '#fde68a') + S('M100 132 V148', '#fff', 5) + R(60, 148, 80, 28, '#fff', 6) + S('M146 104 H168 V162 H140', '#fff', 5)],
    gear: ['#a855f7', '#581c87', Array.from({ length: 8 }, (_, i) => R(92, 24, 16, 30, '#f5d0fe', 4, ` transform="rotate(${i * 45} 100 100)"`)).join('') + C(100, 100, 52, '#f5d0fe') + C(100, 100, 24, '#7e22ce')],
    db: ['#3b82f6', '#1e3a8a', `<ellipse cx="100" cy="56" rx="54" ry="20" fill="#bfdbfe"/>` + R(46, 56, 108, 88, '#60a5fa') + `<ellipse cx="100" cy="144" rx="54" ry="20" fill="#3b82f6"/>` + `<ellipse cx="100" cy="100" rx="54" ry="20" fill="none" stroke="#bfdbfe" stroke-width="4"/>` + `<ellipse cx="100" cy="56" rx="54" ry="20" fill="#dbeafe"/>`],
    calc: ['#f59e0b', '#92400e', R(48, 28, 104, 144, '#1f2937', 14) + R(58, 40, 84, 30, '#a7f3d0', 6) + [0, 1, 2].map(r => [0, 1, 2].map(c => R(58 + c * 29, 82 + r * 28, 24, 22, c === 2 ? '#f59e0b' : '#e2e8f0', 5)).join('')).join('')],
    brain: ['#8b5cf6', '#1e1b4b', R(52, 52, 96, 96, '#1e1b4b', 14, ` stroke="#c4b5fd" stroke-width="5"`) + T(100, 116, 'AI', 44, '#e9d5ff') + Array.from({ length: 4 }, (_, i) => S(`M${70 + i * 20} 52 V32 M${70 + i * 20} 148 V168 M52 ${70 + i * 20} H32 M148 ${70 + i * 20} H168`, '#c4b5fd', 5)).join('') + C(32, 32, 5, '#22d3ee') + C(168, 168, 5, '#f472b6')],
    robot: ['#06b6d4', '#164e63', R(48, 62, 104, 82, '#e0f2fe', 16) + S('M100 62 V38', '#e0f2fe', 6) + C(100, 34, 8, '#f43f5e') + C(76, 98, 14, '#0f172a') + C(124, 98, 14, '#0f172a') + C(76, 98, 6, '#22d3ee') + C(124, 98, 6, '#22d3ee') + R(76, 122, 48, 8, '#0f172a', 4) + R(36, 88, 12, 28, '#7dd3fc', 4) + R(152, 88, 12, 28, '#7dd3fc', 4)],
    bulb: ['#facc15', '#a16207', C(100, 86, 46, '#fef9c3') + R(80, 126, 40, 12, '#cbd5e1', 3) + R(86, 140, 28, 12, '#94a3b8', 4) + S('M88 100 L100 84 L112 100 M100 84 V126', '#f59e0b', 5) + S('M100 22 V12 M44 40 L36 32 M156 40 L164 32', '#fff', 5)],
    book: ['#14b8a6', '#115e59', P('M100 56 C80 44 52 44 30 52 V148 C52 140 80 140 100 152 Z', '#f0fdfa') + P('M100 56 C120 44 148 44 170 52 V148 C148 140 120 140 100 152 Z', '#ccfbf1') + S('M100 56 V152', '#14b8a6', 4) + rows(46, 70, 4, 44, 16, 5, '#5eead4') + rows(112, 70, 4, 44, 16, 5, '#5eead4')]
  };

  /* Мәтін → сурет кілті (қазақша/орысша/ағылшынша түбірлер) */
  const RULES = [
    [/микропроцессор|процессор|\bcpu\b|ядро|такт/i, 'cpu'], [/жедел жад|\bram\b|оператив|озу|жад\b|память|memory/i, 'ram'], [/аналық|материнск|motherboard|чипсет|плата/i, 'mb'],
    [/бейнекарта|видеокарт|\bgpu\b|графикалық/i, 'gpu'], [/\bssd\b|\bhdd\b|қатты диск|жинақтауыш|накопител|винчестер/i, 'hdd'], [/қорек|питани|\bpsu\b/i, 'psu'], [/жүйелік блок|системн\w* блок|корпус/i, 'case'],
    [/монитор|дисплей|экран|display|пиксел/i, 'monitor'], [/пернетақта|клавиатур|keyboard/i, 'keyboard'], [/тінтуір|мышь|мыш|mouse|манипулятор/i, 'mouse'], [/принтер|басып шығар|печат/i, 'printer'],
    [/ноутбук|laptop|планшет|смартфон/i, 'laptop'], [/роутер|маршрутизатор|router|wi-?fi|желі|сеть|network|ip[- ]?мекен/i, 'router'], [/флеш|flash|\busb\b/i, 'usb'],
    [/бұлт|облак|cloud|google drive|onedrive/i, 'cloud'], [/кесте|таблиц|excel|spreadsheet|формул/i, 'spreadsheet'], [/диаграмм|график|chart|статистик/i, 'chart'],
    [/\bword\b|мәтіндік|құжат|документ|редактор|реферат/i, 'document'], [/презентац|слайд|powerpoint|slide/i, 'presentation'], [/ой картасы|майнд|mind ?map|интеллект-карт/i, 'mindmap'],
    [/пошта|e-?mail|письм|электрондық хат/i, 'email'], [/қауіпсіз|шифр|құпия|пароль|құпиясөз|вирус|фишинг|брандмауэр|защит|безопас|security|антивирус|\bvpn\b/i, 'shield'],
    [/папка|файл|каталог|folder|мұрағат|архив/i, 'folder'], [/іздеу|поиск|search|поисков/i, 'search'],
    [/гиперсілтеме|сілтеме|ссылк|\burl\b|hyperlink/i, 'link'], [/сервер|server|хостинг|домен|\bdns\b/i, 'server'], [/дизайн|макет|wireframe|интерфейс|\bux\b|\bui\b|кэнва|canva/i, 'wireframe'],
    [/\bhtml\b|\bcss\b|javascript|тег\b|скрипт/i, 'code'], [/браузер|browser|веб-?сайт|сайт|веб-?бет|веб-?портал|портал|страниц|\bweb\b|\bвеб/i, 'browser'], [/интернет|глобал|всемирн/i, 'globe'],
    [/scratch|скретч|спрайт|sprite|кейіпкер|мысық/i, 'cat'], [/жалау|green flag|флаг/i, 'flag'], [/цикл|қайтала|loop|repeat|бұтақтал/i, 'loop'], [/блок|команда|block/i, 'blocks'],
    [/костюм|кескін|палитра|түс|цвет|боя/i, 'palette'], [/дыбыс|музык|sound|звук/i, 'music'], [/екілік|двоичн|binary|\bбит\b|байт|\bbit\b|санау жүйе|система счисл/i, 'binary'],
    [/алгоритм|блок-схема|algorithm|flowchart|схема/i, 'flowchart'], [/деректер қоры|база данных|database|\bsql\b|деректер базасы/i, 'db'], [/калькулятор|есептеу|вычисл|calc/i, 'calc'],
    [/жасанды интеллект|нейрон|\bai\b|\bml\b|машиналық оқыт|искусственн|нейро|модель|промпт|prompt|llm/i, 'brain'], [/робот|чат-?бот|\bbot\b/i, 'robot'],
    [/код|программа|программир|кодтау|python|питон|code/i, 'code'], [/идея|жоба|шығарм|креатив|творч|проект/i, 'bulb'], [/кітап|оқулық|теория|book/i, 'book'], [/ақпарат|информатика|информац|мәлімет/i, 'gear'], [/курсор|нұсқағыш|cursor/i, 'cursor'], [/компьютер/i, 'monitor']
  ];
  const SETS = {
    akt: ['cloud', 'spreadsheet', 'document', 'presentation', 'mindmap', 'email', 'shield', 'folder', 'search', 'chart'],
    komp: ['cpu', 'ram', 'mb', 'gpu', 'hdd', 'psu', 'case', 'monitor', 'keyboard', 'mouse', 'router', 'printer', 'laptop', 'usb', 'ssd'],
    web: ['browser', 'globe', 'code', 'link', 'server', 'wifi', 'wireframe', 'cursor', 'search'],
    scratch: ['cat', 'blocks', 'flag', 'loop', 'palette', 'music', 'code', 'bulb'],
    inf: ['binary', 'flowchart', 'gear', 'db', 'calc', 'code', 'book', 'bulb', 'laptop'],
    ai: ['brain', 'robot', 'bulb', 'db', 'shield', 'code'],
    _: ['bulb', 'book', 'gear', 'search', 'chart', 'mindmap']
  };
  const HERO = { akt: 'spreadsheet', komp: 'mb', web: 'browser', scratch: 'cat', inf: 'binary', ai: 'brain' };
  const hash = s => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const setOf = pid => SETS[pid] || SETS[String(pid || '').replace(/^(sample|custom)-.*/, '_')] || SETS._;

  function forText(text, packId) {
    const t = String(text || '');
    const hit = RULES.find(([re]) => re.test(t));
    /* Пән ішіндегі суреттер басымдау: ереже табылса да, ол пәннің жиынында болмаса — пән жиыны бойынша таңдаймыз */
    const set = setOf(packId);
    if (hit && (set === SETS._ || set.includes(hit[1]) || !SETS[packId])) return hit[1];
    return set[hash(t) % set.length];
  }
  function svg(key) {
    const a = A[key] || A.bulb;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a[0]}"/><stop offset="1" stop-color="${a[1]}"/></linearGradient><radialGradient id="hl" cx=".25" cy=".2" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="200" height="200" rx="34" fill="url(#bg)"/><rect width="200" height="200" rx="34" fill="url(#hl)"/>${a[2]}</svg>`;
  }
  const uris = {}, imgs = {};
  const uri = key => uris[key] || (uris[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(key)));
  const image = key => imgs[key] || (imgs[key] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = uri(key); }));
  const hero = packId => HERO[packId] || setOf(packId)[0];
  const tag = (key, cls = '', alt = '') => `<img class="${cls}" src="${uri(key)}" alt="${alt}" loading="lazy" draggable="false">`;

  window.TopicArt = { sets: SETS, keys: Object.keys(A), svg, uri, image, forText, hero, tag, setOf, names: { cpu: 'Процессор', ram: 'Жедел жад', mb: 'Аналық плата', gpu: 'Бейнекарта', hdd: 'Қатты диск', ssd: 'SSD', psu: 'Қорек блогы', case: 'Жүйелік блок', monitor: 'Монитор', keyboard: 'Пернетақта', mouse: 'Тінтуір', router: 'Желі', printer: 'Принтер', laptop: 'Ноутбук', usb: 'USB', cloud: 'Бұлт', spreadsheet: 'Кесте', chart: 'Диаграмма', document: 'Құжат', presentation: 'Презентация', mindmap: 'Ой картасы', email: 'Пошта', shield: 'Қауіпсіздік', folder: 'Папка', search: 'Іздеу', browser: 'Браузер', globe: 'Интернет', code: 'Код', link: 'Сілтеме', server: 'Сервер', wifi: 'Wi-Fi', wireframe: 'Дизайн', cursor: 'Курсор', cat: 'Scratch', blocks: 'Блоктар', flag: 'Іске қосу', loop: 'Цикл', palette: 'Түс', music: 'Дыбыс', binary: 'Екілік код', flowchart: 'Алгоритм', gear: 'Информатика', db: 'Деректер қоры', calc: 'Есептеу', brain: 'AI', robot: 'Робот', bulb: 'Идея', book: 'Теория' } };
})();
