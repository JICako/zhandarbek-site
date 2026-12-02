/* Перенаправляет запись студентов и групп в базу данных и связывает вход учителя с сервером.
   Подключается ПОСЛЕ layout.js (и sync.js). Страницы oqushylar / toptar остаются прежними:
   они вызывают PortalSync.upsert/remove — здесь это уходит на сервер. */
(function () {
  'use strict';
  if (!window.__PORTAL_DB) return;
  var XK = 'portal_extra_students_v1', XG = 'portal_groups_x_v1', CK = 'portal_creds_v1';
  var enc = encodeURIComponent;
  var page = (document.body && document.body.dataset.page) || '';

  function toLogin() {
    var cur = location.pathname.replace(/^\//, '') || 'index.html';
    if (!/\.html$/.test(cur)) cur += '.html';
    location.href = '/kiru.html?next=' + enc(cur + location.search);
  }

  function call(method, url, body) {
    var status = 0;
    try {
      var x = new XMLHttpRequest();
      x.open(method, url, false); // синхронно: после записи страницы сразу делают location.reload()
      if (body !== undefined) x.setRequestHeader('Content-Type', 'application/json');
      x.send(body === undefined ? null : JSON.stringify(body));
      status = x.status;
      if (status >= 200 && status < 300) return true;
    } catch (e) { /* ниже */ }
    try {
      if (status === 401) { Portal.toast('Сессия аяқталды — қайта кіріңіз', 'fa-lock'); setTimeout(toLogin, 900); }
      else Portal.toast('Дерекқорға сақтау сәтсіз аяқталды', 'fa-triangle-exclamation');
    } catch (e) { }
    return false;
  }

  var acc = window.PORTAL_ACCOUNTS, A = window.Portal && Portal.Auth;

  if (A) {
    /* Все студенты — из базы (и «исходные», и добавленные) */
    A.students = function () { return (window.PORTAL_ACCOUNTS.students || []).slice(); };
    A.extras = function () { return (window.PORTAL_ACCOUNTS.students || []).slice(); };

    /* Выход: гасим и серверную сессию */
    var logout = A.logout;
    A.logout = function () {
      try { var x = new XMLHttpRequest(); x.open('POST', '/api/auth/logout', false); x.send(); } catch (e) { }
      return logout.apply(this, arguments);
    };

    /* Смена пароля учителя: сервер главный (проверяет текущий пароль), локальная запись обновляется вслед */
    var change = A.changeTeacherPw;
    if (change) A.changeTeacherPw = async function (login, cur, next) {
      var r = await fetch('/api/auth/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current: cur, next: next }) });
      var j = {}; try { j = await r.json(); } catch (e) { }
      if (!r.ok) throw new Error(j.error || 'Құпиясөзді ауыстыру мүмкін болмады.');
      try { return await change.apply(this, arguments); } catch (e) { return null; } // локальная копия не критична
    };

    /* Смена пароля студента: сервер проверяет текущий пароль и правила, локально остаётся только отметка (без хэша) */
    var changeS = A.changeStudentPw;
    if (changeS) A.changeStudentPw = async function (id, cur, next) {
      var r = await fetch('/api/auth/student-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current: cur, next: next }) });
      var j = {}; try { j = await r.json(); } catch (e) { }
      if (!r.ok) throw new Error(j.error || 'Құпиясөзді ауыстыру мүмкін болмады.');
      var st = (window.PORTAL_ACCOUNTS.students || []).find(function (s) { return s.id === id; });
      try { origUpsert.call(window.PortalSync, 'portal_creds_v1', { uid: 'pw_' + id, sid: id, name: st ? st.name : '', self: true, at: Date.now() }); } catch (e) { }
      return true;
    };

    /* Вошёл «по-старому» (есть локальная сессия, но нет серверной) → просим войти заново */
    if (page !== 'kiru') {
      var u = A.user();
      if (u) {
        fetch('/api/auth/me', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
          if (j && !j.user) { try { Portal.store.del(A.SESSION); } catch (e) { } toLogin(); }
        }).catch(function () { });
      }
    }
  }
  var origUpsert = window.PortalSync && window.PortalSync.upsert;

  var S = window.PortalSync;
  if (!S) return;
  var upsert = S.upsert, remove = S.remove;

  S.upsert = function (key, rec) {
    if (key === XK) {
      rec.uid = rec.uid || rec.id;
      if (call('PUT', '/api/students/' + enc(rec.id), rec)) {
        var list = acc.students, i = list.findIndex(function (s) { return s.id === rec.id; }), v = Object.assign({ custom: true }, rec);
        if (i >= 0) list[i] = v; else list.push(v);
      }
      return rec;
    }
    /* PIN студента, выданный учителем: хэш уходит на сервер, локально остаётся только отметка без хэша */
    if (key === CK && rec && rec.sid && rec.h) {
      if (call('PUT', '/api/students/' + enc(rec.sid) + '/credential', { h: rec.h, tmp: !!rec.tmp })) {
        return upsert.call(this, key, { uid: rec.uid, sid: rec.sid, name: rec.name, tmp: !!rec.tmp, at: rec.at });
      }
      return rec;
    }
    var out = upsert.apply(this, arguments);
    if (key === XG && rec && rec.id) {
      if (rec.hidden) call('DELETE', '/api/groups/' + enc(rec.id)); // «Топты жою» — теперь удаляет по-настоящему
      else call('PUT', '/api/groups/' + enc(rec.id), rec);
    }
    return out;
  };

  S.remove = function (key, uid) {
    if (key === CK && String(uid).indexOf('pw_') === 0) { // «Әдепкі PIN қайтарылды»
      if (call('DELETE', '/api/students/' + enc(String(uid).slice(3)) + '/credential')) return remove.apply(this, arguments);
      return;
    }
    if (key === XK) {
      if (call('DELETE', '/api/students/' + enc(uid))) acc.students = acc.students.filter(function (s) { return s.id !== uid; });
      return;
    }
    return remove.apply(this, arguments);
  };
})();
