import { db } from '@/lib/db';
import { json, readBody } from '@/lib/api';
import { nl, passwordProblem, requireAdmin, upsertTeacher } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ login: string }> };

const admins = () => Number((db().prepare('SELECT COUNT(*) n FROM teachers WHERE admin=1').get() as { n: number }).n);
const isAdminRow = (l: string) => !!db().prepare('SELECT 1 FROM teachers WHERE login=? AND admin=1').get(l);

/** Изменить учителя: {name?, password?, admin?}. */
export async function PATCH(req: Request, { params }: Ctx) {
  const a = requireAdmin(req);
  if ('denied' in a) return a.denied;
  const login = nl(decodeURIComponent((await params).login));
  const row = db().prepare('SELECT name FROM teachers WHERE login=?').get(login) as { name: string } | undefined;
  if (!row) return json({ error: 'Учитель не найден.' }, 404);
  const b = await readBody<{ name?: string; password?: string; admin?: boolean }>(req);
  if (!b) return json({ error: 'Некорректный JSON' }, 400);
  const name = b.name === undefined ? row.name : String(b.name).replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!name) return json({ error: 'ФИО не может быть пустым.' }, 400);
  if (b.password) { const p = passwordProblem(String(b.password)); if (p) return json({ error: p }, 400); }
  if (b.admin === false && isAdminRow(login) && admins() <= 1) return json({ error: 'Нельзя снять права у единственного администратора.' }, 400);
  upsertTeacher(login, name, b.password ? String(b.password) : undefined, b.admin);
  return json({ ok: true });
}

/** Удалить учителя. Себя и последнего администратора удалить нельзя. */
export async function DELETE(req: Request, { params }: Ctx) {
  const a = requireAdmin(req);
  if ('denied' in a) return a.denied;
  const login = nl(decodeURIComponent((await params).login));
  if (login === a.session.id) return json({ error: 'Нельзя удалить самого себя.' }, 400);
  if (isAdminRow(login) && admins() <= 1) return json({ error: 'Нельзя удалить единственного администратора.' }, 400);
  const n = Number(db().prepare('DELETE FROM teachers WHERE login=?').run(login).changes);
  return json({ deleted: n });
}
