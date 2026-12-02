'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useShell } from '@/lib/shell';
import { getPortal, type LoginResult, type PortalUser } from '@/lib/portal';

const BODY_ATTRS = { 'data-page': 'kiru', 'data-bg': 'ai-aurora.svg' };
const GENERIC = 'Логин немесе құпиясөз дұрыс емес.';
const LOCKED = /секундтан/;

const norm = (t: string) => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();

/** ?next= допускается только как относительная ссылка на страницу портала */
function safeNext(): string {
  const raw = new URLSearchParams(location.search).get('next') || '';
  return /^[\w\-]+\.html(\?[\w=&%\-.]*)?$/.test(raw) ? raw : 'index.html';
}

type Role = 'student' | 'teacher';
type Msg = { text: string; ok: boolean } | null;

export default function KiruPage() {
  const ready = useShell(BODY_ATTRS);
  const [role, setRole] = useState<Role>('student');
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [current, setCurrent] = useState<PortalUser | null>(null);
  const [next, setNext] = useState('index.html');
  const [sName, setSName] = useState('');
  const [sPin, setSPin] = useState('');
  const [tLogin, setTLogin] = useState('');
  const [tPass, setTPass] = useState('');

  useEffect(() => {
    const fit = () => setNarrow(innerWidth < 900);
    fit();
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    if (!ready) return;
    setNext(safeNext());
    getPortal().reveal();
    /* «Вы уже вошли» — только если есть серверная сессия; устаревшую локальную убираем */
    fetch('/api/auth/me', { cache: 'no-store' })
      .then(r => r.json())
      .then((j: { user: PortalUser | null }) => {
        if (j.user) { getPortal().store.set('portal_current_user_v1', j.user); setCurrent(j.user); }
        else getPortal().store.del('portal_current_user_v1');
      })
      .catch(() => setCurrent(getPortal().Auth.user()));
  }, [ready]);

  const say = (text: string, ok = false) => setMsg({ text, ok });

  const done = (r: Extract<LoginResult, { ok: true }>) => {
    setSName(''); setSPin(''); setTLogin(''); setTPass('');
    say('Кіру сәтті!', true);
    getPortal().toast('Қош келдіңіз, ' + r.user.fullname.split(' ')[0] + '!');
    setTimeout(() => { location.href = next; }, 600);
  };

  /** Пароль проверяет сервер и выдаёт сессионную cookie; локальная сессия нужна только интерфейсу. */
  const serverLogin = async (url: string, login: string, password: string): Promise<{ user: PortalUser } | { error: string }> => {
    let res: Response | null = null;
    let data: { ok?: boolean; error?: string; user?: PortalUser } = {};
    try {
      res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login, password }) });
      data = await res.json();
    } catch { /* сервер недоступен */ }
    if (!res) return { error: 'Сервермен байланыс жоқ. Кейінірек қайталаңыз.' };
    if (res.ok && data.ok && data.user) {
      getPortal().store.set('portal_current_user_v1', data.user);
      return { user: data.user };
    }
    // подробно показываем только блокировку и пустые поля; остальное — единое сообщение
    return { error: data.error && (LOCKED.test(data.error) || res.status === 400) ? data.error : GENERIC };
  };

  const submitStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!norm(sName) || !sPin.trim()) return say('Логин мен құпиясөзді енгізіңіз.');
    setBusy(true);
    const r = await serverLogin('/api/auth/student-login', sName, sPin);
    setBusy(false);
    if ('user' in r) return done({ ok: true, user: r.user });
    say(r.error);
    setSPin('');
  };

  const submitTeacher = async (e: FormEvent) => {
    e.preventDefault();
    const l = tLogin.trim();
    if (!l || !tPass) return say('Логин мен құпиясөзді енгізіңіз.');
    setBusy(true);
    const r = await serverLogin('/api/auth/login', l, tPass);
    setBusy(false);
    if ('user' in r) return done({ ok: true, user: r.user });
    say(r.error);
    setTPass('');
  };

  const switchRole = (r: Role) => { setRole(r); setMsg(null); };

  return (
    <main>
      <div className="auth-wrap">
        <div className="container" style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : '1fr minmax(320px,500px)', gap: 48, alignItems: 'center' }}>
          <div className="reveal left" style={narrow ? { display: 'none' } : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/img/logo-320.png" alt="Колледж логотипі" width={150} height={150} style={{ borderRadius: '50%', marginBottom: 24, boxShadow: '0 0 0 3px rgba(255,255,255,.18),0 0 60px rgba(124,92,255,.6)' }} />
            <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)' }}>Оқу кабинетіне <span className="grad-text">кіру</span></h1>
            <p className="lead" style={{ maxWidth: 440 }}>Сабақ кестесі, журнал, тапсырмалар, тест және ойындар — жеке кабинетте.</p>
            <ul className="auth-points">
              <li><i className="fa-solid fa-user-graduate" /><span><b>Білім алушы:</b> материалдарды қарау, ойындар, тест және тапсырма орындау</span></li>
              <li><i className="fa-solid fa-chalkboard-user" /><span><b>Оқытушы:</b> порталдың барлық мүмкіндігі</span></li>
            </ul>
          </div>

          <div className="card auth-card glass-border reveal right">
            <div className="seg" role="tablist">
              <button className={role === 'student' ? 'on' : ''} role="tab" onClick={() => switchRole('student')}><i className="fa-solid fa-user-graduate" /> Білім алушы</button>
              <button className={role === 'teacher' ? 'on' : ''} role="tab" onClick={() => switchRole('teacher')}><i className="fa-solid fa-chalkboard-user" /> Оқытушы</button>
            </div>

            <form className={role === 'student' ? '' : 'hidden'} onSubmit={submitStudent} noValidate autoComplete="off">
              <label className="lbl" htmlFor="sName">Логин</label>
              <input className="field" id="sName" name="portal-sl" autoComplete="off" autoCapitalize="off" spellCheck={false} value={sName} onChange={e => setSName(e.target.value)} />
              <label className="lbl" htmlFor="sPin">Құпиясөз</label>
              <input className="field" id="sPin" name="portal-sp" type="password" autoComplete="new-password" value={sPin} onChange={e => setSPin(e.target.value)} />
              <button className="btn" style={{ width: '100%', marginTop: 20 }} type="submit" disabled={busy || !ready}><i className="fa-solid fa-right-to-bracket" /> Кіру</button>
            </form>

            <form className={role === 'teacher' ? '' : 'hidden'} onSubmit={submitTeacher} noValidate autoComplete="off">
              <label className="lbl" htmlFor="tLogin">Логин</label>
              <input className="field" id="tLogin" name="portal-tl" autoComplete="off" autoCapitalize="off" spellCheck={false} value={tLogin} onChange={e => setTLogin(e.target.value)} />
              <label className="lbl" htmlFor="tPass">Құпиясөз</label>
              <input className="field" id="tPass" name="portal-tp" type="password" autoComplete="new-password" value={tPass} onChange={e => setTPass(e.target.value)} />
              <button className="btn" style={{ width: '100%', marginTop: 20 }} type="submit" disabled={busy || !ready}><i className="fa-solid fa-right-to-bracket" /> Кіру</button>
            </form>

            <div className={'msg' + (msg ? (msg.ok ? ' ok' : ' err') : current ? ' ok' : '')} id="msg" role="status">
              {msg ? msg.text : current ? <>Сіз <b>{current.fullname}</b> ретінде кірдіңіз. <a href={next}>Жалғастыру</a></> : null}
            </div>
          </div>
        </div>
      </div>
      <style>{`
        .auth-points{list-style:none;padding:0;margin:26px 0 0;display:grid;gap:14px;max-width:460px}
        .auth-points li{display:flex;gap:14px;align-items:flex-start;color:var(--muted);font-size:.94rem}
        .auth-points i{flex:none;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--surface-2);color:var(--cyan)}
        .auth-points b{color:var(--text)}
        .seg button{display:flex;gap:8px;align-items:center;justify-content:center}
      `}</style>
    </main>
  );
}
