import { db, delGroup, putGroup, putStudent, type GroupRec, type StudentRec } from '@/lib/db';
import { json, readBody } from '@/lib/api';
import { requireTeacher } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Разовый перенос того, что уже лежало в localStorage браузера (добавленные студенты и группы). */
export async function POST(req: Request) {
  const denied = requireTeacher(req);
  if (denied) return denied;
  const body = await readBody<{ students?: Partial<StudentRec>[]; groups?: (Partial<GroupRec> & { hidden?: number })[] }>(req);
  if (!body) return json({ error: 'Некорректный JSON' }, 400);
  const d = db();
  let students = 0, groups = 0, removed = 0;
  d.exec('BEGIN');
  try {
    for (const s of (body.students || []).slice(0, 5000)) { try { putStudent(d, s); students++; } catch { /* битая запись */ } }
    for (const x of (body.groups || []).slice(0, 1000)) {
      if (x.hidden) { if (x.id) removed += delGroup(d, String(x.id)); continue; }
      try { putGroup(d, x); groups++; } catch { /* битая запись */ }
    }
    d.exec('COMMIT');
  } catch (e) {
    d.exec('ROLLBACK');
    return json({ error: (e as Error).message }, 500);
  }
  return json({ students, groups, removed });
}
