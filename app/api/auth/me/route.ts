import { clientUser, isAdmin, readSession } from '@/lib/auth';
import { json } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Действующая серверная сессия (учитель или студент) — в том виде, как её хранит старый клиент. */
export function GET(req: Request) {
  const s = readSession(req);
  return json(s ? { user: clientUser(s), expires: s.exp, admin: s.role === 'teacher' && isAdmin(s.id) } : { user: null });
}
