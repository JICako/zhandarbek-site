import { clearStudentPin, db, setStudentPin } from '@/lib/db';
import { requireTeacher } from '@/lib/auth';
import { json, readBody } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

/** Учитель выдаёт студенту PIN (постоянный или временный). Тело: { h: sha256-хэш, tmp?: boolean }. */
export async function PUT(req: Request, { params }: Ctx) {
  const denied = requireTeacher(req);
  if (denied) return denied;
  const { id } = await params;
  const body = await readBody<{ h?: string; tmp?: boolean }>(req);
  if (!body || typeof body.h !== 'string' || !/^[0-9a-f]{64}$/i.test(body.h)) return json({ error: 'Некорректный хэш PIN' }, 400);
  const d = db();
  if (!d.prepare('SELECT 1 FROM students WHERE id=?').get(id)) return json({ error: 'Студент не найден' }, 404);
  setStudentPin(d, id, body.h.toLowerCase(), !!body.tmp);
  return json({ ok: true });
}

/** Вернуть студенту начальный пароль (убрать выданный PIN / личный пароль). */
export async function DELETE(req: Request, { params }: Ctx) {
  const denied = requireTeacher(req);
  if (denied) return denied;
  const { id } = await params;
  return json({ cleared: clearStudentPin(db(), id) });
}
