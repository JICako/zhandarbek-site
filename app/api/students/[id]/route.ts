import { db, delStudent, putStudent, type StudentRec } from '@/lib/db';
import { json, readBody } from '@/lib/api';
import { requireTeacher } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

/** Создать или обновить студента. */
export async function PUT(req: Request, { params }: Ctx) {
  const denied = requireTeacher(req);
  if (denied) return denied;
  const { id } = await params;
  const body = await readBody<Partial<StudentRec>>(req);
  if (!body) return json({ error: 'Некорректный JSON' }, 400);
  try {
    return json(putStudent(db(), { ...body, id }));
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}

/** Удалить студента (любого — и добавленного вручную, и из исходного списка). */
export async function DELETE(req: Request, { params }: Ctx) {
  const denied = requireTeacher(req);
  if (denied) return denied;
  const { id } = await params;
  return json({ deleted: delStudent(db(), id) });
}
