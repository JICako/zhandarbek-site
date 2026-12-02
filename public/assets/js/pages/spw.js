/* Білім алушы профилі → «Құпиясөзді ауыстыру». Логика: Portal.Auth.changeStudentPw (layout.js).
   Қазіргі құпиясөз тексеріледі; жаңасы PBKDF2 хэші түрінде portal_creds_v1 ішінде сақталады. */
(function () {
  const { $, toast, Auth } = Portal;
  const me = Auth.user(); if (!me || me.role !== 'student' || !$('#spwBox')) return;
  $('#spwBox').classList.remove('hidden');
  const fmt = ts => { const d = new Date(ts), p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear(); };
  const paint = () => { const o = Auth.sRec(me.id); $('#spwState').textContent = o ? (o.self ? 'Құпиясөзді өзіңіз ауыстырдыңыз: ' : 'Құпиясөзді оқытушы орнатқан: ') + fmt(o.at || o.upd || Date.now()) : 'Сіз бастапқы құпиясөзді қолданып жүрсіз. Оны тек өзіңіз білетін құпиясөзге ауыстырыңыз.'; };
  $('#spShow').onchange = e => ['spCur', 'spNew', 'spNew2'].forEach(id => $('#' + id).type = e.target.checked ? 'text' : 'password');
  $('#spwForm').addEventListener('submit', async e => {
    e.preventDefault(); const msg = (t, ok) => { $('#spMsg').textContent = t; $('#spMsg').className = 'msg ' + (ok ? 'ok' : 'err'); };
    const cur = $('#spCur').value, n1 = $('#spNew').value, n2 = $('#spNew2').value;
    if (!cur || !n1) return msg('Барлық өрісті толтырыңыз.');
    if (n1.trim().toLowerCase() !== n2.trim().toLowerCase()) return msg('Жаңа құпиясөздер сәйкес келмейді.');
    const btn = $('#spwForm [type=submit]'); btn.disabled = true;
    try {
      await Auth.changeStudentPw(me.id, cur, n1);
      ['spCur', 'spNew', 'spNew2'].forEach(id => $('#' + id).value = '');
      msg('Құпиясөз ауыстырылды. Келесі кіргенде жаңа құпиясөзді қолданыңыз.', true); toast('Құпиясөз ауыстырылды', 'fa-lock'); paint();
    } catch (er) { msg(er.message); }
    btn.disabled = false;
  });
  if (location.hash === '#pw') setTimeout(() => $('#spwBox').scrollIntoView({ behavior: 'smooth', block: 'center' }), 300);
  paint();
})();
