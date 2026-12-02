import { NextResponse } from 'next/server';
import { checkStudentPassword, clearFails, clientKey, clientUser, dummyWork, lockLeft, lockedMessage, noteFail, setSessionCookie, signSession, studentCandidates, studentSession } from '@/lib/auth';
import { json, noStore, readBody } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GENERIC = 'Логин немесе құпиясөз дұрыс емес.';

/** Вход студента. Логин — «Аты-жөні», «Аты-жөні (Топ)» или логин, выданный учителем. */
export async function POST(req: Request) {
  const body = await readBody<{ login?: string; password?: string }>(req);
  const login = String(body?.login ?? '').slice(0, 200), password = String(body?.password ?? '').slice(0, 200);
  if (!login.trim() || !password.trim()) return json({ error: 'Логин мен құпиясөзді енгізіңіз.' }, 400);

  const key = clientKey(req, login);
  const wait = lockLeft(key);
  if (wait) return json({ error: lockedMessage(wait) }, 429);

  const cands = studentCandidates(login);
  const match = cands.find(s => checkStudentPassword(s.id, password));
  if (!cands.length) dummyWork(); // несуществующий логин ведёт себя так же, как неверный пароль
  if (!match) {
    noteFail(key);
    return json({ error: GENERIC }, 401);
  }
  clearFails(key);

  const s = studentSession(match);
  const { token, exp } = signSession(s);
  const res = NextResponse.json({ ok: true, user: clientUser(s) }, { headers: noStore });
  setSessionCookie(res, req, token, exp);
  return res;
}
