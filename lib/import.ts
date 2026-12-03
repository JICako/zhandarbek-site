import crypto from 'node:crypto';
import ExcelJS from 'exceljs';
import { db, putGroup, putStudent, type GroupRec, type StudentRec } from '@/lib/db';
import { nl, passwordProblem, studentPh, upsertTeacher } from '@/lib/auth';

/**
 * Импорт из Excel по шаблону (лист «Студенты», «Учителя», «Группы»).
 * Режим dry: только разбор и проверка — в базу ничего не пишется. Режим apply: всё записывается одной транзакцией.
 */
export type Action = 'create' | 'update' | 'skip' | 'error';
export type ImportRow = { sheet: 'students' | 'teachers' | 'groups'; row: number; action: Action; name: string; detail: string; password?: string };
export type ImportResult = { rows: ImportRow[]; counts: Record<'create' | 'update' | 'skip' | 'error', number>; applied: boolean };

const MAX_ROWS = 2000;

/* ---------- чтение листов ---------- */
function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const o = v as unknown as Record<string, unknown>;
  if (Array.isArray(o.richText)) return (o.richText as { text: string }[]).map(t => t.text).join('');
  if ('result' in o) return cellText(o.result as ExcelJS.CellValue);
  if (typeof o.text === 'string') return o.text;
  return '';
}
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

type Field = 'name' | 'last' | 'first' | 'patron' | 'group' | 'specialty' | 'login' | 'password' | 'admin' | 'course' | 'year';
const HEAD: [Field, string[]][] = [
  // полное ФИО в одном столбце (проверяется раньше «Фамилия», «Имя» — они могут быть отдельными столбцами)
  ['name', ['фио', 'атыжөні', 'тегіаты', 'фамилияимя', 'студент', 'оқушы', 'білімалушы', 'учитель', 'оқытушы', 'name', 'ф.и.о']],
  ['patron', ['отчество', 'әкесініңаты', 'әкесі', 'patronymic', 'middle']],
  ['last', ['фамилия', 'тегі', 'surname', 'lastname', 'last']],
  ['first', ['имя', 'аты', 'firstname', 'first']],
  ['group', ['группа', 'топ', 'group']],
  ['specialty', ['специальность', 'мамандық', 'specialty']],
  ['login', ['логин', 'login']],
  ['password', ['пароль', 'құпиясөз', 'password', 'пин', 'pin']],
  ['admin', ['админ', 'әкімші', 'admin']],
  ['course', ['курс']],
  ['year', ['год', 'жыл', 'year']],
];
const fieldOf = (h: string): Field | null => {
  const k = key(h);
  if (!k) return null;
  for (const [f, words] of HEAD) if (words.some(w => k === w || k.startsWith(w))) return f;
  return null;
};

type Table = { rows: { n: number; v: Partial<Record<Field, string>> }[]; missing: Field[] };

function readSheet(ws: ExcelJS.Worksheet, need: Field[], anchor: Field = 'name'): Table | { error: string } {
  let headerRow = 0;
  const cols: Partial<Record<Field, number>> = {};
  for (let r = 1; r <= Math.min(ws.rowCount, 30) && !headerRow; r++) {
    const found: Partial<Record<Field, number>> = {};
    ws.getRow(r).eachCell({ includeEmpty: false }, (c, col) => { const f = fieldOf(cellText(c.value)); if (f && found[f] === undefined) found[f] = col; });
    const hasAnchor = found[anchor] !== undefined || (anchor === 'name' && (found.last !== undefined || found.first !== undefined));
    if (hasAnchor) { headerRow = r; Object.assign(cols, found); }
  }
  if (!headerRow) return { error: anchor === 'group' ? 'не найдена строка заголовков (нужен столбец «Группа»)' : 'не найдена строка заголовков (нужен столбец «ФИО»)' };
  const rows: Table['rows'] = [];
  for (let r = headerRow + 1; r <= ws.rowCount && rows.length < MAX_ROWS; r++) {
    const row = ws.getRow(r), v: Partial<Record<Field, string>> = {};
    let any = false;
    for (const [f, col] of Object.entries(cols) as [Field, number][]) { v[f] = clean(cellText(row.getCell(col).value)); if (v[f]) any = true; }
    if (!any) continue;
    // «Фамилия», «Имя», «Отчество» в отдельных столбцах → одно ФИО
    if (anchor === 'name' && !v.name) v.name = clean([v.last, v.first, v.patron].filter(Boolean).join(' '));
    if (anchor === 'name' && !v.name) continue;
    if (/^пример/i.test(v[anchor] || '')) continue; // строки-образцы из шаблона
    rows.push({ n: r, v });
  }
  return { rows, missing: need.filter(f => cols[f] === undefined) };
}

function sheetKind(name: string): 'students' | 'teachers' | 'groups' | null {
  const k = key(name);
  if (/студ|білім|оқушы|student/.test(k)) return 'students';
  if (/учит|оқытушы|препод|teacher/.test(k)) return 'teachers';
  if (/груп|топтар|group/.test(k)) return 'groups';
  return null;
}

/* ---------- вспомогательное ---------- */
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789'; // без похожих символов (l, 1, i, o, 0)
const randomPassword = (n = 8) => Array.from(crypto.randomBytes(n), b => ALPHA[b % ALPHA.length]).join('');
const yes = (s: string | undefined) => /^(да|иә|yes|y|true|1|\+|admin)$/i.test((s || '').trim());
const groupId = (s: string) => clean(s).replace(/\s+/g, '');

export async function runImport(buf: Buffer, apply: boolean): Promise<ImportResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const d = db();
  const out: ImportRow[] = [];
  const add = (r: ImportRow) => void out.push(r);

  const tables: Partial<Record<'students' | 'teachers' | 'groups', ExcelJS.Worksheet>> = {};
  for (const ws of wb.worksheets) { const k = sheetKind(ws.name); if (k && !tables[k]) tables[k] = ws; }
  // листы названы иначе («Лист1», «Sheet1», «1 курс»…) — берём первый непустой лист, кроме инструкции
  if (!tables.students && !tables.teachers && !tables.groups) {
    const ws = wb.worksheets.find(w => w.rowCount > 0 && !/инструкц|instruction/i.test(w.name));
    if (ws) tables.students = ws;
  }
  if (!tables.students && !tables.teachers && !tables.groups) throw new Error('В файле нет листов «Студенты», «Учителя» или «Группы». Скачайте шаблон и заполните его.');

  const existingGroups = new Map((d.prepare('SELECT data FROM groups').all() as { data: string }[]).map(r => { const g = JSON.parse(r.data) as GroupRec; return [g.id, g] as const; }));
  const planGroups = new Map<string, Partial<GroupRec>>(); // группы, которые нужно создать или обновить
  const touchGroup = (id: string, patch: Partial<GroupRec>) => { planGroups.set(id, { ...(planGroups.get(id) || {}), ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v)) }); };

  const studentWrites: { id: string; rec: Partial<StudentRec> }[] = [];
  const teacherWrites: { login: string; name: string; pw?: string; admin?: boolean }[] = [];

  /* --- группы (лист) --- */
  if (tables.groups) {
    const t = readSheet(tables.groups, ['group'], 'group');
    if ('error' in t) add({ sheet: 'groups', row: 0, action: 'error', name: tables.groups.name, detail: t.error });
    else for (const { n, v } of t.rows) {
      // в листе «Группы» название группы — в столбце «Группа» (а если его нет — в «ФИО»/первом столбце)
      const id = groupId(v.group || '');
      if (!id) { add({ sheet: 'groups', row: n, action: 'error', name: '', detail: 'не указана группа' }); continue; }
      touchGroup(id, { specialty: v.specialty, course: v.course, year: v.year });
      add({ sheet: 'groups', row: n, action: existingGroups.has(id) ? 'update' : 'create', name: id, detail: v.specialty || '' });
    }
  }

  /* --- студенты --- */
  if (tables.students) {
    const t = readSheet(tables.students, ['name']);
    if ('error' in t) add({ sheet: 'students', row: 0, action: 'error', name: tables.students.name, detail: t.error });
    else {
      const all = (d.prepare('SELECT data FROM students').all() as { data: string }[]).map(r => JSON.parse(r.data) as StudentRec);
      const byKey = new Map(all.map(s => [nl(s.name) + '|' + nl(s.group), s]));
      const usedIds = new Set(all.map(s => s.id));
      const seen = new Set<string>();
      for (const { n, v } of t.rows) {
        const name = clean(v.name || '');
        if (!name) { add({ sheet: 'students', row: n, action: 'error', name: '', detail: 'не указано ФИО' }); continue; }
        if (name.split(' ').length < 2) { add({ sheet: 'students', row: n, action: 'error', name, detail: 'ФИО должно содержать фамилию и имя' }); continue; }
        const group = groupId(v.group || '');
        const k = nl(name) + '|' + nl(group);
        if (seen.has(k)) { add({ sheet: 'students', row: n, action: 'skip', name, detail: 'дубликат в файле — пропущен' }); continue; }
        seen.add(k);
        const pw = (v.password || '').trim();
        if (pw && pw.length < 4) { add({ sheet: 'students', row: n, action: 'error', name, detail: 'пароль слишком короткий (минимум 4 символа)' }); continue; }
        const old = byKey.get(k);
        if (group) touchGroup(group, { specialty: v.specialty && !existingGroups.get(group)?.specialty ? v.specialty : undefined });
        if (old) {
          studentWrites.push({ id: old.id, rec: { ...old, name, group, specialty: v.specialty || old.specialty, ...(pw ? { ph: studentPh(pw) } : {}) } });
          add({ sheet: 'students', row: n, action: 'update', name, detail: (group || 'без группы') + (pw ? ' · пароль изменён' : '') });
        } else {
          let id: string;
          do id = 'i' + crypto.randomBytes(4).toString('hex'); while (usedIds.has(id));
          usedIds.add(id);
          const pass = pw || randomPassword();
          studentWrites.push({ id, rec: { id, name, group, specialty: v.specialty || existingGroups.get(group)?.specialty || '', login: v.login || '', ph: studentPh(pass) } });
          add({ sheet: 'students', row: n, action: 'create', name, detail: group || 'без группы', password: pass });
        }
      }
    }
  }

  /* --- учителя --- */
  if (tables.teachers) {
    const t = readSheet(tables.teachers, ['name']);
    if ('error' in t) add({ sheet: 'teachers', row: 0, action: 'error', name: tables.teachers.name, detail: t.error });
    else {
      const seen = new Set<string>();
      for (const { n, v } of t.rows) {
        const name = clean(v.name || '');
        const login = nl(v.login || name);
        if (!name) { add({ sheet: 'teachers', row: n, action: 'error', name: '', detail: 'не указано ФИО' }); continue; }
        if (seen.has(login)) { add({ sheet: 'teachers', row: n, action: 'skip', name, detail: 'дубликат логина в файле — пропущен' }); continue; }
        seen.add(login);
        const exists = !!d.prepare('SELECT 1 FROM teachers WHERE login=?').get(login);
        const pw = (v.password || '').trim();
        if (pw || !exists) {
          const p = passwordProblem(pw);
          if (p) { add({ sheet: 'teachers', row: n, action: 'error', name, detail: pw ? p : 'для нового учителя нужен пароль' }); continue; }
        }
        teacherWrites.push({ login, name, pw: pw || undefined, admin: v.admin === undefined ? undefined : yes(v.admin) });
        add({ sheet: 'teachers', row: n, action: exists ? 'update' : 'create', name, detail: 'логин: ' + login + (yes(v.admin) ? ' · администратор' : '') });
      }
    }
  }

  if (apply) {
    d.exec('BEGIN');
    try {
      for (const [id, patch] of planGroups) putGroup(d, { ...(existingGroups.get(id) || {}), ...patch, id });
      for (const w of studentWrites) putStudent(d, w.rec);
      for (const w of teacherWrites) upsertTeacher(w.login, w.name, w.pw, w.admin);
      d.exec('COMMIT');
    } catch (e) {
      d.exec('ROLLBACK');
      throw e;
    }
  }

  // группы, созданные автоматически из столбца «Группа» студентов
  for (const id of planGroups.keys()) {
    if (!existingGroups.has(id) && !out.some(r => r.sheet === 'groups' && r.name === id)) add({ sheet: 'groups', row: 0, action: 'create', name: id, detail: 'создаётся автоматически из списка студентов' });
  }

  const counts = { create: 0, update: 0, skip: 0, error: 0 };
  for (const r of out) counts[r.action]++;
  return { rows: out, counts, applied: apply };
}

/* ---------- шаблон ---------- */
export async function buildTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Портал';
  const head = (ws: ExcelJS.Worksheet, cols: { h: string; w: number; text?: boolean }[]) => {
    ws.columns = cols.map(c => ({ header: c.h, width: c.w, style: c.text ? { numFmt: '@' } : {} }));
    const r = ws.getRow(1);
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    r.alignment = { vertical: 'middle' };
    r.height = 22;
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  };
  const sample = (ws: ExcelJS.Worksheet, vals: string[]) => { const r = ws.addRow(vals); r.font = { italic: true, color: { argb: 'FF9CA3AF' } }; };

  const info = wb.addWorksheet('Инструкция');
  info.getColumn(1).width = 110;
  [
    'ШАБЛОН ИМПОРТА · студенты, учителя, группы',
    '',
    '1. Заполните нужные листы: «Студенты», «Учителя», «Группы». Ненужные листы можно оставить пустыми.',
    '2. Не меняйте названия столбцов в первой строке. Серые строки «Пример…» удалять не обязательно — они пропускаются.',
    '3. Студенты: ФИО обязательно (фамилия и имя). Группа — например «Дт-205»; если такой группы ещё нет, она создастся сама.',
    '   Студент определяется по паре «ФИО + Группа»: если он уже есть — данные обновятся, иначе добавится новый.',
    '   Пароль: если оставить пустым, у нового студента создастся случайный пароль (он покажется после импорта). У существующего студента пустой пароль ничего не меняет.',
    '4. Учителя: ФИО и Пароль обязательны для нового учителя (минимум 8 символов, буквы и цифры). Логин — необязательно (по умолчанию = ФИО).',
    '   Админ: «да» — даёт доступ к админке. Пустая ячейка не меняет права существующего учителя.',
    '5. Группы: Группа обязательна; специальность, курс и год — по желанию.',
    '6. Сохраните файл как .xlsx и загрузите на странице «Админка». Сначала вы увидите проверку, и только после подтверждения данные запишутся.',
  ].forEach((t, i) => { const r = info.addRow([t]); if (i === 0) r.font = { bold: true, size: 14 }; r.alignment = { wrapText: true }; });

  const s = wb.addWorksheet('Студенты');
  head(s, [{ h: 'ФИО', w: 38 }, { h: 'Группа', w: 14 }, { h: 'Специальность', w: 36 }, { h: 'Пароль', w: 18, text: true }]);
  sample(s, ['Пример: Иванов Иван Иванович', 'Дт-205', 'Дене тәрбиесі', 'не обязательно']);

  const t = wb.addWorksheet('Учителя');
  head(t, [{ h: 'ФИО', w: 38 }, { h: 'Логин', w: 28 }, { h: 'Пароль', w: 20, text: true }, { h: 'Админ', w: 12 }]);
  sample(t, ['Пример: Петров Пётр Петрович', 'petrov', 'Parol2026', 'нет']);
  for (let i = 2; i <= 300; i++) t.getCell('D' + i).dataValidation = { type: 'list', allowBlank: true, formulae: ['"да,нет"'] };

  const g = wb.addWorksheet('Группы');
  head(g, [{ h: 'Группа', w: 14 }, { h: 'Специальность', w: 36 }, { h: 'Курс', w: 10 }, { h: 'Год', w: 14 }]);
  sample(g, ['Пример: Дт-205', 'Дене тәрбиесі', '2', '2026']);

  return Buffer.from(await wb.xlsx.writeBuffer());
}
