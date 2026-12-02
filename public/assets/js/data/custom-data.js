/* Оқытушы порталда қосқан топтар мен электронды журналдар.
   groups.js / journals.js (импорт құралы жасайды) тізімдеріне біріктіріледі; деректер PortalSync арқылы басқа құрылғыларға да жетеді.
   portal_groups_x_v1   — { uid:'grp_<id>', id, specialty, subjects:[…], course, year, hidden }
   portal_journals_x_v1 — { uid, group, subject, code, sid (тарификация пәні), mid (теория модулі), students:[аты-жөні…], hidden }
   Жаңа топтың білім алушылары — portal_extra_students_v1 (oqushylar.html → «Студент қосу» форматы). */
(function () {
  'use strict';
  const rd = k => { try { return (JSON.parse(localStorage.getItem(k)) || []).filter(r => r && !r.del); } catch (e) { return []; } };
  const GI = window.PORTAL_GROUPS_INFO = window.PORTAL_GROUPS_INFO || [];
  const J = window.PORTAL_JOURNALS = window.PORTAL_JOURNALS || [];
  const ACC = (window.PORTAL_ACCOUNTS && window.PORTAL_ACCOUNTS.students) || [];
  const extras = rd('portal_extra_students_v1').filter(s => s.id && s.name);
  const nl = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const studentsOf = g => { const seen = new Set(); return [...ACC, ...extras].filter(s => s.group === g && !seen.has(nl(s.name)) && seen.add(nl(s.name))); };

  const XG = rd('portal_groups_x_v1');
  XG.forEach(r => {
    if (!r.id) return;
    const ex = GI.find(g => g.id === r.id);
    if (ex) { (r.subjects || []).forEach(s => { if (!ex.subjects.includes(s)) ex.subjects.push(s); }); ex.xrec = r.uid; return; }
    if (r.hidden) return;
    GI.push({ id: r.id, specialty: r.specialty || '', subjects: (r.subjects || []).slice(), students: 0, custom: r.uid, course: r.course || '', year: r.year || '' });
  });
  GI.forEach(g => { const n = studentsOf(g.id).length; if (n > (g.students || 0)) g.students = n; });
  if (Array.isArray(window.PORTAL_GROUPS)) GI.forEach(g => { if (!window.PORTAL_GROUPS.includes(g.id)) window.PORTAL_GROUPS.push(g.id); });

  rd('portal_journals_x_v1').forEach(r => {
    if (r.hidden || !r.group || !GI.some(g => g.id === r.group)) return;
    const names = []; const seen = new Set();
    [...(r.students || []), ...studentsOf(r.group).map(s => s.name)].forEach(n => { const k = nl(n); if (n && !seen.has(k)) { seen.add(k); names.push(n); } });
    J.push({ group: r.group, subject: r.subject, code: r.code, sid: r.sid || '', mid: r.mid || '', source: 'portal', cols: [], students: names.map(n => ({ n, m: [] })), custom: r.uid, created: r.ts });
  });

  /* Кирилл әріптері uid-те жоғалмас үшін топ коды hex түрінде кодталады */
  const guid = id => 'grp_' + Array.from(new TextEncoder().encode(String(id))).map(b => b.toString(16).padStart(2, '0')).join('');
  window.PortalCustom = {
    studentsOf, guid, groups: () => XG,
    journalRec: uid => rd('portal_journals_x_v1').find(r => r.uid === uid) || null,
    groupRec: id => rd('portal_groups_x_v1').find(r => r.id === id) || null
  };
})();
