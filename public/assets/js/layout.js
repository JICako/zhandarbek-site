/* ==========================================================
   Ортақ қабық: header/footer, фон, іздеу палитрасы, авторизация,
   анимациялар. Әр бет <body data-page="..." data-bg="..."> береді.
   ========================================================== */
(function () {
  'use strict';
  const D = document;
  const $ = (s, r) => (r || D).querySelector(s);
  const $$ = (s, r) => Array.from((r || D).querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; /* жад толы немесе рұқсат жоқ */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches || store.get('portal_motion_off', false) === true;   // Жеке кабинет → Баптаулар
  try { if (window.portalApplyHiddenSubjects) window.portalApplyHiddenSubjects(); } catch (e) { }

  /* ---------- Авторизация ----------
     Тіркелу жоқ: аккаунттарды оқытушы береді (assets/js/data/accounts.js, _tools/make-accounts.cjs).
     Бұл тек клиенттік қорғаныс (оқу демонстрациясы): нақты қауіпсіздік үшін серверлік бөлік қажет. */
  const Auth = {
    SESSION: 'portal_current_user_v1',
    FAILS: 'portal_login_fails_v1',
    accounts() { return window.PORTAL_ACCOUNTS || { teachers: [], students: [] }; },
    /* Негізгі тізім (accounts.js) + оқытушы қосқан студенттер (portal_extra_students_v1) */
    extras() { try { return (JSON.parse(localStorage.getItem('portal_extra_students_v1')) || []).filter(r => r && !r.del && r.id && r.name); } catch (e) { return []; } },
    students() { return [...(this.accounts().students || []), ...this.extras()]; },
    user() { const u = store.get(this.SESSION, null); return u && u.v === 2 ? u : null; },
    isTeacher() { const u = this.user(); return !!u && u.role === 'teacher'; },
    roleName(r) { return r === 'teacher' ? 'Оқытушы' : 'Білім алушы'; },
    logout() { store.del(this.SESSION); },
    async hash(pw) {
      try {
        if (window.crypto && crypto.subtle) {
          const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('portal::' + pw));
          return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
        }
      } catch (e) { /* төменде қарапайым хэш */ }
      let h = 5381; for (const ch of 'portal::' + pw) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
      return 'x' + (h >>> 0).toString(16);
    },
    /* ---------- Оқытушы құпиясөзі: ауыстыру және қалпына келтіру коды ----------
       Жаңа құпиясөз PBKDF2-SHA256 (тұз, 150 000 итерация) хэші түрінде portal_creds_v1 ішінде сақталады (kind 'tpw').
       accounts.js-тегі бастапқы хэш (_tools/make-accounts.cjs) өзгерсе, бұл жазба күшін жояды — әкімші арқылы қалпына келтіру. */
    TPW: 'portal_creds_v1',
    nl(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); },
    tAcc(login) { return (this.accounts().teachers || []).find(x => this.nl(x.login) === this.nl(login)) || null; },
    tRecs() { try { return window.PortalSync ? PortalSync.list(this.TPW) : (JSON.parse(localStorage.getItem(this.TPW)) || []).filter(r => r && !r.del); } catch (e) { return []; } },
    tRec(login) { const a = this.tAcc(login); if (!a) return null; return this.tRecs().find(r => r.kind === 'tpw' && r.login === this.nl(login) && r.base === a.ph) || null; },
    tUid(login) { return 'tpw_' + Array.from(new TextEncoder().encode(this.nl(login))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 120); },
    hex(buf) { return Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, '0')).join(''); },
    salt() { const a = new Uint8Array(16); crypto.getRandomValues(a); return this.hex(a); },
    async pbkdf(pw, salt, it) {
      if (!(window.crypto && crypto.subtle)) throw new Error('Бұл браузер қауіпсіз шифрлауды қолдамайды (localhost, https немесе файл арқылы ашыңыз).');
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: it || 150000, hash: 'SHA-256' }, key, 256);
      return this.hex(bits);
    },
    async teacherPwOk(login, pw) {
      const a = this.tAcc(login); if (!a || !pw) return false; const o = this.tRec(login);
      if (o) return (await this.pbkdf(String(pw).trim(), o.salt, o.it)) === o.h;
      const h = await this.hash(String(pw).trim().toLowerCase()); return h === a.ph || h === a.ph2;
    },
    pwProblem(pw) {
      pw = String(pw || '');
      if (pw.length < 8) return 'Құпиясөз кемінде 8 таңбадан тұруы керек.';
      if (!/[A-Za-zА-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]/.test(pw) || !/\d/.test(pw)) return 'Құпиясөзде әріп пен сан болуы керек.';
      if (/^(.)\1+$/.test(pw) || /12345678|qwerty|password|құпиясөз/i.test(pw)) return 'Тым қарапайым құпиясөз. Басқасын таңдаңыз.';
      return '';
    },
    async saveTeacherPw(login, pw, keepRecovery) {
      const a = this.tAcc(login); if (!a) throw new Error('Оқытушы аккаунты табылмады.');
      const old = this.tRec(login), salt = this.salt(), rec = Object.assign({}, old && keepRecovery ? { rh: old.rh, rsalt: old.rsalt, rat: old.rat } : {}, { uid: this.tUid(login), kind: 'tpw', login: this.nl(login), base: a.ph, salt, it: 150000, h: await this.pbkdf(String(pw).trim(), salt), at: Date.now() });
      if (window.PortalSync) PortalSync.upsert(this.TPW, rec); else { const l = this.tRecs().filter(r => r.uid !== rec.uid); l.push(rec); store.set(this.TPW, l); }
      return rec;
    },
    async changeTeacherPw(login, cur, next) {
      if (!(await this.teacherPwOk(login, cur))) throw new Error('Қазіргі құпиясөз дұрыс емес.');
      const p = this.pwProblem(next); if (p) throw new Error(p);
      if (String(next).trim() === String(cur).trim()) throw new Error('Жаңа құпиясөз бұрынғысынан өзгеше болуы керек.');
      return this.saveTeacherPw(login, next, true);
    },
    /* Қалпына келтіру коды: XXXX-XXXX-XXXX-XXXX (шатастыратын әріптерсіз), тек хэші сақталады */
    newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = new Uint8Array(16); crypto.getRandomValues(r); return Array.from(r, x => A[x % A.length]).join('').replace(/(.{4})(?=.)/g, '$1-'); },
    normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); },
    async makeRecovery(login) {
      let o = this.tRec(login); if (!o) throw new Error('Алдымен құпиясөзді порталда ауыстырыңыз — содан кейін қалпына келтіру коды жасалады.');
      const code = this.newCode(), rsalt = this.salt();
      o = Object.assign({}, o, { rsalt, rh: await this.pbkdf(this.normCode(code), rsalt), rat: Date.now() });
      if (window.PortalSync) PortalSync.upsert(this.TPW, o); else { const l = this.tRecs().filter(r => r.uid !== o.uid); l.push(o); store.set(this.TPW, l); }
      return code;
    },
    async resetWithCode(login, code, next) {
      const wait = this.lockLeft(); if (wait) throw new Error(`Тым көп қате әрекет. ${wait} секундтан кейін қайталаңыз.`);
      const fail = () => { const f = store.get(this.FAILS, { n: 0, until: 0 }); f.n++; if (f.n >= 5) { f.until = Date.now() + 60000; f.n = 0; } store.set(this.FAILS, f); return new Error('Логин немесе қалпына келтіру коды дұрыс емес.'); };
      const o = this.tRec(login); if (!o || !o.rh) throw fail();
      if ((await this.pbkdf(this.normCode(code), o.rsalt)) !== o.rh) throw fail();
      const p = this.pwProblem(next); if (p) throw new Error(p);
      store.del(this.FAILS); await this.saveTeacherPw(login, next, false);
      return this.makeRecovery(login);                     // ескі код күшін жояды, жаңасы беріледі
    },
    /* ---------- Білім алушы құпиясөзі ----------
       Ретімен: оқытушы орнатқан/өзі ауыстырған жазба (portal_creds_v1, sid) → әдепкі (accounts.js). Регистрге қарамайды.
       Өзі ауыстырғанда PBKDF2 (тұз) қолданылады; оқытушы PIN-ді қайта орнатса (oqushylar.html), сол жазба ауыстырылады. */
    sRec(id) { try { return window.PortalSync ? PortalSync.list(this.TPW).find(r => r.sid === id) || null : null; } catch (e) { return null; } },
    async studentPwOk(id, pw) {
      const rec = this.students().find(x => x.id === id); if (!rec || !pw) return false;
      const p = String(pw).trim().toLowerCase(), o = this.sRec(id);
      if (o) return o.salt ? (await this.pbkdf(p, o.salt, o.it)) === o.h : (await this.hash(p)) === o.h;
      const h = await this.hash(p); return h === rec.ph || h === rec.ph2;
    },
    async changeStudentPw(id, cur, next) {
      const wait = this.lockLeft(); if (wait) throw new Error(`Тым көп қате әрекет. ${wait} секундтан кейін қайталаңыз.`);
      const rec = this.students().find(x => x.id === id); if (!rec) throw new Error('Аккаунт табылмады.');
      if (!(await this.studentPwOk(id, cur))) { const f = store.get(this.FAILS, { n: 0, until: 0 }); f.n++; if (f.n >= 5) { f.until = Date.now() + 60000; f.n = 0; } store.set(this.FAILS, f); throw new Error('Қазіргі құпиясөз дұрыс емес.'); }
      const n = String(next || '').trim().toLowerCase();
      if (n.length < 6) throw new Error('Жаңа құпиясөз кемінде 6 таңбадан тұруы керек.');
      if (n === String(cur).trim().toLowerCase()) throw new Error('Жаңа құпиясөз бұрынғысынан өзгеше болуы керек.');
      if (/^(.)\1+$/.test(n) || /123456|qwerty|password|құпиясөз/.test(n) || rec.name.toLowerCase().split(/\s+/).includes(n)) throw new Error('Тым қарапайым құпиясөз (аты-жөніңізді не 123456 сияқтыны қолданбаңыз).');
      if (!window.PortalSync) throw new Error('Сақтау модулі жүктелмеді.');
      store.del(this.FAILS);
      const salt = this.salt();
      return PortalSync.upsert(this.TPW, { uid: 'pw_' + id, sid: id, name: rec.name, salt, it: 150000, h: await this.pbkdf(n, salt), tmp: false, self: true, at: Date.now() });
    },
    lockLeft() { const f = store.get(this.FAILS, { n: 0, until: 0 }); return Math.max(0, Math.ceil((f.until - Date.now()) / 1000)); },
    /* role: 'teacher' | 'student'; id: оқытушы логині не білім алушы id-і */
    async login(role, id, pw) {
      const wait = this.lockLeft(); if (wait) return { ok: false, error: `Тым көп қате әрекет. ${wait} секундтан кейін қайталаңыз.` };
      const list = role === 'teacher' ? (this.accounts().teachers || []) : this.students();
      const nl = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
      const rec = list.find(x => role === 'teacher' ? nl(x.login) === nl(id) : x.id === id);
      /* білім алушы құпиясөзі (аты) — әріп регистріне қарамайды */
      const h = pw ? await this.hash(String(pw).trim().toLowerCase()) : '';
      /* Оқытушы берген (қалпына келтірілген) PIN болса, тек сол жарамды; әйтпесе — әдепкі (аты) */
      let okPw = !!rec && !!h && (h === rec.ph || h === rec.ph2);
      if (rec && role === 'teacher' && this.tRec(rec.login)) { try { okPw = await this.teacherPwOk(rec.login, pw); } catch (e) { okPw = false; } }   // порталда ауыстырылған құпиясөз
      if (rec && role === 'student' && this.sRec(rec.id)) { try { okPw = await this.studentPwOk(rec.id, pw); } catch (e) { okPw = false; } }   // оқытушы орнатқан не өзі ауыстырған құпиясөз
      if (!rec || !h || !okPw) {
        const f = store.get(this.FAILS, { n: 0, until: 0 }); f.n++; if (f.n >= 5) { f.until = Date.now() + 60000; f.n = 0; } store.set(this.FAILS, f);
        return { ok: false, error: 'Логин немесе құпиясөз дұрыс емес.' };
      }
      store.del(this.FAILS);
      const user = { v: 2, id: rec.id || rec.login, login: rec.login || rec.id, fullname: rec.name, role, group: rec.group || '', specialty: rec.specialty || '' };
      store.set(this.SESSION, user); return { ok: true, user };
    },
    /* Бет үшін кіруді тексеру. roles беріліп, рөл сәйкес келмесе — «рұқсат жоқ» көрсетіледі */
    require(roles) {
      const u = this.user();
      if (!u) {
        const next = location.pathname.split('/').pop() + location.search;
        location.replace('kiru.html?next=' + encodeURIComponent(next));
        return null;
      }
      if (roles && !roles.includes(u.role)) { this.denied(); return null; }
      return u;
    },
    denied() {
      const m = D.querySelector('main'); if (!m) return;
      m.innerHTML = '<section class="section"><div class="container"><div class="empty"><i class="fa-solid fa-lock"></i><h3>Рұқсат жоқ</h3><p>Бұл бөлім тек оқытушыға арналған.</p><a class="btn" href="index.html">Басты бетке оралу</a></div></div></section>';
    }
  };
  /* ---------- Тема ---------- */
  const Theme = {
    get() { return store.get('portal_theme', 'dark'); },
    set(t) { D.documentElement.dataset.theme = t; store.set('portal_theme', t); const i = $('#themeBtn i'); if (i) i.className = 'fa-solid ' + (t === 'dark' ? 'fa-sun' : 'fa-moon'); },
    toggle() { this.set(this.get() === 'dark' ? 'light' : 'dark'); }
  };
  D.documentElement.dataset.theme = Theme.get();

  /* ---------- Toast ---------- */
  function toast(msg, icon) {
    let box = $('.toasts');
    if (!box) { box = D.createElement('div'); box.className = 'toasts'; D.body.appendChild(box); }
    const t = D.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<i class="fa-solid ${icon || 'fa-circle-check'}"></i><span>${esc(msg)}</span>`;
    box.appendChild(t);
    setTimeout(() => { t.style.transition = '.3s'; t.style.opacity = '0'; t.style.transform = 'translateX(30px)'; setTimeout(() => t.remove(), 300); }, 2800);
  }

  /* ---------- Навигация ---------- */
  const page = D.body.dataset.page || '';
  const NAV = [
    { id: 'home', t: 'Басты бет', u: 'index.html', ic: 'fa-house' },
    { id: 'mazmuny', t: 'Мазмұны', u: 'mazmuny.html', ic: 'fa-list-ul' },
    { id: 'teoria', t: 'Теория', u: 'teoria.html', ic: 'fa-book-open' },
    { id: 'ai', t: 'AI құралдары', u: 'ai-tools.html', ic: 'fa-robot', cls: 'nav-ai', badge: 'NEW' },
    {
      id: 'inter', t: 'Интерактив', ic: 'fa-gamepad', sub: [
        { id: 'oyyndar', t: 'Ойындар орталығы', u: 'oyyndar.html', ic: 'fa-gamepad' },
        { id: 'live', t: 'Сынып жарысы (live)', u: 'live.html', ic: 'fa-people-group' },
        { id: 'interaktiv', t: 'Интерактивті сабақ', u: 'interaktiv.html', ic: 'fa-lightbulb' },
        { id: 'lab', t: 'Виртуалды зертхана', u: 'zertkhana.html', ic: 'fa-flask' },
        { id: 'bolu', t: 'Топқа бөлу', u: 'bolu.html', ic: 'fa-shuffle', teacher: true },
        { id: 'aikense', t: 'AI Кеңсе (көмекшілер)', u: 'aikense.html', ic: 'fa-robot', teacher: true }
      ]
    },
    { id: 'dop', t: 'Қосымша', u: 'dop.html', ic: 'fa-layer-group' },
    { id: 'toptar', t: 'Топтар', u: 'toptar.html', ic: 'fa-people-group' },
    {
      id: 'cab', t: 'Кабинет', ic: 'fa-user-graduate', sub: [
        { id: 'kabinet', t: 'Жеке кабинет', u: 'kabinet.html', ic: 'fa-user-gear', teacher: true },
        { id: 'profil', t: 'Менің профилім', u: 'profil.html', ic: 'fa-id-card' },
        { id: 'jolym', t: 'Менің оқу жолым', u: 'jolym.html', ic: 'fa-route' },
        { id: 'keste', t: 'Сабақ кестесі', u: 'keste.html', ic: 'fa-calendar-days' },
        { id: 'tapsyrma', t: 'Тапсырмалар', u: 'tapsyrma.html', ic: 'fa-list-check' },
        { id: 'zhosparlar', t: 'Сабақ жоспарлары', u: 'zhosparlar.html', ic: 'fa-clipboard-list' },
        { id: 'zhyldyk', t: 'Жылдық жұмыс жоспарлары', u: 'zhyldyk.html', ic: 'fa-calendar-days' },
        { id: 'tarif', t: 'Тарификация', u: 'tarif.html', ic: 'fa-scale-balanced', teacher: true },
        { id: 'suraktar', t: 'Сұрақ банкі', u: 'suraktar.html', ic: 'fa-clipboard-check', teacher: true },
        { id: 'test', t: 'Тест генераторы', u: 'test.html', ic: 'fa-square-poll-horizontal' },
        { id: 'bagalau', t: 'Сабақты бағалау', u: 'bagalau.html', ic: 'fa-chart-column' },
        { id: 'keri', t: 'Кері байланыс', u: 'keri.html', ic: 'fa-comments' },
        { id: 'isshara', t: 'Іс-шаралар', u: 'isshara.html', ic: 'fa-trophy' },
        { id: 'oqushylar', t: 'Білім алушылар', u: 'oqushylar.html', ic: 'fa-users', teacher: true }
      ]
    }
  ];
  /* Білім алушы үшін «Топтар» орнына тек өз бағаларын көрсететін «Электронды журнал» */
  const STU = (() => { const u = Auth.user(); return !!u && u.role === 'student'; })();
  if (STU) Object.assign(NAV.find(n => n.id === 'toptar'), { t: 'Электронды журнал', u: 'journal.html', ic: 'fa-table-list' });
  const subIds = id => NAV.find(n => n.id === id).sub.map(s => s.id);
  const isActive = n => n.id === page || (n.id === 'toptar' && (page === 'journal' || page === 'toptar')) || (n.sub && subIds(n.id).includes(page)) || (n.id === 'teoria' && page === 'module');

  const can = f => window.PortalAccess ? PortalAccess.can(f) : true;      // рөлге байланысты рұқсат (guard.js)
  function navHTML() {
    if (!Auth.user()) return '';                                           // кірмегенге мәзір көрсетілмейді
    return NAV.map(n => {
      if (n.sub) {
        const subs = n.sub.filter(s => (!s.teacher || Auth.isTeacher()) && can(s.u)); if (!subs.length) return '';
        return `<li class="has-dd ${isActive(n) ? 'act' : ''}"><a href="#" class="dd-toggle ${isActive(n) ? 'active' : ''}" aria-haspopup="true"><i class="fa-solid ${n.ic}"></i>${n.t}<i class="fa-solid fa-chevron-down" style="font-size:.6rem"></i></a>
          <ul class="dd-menu">${subs.map(s => `<li><a href="${s.u}" class="${s.id === page ? 'active' : ''}"><i class="fa-solid ${s.ic}"></i>${s.t}</a></li>`).join('')}</ul></li>`;
      }
      if (!can(n.u)) return '';
      return `<li><a href="${n.u}" class="${n.cls || ''} ${isActive(n) ? 'active' : ''}"><i class="fa-solid ${n.ic}"></i>${n.t}${n.badge ? `<span class="badge-new">${n.badge}</span>` : ''}</a></li>`;
    }).join('');
  }

  function userHTML() {
    const u = Auth.user();
    if (!u) return `<a class="btn sm" href="kiru.html"><i class="fa-solid fa-right-to-bracket"></i><span class="nm">Кіру</span></a>`;
    const ini = (u.fullname || '?').trim().charAt(0).toUpperCase();
    return `<div class="user-menu" id="userMenu"><button class="user-chip" id="userBtn" aria-haspopup="true" title="${esc(u.fullname)}"><span class="av">${esc(ini)}</span><span class="nm">${esc((u.fullname || '').split(' ').slice(0, 2).join(' '))}</span></button>
      <div class="dd"><div class="who"><b>${esc(u.fullname)}</b>${Auth.roleName(u.role)}${u.role === 'student' && u.group ? ' · ' + esc(u.group) : ''}</div>
      ${u.role === 'teacher' ? '<a href="kabinet.html"><i class="fa-solid fa-user-gear"></i>Жеке кабинет</a><a href="kabinet.html#settings"><i class="fa-solid fa-gear"></i>Баптаулар</a>' : ''}
      ${[['profil.html', 'fa-id-card', 'Менің профилім'], ['keste.html', 'fa-calendar-days', 'Сабақ кестесі'], ...(STU ? [['journal.html', 'fa-table-list', 'Электронды журнал (бағаларым)']] : [['toptar.html', 'fa-people-group', 'Топтар және журнал']]), ['tapsyrma.html', 'fa-list-check', 'Тапсырмалар'], ['test.html', 'fa-square-poll-horizontal', 'Тест'], ['bagalau.html', 'fa-star', 'Бағалау және кері байланыс']].filter(x => can(x[0])).map(x => `<a href="${x[0]}"><i class="fa-solid ${x[1]}"></i>${x[2]}</a>`).join('')}
      ${u.role === 'teacher' ? '<a href="oqushylar.html"><i class="fa-solid fa-users"></i>Білім алушылар</a>' : ''}
      <button id="logoutBtn"><i class="fa-solid fa-right-from-bracket"></i>Шығу</button></div></div>`;
  }

  function buildShell() {
    const bg = D.body.dataset.bg || 'ai-neural.svg';
    D.body.insertAdjacentHTML('afterbegin', `
      <div class="scroll-progress" id="sp"></div>
      <div class="bg-fx" aria-hidden="true">
        <div class="img" style="background-image:url('assets/img/${esc(bg)}')"></div>
        <div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>
        <div class="grid"></div>
        <canvas id="neural"></canvas>
      </div>
      <div class="cursor-glow" id="cg"></div>
      <header class="site-header" id="hdr"><div class="container nav">
        <a class="brand" href="index.html" aria-label="Басты бет"><img src="assets/img/logo-128.png" alt="Ақтөбе жоғары гуманитарлық колледжі логотипі" title="Ақтөбе жоғары гуманитарлық колледжі" width="52" height="52"><span>IQ-IT-AI<b class="iq-brand">InfoQadam</b><small>Ақтөбе жоғары гуманитарлық колледжі</small></span></a>
        <ul class="nav-links" id="navLinks">${navHTML()}</ul>
        <div class="nav-actions">
          <div class="lang" id="lang"><button class="icon-btn lang-btn" id="langBtn" aria-haspopup="true" title="Тіл / Язык / Language"><i class="fa-solid fa-globe"></i><b>ҚАЗ</b></button><div class="lang-menu" role="menu"><button data-lang="kk" data-no-i18n>Қазақша</button><button data-lang="ru" data-no-i18n>Русский</button><button data-lang="en" data-no-i18n>English</button></div></div>
          <button class="icon-btn" id="searchBtn" title="Іздеу (Ctrl+K)" aria-label="Іздеу" ${Auth.user() ? '' : 'hidden'}><i class="fa-solid fa-magnifying-glass"></i></button>
          <button class="icon-btn" id="themeBtn" title="Тақырыпты ауыстыру" aria-label="Тақырыпты ауыстыру"><i class="fa-solid fa-sun"></i></button>
          ${userHTML()}
          <button class="icon-btn burger" id="burger" aria-label="Мәзір" aria-expanded="false"><i class="fa-solid fa-bars"></i></button>
        </div></div></header>`);

    const L = window.PORTAL_LINKS || {};
    const col = (h, links) => { const li = links.filter(x => can(x[0])).map(x => `<li><a href="${x[0]}">${x[1]}</a></li>`).join(''); return li ? `<div><h4>${h}</h4><ul>${li}</ul></div>` : ''; };
    D.body.insertAdjacentHTML('beforeend', `
      <footer class="site-footer"><div class="container">
        <div class="foot-grid">
          <div><a class="brand" href="index.html"><img src="assets/img/logo-128.png" alt="" width="56" height="56"><span>IQ-IT-AI<b class="iq-brand">InfoQadam</b><small>Ақтөбе жоғары гуманитарлық колледжі · электронды оқу порталы</small></span></a><img src="assets/img/infoqadam-logo.webp" alt="InfoQadam" class="iq-foot-logo" width="84" height="84">
            <p style="margin-top:16px;max-width:320px;font-size:.9rem">Техникалық және кәсіптік білім беру ұйымдарына арналған заманауи цифрлық оқу платформасы: теория, практика, тесттер және жасанды интеллект құралдары.</p></div>
          ${Auth.user() ? `${col('Оқу', [['mazmuny.html', 'Мазмұны'], ['teoria.html', 'Теория'], ['ai-tools.html', 'AI құралдары'], ['oyyndar.html', 'Ойындар'], ['interaktiv.html', 'Интерактивті сабақ'], ['assistent.html', 'AI ассистент'], ['zertkhana.html', 'Виртуалды зертхана'], ['dop.html', 'Қосымша']])}
          ${col('Кабинет', [['keste.html', 'Сабақ кестесі'], STU ? ['journal.html', 'Электронды журнал'] : ['toptar.html', 'Топтар және журнал'], ['tapsyrma.html', 'Тапсырмалар'], ['test.html', 'Тест'], ['bagalau.html', 'Бағалау және кері байланыс']])}
          ${Auth.isTeacher() ? `<div><h4>Сілтемелер</h4><ul><li><a href="keri.html">Кері байланыс</a></li><li><a href="${esc(L.daraBilim)}" target="_blank" rel="noopener">Dara Bilim</a></li><li><a href="avtor.html">Портал авторы</a></li><li><a href="zhyldyk.html">Оқу жұмыс жоспары</a></li></ul></div>` : ''}` : ''}
        </div>
        <div class="foot-bottom"><span>© 2025–2026 Абылаев Ж.Н. · Ақтөбе жоғары гуманитарлық колледжі</span><span>Іздеу: <kbd>Ctrl</kbd> + <kbd>K</kbd></span></div>
      </div></footer>
      <button class="to-top" id="toTop" aria-label="Жоғары"><i class="fa-solid fa-arrow-up"></i></button>
      <div class="overlay" id="palOv"><div class="palette" role="dialog" aria-label="Іздеу">
        <input id="palIn" placeholder="Бет, тақырып немесе AI құралын іздеңіз…" autocomplete="off">
        <ul id="palList"></ul>
        <div class="foot"><span><kbd>↑</kbd> <kbd>↓</kbd> таңдау</span><span><kbd>Enter</kbd> ашу</span><span><kbd>Esc</kbd> жабу</span></div>
      </div></div>`);
    D.body.classList.add('page-enter');
  }

  /* ---------- Header мінез-құлқы ---------- */
  function wireHeader() {
    const hdr = $('#hdr'), sp = $('#sp'), top = $('#toTop');
    const onScroll = () => {
      const y = scrollY, h = D.documentElement.scrollHeight - innerHeight;
      hdr.classList.toggle('scrolled', y > 8);
      sp.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
      top.classList.toggle('show', y > 600);
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    top.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });

    const links = $('#navLinks'), burger = $('#burger');
    burger.onclick = () => { const o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', o); burger.innerHTML = `<i class="fa-solid ${o ? 'fa-xmark' : 'fa-bars'}"></i>`; };
    $$('.dd-toggle', links).forEach(a => a.addEventListener('click', e => { e.preventDefault(); a.parentElement.classList.toggle('open'); }));
    D.addEventListener('click', e => {
      if (!e.target.closest('.has-dd')) $$('.has-dd.open').forEach(x => x.classList.remove('open'));
      const um = $('#userMenu'); if (um && !e.target.closest('#userMenu')) um.classList.remove('open');
    });
    $('#themeBtn').onclick = () => Theme.toggle(); Theme.set(Theme.get());
    const lg = $('#lang'); lg.querySelector('#langBtn').onclick = e => { e.stopPropagation(); lg.classList.toggle('open'); };
    lg.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b && window.I18N) { I18N.set(b.dataset.lang); lg.classList.remove('open'); } });
    D.addEventListener('click', e => { if (!e.target.closest('#lang')) lg.classList.remove('open'); });
    const ub = $('#userBtn'); if (ub) ub.onclick = () => $('#userMenu').classList.toggle('open');
    const lo = $('#logoutBtn'); if (lo) lo.onclick = () => { Auth.logout(); toast('Жүйеден шықтыңыз', 'fa-right-from-bracket'); setTimeout(() => location.href = 'index.html', 500); };
  }

  /* ---------- Іздеу палитрасы ---------- */
  function wirePalette() {
    const ov = $('#palOv'), inp = $('#palIn'), list = $('#palList');
    let items = [], sel = 0;
    const build = () => {
      const out = [];
      (window.PORTAL_PAGES || []).filter(p => can(p.u)).forEach(p => out.push({ g: 'Беттер', t: p.t, u: p.u, ic: p.ic, k: (p.t + ' ' + (p.k || '')).toLowerCase(), s: '' }));
      (window.PORTAL_MODULES || []).forEach(m => {
        out.push({ g: 'Модульдер', t: m.title, u: 'module.html?m=' + m.id, ic: m.icon, k: (m.title + ' ' + m.code).toLowerCase(), s: m.code });
        const mm = window.getModule(m.id);
        window.visibleTopics(mm).forEach(({ i, j, t: tp }) => out.push({ g: 'Тақырыптар', t: tp.title, u: `module.html?m=${m.id}#t-${i}-${j}`, ic: 'fa-bookmark', k: tp.title.toLowerCase(), s: m.short }));
      });
      (window.AI_TOOLS || []).forEach(t => out.push({ g: 'AI құралдары', t: t.n, u: 'ai-tools.html?q=' + encodeURIComponent(t.n), ic: 'fa-robot', k: (t.n + ' ' + t.d + ' ' + (t.tags || []).join(' ')).toLowerCase(), s: t.p === 'free' ? 'тегін' : t.p === 'open' ? 'ашық код' : 'freemium' }));
      return out;
    };
    const render = () => {
      const q = inp.value.trim().toLowerCase();
      if (!items.length) items = build();
      let res = q ? items.filter(i => q.split(/\s+/).every(w => i.k.includes(w))) : items.filter(i => i.g === 'Беттер');
      res = res.slice(0, 40); sel = 0;
      let html = '', last = '';
      res.forEach((r, idx) => {
        if (r.g !== last) { html += `<li class="grp">${r.g}</li>`; last = r.g; }
        html += `<li><a href="${esc(r.u)}" data-i="${idx}" class="${idx === 0 ? 'sel' : ''}"><span class="gi"><i class="fa-solid ${r.ic}"></i></span><span>${esc(r.t.length > 90 ? r.t.slice(0, 88) + '…' : r.t)}</span><small>${esc(r.s)}</small></a></li>`;
      });
      list.innerHTML = html || '<li class="grp">Ештеңе табылмады</li>';
    };
    const open = () => { if (!Auth.user()) return; ov.classList.add('open'); inp.value = ''; render(); setTimeout(() => inp.focus(), 30); };
    const close = () => ov.classList.remove('open');
    const move = d => { const a = $$('a', list); if (!a.length) return; a[sel]?.classList.remove('sel'); sel = (sel + d + a.length) % a.length; a[sel].classList.add('sel'); a[sel].scrollIntoView({ block: 'nearest' }); };
    $('#searchBtn').onclick = open;
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    inp.addEventListener('input', render);
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { const a = $$('a', list)[sel]; if (a) location.href = a.getAttribute('href'); }
    });
    D.addEventListener('keydown', e => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(D.activeElement.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ov.classList.contains('open') ? close() : open(); }
      else if (e.key === 'Escape') close();
      else if (e.key === '/' && !typing) { e.preventDefault(); open(); }
    });
  }

  /* ---------- Нейрондық фон (canvas) ---------- */
  function neuralBg() {
    const cv = $('#neural'); if (!cv) return;
    const ctx = cv.getContext('2d');
    let W, H, pts = [], mouse = { x: -999, y: -999 }, raf, dpr = Math.min(devicePixelRatio || 1, 2);
    const colors = ['124,92,255', '34,211,238', '244,114,182', '52,211,153'];
    const light = () => D.documentElement.dataset.theme === 'light';
    function size() {
      W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
      cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
      const n = Math.min(95, Math.floor((innerWidth * innerHeight) / 17000));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35 * dpr, vy: (Math.random() - .5) * .35 * dpr, c: colors[Math.floor(Math.random() * 4)], r: (Math.random() * 1.6 + .8) * dpr }));
    }
    function frame() {
      ctx.clearRect(0, 0, W, H);
      const link = 150 * dpr, a = light() ? .5 : 1;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j], dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
          if (d < link) { ctx.strokeStyle = `rgba(${p.c},${(1 - d / link) * .35 * a})`; ctx.lineWidth = dpr * .8; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
        const md = Math.hypot(p.x - mouse.x, p.y - mouse.y);
        if (md < 180 * dpr) { ctx.strokeStyle = `rgba(${p.c},${(1 - md / (180 * dpr)) * .7 * a})`; ctx.lineWidth = dpr; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); p.x += (mouse.x - p.x) * .003; p.y += (mouse.y - p.y) * .003; }
        ctx.fillStyle = `rgba(${p.c},${.85 * a})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    size(); addEventListener('resize', size);
    addEventListener('mousemove', e => { mouse.x = e.clientX * dpr; mouse.y = e.clientY * dpr; }, { passive: true });
    addEventListener('mouseleave', () => { mouse.x = mouse.y = -999; });
    D.addEventListener('visibilitychange', () => { if (D.hidden) cancelAnimationFrame(raf); else if (!reduceMotion) frame(); });
    if (reduceMotion) { frame(); cancelAnimationFrame(raf); } else frame();
  }

  /* ---------- Анимациялар: reveal, counter, typed, spotlight, tilt ---------- */
  let io;
  function reveal(root) {
    root = root || D;
    $$('[data-stagger]', root).forEach(p => Array.from(p.children).forEach((c, i) => { if (!c.classList.contains('reveal')) { c.classList.add('reveal'); c.style.setProperty('--d', Math.min(i * 0.07, .6) + 's'); } }));
    if (!io) io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); if (e.target.dataset.count) counter(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    $$('.reveal:not(.in), [data-count]:not([data-done])', root).forEach(el => io.observe(el));
  }
  function counter(el) {
    el.dataset.done = '1';
    const to = +el.dataset.count, suf = el.dataset.suffix || '', dur = 1400, t0 = performance.now();
    if (reduceMotion) { el.textContent = to + suf; return; }
    (function tick(t) { const k = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e) + suf; if (k < 1) requestAnimationFrame(tick); })(t0);
  }
  function typed() {
    $$('[data-typed]').forEach(el => {
      const getW = () => (el.dataset.typedLive || el.dataset.typed).split('|'); let w = 0, i = 0, del = false;
      if (reduceMotion) { el.textContent = getW()[0]; return; }
      (function step() {
        const words = getW(); if (w >= words.length) { w = 0; i = 0; del = false; }
        const cur = words[w];
        el.textContent = cur.slice(0, i);
        if (!del && i === cur.length) { del = true; return setTimeout(step, 1600); }
        if (del && i === 0) { del = false; w = (w + 1) % words.length; }
        i += del ? -1 : 1;
        setTimeout(step, del ? 35 : 75);
      })();
    });
  }
  function interactions() {
    D.addEventListener('mousemove', e => {
      const c = e.target.closest && e.target.closest('.card');
      if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }
      const g = $('#cg'); if (g) { g.style.opacity = 1; g.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }
    }, { passive: true });
    if (!reduceMotion) {
      D.addEventListener('mousemove', e => {
        const t = e.target.closest && e.target.closest('.tilt'); if (!t) return;
        const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        t.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-4px)`;
      }, { passive: true });
      D.addEventListener('mouseout', e => { const t = e.target.closest && e.target.closest('.tilt'); if (t && !t.contains(e.relatedTarget)) t.style.transform = ''; });
    }
  }

  /* Рөлге рұқсат етілмеген бөлімдерге апаратын сілтемелерді жасыру (білім алушы үшін) және «рұқсат жоқ» хабары */
  function lockLinks() {
    if (!Auth.user() || Auth.isTeacher() || !window.PortalAccess) return;
    $$('main a[href], .site-footer a[href]').forEach(a => {
      const h = a.getAttribute('href') || ''; if (/^(https?:|mailto:|tel:|#|javascript:)/i.test(h) || a.dataset.locked) return;
      if (!PortalAccess.can(h)) { a.dataset.locked = '1'; const li = a.closest('li'); (li && li.children.length === 1 ? li : a).style.display = 'none'; }
    });
  }
  try { const dn = sessionStorage.getItem('portal_denied'); if (dn) { sessionStorage.removeItem('portal_denied'); setTimeout(() => toast('Бұл бөлім сізге қолжетімсіз', 'fa-lock'), 400); } } catch (e) { }
  { let lt = null; new MutationObserver(() => { clearTimeout(lt); lt = setTimeout(lockLinks, 80); }).observe(D.body, { childList: true, subtree: true }); }

  /* Белсенділік белгісі: білім алушы порталды ашқанда (сағатына бір рет) жазылады */
  try { const u = Auth.user(); if (u && u.role === 'student') { const m = store.get('portal_active_v1', {}); if (!m[u.id] || Date.now() - m[u.id] > 36e5) { m[u.id] = Date.now(); store.set('portal_active_v1', m); } } } catch (e) { }

  /* ---------- Іске қосу ---------- */
  buildShell(); wireHeader(); wirePalette(); neuralBg(); interactions(); typed();
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', () => reveal()); else reveal();
  if (window.I18N) { I18N.set(I18N.lang); addEventListener('load', () => I18N.set(I18N.lang)); }
  addEventListener('load', () => reveal());

  window.Portal = { $, $$, esc, store, toast, Auth, Theme, reveal, reduceMotion };
  /* AI ассистент (қалқымалы) — кез келген бетте */
  { const sc = D.createElement('script'); sc.src = 'assets/js/assistant.js'; sc.defer = true; D.body.appendChild(sc); }
  { const sc = D.createElement('script'); sc.src = 'assets/js/a11y.js'; sc.defer = true; D.body.appendChild(sc); }
  /* Дауыспен басқару + AI курсоры: тек оқытушы рөлінде жүктеледі */
  { const u = Auth.user(); if (u && u.role === 'teacher') { const sc = D.createElement('script'); sc.src = 'assets/js/voice.js'; sc.defer = true; D.body.appendChild(sc); } }

  /* Оқытушы ↔ білім алушы алмасуы және жаңа бағалар/хабарламалар белгісі */
  function paintBadge() {
    $$('.nb').forEach(e => e.remove());
    const u = Auth.user(); if (!u || !window.PortalSync) return;
    const un = PortalSync.unread(u), n = un.total; if (!n) return;
    const mk = (c, t) => { const s = D.createElement('span'); s.className = 'nb'; s.textContent = c > 9 ? '9+' : c; s.title = t || 'Жаңа бағалар, хабарламалар, тесттер'; return s; };
    const av = $('#userBtn .av'); if (av) av.appendChild(mk(n));
    const lk = $('.nav-links a[href="bagalau.html"]'), tk = $('.nav-links a[href="test.html"]'), gm = (un.grades || 0) + (un.msgs || 0);
    if (lk && gm) lk.appendChild(mk(gm, 'Жаңа бағалар мен хабарламалар'));
    if (tk && un.tests) tk.appendChild(mk(un.tests, 'Тағайындалған тесттер'));
    const fk = $('.nav-links a[href="keri.html"]'); if (fk && un.fb) fk.appendChild(mk(un.fb, 'Кері байланыс: жаңа хабарлама'));
    const dd = (lk || tk) && (lk || tk).closest('.has-dd'); if (dd) dd.querySelector('.dd-toggle').appendChild(mk(n));
  }
  const loadJS = (src, cb) => { const s = D.createElement('script'); s.src = src; s.onload = cb; D.body.appendChild(s); };
  const afterSync = () => { paintBadge(); addEventListener('portal-sync', paintBadge); };
  if (window.PortalSync) afterSync();
  else loadJS('assets/js/data/sync-config.js', () => loadJS('assets/js/sync.js', afterSync));
})();
