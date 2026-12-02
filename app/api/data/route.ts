import { db, snapshot, type Scope } from '@/lib/db';
import { readSession } from '@/lib/auth';
import { json } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Студенты и группы — в объёме, который разрешён роли из сессии (хэшей паролей нет). */
export function GET(req: Request) {
  const s = readSession(req);
  const scope: Scope = !s ? null : s.role === 'teacher' ? { role: 'teacher' } : { role: 'student', id: s.id, group: s.group };
  return json(snapshot(db(), scope));
}
