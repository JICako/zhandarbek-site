import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { db, type StudentRec } from '@/lib/db';
import { json } from '@/lib/api';

/**
 * Серверная авторизация (учитель и студент).
 * - Сессия — подписанная HMAC cookie (HttpOnly, SameSite=Lax) на 12 часов; в ней роль и данные пользователя.
 * - Учитель: таблица teachers. Пока пароль не менялся — старый SHA-256 из accounts.js (регистр не важен), после смены — scrypt.
 * - Студент: пароль = запись student_pw (если задана) или старый SHA-256 (students.data.ph). Регистр не важен.
 * - Хэши паролей никогда не отдаются браузеру.
 */
export const COOKIE = 'portal_session';
const TTL_MS = 12 * 3600 * 1000;
const LOCK_AFTER = 5, LOCK_MS = 60_000;

export type Role = 'teacher' | 'student';
export type Session = { role: Role; id: string; login: string; name: string; group: string; specialty: string; exp: number };
export type ClientUser = { v: 2; id: string; login: string; fullname: string; role: Role; group: string; specialty: string };

export const nl = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

/** Форма пользователя, которую ждёт старый клиентский код (portal_current_user_v1). */
export const clientUser = (s: Omit<Session, 'exp'>): ClientUser => ({ v: 2, id: s.id, login: s.login, fullname: s.name, role: s.role, group: s.group, specialty: s.specialty });

/* ---------- секрет подписи ---------- */
function secret(): Buffer {
  if (process.env.PORTAL_SESSION_SECRET) return Buffer.from(process.env.PORTAL_SESSION_SECRET);
  const d = db();
  const row = d.prepare("SELECT v FROM meta WHERE k='session_secret'").get() as { v: string } | undefined;
  if (row) return Buffer.from(row.v, 'hex');
  const v = crypto.randomBytes(32).toString('hex');
  d.prepare("INSERT INTO meta(k,v) VALUES('session_secret', ?)").run(v);
  return Buffer.from(v, 'hex');
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const mac = (data: string) => crypto.createHmac('sha256', secret()).update(data).digest();

export function signSession(s: Omit<Session, 'exp'>): { token: string; exp: number } {
  const exp = Date.now() + TTL_MS;
  const body = b64(JSON.stringify({ ...s, exp }));
  return { token: body + '.' + b64(mac(body)), exp };
}

export function readSession(req: Request): Session | null {
  const m = /(?:^|;\s*)portal_session=([^;]+)/.exec(req.headers.get('cookie') || '');
  if (!m) return null;
  const [body, sig] = m[1].split('.');
  if (!body || !sig) return null;
  const good = mac(body), got = Buffer.from(sig, 'base64url');
  if (got.length !== good.length || !crypto.timingSafeEqual(got, good)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Session;
    if (!s.id || (s.role !== 'teacher' && s.role !== 'student') || s.exp < Date.now()) return null;
    // пользователя могли удалить после выдачи сессии
    const table = s.role === 'teacher' ? 'teachers WHERE login=?' : 'students WHERE id=?';
    return db().prepare('SELECT 1 FROM ' + table).get(s.id) ? s : null;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: NextResponse, req: Request, token: string, exp: number) {
  res.cookies.set(COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/', expires: new Date(exp), secure: new URL(req.url).protocol === 'https:' });
}
export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}

/** Запрос должен прийти с этого же сайта (защита от подделки запросов с чужих страниц). */
export function sameOrigin(req: Request): NextResponse | null {
  const origin = req.headers.get('origin');
  if (!origin) return null;
  try { if (new URL(origin).host !== new URL(req.url).host) return json({ error: 'Запрос с другого сайта отклонён' }, 403); } catch { return json({ error: 'Некорректный Origin' }, 403); }
  return null;
}

/** Для записывающих маршрутов учителя: ответ-ошибка или null, если можно продолжать. */
export function requireTeacher(req: Request): NextResponse | null {
  const bad = sameOrigin(req);
  if (bad) return bad;
  const s = readSession(req);
  if (!s) return json({ error: 'Нужен вход учителя', code: 'auth' }, 401);
  return s.role === 'teacher' ? null : json({ error: 'Доступно только учителю', code: 'role' }, 403);
}

/** Администратор определяется по базе при каждом запросе (а не по cookie): права можно отозвать сразу. */
export const isAdmin = (login: string) => !!db().prepare('SELECT 1 FROM teachers WHERE login=? AND admin=1').get(login);

/** Маршрут администратора: вернёт сессию либо ответ-ошибку. */
export function requireAdmin(req: Request): { session: Session } | { denied: NextResponse } {
  const bad = sameOrigin(req);
  if (bad) return { denied: bad };
  const s = readSession(req);
  if (!s) return { denied: json({ error: 'Нужен вход', code: 'auth' }, 401) };
  if (s.role !== 'teacher' || !isAdmin(s.id)) return { denied: json({ error: 'Доступно только администратору', code: 'role' }, 403) };
  return { session: s };
}

/** Маршрут студента: вернёт сессию студента либо ответ-ошибку. */
export function requireStudent(req: Request): { session: Session } | { denied: NextResponse } {
  const bad = sameOrigin(req);
  if (bad) return { denied: bad };
  const s = readSession(req);
  if (!s) return { denied: json({ error: 'Нужен вход', code: 'auth' }, 401) };
  if (s.role !== 'student') return { denied: json({ error: 'Только для студента', code: 'role' }, 403) };
  return { session: s };
}

/* ---------- хэши ---------- */
const scrypt = (pw: string, salt: string) => crypto.scryptSync(pw, salt, 32).toString('hex');
const eq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const legacyHash = (pw: string) => crypto.createHash('sha256').update('portal::' + pw.trim().toLowerCase()).digest('hex');
/** Расходуем время как при настоящей проверке — чтобы по скорости ответа нельзя было понять, есть ли такой логин. */
const dummyWork = () => void scrypt('x', 'x'.repeat(16));

/* ---------- учитель ---------- */
type TeacherRow = { login: string; name: string; ph: string | null; salt: string | null; h: string | null };

export function findTeacher(login: string): TeacherRow | undefined {
  return db().prepare('SELECT login,name,ph,salt,h FROM teachers WHERE login=?').get(nl(login)) as TeacherRow | undefined;
}

export function checkPassword(t: TeacherRow | undefined, pw: string): boolean {
  if (!t) { dummyWork(); return false; }
  if (t.salt && t.h) return eq(scrypt(String(pw).trim(), t.salt), t.h);
  return !!t.ph && eq(legacyHash(pw), t.ph);
}

export function setPassword(login: string, pw: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  db().prepare('UPDATE teachers SET salt=?, h=? WHERE login=?').run(salt, scrypt(String(pw).trim(), salt), nl(login));
}

/** Создать или обновить учителя (логин — в нормализованном виде). Пароль необязателен только при обновлении. */
export function upsertTeacher(login: string, name: string, pw: string | undefined, admin: boolean | undefined) {
  const l = nl(login);
  const d = db();
  const old = d.prepare('SELECT login FROM teachers WHERE login=?').get(l);
  if (!old) d.prepare('INSERT INTO teachers(login,name,admin) VALUES(?,?,?)').run(l, name, admin ? 1 : 0);
  else {
    d.prepare('UPDATE teachers SET name=? WHERE login=?').run(name, l);
    if (admin !== undefined) d.prepare('UPDATE teachers SET admin=? WHERE login=?').run(admin ? 1 : 0, l);
  }
  if (pw) {
    setPassword(l, pw);
    d.prepare('UPDATE teachers SET ph=NULL WHERE login=?').run(l); // старый хэш больше не нужен
  }
  return !old;
}

/** Пароль студента в формате старого клиента — как в accounts.js (регистр не важен). */
export const studentPh = (pw: string) => legacyHash(pw);

export function passwordProblem(pw: string): string {
  pw = String(pw || '');
  if (pw.length < 8) return 'Құпиясөз кемінде 8 таңбадан тұруы керек.';
  if (!/[A-Za-zА-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]/.test(pw) || !/\d/.test(pw)) return 'Құпиясөзде әріп пен сан болуы керек.';
  if (/^(.)\1+$/.test(pw) || /12345678|qwerty|password|құпиясөз/i.test(pw)) return 'Тым қарапайым құпиясөз. Басқасын таңдаңыз.';
  return '';
}

/* ---------- студент ---------- */
type PwRow = { kdf: string; salt: string | null; it: number | null; h: string; tmp: number; self: number; at: number };
export const pwRow = (id: string) => db().prepare('SELECT kdf,salt,it,h,tmp,self,at FROM student_pw WHERE sid=?').get(id) as PwRow | undefined;

function studentData(id: string): StudentRec | null {
  const r = db().prepare('SELECT data FROM students WHERE id=?').get(id) as { data: string } | undefined;
  return r ? (JSON.parse(r.data) as StudentRec) : null;
}

const label = (s: StudentRec) => (s.group ? `${s.name} (${s.group})` : s.name);

/** Кого мог иметь в виду студент, введя этот логин: «Аты-жөні», «Аты-жөні (Топ)» или выданный логин. Не больше 3. */
export function studentCandidates(typed: string): StudentRec[] {
  const t = nl(typed);
  if (!t) return [];
  const all = (db().prepare('SELECT data FROM students').all() as { data: string }[]).map(r => JSON.parse(r.data) as StudentRec);
  const exact = all.filter(x => nl(label(x)) === t || (x.login && nl(x.login) === t));
  return (exact.length ? exact : all.filter(x => nl(x.name) === t)).slice(0, 3);
}

export function checkStudentPassword(id: string, pw: string): boolean {
  const p = String(pw).trim().toLowerCase();
  const o = pwRow(id);
  if (o) {
    if (o.kdf === 'scrypt' && o.salt) return eq(scrypt(p, o.salt), o.h);
    return eq(legacyHash(p), o.h); // пароль, выданный учителем (PIN), хранится в старом формате
  }
  const rec = studentData(id);
  return !!rec?.ph && eq(legacyHash(p), rec.ph);
}

export function setStudentPassword(id: string, pw: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  db().prepare('INSERT INTO student_pw(sid,kdf,salt,it,h,tmp,self,at) VALUES(?,?,?,?,?,0,1,?) ON CONFLICT(sid) DO UPDATE SET kdf=excluded.kdf, salt=excluded.salt, it=excluded.it, h=excluded.h, tmp=0, self=1, at=excluded.at')
    .run(id, 'scrypt', salt, null, scrypt(String(pw).trim().toLowerCase(), salt), Date.now());
}

/** Правила нового пароля студента (как в старом клиенте). */
export function studentPwProblem(next: string, cur: string, name: string): string {
  const n = String(next || '').trim().toLowerCase();
  if (n.length < 6) return 'Жаңа құпиясөз кемінде 6 таңбадан тұруы керек.';
  if (n === String(cur).trim().toLowerCase()) return 'Жаңа құпиясөз бұрынғысынан өзгеше болуы керек.';
  if (/^(.)\1+$/.test(n) || /123456|qwerty|password|құпиясөз/.test(n) || name.toLowerCase().split(/\s+/).includes(n)) return 'Тым қарапайым құпиясөз (аты-жөніңізді не 123456 сияқтыны қолданбаңыз).';
  return '';
}

export function studentSession(s: StudentRec): Omit<Session, 'exp'> {
  return { role: 'student', id: s.id, login: s.login || s.id, name: s.name, group: s.group || '', specialty: s.specialty || '' };
}

/* ---------- ограничение попыток входа (в памяти процесса) ---------- */
const gl = globalThis as unknown as { __loginFails?: Map<string, { n: number; until: number }> };
const fails = (gl.__loginFails ||= new Map());
export const clientKey = (req: Request, login: string) => (req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local') + '|' + nl(login);
export function lockLeft(key: string): number {
  const f = fails.get(key);
  return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0;
}
export function noteFail(key: string) {
  const f = fails.get(key) || { n: 0, until: 0 };
  f.n++;
  if (f.n >= LOCK_AFTER) { f.until = Date.now() + LOCK_MS; f.n = 0; }
  fails.set(key, f);
}
export const clearFails = (key: string) => void fails.delete(key);
export const lockedMessage = (s: number) => `Тым көп қате әрекет. ${s} секундтан кейін қайталаңыз.`;
export { dummyWork };
