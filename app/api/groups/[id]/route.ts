import { db, delGroup, putGroup, type GroupRec } from '@/lib/db';
import { json, readBody } from '@/lib/api';
import { requireTeacher } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

/** Создать или обновить группу. */
export async function PUT(req: Request, { params }: Ctx) {
  const denied = requireTeacher(req);
  if (denied) return denied;
  const { id } = await params;
  const body = await readBody<Partial<GroupRec>>(req);
  if (!body) return json({ error: 'Некорректный JSON' }, 400);
  try {
    return json(putGroup(db(), { ...body, id }));
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}

/** Удалить группу. Студенты группы остаются (их удаляют отдельно). */
export async function DELETE(req: Request, { params }: Ctx) {
  const denied = requireTeacher(req);
  if (denied) return denied;
  const { id } = await params;
  return json({ deleted: delGroup(db(), id) });
}
