import { checkStudentPassword, clearFails, clientKey, lockLeft, lockedMessage, noteFail, requireStudent, setStudentPassword, studentPwProblem } from '@/lib/auth';
import { json, readBody } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Студент меняет свой пароль: нужны сессия и текущий пароль. */
export async function POST(req: Request) {
  const r = requireStudent(req);
  if ('denied' in r) return r.denied;
  const s = r.session;
  const body = await readBody<{ current?: string; next?: string }>(req);
  const current = String(body?.current ?? ''), next = String(body?.next ?? '');

  const key = clientKey(req, 'pw:' + s.id);
  const wait = lockLeft(key);
  if (wait) return json({ error: lockedMessage(wait) }, 429);
  if (!checkStudentPassword(s.id, current)) { noteFail(key); return json({ error: 'Қазіргі құпиясөз дұрыс емес.' }, 400); }
  clearFails(key);

  const problem = studentPwProblem(next, current, s.name);
  if (problem) return json({ error: problem }, 400);

  setStudentPassword(s.id, next);
  return json({ ok: true });
}
