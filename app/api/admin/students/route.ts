import crypto from 'node:crypto';
import { db, putGroup, putStudent, type GroupRec } from '@/lib/db';
import { json, readBody } from '@/lib/api';
import { requireAdmin, studentPh } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Добавить студента: {name, group?, specialty?, password?}. Без пароля создаётся случайный и возвращается в ответе. */
export async function POST(req: Request) {
  const a = requireAdmin(req);
  if ('denied' in a) return a.denied;
  const b = await readBody<{ name?: string; group?: string; specialty?: string; password?: string }>(req);
  if (!b) return json({ error: 'Некорректный JSON' }, 400);
  const name = String(b.name ?? '').replace(/\s+/g, ' ').trim();
  if (name.split(' ').length < 2) return json({ error: 'Укажите фамилию и имя.' }, 400);
  const group = String(b.group ?? '').replace(/\s+/g, '');
  const pw = String(b.password ?? '').trim();
  if (pw && pw.length < 4) return json({ error: 'Пароль — минимум 4 символа.' }, 400);
  const password = pw || Array.from(crypto.randomBytes(8), x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
  const d = db();
  if (d.prepare('SELECT 1 FROM students WHERE lower(name)=lower(?) AND grp=?').get(name, group)) return json({ error: 'Такой студент в этой группе уже есть.' }, 409);
  let id: string;
  do id = 'i' + crypto.randomBytes(4).toString('hex'); while (d.prepare('SELECT 1 FROM students WHERE id=?').get(id));
  d.exec('BEGIN');
  try {
    if (group && !d.prepare('SELECT 1 FROM groups WHERE id=?').get(group)) putGroup(d, { id: group, specialty: String(b.specialty ?? '') } as GroupRec);
    putStudent(d, { id, name, group, specialty: String(b.specialty ?? ''), ph: studentPh(password) });
    d.exec('COMMIT');
  } catch (e) {
    d.exec('ROLLBACK');
    return json({ error: (e as Error).message }, 500);
  }
  return json({ ok: true, id, password });
}
