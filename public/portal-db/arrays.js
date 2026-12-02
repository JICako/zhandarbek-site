/* Серверная синхронизация «массивных» данных портала, которые страницы хранят целиком в localStorage:
     portal_grades_v1       — результаты обычных тестов студентов
     portal_submissions_v1  — ответы студентов на задания (в том числе файлы)
     portal_tasks_v1        — задания учителя
   Страницы остаются прежними (читают и пишут localStorage). Этот скрипт:
     • при загрузке страницы синхронно подтягивает записи с сервера и вливает их в локальные массивы;
     • при каждой записи в эти ключи вычисляет изменения (новые / изменённые / удалённые элементы) и отправляет их на сервер;
     • раз в 15 секунд подтягивает чужие изменения.
   Каждому элементу добавляются поля uid, sid (id студента-владельца) и upd (метка времени изменения).
   Подключается ПОСЛЕ layout.js и hook.js, до скриптов страницы. */
(function () {
  'use strict';
  if (!window.__PORTAL_DB) return;
  var KEYS = ['portal_grades_v1', 'portal_submissions_v1', 'portal_tasks_v1'];
  var META = 'portal_arr_meta_v1'; // { key: { uid: хэш того, что уже есть на сервере } }
  var POLL = 15000;

  function me() { try { return JSON.parse(localStorage.getItem('portal_current_user_v1')); } catch (e) { return null; } }
  var user = me();
  if (!user) return;

  var origSet = Storage.prototype.setItem;
  var silent = false;

  function readArr(k) { try { var a = JSON.parse(localStorage.getItem(k)); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function writeSilent(k, a) { silent = true; try { origSet.call(localStorage, k, JSON.stringify(a)); } finally { silent = false; } }
  function readMeta() { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch (e) { return {}; } }
  function writeMeta(m) { try { origSet.call(localStorage, META, JSON.stringify(m)); } catch (e) { } }

  var safe = function (s) { return String(s == null ? '' : s).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 60); };
  function fnv(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); }
  /* хэш элемента без служебной метки upd */
  function hashOf(el) { var c = Object.assign({}, el); delete c.upd; return fnv(JSON.stringify(c)); }

  /* имя → id студента (для старых записей, где был только текст имени) */
  var byName = null;
  function sidByName(name) {
    if (!name) return '';
    if (!byName) { byName = {}; ((window.PORTAL_ACCOUNTS || {}).students || []).forEach(function (s) { byName[String(s.name).replace(/\s+/g, ' ').trim().toLowerCase()] = s.id; }); }
    var k = String(name).replace(/\s+/g, ' ').trim().toLowerCase();
    if (byName[k]) return byName[k];
    return user.role === 'student' && k === String(user.fullname).replace(/\s+/g, ' ').trim().toLowerCase() ? user.id : '';
  }
  function studentName(k, el) { return k === 'portal_grades_v1' ? el.user : k === 'portal_submissions_v1' ? el.student : ''; }

  /* uid и sid элемента (если ещё нет) */
  var seq = 0;
  function identify(k, el, taken) {
    var changed = false;
    if (k !== 'portal_tasks_v1' && !el.sid) { var sid = sidByName(studentName(k, el)); if (sid) { el.sid = sid; changed = true; } }
    if (!el.uid) {
      var base;
      if (k === 'portal_tasks_v1') base = 'tk_' + safe(el.id != null ? el.id : Date.now().toString(36));
      else if (k === 'portal_submissions_v1') base = 'sb_' + safe(el.taskId) + '_' + safe(el.sid || 'n' + fnv(String(el.student || ''))) + '_' + safe(el.ts || el.at || Date.now());
      else base = 'gr_' + safe(el.sid || 'n' + fnv(String(el.user || ''))) + '_' + safe(el.ts || Date.now());
      var u = base; while (taken[u]) u = base + '_' + (++seq);
      el.uid = u; changed = true;
    }
    taken[el.uid] = 1;
    return changed;
  }

  var state = {};      // key → { known: {uid:1} (что страница уже видела), fresh: {uid: запись} (пришло с сервера после загрузки) }
  KEYS.forEach(function (k) { state[k] = { known: {}, fresh: {} }; });

  /* ---------- сеть ---------- */
  function xhr(method, url, body) {
    var x = new XMLHttpRequest();
    x.open(method, url, false);
    x.send(body === undefined ? null : JSON.stringify(body));
    if (x.status === 304) return null;
    if (x.status < 200 || x.status >= 300) throw new Error(url + ' → ' + x.status);
    return JSON.parse(x.responseText);
  }

  /* Вливает записи сервера в локальный массив. isInit — страница ещё не читала данные, значит всё «известно». */
  function merge(k, remote, isInit) {
    var local = readArr(k), meta = readMeta(), m = meta[k] = meta[k] || {}, st = state[k];
    var idx = {}; local.forEach(function (el, i) { if (el && el.uid) idx[el.uid] = i; });
    var changed = false, removed = {};
    Object.keys(remote || {}).forEach(function (uid) {
      var r = remote[uid]; if (!r) return;
      var i = idx[uid], l = i != null ? local[i] : null;
      if (r.del) {
        if (l && (r.upd || 0) >= (l.upd || 0)) { removed[uid] = 1; changed = true; }
        delete m[uid]; delete st.fresh[uid];
        return;
      }
      if (!l) { local.push(r); idx[uid] = local.length - 1; changed = true; if (isInit) st.known[uid] = 1; else st.fresh[uid] = r; m[uid] = hashOf(r); }
      else if ((r.upd || 0) > (l.upd || 0)) { local[i] = r; changed = true; m[uid] = hashOf(r); if (!isInit && !st.known[uid]) st.fresh[uid] = r; }
      else if (!m[uid] && hashOf(l) === hashOf(r)) m[uid] = hashOf(r); // уже одинаково — отправлять не нужно
    });
    if (changed) {
      if (Object.keys(removed).length) local = local.filter(function (el) { return !(el && removed[el.uid]); });
      writeSilent(k, local);
    }
    writeMeta(meta);
    return changed;
  }

  var timers = {};
  function schedulePush(k) { clearTimeout(timers[k]); timers[k] = setTimeout(function () { push(k); }, 300); }

  /* Разбирает локальный массив после записи страницей: что новое / изменено / удалено. */
  function reconcile(k) {
    var local = readArr(k), meta = readMeta(), m = meta[k] = meta[k] || {}, st = state[k], now = Date.now();
    var taken = {}, dirty = false;
    local.forEach(function (el) { if (el && typeof el === 'object' && identify(k, el, taken)) dirty = true; });
    // записи, пришедшие с сервера после загрузки страницы, которых страница не видела, не считаем удалёнными — возвращаем
    Object.keys(st.fresh).forEach(function (uid) {
      if (!taken[uid] && !st.known[uid]) { local.push(st.fresh[uid]); taken[uid] = 1; dirty = true; }
    });
    local.forEach(function (el) {
      if (!el || !el.uid) return;
      var h = hashOf(el);
      if (m[el.uid] !== h && el.upd === undefined || (m[el.uid] !== h && !st.fresh[el.uid])) { el.upd = now; dirty = true; }
      st.known[el.uid] = 1;
    });
    if (dirty) writeSilent(k, local);
    // удаления: то, что страница видела и больше не пишет
    var tomb = readTomb(k);
    Object.keys(m).forEach(function (uid) { if (!taken[uid] && st.known[uid]) { tomb[uid] = { uid: uid, del: 1, upd: now }; delete st.known[uid]; } });
    writeTomb(k, tomb);
    schedulePush(k);
  }
  function readTomb(k) { try { return JSON.parse(sessionStorage.getItem('portal_arr_tomb_' + k)) || {}; } catch (e) { return {}; } }
  function writeTomb(k, t) { try { sessionStorage.setItem('portal_arr_tomb_' + k, JSON.stringify(t)); } catch (e) { } }

  var pushing = {};
  function push(k) {
    if (pushing[k]) { schedulePush(k); return; }
    var local = readArr(k), meta = readMeta(), m = meta[k] = meta[k] || {}, batch = {}, sent = {};
    local.forEach(function (el) { if (el && el.uid && m[el.uid] !== hashOf(el)) { batch[el.uid] = el; sent[el.uid] = hashOf(el); } });
    var tomb = readTomb(k);
    Object.keys(tomb).forEach(function (uid) { batch[uid] = tomb[uid]; sent[uid] = null; });
    if (!Object.keys(batch).length) return;
    pushing[k] = true;
    fetch('/api/sync/' + k + '.json', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(batch), keepalive: JSON.stringify(batch).length < 60000 })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var meta2 = readMeta(), m2 = meta2[k] = meta2[k] || {}, t2 = readTomb(k);
        Object.keys(sent).forEach(function (uid) { if (sent[uid] === null) { delete m2[uid]; delete t2[uid]; } else m2[uid] = sent[uid]; });
        writeMeta(meta2); writeTomb(k, t2);
      })
      .catch(function () { /* повторим при следующей записи или опросе */ })
      .then(function () { pushing[k] = false; });
  }

  /* ---------- перехват записи страниц в localStorage ---------- */
  Storage.prototype.setItem = function (key, value) {
    var r = origSet.apply(this, arguments); // ошибки (например, переполнение) уходят странице как раньше
    if (!silent && this === window.localStorage && KEYS.indexOf(key) >= 0) { try { reconcile(key); } catch (e) { } }
    return r;
  };

  /* ---------- старт ---------- */
  KEYS.forEach(function (k) {
    try {
      var remote = xhr('GET', '/api/sync/' + k + '.json');
      if (remote) merge(k, remote, true);
    } catch (e) { /* сервер недоступен — работаем с локальными данными */ }
    // идентификаторы для старых записей и первая отправка всего, чего нет на сервере
    var local = readArr(k), taken = {}, dirty = false;
    local.forEach(function (el) { if (el && typeof el === 'object' && identify(k, el, taken)) dirty = true; });
    var meta = readMeta(), m = meta[k] || {};
    local.forEach(function (el) { if (el && el.uid) { state[k].known[el.uid] = 1; if (m[el.uid] !== hashOf(el) && el.upd === undefined) { el.upd = Date.now(); dirty = true; } } });
    if (dirty) writeSilent(k, local);
    schedulePush(k);
  });

  /* ---------- периодический опрос ---------- */
  function poll() {
    if (document.hidden) return;
    KEYS.forEach(function (k) {
      fetch('/api/sync/' + k + '.json').then(function (r) { return r.status === 200 ? r.json() : null; }).then(function (remote) {
        if (remote && merge(k, remote, false)) { try { window.dispatchEvent(new CustomEvent('portal-sync', { detail: { key: k } })); } catch (e) { } }
      }).catch(function () { });
    });
  }
  setInterval(poll, POLL);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
})();
