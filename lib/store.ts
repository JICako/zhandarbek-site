import { db } from '@/lib/db';
import type { Session } from '@/lib/auth';

/**
 * Общее хранилище записей портала (оценки, сообщения, тесты, результаты, журналы…).
 * Это серверная замена Firebase для PortalSync: клиент по-прежнему хранит копию в localStorage
 * и синхронизируется «запись по uid, побеждает более новая метка upd».
 * Каждая запись принадлежит ключу (portal_*_v1); права задаёт POLICY ниже и проверяет сервер.
 */
export type Rec = Record<string, unknown> & { uid: string; upd?: number; ts?: number; del?: number };

type Lookup = (uid: string) => Rec | undefined;
type Policy = {
  /** кто читает: teacher — только учитель; owner — учитель и владелец записи; group — учитель и студенты группы из groups[]; all — любой вошедший */
  read: 'teacher' | 'owner' | 'group' | 'all';
  /** кто пишет: teacher — только учитель; owner — учитель и владелец (студент пишет только свои записи) */
  write: 'teacher' | 'owner';
  /** id студента-владельца записи */
  owner?: (r: Rec, get: Lookup) => string | undefined;
  /** дополнительная проверка записи студента */
  studentOk?: (r: Rec) => boolean;
};

const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
const bySid = (r: Rec) => str(r.sid);

const sharedByTeacher: Policy = { read: 'all', write: 'teacher' };
const personal = (owner: Policy['owner'] = bySid): Policy => ({ read: 'owner', write: 'owner', owner });

export const POLICY: Record<string, Policy | 'blocked'> = {
  /* Выдают и читают только учитель / владелец */
  portal_grades_v1: personal(), portal_submissions_v1: personal(), portal_tasks_v1: sharedByTeacher,
  portal_tgrades_v1: { read: 'owner', write: 'teacher', owner: bySid },          // оценки учителя студенту
  portal_msgs_v1: { ...personal(), studentOk: r => r.from === 'student' },       // переписка учитель ↔ студент
  portal_ratings_v2: personal(r => str(r.id)),                                   // оценки студентом тем
  portal_tresults_v1: personal(),                                                // результаты назначенных тестов
  portal_weak_v1: personal(),                                                    // слабые темы студента
  portal_subs_x_v1: personal(),
  portal_fb_v1: personal((r, get) => (r.kind === 'msg' ? str(get(String(r.th))?.sid) : str(r.sid))), // обращения и их сообщения
  portal_aichecks_v1: { read: 'teacher', write: 'teacher' },                     // история проверок ИИ
  /* Видны студентам группы */
  portal_tests_v1: { read: 'group', write: 'teacher' },
  /* Общий рейтинг: читают все, пишет каждый только свои строки */
  portal_lb_v1: { read: 'all', write: 'owner', owner: bySid },
  /* Материалы и настройки, которые ведёт учитель, а читают все вошедшие */
  portal_jedits_v1: sharedByTeacher, portal_files_v1: sharedByTeacher, portal_qbank_v1: sharedByTeacher,
  portal_theory_v1: sharedByTeacher, portal_journals_x_v1: sharedByTeacher, portal_yplans_v1: sharedByTeacher,
  portal_tasks_x_v1: sharedByTeacher, portal_sched_v1: sharedByTeacher, portal_tarif_x_v1: sharedByTeacher,
  portal_events_v1: sharedByTeacher, portal_lplans_v1: sharedByTeacher, portal_author_v1: sharedByTeacher, portal_gamesx_v1: sharedByTeacher,
  /* Не синхронизируются как записи: пароли, студенты и группы живут в своих таблицах (/api/auth, /api/data) */
  portal_creds_v1: 'blocked', portal_extra_students_v1: 'blocked', portal_groups_x_v1: 'blocked',
};

export const isKey = (k: string) => Object.prototype.hasOwnProperty.call(POLICY, k);

const stamp = (r: { upd?: number; ts?: number }) => Number(r.upd || r.ts || 0) || 0;
const MAX_FUTURE = 5 * 60_000;
const SAFE_UID = /^[A-Za-z0-9_-]{1,200}$/;

type Row = { uid: string; owner: string | null; upd: number; del: number; data: string };

function lookup(key: string): Lookup {
  const q = db().prepare('SELECT data FROM records WHERE k=? AND uid=? AND del=0');
  return uid => { const r = q.get(key, uid) as { data: string } | undefined; return r ? (JSON.parse(r.data) as Rec) : undefined; };
}

/** Записи ключа, видимые этой сессии. null — ключ не синхронизируется. */
export function pull(key: string, s: Session): Record<string, Rec> | null {
  const p = POLICY[key];
  if (!p || p === 'blocked') return null;
  const rows = db().prepare('SELECT uid,owner,upd,del,data FROM records WHERE k=?').all(key) as Row[];
  const out: Record<string, Rec> = {};
  for (const r of rows) {
    if (s.role !== 'teacher') {
      if (p.read === 'teacher') continue;
      if (p.read === 'owner' && r.owner !== s.id) continue;
      if (p.read === 'group' && !r.del) {
        const g = (JSON.parse(r.data) as Rec).groups;
        if (!Array.isArray(g) || !g.includes(s.group)) continue;
      }
    }
    out[r.uid] = JSON.parse(r.data) as Rec;
  }
  return out;
}

/**
 * Принимает пачку записей {uid: запись}. Запрещённые или устаревшие записи молча пропускаются:
 * иначе одна чужая запись блокировала бы синхронизацию всей пачки.
 */
export function push(key: string, s: Session, body: Record<string, Rec>): { applied: number; skipped: number } | null {
  const p = POLICY[key];
  if (!p || p === 'blocked') return null;
  const d = db();
  const get = lookup(key);
  const find = d.prepare('SELECT uid,owner,upd,del,data FROM records WHERE k=? AND uid=?');
  const put = d.prepare('INSERT INTO records(k,uid,owner,upd,del,data) VALUES(?,?,?,?,?,?) ON CONFLICT(k,uid) DO UPDATE SET owner=excluded.owner, upd=excluded.upd, del=excluded.del, data=excluded.data');
  const now = Date.now();
  let applied = 0, skipped = 0;

  // сообщения обращений зависят от самих обращений — обрабатываем их после
  const entries = Object.entries(body).filter(([, r]) => r && typeof r === 'object').slice(0, 5000)
    .sort(([, a], [, b]) => Number(a.kind === 'msg') - Number(b.kind === 'msg'));

  d.exec('BEGIN');
  try {
    for (const [uid, r] of entries) {
      if (!SAFE_UID.test(uid) || r.uid !== uid) { skipped++; continue; }
      const st = Math.min(stamp(r), now + MAX_FUTURE);
      const old = find.get(key, uid) as Row | undefined;
      if (old && old.upd >= st) { skipped++; continue; } // у сервера запись новее или такая же

      const isDel = r.del ? 1 : 0;
      let owner: string | null = old?.owner ?? null;
      if (!isDel) owner = p.owner?.(r, get) ?? owner;

      if (s.role !== 'teacher') {
        if (p.write === 'teacher') { skipped++; continue; }
        // студент пишет только свои записи; чужую запись (в том числе по подобранному uid) перезаписать нельзя
        if (old && old.owner !== s.id) { skipped++; continue; }
        if (!isDel && (owner !== s.id || (p.studentOk && !p.studentOk(r)))) { skipped++; continue; }
        if (isDel && !old) { skipped++; continue; }
      }
      const rec = { ...r, upd: st } as Rec;
      put.run(key, uid, owner, st, isDel, JSON.stringify(rec));
      applied++;
    }
    d.exec('COMMIT');
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
  return { applied, skipped };
}
