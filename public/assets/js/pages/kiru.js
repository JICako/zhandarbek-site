/* Кіру беті. Қауіпсіздік: білім алушылар тізімі (аккаунттар) бетте көрсетілмейді, мысал/кеңес жоқ,
   қате болса — аккаунттың бар-жоғын білдірмейтін бірыңғай хабарлама; көп қате әрекетте уақытша бұғаттау (Auth.login). */
(function () {
  const { $, $$, esc, Auth, toast, reveal } = Portal;
  const rawNext = new URLSearchParams(location.search).get('next') || '';
  const next = /^[\w\-]+\.html(\?[\w=&%\-.]*)?$/.test(rawNext) ? rawNext : 'index.html';
  const GENERIC = 'Логин немесе құпиясөз дұрыс емес.';
  let role = 'student';

  const cur = Auth.user();
  if (cur) { $('#msg').innerHTML = `Сіз <b>${esc(cur.fullname)}</b> ретінде кірдіңіз. <a href="${next}">Жалғастыру</a>`; $('#msg').className = 'msg ok'; }

  const g = $('#authGrid'), fit = () => { g.style.gridTemplateColumns = innerWidth < 900 ? '1fr' : '1fr minmax(320px,500px)'; $('#authArt').style.display = innerWidth < 900 ? 'none' : ''; };
  fit(); addEventListener('resize', fit);

  $$('.seg button').forEach(b => b.onclick = () => {
    role = b.dataset.r; $$('.seg button').forEach(x => x.classList.toggle('on', x === b));
    $('#fStudent').classList.toggle('hidden', role !== 'student'); $('#fTeacher').classList.toggle('hidden', role !== 'teacher'); $('#msg').textContent = '';
  });

  const say = (t, ok) => { $('#msg').textContent = t; $('#msg').className = 'msg ' + (ok ? 'ok' : 'err'); };
  const done = r => { $$('#fStudent input, #fTeacher input').forEach(i => i.value = ''); say('Кіру сәтті!', true); toast('Қош келдіңіз, ' + r.user.fullname.split(' ')[0] + '!'); setTimeout(() => location.href = next, 600); };
  const norm = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();

  $('#fStudent').addEventListener('submit', async e => {
    e.preventDefault(); const typed = norm($('#sName').value), pin = $('#sPin').value;
    if (!typed || !pin.trim()) return say('Логин мен құпиясөзді енгізіңіз.');
    const btn = $('#fStudent button[type=submit]'); btn.disabled = true;
    /* Логин: аты-жөні, «Аты-жөні (Топ)» немесе оқытушы берген логин. Сәйкестер жасырын тексеріледі. */
    const list = Auth.students(), label = s => s.group ? `${s.name} (${s.group})` : s.name;
    const exact = list.filter(x => norm(label(x)) === typed || (x.login && norm(x.login) === typed));
    const cands = exact.length ? exact : list.filter(x => norm(x.name) === typed);
    let r = null;
    for (const s of cands.slice(0, 3)) { r = await Auth.login('student', s.id, pin); if (r.ok || /секундтан/.test(r.error || '')) break; }
    if (!cands.length) r = await Auth.login('student', '\u0000', pin);   // жоқ логин де қате әрекет ретінде есептеледі
    btn.disabled = false;
    if (r && r.ok) return done(r);
    say(r && /секундтан/.test(r.error || '') ? r.error : GENERIC); $('#sPin').value = '';
  });
  $('#fTeacher').addEventListener('submit', async e => {
    e.preventDefault(); const l = $('#tLogin').value.trim(), p = $('#tPass').value;
    if (!l || !p) return say('Логин мен құпиясөзді енгізіңіз.');
    const btn = $('#fTeacher button[type=submit]'); btn.disabled = true;
    const r = await Auth.login('teacher', l, p); btn.disabled = false;
    if (r.ok) return done(r);
    say(/секундтан/.test(r.error || '') ? r.error : GENERIC); $('#tPass').value = '';
  });
  reveal();
})();
