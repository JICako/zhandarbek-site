'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useShell } from '@/lib/shell';
import { getPortal } from '@/lib/portal';

const BODY_ATTRS = { 'data-page': 'admin', 'data-bg': 'ai-aurora.svg' };

type Teacher = { login: string; name: string; admin: boolean; hasPassword: boolean };
type Student = { id: string; name: string; group?: string; specialty?: string };
type Row = { sheet: 'students' | 'teachers' | 'groups'; row: number; action: 'create' | 'update' | 'skip' | 'error'; name: string; detail: string; password?: string };
type Result = { rows: Row[]; counts: Record<'create' | 'update' | 'skip' | 'error', number>; applied: boolean };
type Tab = 'import' | 'teachers' | 'students';

const SHEET = { students: 'Студент', teachers: 'Учитель', groups: 'Группа' };
const ACTION = { create: 'добавить', update: 'обновить', skip: 'пропуск', error: 'ошибка' };
const DONE = { create: 'добавлен', update: 'обновлён', skip: 'пропущен', error: 'ошибка' };

async function api<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; data: T & { error?: string } }> {
  try {
    const r = await fetch(url, init);
    return { ok: r.ok, data: await r.json() };
  } catch {
    return { ok: false, data: { error: 'Нет связи с сервером' } as T & { error?: string } };
  }
}
const post = (url: string, body: unknown, method = 'POST') => api<Record<string, unknown>>(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function AdminPage() {
  const ready = useShell(BODY_ATTRS);
  const [state, setState] = useState<'load' | 'guest' | 'forbidden' | 'ok'>('load');
  const [me, setMe] = useState('');
  const [tab, setTab] = useState<Tab>('import');
  const [note, setNote] = useState<{ t: string; ok: boolean } | null>(null);
  const say = (t: string, ok = true) => setNote({ t, ok });

  useEffect(() => {
    if (!ready) return;
    getPortal().reveal();
    fetch('/api/auth/me', { cache: 'no-store' }).then(r => r.json()).then((j: { user: { fullname: string; role: string } | null; admin?: boolean }) => {
      if (!j.user) setState('guest');
      else if (j.user.role !== 'teacher' || !j.admin) setState('forbidden');
      else { setMe(j.user.fullname); setState('ok'); }
    }).catch(() => setState('guest'));
  }, [ready]);

  return (
    <main>
      <section className="container adm">
        <h1 style={{ fontSize: 'clamp(1.8rem,3.5vw,2.6rem)' }}>Әкімшілік <span className="grad-text">панелі</span> · Админка</h1>
        {state === 'load' && <p className="lead">Жүктелуде…</p>}
        {state === 'guest' && <div className="card pad"><p>Админкаға кіру үшін оқытушы ретінде кіріңіз.</p><a className="btn" href="kiru.html?next=admin.html">Кіру</a></div>}
        {state === 'forbidden' && <div className="card pad"><p>Бұл бөлім тек әкімшіге қолжетімді. Доступно только администратору.</p></div>}
        {state === 'ok' && (
          <>
            <p className="lead" style={{ marginTop: 4 }}>Вы вошли как <b>{me}</b>. Добавление учителей и студентов, импорт из Excel.</p>
            <div className="seg adm-tabs" role="tablist">
              {([['import', 'fa-file-excel', 'Импорт из Excel'], ['teachers', 'fa-chalkboard-user', 'Учителя'], ['students', 'fa-user-graduate', 'Студенты']] as const).map(([k, ic, label]) => (
                <button key={k} className={tab === k ? 'on' : ''} role="tab" onClick={() => { setTab(k); setNote(null); }}><i className={'fa-solid ' + ic} /> {label}</button>
              ))}
            </div>
            {note && <div className={'msg ' + (note.ok ? 'ok' : 'err')} role="status" style={{ margin: '12px 0' }}>{note.t}</div>}
            {tab === 'import' && <ImportTab say={say} />}
            {tab === 'teachers' && <TeachersTab say={say} />}
            {tab === 'students' && <StudentsTab say={say} />}
          </>
        )}
      </section>
      <style>{`
        .adm{padding:32px 0 60px;display:grid;gap:14px}
        .adm .pad{padding:20px}
        .adm-tabs{max-width:560px}
        .adm-tabs button{display:flex;gap:8px;align-items:center;justify-content:center}
        .adm table{width:100%;border-collapse:collapse;font-size:.92rem}
        .adm th,.adm td{padding:8px 10px;border-bottom:1px solid var(--border,rgba(255,255,255,.12));text-align:left;vertical-align:middle}
        .adm th{color:var(--muted);font-weight:600;font-size:.8rem;text-transform:uppercase;letter-spacing:.04em}
        .adm .scroll{overflow:auto;max-height:520px}
        .adm .row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
        .adm .row>div{flex:1 1 180px}
        .adm .tag{display:inline-block;padding:2px 9px;border-radius:99px;font-size:.78rem;background:var(--surface-2)}
        .adm .tag.create{color:#34d399}.adm .tag.update{color:#60a5fa}.adm .tag.skip{color:var(--muted)}.adm .tag.error{color:#f87171}
        .adm .mini{padding:6px 12px;font-size:.85rem}
        .adm .danger{background:transparent;border:1px solid #f87171;color:#f87171}
        .adm .stats{display:flex;gap:18px;flex-wrap:wrap}
        .adm .stats b{font-size:1.3rem;display:block}
      `}</style>
    </main>
  );
}

/* ---------------- Импорт ---------------- */
function ImportTab({ say }: { say: (t: string, ok?: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (mode: 'check' | 'apply') => {
    if (!file) return say('Выберите файл .xlsx', false);
    setBusy(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('mode', mode);
    const r = await api<Result>('/api/admin/import', { method: 'POST', body: fd });
    setBusy(false);
    if (!r.ok) { setRes(null); return say(r.data.error || 'Ошибка импорта', false); }
    setRes(r.data);
    if (mode === 'apply') say(`Импорт выполнен: добавлено ${r.data.counts.create}, обновлено ${r.data.counts.update}.`);
    else say(r.data.counts.error ? 'В файле есть ошибки — они будут пропущены при импорте.' : 'Проверка пройдена. Нажмите «Импортировать», чтобы записать данные.');
  };

  const creds = res?.applied ? res.rows.filter(r => r.password) : [];
  const csv = () => download('passwords.csv', 'ФИО;Группа;Пароль\n' + creds.map(r => `${r.name};${r.detail};${r.password}`).join('\n'));

  return (
    <div className="card pad" style={{ display: 'grid', gap: 14 }}>
      <div>
        <h3 style={{ margin: 0 }}>1. Скачайте шаблон</h3>
        <p style={{ color: 'var(--muted)', margin: '6px 0 10px' }}>Листы «Студенты», «Учителя», «Группы» и «Инструкция». Новые группы создаются автоматически из списка студентов.</p>
        <a className="btn" href="/api/admin/template" download><i className="fa-solid fa-download" /> Скачать шаблон .xlsx</a>
      </div>
      <div>
        <h3 style={{ margin: 0 }}>2. Загрузите заполненный файл</h3>
        <input className="field" type="file" accept=".xlsx" style={{ marginTop: 8 }} onChange={e => { setFile(e.target.files?.[0] ?? null); setRes(null); }} />
        <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          <button className="btn" disabled={busy || !file} onClick={() => send('check')}><i className="fa-solid fa-magnifying-glass" /> Проверить</button>
          {res && !res.applied && res.counts.create + res.counts.update > 0 && (
            <button className="btn" disabled={busy} onClick={() => send('apply')}><i className="fa-solid fa-check" /> Импортировать ({res.counts.create + res.counts.update})</button>
          )}
        </div>
      </div>
      {res && (
        <div style={{ display: 'grid', gap: 10 }}>
          <div className="stats">
            <div><b>{res.counts.create}</b>{res.applied ? 'добавлено' : 'будет добавлено'}</div>
            <div><b>{res.counts.update}</b>{res.applied ? 'обновлено' : 'будет обновлено'}</div>
            <div><b>{res.counts.skip}</b>пропущено</div>
            <div><b>{res.counts.error}</b>с ошибками</div>
          </div>
          {creds.length > 0 && (
            <div className="msg ok">Для новых студентов созданы пароли. <b>Сохраните их сейчас</b> — позже они недоступны.{' '}
              <button className="btn mini" onClick={csv}><i className="fa-solid fa-file-csv" /> Скачать пароли (CSV)</button></div>
          )}
          <div className="scroll">
            <table>
              <thead><tr><th>Лист</th><th>Строка</th><th>Имя</th><th>Детали</th><th>Результат</th>{res.applied && <th>Пароль</th>}</tr></thead>
              <tbody>
                {res.rows.map((r, i) => (
                  <tr key={i}>
                    <td>{SHEET[r.sheet]}</td><td>{r.row || '—'}</td><td>{r.name}</td><td>{r.detail}</td>
                    <td><span className={'tag ' + r.action}>{(res.applied ? DONE : ACTION)[r.action]}</span></td>
                    {res.applied && <td><code>{r.password || ''}</code></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Учителя ---------------- */
function TeachersTab({ say }: { say: (t: string, ok?: boolean) => void }) {
  const [list, setList] = useState<Teacher[]>([]);
  const [f, setF] = useState({ name: '', login: '', password: '', admin: false });
  const load = useCallback(async () => {
    const r = await api<{ teachers: Teacher[] }>('/api/admin/teachers', { cache: 'no-store' });
    if (r.ok) setList(r.data.teachers);
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const r = await post('/api/admin/teachers', f);
    if (!r.ok) return say(String(r.data.error || 'Ошибка'), false);
    say('Учитель добавлен.');
    setF({ name: '', login: '', password: '', admin: false });
    load();
  };
  const url = (l: string) => '/api/admin/teachers/' + encodeURIComponent(l);
  const reset = async (t: Teacher) => {
    const pw = prompt(`Новый пароль для «${t.name}» (минимум 8 символов, буквы и цифры):`);
    if (!pw) return;
    const r = await post(url(t.login), { password: pw }, 'PATCH');
    say(r.ok ? 'Пароль изменён.' : String(r.data.error || 'Ошибка'), r.ok);
  };
  const toggle = async (t: Teacher) => {
    const r = await post(url(t.login), { admin: !t.admin }, 'PATCH');
    say(r.ok ? 'Права обновлены.' : String(r.data.error || 'Ошибка'), r.ok);
    load();
  };
  const del = async (t: Teacher) => {
    if (!confirm(`Удалить учителя «${t.name}»? Это действие нельзя отменить.`)) return;
    const r = await api<{ deleted: number }>(url(t.login), { method: 'DELETE' });
    say(r.ok ? 'Учитель удалён.' : String(r.data.error || 'Ошибка'), r.ok);
    load();
  };

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <form className="card pad" onSubmit={add} autoComplete="off">
        <h3 style={{ marginTop: 0 }}>Добавить учителя</h3>
        <div className="row">
          <div><label className="lbl" htmlFor="tn">ФИО</label><input id="tn" className="field" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="tl">Логин (по умолчанию — ФИО)</label><input id="tl" className="field" value={f.login} onChange={e => setF({ ...f, login: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="tp">Пароль (8+, буквы и цифры)</label><input id="tp" className="field" type="text" autoComplete="off" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></div>
        </div>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0' }}><input type="checkbox" checked={f.admin} onChange={e => setF({ ...f, admin: e.target.checked })} /> Администратор</label>
        <button className="btn" type="submit"><i className="fa-solid fa-plus" /> Добавить</button>
      </form>
      <div className="card pad scroll">
        <table>
          <thead><tr><th>ФИО</th><th>Логин</th><th>Роль</th><th /></tr></thead>
          <tbody>
            {list.map(t => (
              <tr key={t.login}>
                <td>{t.name}</td><td>{t.login}</td><td>{t.admin ? <span className="tag create">администратор</span> : 'учитель'}</td>
                <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button className="btn mini" onClick={() => reset(t)}>Сменить пароль</button>
                  <button className="btn mini" onClick={() => toggle(t)}>{t.admin ? 'Снять админа' : 'Сделать админом'}</button>
                  <button className="btn mini danger" onClick={() => del(t)}>Удалить</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Студенты ---------------- */
function StudentsTab({ say }: { say: (t: string, ok?: boolean) => void }) {
  const [list, setList] = useState<Student[]>([]);
  const [q, setQ] = useState('');
  const [f, setF] = useState({ name: '', group: '', specialty: '', password: '' });
  const [created, setCreated] = useState<{ name: string; password: string } | null>(null);
  const load = useCallback(async () => {
    const r = await api<{ students: Student[] }>('/api/data', { cache: 'no-store' });
    if (r.ok) setList(r.data.students);
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return (k ? list.filter(s => (s.name + ' ' + (s.group || '')).toLowerCase().includes(k)) : list).slice(0, 300);
  }, [list, q]);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const r = await post('/api/admin/students', f);
    if (!r.ok) return say(String(r.data.error || 'Ошибка'), false);
    setCreated({ name: f.name, password: String(r.data.password) });
    say('Студент добавлен.');
    setF({ name: '', group: f.group, specialty: f.specialty, password: '' });
    load();
  };
  const reset = async (s: Student) => {
    const pw = prompt(`Новый пароль для «${s.name}» (минимум 4 символа):`);
    if (!pw) return;
    const r = await post('/api/admin/students/' + encodeURIComponent(s.id), { password: pw }, 'PATCH');
    say(r.ok ? 'Пароль изменён.' : String(r.data.error || 'Ошибка'), r.ok);
  };
  const del = async (s: Student) => {
    if (!confirm(`Удалить студента «${s.name}»? Это действие нельзя отменить.`)) return;
    const r = await api<{ deleted: number }>('/api/students/' + encodeURIComponent(s.id), { method: 'DELETE' });
    say(r.ok ? 'Студент удалён.' : String(r.data.error || 'Ошибка'), r.ok);
    load();
  };

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <form className="card pad" onSubmit={add} autoComplete="off">
        <h3 style={{ marginTop: 0 }}>Добавить студента</h3>
        <div className="row">
          <div><label className="lbl" htmlFor="sn">ФИО</label><input id="sn" className="field" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="sg">Группа</label><input id="sg" className="field" value={f.group} onChange={e => setF({ ...f, group: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="ss">Специальность</label><input id="ss" className="field" value={f.specialty} onChange={e => setF({ ...f, specialty: e.target.value })} /></div>
          <div><label className="lbl" htmlFor="sp">Пароль (пусто — случайный)</label><input id="sp" className="field" autoComplete="off" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></div>
        </div>
        <button className="btn" type="submit" style={{ marginTop: 12 }}><i className="fa-solid fa-plus" /> Добавить</button>
        {created && <div className="msg ok" style={{ marginTop: 12 }}>Пароль для «{created.name}»: <code>{created.password}</code> — сохраните его, позже он недоступен.</div>}
      </form>
      <div className="card pad">
        <input className="field" placeholder="Поиск по ФИО или группе…" value={q} onChange={e => setQ(e.target.value)} />
        <p style={{ color: 'var(--muted)', margin: '8px 0' }}>Всего: {list.length}{shown.length < list.length ? ` · показано ${shown.length}` : ''}</p>
        <div className="scroll">
          <table>
            <thead><tr><th>ФИО</th><th>Группа</th><th>Специальность</th><th /></tr></thead>
            <tbody>
              {shown.map(s => (
                <tr key={s.id}>
                  <td>{s.name}</td><td>{s.group}</td><td>{s.specialty}</td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    <button className="btn mini" onClick={() => reset(s)}>Пароль</button>
                    <button className="btn mini danger" onClick={() => del(s)}>Удалить</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
