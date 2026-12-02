/* Кіру қорғанысы: бет ашылмай тұрып (head ішінде) орындалады.
   • Кірмеген пайдаланушы — тек kiru.html (кіру беті) ашылады, қалған барлық бет кіру бетіне бағытталады.
   • Білім алушы — тек рұқсат етілген бөлімдер: теория, ойындар, виртуалды зертхана, кері байланыс (бағалау), электронды журнал (тек өз бағалары), оқу жолы, тапсырмалар, тесттер, AI ассистент, AI құралдары.
   • Оқытушы — барлық бөлім.
   Ескерту: бұл клиенттік (браузерлік) қорғаныс; нағыз қауіпсіздік үшін серверлік тексеру қажет. */
(function () {
  'use strict';
  /* Қолжетімділік баптауларын бет көрінбей тұрып қолдану */
  try { const a = JSON.parse(localStorage.getItem('portal_a11y_v1') || 'null'), h = document.documentElement; if (a) { if (a.fs && a.fs !== 100) h.style.fontSize = a.fs + '%'; if (a.hc) h.classList.add('a11y-hc'); if (a.rm) h.classList.add('a11y-rm'); if (a.dys) h.classList.add('a11y-dys'); if (a.focus !== false) h.classList.add('a11y-focus'); } else document.documentElement.classList.add('a11y-focus'); } catch (e) { }
  /* Файлды тікелей ашқанда (file://) кейбір браузерлер URL өзгертуге тыйым салады — қатесіз жұмыс істеу үшін */
  try { ['replaceState', 'pushState'].forEach(k => { const f = history[k].bind(history); history[k] = function () { try { return f.apply(null, arguments); } catch (e) { } }; }); } catch (e) { }
  const STUDENT = ['index', 'teoria', 'module', 'mazmuny', 'oyyndar', 'zertkhana', 'bagalau', 'journal', 'dars', 'jolym', 'live', 'tapsyrma', 'test', 'assistent', 'ai-tools', 'keri', 'isshara', 'profil'];
  const name = f => String(f || '').split('#')[0].split('?')[0].split('/').pop().replace(/\.html$/, '') || 'index';
  function user() { try { const u = JSON.parse(localStorage.getItem('portal_current_user_v1')); return u && u.v === 2 ? u : null; } catch (e) { return null; } }
  function can(f, u) {
    u = u === undefined ? user() : u; const n = name(f);
    if (!u) return n === 'kiru';
    return u.role === 'teacher' || STUDENT.includes(n);
  }
  window.PortalAccess = { can, STUDENT, name };
  const u = user(), here = name(location.pathname);
  if (!can(here, u)) {
    document.documentElement.style.visibility = 'hidden';
    if (!u) location.replace('kiru.html?next=' + encodeURIComponent((location.pathname.split('/').pop() || 'index.html') + location.search));
    else { try { sessionStorage.setItem('portal_denied', here); } catch (e) { } location.replace('index.html'); }
  }
})();
