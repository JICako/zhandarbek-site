/* Сабақ кестесі: тұрақты кесте (data/schedule.js) + оқытушы қосқан сабақтар (portal_sched_v1) + электронды журналдағы күндер.
   portal_sched_v1 жазбалары:
     { kind:'w', day:'Дүйсенбі', shift, time, group, sid, subject, room, teacher }   — апта сайынғы сабақ
     { kind:'d', date:'2026-12-01', shift, time, group, sid, subject, room, teacher } — бір реттік сабақ
     { kind:'hide', ref }                                                               — тұрақты кестедегі сабақты жасыру
   Журнал күні (journal.html → «Күн қосу») кестеге өзі түседі; пара/кабинет журналда таңдалады (edits.slots). */
(function () {
  'use strict';
  const K = 'portal_sched_v1';
  const DAYS = ['Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі'];
  const WD = ['Жексенбі', 'Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі'];
  /* 90 минуттық сабақтар (пара) */
  const SLOTS = {
    'Бірінші': ['08:00–09:30', '09:40–11:10', '11:25–12:55', '13:05–14:35'],
    'Екінші': ['12:10–13:40', '13:50–15:20', '15:35–17:05', '17:15–18:45']
  };
  const ROOMS = ['215', '213', '408', '418', '402', '416', '414'];
  const S = () => window.PortalSync, H = () => window.PortalHours;
  const rd = () => { const s = S(); if (s) return s.list(K); try { return (JSON.parse(localStorage.getItem(K)) || []).filter(r => !r.del); } catch (e) { return []; } };
  const dayOf = date => WD[new Date(date + 'T12:00:00').getDay()];
  const shiftOf = time => { for (const [sh, a] of Object.entries(SLOTS)) if (a.includes(time)) return sh; const h = parseInt(String(time || '').slice(0, 2), 10); return h >= 12 ? 'Екінші' : 'Бірінші'; };
  const pairOf = time => { for (const a of Object.values(SLOTS)) { const i = a.indexOf(time); if (i >= 0) return i + 1; } return 0; };
  const mins = t => { const m = String(t || '').match(/(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/); return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : null; };
  const overlap = (a, b) => { const x = mins(a), y = mins(b); return !!(x && y && x[0] < y[1] && y[0] < x[1]); };
  const sidOf = r => r.sid || (H() ? H().subjFromText(r.subject || '') : '');
  const refOf = (r, i) => 'b' + i + '_' + (r.day || '') + '_' + (r.group || '') + '_' + (r.time || '');

  /* Тұрақты (апта сайынғы) кесте: бастапқы + қосылған, жасырылғандарсыз */
  function weekly() {
    const recs = rd(), hidden = new Set(recs.filter(r => r.kind === 'hide').map(r => r.ref));
    const base = (window.SCHEDULE || []).map((r, i) => Object.assign({}, r, { ref: refOf(r, i), base: true, sid: sidOf(r) })).filter(r => !hidden.has(r.ref));
    const own = recs.filter(r => r.kind === 'w').map(r => Object.assign({}, r, { sid: sidOf(r) }));
    return base.concat(own);
  }
  /* Журналдағы сабақ күндері: [{ date, group, sid, subject, topic, time, room, jIndex, jk }] */
  function journalLessons(from, to) {
    const h = H(), J = window.PORTAL_JOURNALS || []; if (!h) return [];
    const ed = h.edits(), out = [];
    J.forEach(j => {
      const list = J.filter(x => x.group === j.group), sid = h.subjectOf(j), s = h.SUBJECTS.find(x => x.id === sid);
      h.dates(j, ed).forEach(c => {
        if (!c.d || (from && c.d < from) || (to && c.d > to)) return;
        out.push({ date: c.d, group: j.group, sid, subject: s ? s.title : j.subject, short: s ? s.short : j.code, topic: c.t || '', time: (c.slot && c.slot.time) || '', room: (c.slot && c.slot.room) || '', jIndex: list.indexOf(j), added: !!c.added });
      });
    });
    return out;
  }
  /* Бір күннің сабақтары: апталық + бір реттік + журнал (сәйкес келгендері біріктіріледі) */
  function forDate(date) {
    const day = dayOf(date), items = [];
    weekly().filter(r => r.day === day).forEach(r => items.push(Object.assign({ type: r.base ? 'base' : 'week' }, r)));
    rd().filter(r => r.kind === 'd' && r.date === date).forEach(r => items.push(Object.assign({ type: 'once' }, r, { sid: sidOf(r) })));
    journalLessons(date, date).forEach(jl => {
      const m = items.find(x => !x.journal && x.group === jl.group && (!x.sid || !jl.sid || x.sid === jl.sid) && (!jl.time || x.time === jl.time));
      if (m) { m.journal = jl; if (!m.room && jl.room) m.room = jl.room; }
      else items.push({ type: 'journal', group: jl.group, sid: jl.sid, subject: jl.subject, time: jl.time, room: jl.room, shift: jl.time ? shiftOf(jl.time) : '', journal: jl });
    });
    return items.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  }
  /* Қайшылықтарды тексеру: сол уақытта сол кабинет немесе сол топ бос емес пе */
  function conflicts(rec, exceptUid) {
    const same = rec.kind === 'w' ? weekly().filter(r => r.day === rec.day) : forDate(rec.date).filter(r => r.type !== 'journal');
    return same.filter(r => (r.uid || r.ref) !== exceptUid && overlap(r.time, rec.time) && (r.room === rec.room || r.group === rec.group));
  }
  /* Журналға күн қосқанда пара мен кабинетті кестеден ұсыну */
  function suggest(group, sid, date) {
    const day = dayOf(date), w = weekly().filter(r => r.day === day && r.group === group);
    return w.find(r => sid && r.sid === sid) || w[0] || null;
  }
  const save = rec => S() ? S().upsert(K, rec) : null;
  const remove = uid => S() && S().remove(K, uid);
  const hideBase = ref => save({ uid: 'hide_' + ref.replace(/[^\w-]/g, '_').slice(0, 80), kind: 'hide', ref });

  window.PortalSched = { K, DAYS, WD, SLOTS, ROOMS, dayOf, shiftOf, pairOf, overlap, weekly, forDate, journalLessons, conflicts, suggest, save, remove, hideBase, all: rd };
})();
