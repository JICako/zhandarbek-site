import { db } from '@/lib/db';
import { json, readBody } from '@/lib/api';
import { nl, passwordProblem, requireAdmin, upsertTeacher } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Row = { login: string; name: string; admin: number; ph: string | null; h: string | null };

/** Список учителей (без хэшей). */
export function GET(req: Request) {
  const a = requireAdmin(req);
  if ('denied' in a) return a.denied;
  const rows = db().prepare('SELECT login,name,admin,ph,h FROM teachers ORDER BY name').all() as Row[];
  return json({ teachers: rows.map(r => ({ login: r.login, name: r.name, admin: !!r.admin, hasPassword: !!(r.h || r.ph) })) });
}

/** Добавить учителя: {name, login?, password, admin?}. */
export async function POST(req: Request) {
  const a = requireAdmin(req);
  if ('denied' in a) return a.denied;
  const b = await readBody<{ name?: string; login?: string; password?: string; admin?: boolean }>(req);
  if (!b) return json({ error: 'Некорректный JSON' }, 400);
  const name = String(b.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const login = nl(b.login || name).slice(0, 200);
  if (!name) return json({ error: 'Укажите ФИО учителя.' }, 400);
  if (!login) return json({ error: 'Укажите логин.' }, 400);
  const problem = passwordProblem(String(b.password ?? ''));
  if (problem) return json({ error: problem }, 400);
  if (db().prepare('SELECT 1 FROM teachers WHERE login=?').get(login)) return json({ error: 'Учитель с таким логином уже есть.' }, 409);
  upsertTeacher(login, name, String(b.password), !!b.admin);
  return json({ ok: true, login });
}
