import { checkPassword, clearFails, clientKey, findTeacher, lockLeft, lockedMessage, noteFail, passwordProblem, readSession, requireTeacher, setPassword } from '@/lib/auth';
import { json, readBody } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Смена пароля учителя на сервере (нужны сессия учителя и текущий пароль). */
export async function POST(req: Request) {
  const denied = requireTeacher(req);
  if (denied) return denied;
  const s = readSession(req)!;
  const body = await readBody<{ current?: string; next?: string }>(req);
  const current = String(body?.current ?? ''), next = String(body?.next ?? '');

  const key = clientKey(req, s.id);
  const wait = lockLeft(key);
  if (wait) return json({ error: lockedMessage(wait) }, 429);
  if (!checkPassword(findTeacher(s.id), current)) { noteFail(key); return json({ error: 'Қазіргі құпиясөз дұрыс емес.' }, 400); }
  clearFails(key);

  const problem = passwordProblem(next);
  if (problem) return json({ error: problem }, 400);
  if (next.trim() === current.trim()) return json({ error: 'Жаңа құпиясөз бұрынғысынан өзгеше болуы керек.' }, 400);

  setPassword(s.id, next);
  return json({ ok: true });
}
