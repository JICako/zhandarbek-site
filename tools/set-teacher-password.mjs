// Сброс/установка пароля учителя напрямую в базе (если пароль забыт).
// Запуск:  node tools/set-teacher-password.mjs "<логин учителя>" "<новый пароль>"
// Логин — как на странице входа (регистр и лишние пробелы не важны). Работает, пока сервер остановлен или запущен.
import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const [login, pw] = process.argv.slice(2);
if (!login || !pw) {
  console.error('Использование: node tools/set-teacher-password.mjs "<логин>" "<новый пароль>"');
  process.exit(1);
}
if (pw.length < 8 || !/\d/.test(pw) || !/\p{L}/u.test(pw)) {
  console.error('Пароль: минимум 8 символов, буквы и цифры.');
  process.exit(1);
}

const file = process.env.PORTAL_DB_PATH || path.join(process.cwd(), 'data', 'portal.db');
const db = new DatabaseSync(file);
const key = login.replace(/\s+/g, ' ').trim().toLowerCase();
const row = db.prepare('SELECT login FROM teachers WHERE login=?').get(key);
if (!row) {
  const all = db.prepare('SELECT name FROM teachers').all().map(r => r.name);
  console.error('Учитель не найден. Доступные:', all.join('; ') || '(нет — запустите сайт хотя бы раз)');
  process.exit(1);
}
const salt = crypto.randomBytes(16).toString('hex');
const h = crypto.scryptSync(pw.trim(), salt, 32).toString('hex'); // тот же алгоритм, что в lib/auth.ts
db.prepare('UPDATE teachers SET salt=?, h=? WHERE login=?').run(salt, h, key);
console.log('Пароль обновлён для:', key);
