import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import type { DatabaseSync } from 'node:sqlite';

/**
 * База данных студентов и групп (SQLite, встроенный модуль Node — без внешних зависимостей).
 * Файл: data/portal.db (путь можно сменить через PORTAL_DB_PATH).
 * Запись хранится целиком в JSON-колонке data, поэтому старые поля (ph, ph2, login …) не теряются.
 */
export type StudentRec = { id: string; name: string; group?: string; login?: string; specialty?: string; ph?: string; ph2?: string; added?: number };
export type GroupRec = { id: string; specialty?: string; subjects?: string[]; course?: string; year?: string; by?: string };

// process.getBuiltinModule — чтобы сборщик не пытался упаковать node:sqlite
const { DatabaseSync: Sqlite } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');

const g = globalThis as unknown as { __portalDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (g.__portalDb) return g.__portalDb;
  const file = process.env.PORTAL_DB_PATH || path.join(process.cwd(), 'data', 'portal.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const d = new Sqlite(file);
  d.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA cache_size = -16000;
    CREATE TABLE IF NOT EXISTS students (id TEXT PRIMARY KEY, name TEXT NOT NULL, grp TEXT, data TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_students_grp ON students(grp);
    CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS teachers (login TEXT PRIMARY KEY, name TEXT NOT NULL, ph TEXT, salt TEXT, h TEXT);
    CREATE TABLE IF NOT EXISTS records (k TEXT NOT NULL, uid TEXT NOT NULL, owner TEXT, upd INTEGER NOT NULL DEFAULT 0, del INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL, PRIMARY KEY (k, uid));
    CREATE INDEX IF NOT EXISTS idx_records_owner ON records(k, owner);
    CREATE TABLE IF NOT EXISTS student_pw (sid TEXT PRIMARY KEY, kdf TEXT NOT NULL, salt TEXT, it INTEGER, h TEXT NOT NULL, tmp INTEGER DEFAULT 0, self INTEGER DEFAULT 0, at INTEGER);
  `);
  g.__portalDb = d;
  seed(d);
  seedTeachers(d);
  migrateAdmin(d);
  ensureAdmin(d);
  return d;
}

/**
 * Администратор из переменных окружения (нужно на хостинге, где база создаётся с нуля):
 * ADMIN_LOGIN (по умолчанию «admin») и ADMIN_PASSWORD (по умолчанию «admin2026»).
 * Нет такого учителя — создаётся. Если ADMIN_PASSWORD задан явно, пароль при каждом запуске приводится к нему
 * (так его можно сменить в панели хостинга). Без явного ADMIN_PASSWORD пароль, который сменили в кабинете, не трогаем.
 */
function ensureAdmin(d: DatabaseSync) {
  const login = String(process.env.ADMIN_LOGIN || 'admin').replace(/\s+/g, ' ').trim().toLowerCase();
  const explicit = !!process.env.ADMIN_PASSWORD;
  const pw = String(process.env.ADMIN_PASSWORD || 'admin2026').trim();
  if (!login || !pw) return;
  const row = d.prepare('SELECT login FROM teachers WHERE login=?').get(login);
  if (row && !explicit) {
    d.prepare('UPDATE teachers SET admin=1 WHERE login=?').run(login);
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(pw, salt, 32).toString('hex'); // тот же алгоритм, что в lib/auth.ts
  if (row) d.prepare('UPDATE teachers SET salt=?, h=?, ph=NULL, admin=1 WHERE login=?').run(salt, h, login);
  else d.prepare('INSERT INTO teachers(login,name,ph,salt,h,admin) VALUES(?,?,NULL,?,?,1)').run(login, 'Администратор', salt, h);
}

/**
 * Исходные списки (с хэшами паролей) лежат в data/seed — они не публикуются.
 * Публичные копии в public/assets очищены от хэшей (tools/generate.mjs), поэтому они — лишь запасной вариант.
 */
function loadSeed(name: string): Record<string, unknown> {
  const win: Record<string, unknown> = {};
  const file = [path.join(process.cwd(), 'data/seed', name), path.join(process.cwd(), 'public/assets/js/data', name)].find(f => fs.existsSync(f));
  if (file) vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window: win });
  return win;
}

/** Учителя из accounts.js. Логин хранится в нормализованном виде (как нормализует его старый клиент). */
function seedTeachers(d: DatabaseSync) {
  if (d.prepare("SELECT v FROM meta WHERE k='seeded_teachers'").get()) return;
  const win = loadSeed('accounts.js');
  const teachers = ((win.PORTAL_ACCOUNTS as { teachers?: { login: string; name?: string; ph?: string }[] } | undefined)?.teachers) || [];
  for (const t of teachers) {
    const login = String(t.login).replace(/\s+/g, ' ').trim().toLowerCase();
    d.prepare('INSERT OR IGNORE INTO teachers(login,name,ph) VALUES(?,?,?)').run(login, t.name || t.login, hash(t.ph) || null);
  }
  d.prepare("INSERT OR REPLACE INTO meta(k,v) VALUES('seeded_teachers', ?)").run(new Date().toISOString());
}

/** Колонка admin у учителей. Если администратора нет вообще, им становится первый учитель (из исходного списка). */
function migrateAdmin(d: DatabaseSync) {
  const cols = d.prepare('PRAGMA table_info(teachers)').all() as { name: string }[];
  if (!cols.some(c => c.name === 'admin')) d.exec('ALTER TABLE teachers ADD COLUMN admin INTEGER NOT NULL DEFAULT 0');
  if (!d.prepare('SELECT 1 FROM teachers WHERE admin=1').get()) {
    d.prepare('UPDATE teachers SET admin=1 WHERE login=(SELECT login FROM teachers ORDER BY rowid LIMIT 1)').run();
  }
}

/** Первый запуск: переносим студентов и группы из старых accounts.js / groups.js (один раз). */
function seed(d: DatabaseSync) {
  if (d.prepare("SELECT v FROM meta WHERE k='seeded'").get()) return;
  const acc = loadSeed('accounts.js').PORTAL_ACCOUNTS as { students?: StudentRec[] } | undefined;
  const grp = loadSeed('groups.js').PORTAL_GROUPS_INFO as GroupRec[] | undefined;
  d.exec('BEGIN');
  try {
    for (const s of acc?.students || []) putStudent(d, s);
    for (const x of grp || []) putGroup(d, x);
    d.prepare("INSERT OR REPLACE INTO meta(k,v) VALUES('seeded', ?)").run(new Date().toISOString());
    d.exec('COMMIT');
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
}

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.slice(0, max) : v == null ? '' : String(v).slice(0, max));
const hash = (v: unknown) => (typeof v === 'string' && /^x?[0-9a-f]{1,64}$/i.test(v) ? v : undefined);

export const cleanText = str;

export function cleanStudent(r: Partial<StudentRec>): StudentRec | null {
  const id = str(r.id, 80).trim(), name = str(r.name).replace(/\s+/g, ' ').trim();
  if (!id || !name) return null;
  return { id, name, group: str(r.group, 40).trim(), login: str(r.login, 80).trim(), specialty: str(r.specialty, 300).trim(), ph: hash(r.ph), ph2: hash(r.ph2), added: typeof r.added === 'number' ? r.added : Date.now() };
}

export function cleanGroup(r: Partial<GroupRec>): GroupRec | null {
  const id = str(r.id, 40).replace(/\s+/g, '').trim();
  if (!id) return null;
  const subjects = Array.isArray(r.subjects) ? r.subjects.map(s => str(s, 120)).filter(Boolean).slice(0, 60) : [];
  return { id, specialty: str(r.specialty, 300).trim(), subjects, course: str(r.course, 40), year: str(r.year, 40), by: str(r.by, 120) };
}

export function putStudent(d: DatabaseSync, r: Partial<StudentRec>) {
  const s = cleanStudent(r);
  if (!s) throw new Error('Некорректная запись студента');
  const prev = d.prepare('SELECT data FROM students WHERE id=?').get(s.id) as { data: string } | undefined;
  if (prev) {
    const old = JSON.parse(prev.data) as StudentRec;
    s.added = old.added ?? s.added;
    if (!s.ph) { s.ph = old.ph; s.ph2 = old.ph2; } // правка из интерфейса приходит без хэша — оставляем прежний
    else if (s.ph !== old.ph) d.prepare('DELETE FROM student_pw WHERE sid=?').run(s.id); // учитель задал новый PIN — личный пароль больше не действует
  }
  d.prepare('INSERT INTO students(id,name,grp,data) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, grp=excluded.grp, data=excluded.data')
    .run(s.id, s.name, s.group || '', JSON.stringify(s));
  return s;
}

export function putGroup(d: DatabaseSync, r: Partial<GroupRec>) {
  const x = cleanGroup(r);
  if (!x) throw new Error('Некорректная запись группы');
  d.prepare('INSERT INTO groups(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(x.id, JSON.stringify(x));
  return x;
}

export function delStudent(d: DatabaseSync, id: string) {
  d.prepare('DELETE FROM student_pw WHERE sid=?').run(id);
  return Number(d.prepare('DELETE FROM students WHERE id=?').run(id).changes);
}
export const delGroup = (d: DatabaseSync, id: string) => Number(d.prepare('DELETE FROM groups WHERE id=?').run(id).changes);

export type Scope = { role: 'teacher' } | { role: 'student'; id: string; group: string } | null;
export type PwState = { tmp: boolean; self: boolean; at: number };
export type PublicStudent = Omit<StudentRec, 'ph' | 'ph2'> & { pw?: PwState };

/**
 * Данные для браузера. Хэшей паролей здесь нет никогда.
 * Без входа — только группы; студент видит своих одногруппников; учитель — всех (и состояние выданных PIN).
 */
export function snapshot(d: DatabaseSync, scope: Scope) {
  const groups = (d.prepare('SELECT data FROM groups ORDER BY id').all() as { data: string }[]).map(r => JSON.parse(r.data) as GroupRec);
  if (!scope) return { students: [] as PublicStudent[], groups };
  let rows = (d.prepare('SELECT data FROM students ORDER BY grp, name').all() as { data: string }[]).map(r => JSON.parse(r.data) as StudentRec);
  if (scope.role === 'student') rows = rows.filter(s => (s.group || '') === scope.group);
  const pw = new Map<string, PwState>();
  // состояние выданных PIN: учителю — у всех, студенту — только у себя
  const pwRows = scope.role === 'teacher' ? d.prepare('SELECT sid,tmp,self,at FROM student_pw').all() : d.prepare('SELECT sid,tmp,self,at FROM student_pw WHERE sid=?').all(scope.id);
  for (const r of pwRows as { sid: string; tmp: number; self: number; at: number }[]) pw.set(r.sid, { tmp: !!r.tmp, self: !!r.self, at: r.at });
  const students: PublicStudent[] = rows.map(s => {
    const { ph: _ph, ph2: _ph2, ...rest } = s; // eslint-disable-line @typescript-eslint/no-unused-vars
    const st = pw.get(s.id);
    return st ? { ...rest, pw: st } : rest;
  });
  return { students, groups };
}

/** Личный пароль студента, выданный учителем (PIN). Хэш приходит от старого клиента: sha256('portal::' + pin). */
export function setStudentPin(d: DatabaseSync, sid: string, h: string, tmp: boolean) {
  d.prepare('INSERT INTO student_pw(sid,kdf,salt,it,h,tmp,self,at) VALUES(?,?,?,?,?,?,0,?) ON CONFLICT(sid) DO UPDATE SET kdf=excluded.kdf, salt=NULL, it=NULL, h=excluded.h, tmp=excluded.tmp, self=0, at=excluded.at')
    .run(sid, 'sha256', null, null, h, tmp ? 1 : 0, Date.now());
}
export const clearStudentPin = (d: DatabaseSync, sid: string) => Number(d.prepare('DELETE FROM student_pw WHERE sid=?').run(sid).changes);
