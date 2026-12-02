/* Загружает студентов и группы из базы данных (SQLite) вместо статических accounts.js / groups.js.
   Подключается ПОСЛЕ accounts.js и groups.js и ДО custom-data.js.
   Если сервер недоступен — ничего не меняет, сайт работает по-старому (статические файлы + localStorage). */
(function () {
  'use strict';
  var XK = 'portal_extra_students_v1', XG = 'portal_groups_x_v1', FLAG = 'portal_db_migrated_v1';

  function call(method, url, body) {
    var x = new XMLHttpRequest();
    x.open(method, url, false); // синхронно: данные нужны до запуска остальных скриптов
    if (body !== undefined) x.setRequestHeader('Content-Type', 'application/json');
    x.send(body === undefined ? null : JSON.stringify(body));
    if (x.status < 200 || x.status >= 300) throw new Error(method + ' ' + url + ' → ' + x.status);
    return JSON.parse(x.responseText);
  }
  function rd(k) { try { return (JSON.parse(localStorage.getItem(k)) || []).filter(function (r) { return r && !r.del; }); } catch (e) { return []; } }
  function guid(id) { return 'grp_' + Array.from(new TextEncoder().encode(String(id))).map(function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }

  try {
    /* Один раз: то, что уже было добавлено в этом браузере (localStorage), переезжает в базу.
       Запись в базу доступна только учителю с сессией; пока её нет — перенос откладывается, локальные данные не трогаем. */
    var local = { students: rd(XK), groups: rd(XG).filter(function (r) { return r.id; }) };
    if (!localStorage.getItem(FLAG)) {
      if (!local.students.length && !local.groups.length) localStorage.setItem(FLAG, String(Date.now()));
      else { try { call('POST', '/api/migrate', local); localStorage.setItem(FLAG, String(Date.now())); } catch (e) { /* нет сессии учителя — повторим позже */ } }
    }
    var migrated = !!localStorage.getItem(FLAG);

    var d = call('GET', '/api/data');
    var acc = window.PORTAL_ACCOUNTS = window.PORTAL_ACCOUNTS || { teachers: [], students: [] };
    /* custom: true — чтобы страницы показывали кнопки «изменить / удалить» у каждого студента */
    acc.students = d.students.map(function (s) { return Object.assign({ custom: true }, s); });

    /* Отметки о выданных PIN / личных паролях (без хэшей) — для надписей «Оқытушы орнатқан PIN белсенді» и т.п. */
    try {
      var CK = 'portal_creds_v1';
      var keep = (JSON.parse(localStorage.getItem(CK)) || []).filter(function (r) { return r && String(r.uid || '').indexOf('pw_') !== 0; });
      var marks = d.students.filter(function (s) { return s.pw; }).map(function (s) { return { uid: 'pw_' + s.id, sid: s.id, name: s.name, tmp: s.pw.tmp, self: s.pw.self, at: s.pw.at, upd: s.pw.at }; });
      localStorage.setItem(CK, JSON.stringify(keep.concat(marks)));
    } catch (e) { }

    /* Группы идут тем же путём, что и «добавленные в портале»: custom-data.js соберёт их из portal_groups_x_v1 */
    if (Array.isArray(window.PORTAL_GROUPS_INFO)) window.PORTAL_GROUPS_INFO.length = 0; else window.PORTAL_GROUPS_INFO = [];
    var recs = d.groups.map(function (g) { return Object.assign({ uid: guid(g.id), upd: Date.now() }, g); });
    if (!migrated) { /* перенос ещё не выполнен — показываем и локальные группы тоже */
      var have = {}; recs.forEach(function (r) { have[r.id] = 1; });
      local.groups.forEach(function (r) { if (!have[r.id]) recs.push(r); });
    }
    if (Array.isArray(window.PORTAL_GROUPS)) { window.PORTAL_GROUPS.length = 0; recs.forEach(function (g) { if (!g.hidden) window.PORTAL_GROUPS.push(g.id); }); }
    localStorage.setItem(XG, JSON.stringify(recs));
    if (migrated) localStorage.removeItem(XK); // студенты теперь только в базе
    window.__PORTAL_DB = true;
    window.PORTAL_SYNC_SERVER = '/api/sync'; // sync.js (загружается позже) синхронизирует записи с нашим сервером, а не с Firebase
  } catch (e) {
    window.__PORTAL_DB = false;
    if (window.console) console.warn('[portal-db] база недоступна, работаем по-старому:', e.message);
  }
})();
