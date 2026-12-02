import { db, putStudent, type StudentRec } from '@/lib/db';
import { json, readBody } from '@/lib/api';
import { requireAdmin, studentPh } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

/** Задать студенту новый пароль: {password}. Личный пароль студента (если был) перестаёт действовать. */
export async function PATCH(req: Request, { params }: Ctx) {
  const a = requireAdmin(req);
  if ('denied' in a) return a.denied;
  const { id } = await params;
  const b = await readBody<{ password?: string }>(req);
  const pw = String(b?.password ?? '').trim();
  if (pw.length < 4) return json({ error: 'Пароль — минимум 4 символа.' }, 400);
  const d = db();
  const row = d.prepare('SELECT data FROM students WHERE id=?').get(id) as { data: string } | undefined;
  if (!row) return json({ error: 'Студент не найден.' }, 404);
  const ph = studentPh(pw);
  putStudent(d, { ...(JSON.parse(row.data) as StudentRec), ph });
  d.prepare('DELETE FROM student_pw WHERE sid=?').run(id); // даже если хэш совпал со старым
  return json({ ok: true });
}
