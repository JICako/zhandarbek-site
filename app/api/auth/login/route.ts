import { NextResponse } from 'next/server';
import { checkPassword, clearFails, clientKey, clientUser, findTeacher, lockLeft, lockedMessage, noteFail, setSessionCookie, signSession } from '@/lib/auth';
import { json, noStore, readBody } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GENERIC = 'Логин немесе құпиясөз дұрыс емес.';

/** Вход учителя: проверка пароля на сервере и выдача сессионной cookie. */
export async function POST(req: Request) {
  const body = await readBody<{ login?: string; password?: string }>(req);
  const login = String(body?.login ?? '').slice(0, 200), password = String(body?.password ?? '').slice(0, 200);
  if (!login.trim() || !password) return json({ error: 'Логин мен құпиясөзді енгізіңіз.' }, 400);

  const key = clientKey(req, login);
  const wait = lockLeft(key);
  if (wait) return json({ error: lockedMessage(wait) }, 429);

  const t = findTeacher(login);
  if (!checkPassword(t, password) || !t) {
    noteFail(key);
    return json({ error: GENERIC }, 401);
  }
  clearFails(key);

  const s = { role: 'teacher' as const, id: t.login, login: t.login, name: t.name, group: '', specialty: '' };
  const { token, exp } = signSession(s);
  const res = NextResponse.json({ ok: true, user: clientUser(s) }, { headers: noStore });
  setSessionCookie(res, req, token, exp);
  return res;
}
