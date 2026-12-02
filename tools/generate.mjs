// Генератор: переносит страницы старого сайта (../portal/*.html) в маршруты Next.js.
// Запуск: node tools/generate.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as cheerio from 'cheerio';

const SRC = path.resolve('../portal');
const ROOT = path.resolve('.');
const SKIP = new Set(['code_artifact.html']); // отдельный автономный артефакт (Tailwind CDN) — кладём в public как есть

const REACT_PAGES = new Set(['kiru']); // переписаны вручную на React — генератор их не трогает

fs.cpSync(path.join(SRC, 'assets'), path.join(ROOT, 'public/assets'), { recursive: true });
/* sync.js: вместо Firebase работаем с нашим сервером (/api/sync), если страница его подключила (hydrate.js).
   Без входа сервер всё равно ответил бы 401, поэтому тогда синхронизацию не запускаем. */
{
  const f = path.join(ROOT, 'public/assets/js/sync.js');
  const src = fs.readFileSync(f, 'utf8');
  const anchor = '  function url() {\n';
  if (!src.includes(anchor)) throw new Error('sync.js: не найден function url() — патч нужно обновить');
  fs.writeFileSync(f, src.replace(anchor, anchor + "    if (window.PORTAL_SYNC_SERVER) return rd('portal_current_user_v1', null) ? window.PORTAL_SYNC_SERVER : '';\n"));
}

/* Хэши паролей не публикуем: полные accounts.js / groups.js уходят в data/seed (только для сервера),
   а публичная копия accounts.js остаётся без студентов и без хэшей. Логин проверяет сервер (lib/auth.ts). */
{
  const dataDir = path.join(SRC, 'assets/js/data');
  const seedDir = path.join(ROOT, 'data/seed');
  fs.mkdirSync(seedDir, { recursive: true });
  for (const f of ['accounts.js', 'groups.js']) fs.copyFileSync(path.join(dataDir, f), path.join(seedDir, f));
  const win = {};
  vm.runInNewContext(fs.readFileSync(path.join(dataDir, 'accounts.js'), 'utf8'), { window: win });
  const safe = { version: win.PORTAL_ACCOUNTS.version, teachers: win.PORTAL_ACCOUNTS.teachers.map(t => ({ login: t.login, name: t.name })), students: [] };
  fs.writeFileSync(path.join(ROOT, 'public/assets/js/data/accounts.js'),
    '/* Публичная копия без хэшей паролей: студенты и пароли приходят с сервера (/api/data, /api/auth/*). */\nwindow.PORTAL_ACCOUNTS = ' + JSON.stringify(safe, null, 1) + ';\n');
}
for (const f of SKIP) if (fs.existsSync(path.join(SRC, f))) fs.copyFileSync(path.join(SRC, f), path.join(ROOT, 'public', f));

/* База данных: hydrate.js — после accounts.js/groups.js и до custom-data.js; hook.js — сразу после layout.js */
function injectDb(scripts, file) {
  const at = re => scripts.findIndex(s => s.src && re.test(s.src));
  const dataIdx = Math.max(at(/data\/accounts\.js$/), at(/data\/groups\.js$/));
  if (dataIdx < 0) return; // страница не использует студентов/группы
  const custom = at(/data\/custom-data\.js$/);
  const hydrateAt = custom >= 0 ? custom : dataIdx + 1;
  if (hydrateAt <= dataIdx) console.warn('! порядок скриптов нестандартный:', file);
  scripts.splice(hydrateAt, 0, { src: '/portal-db/hydrate.js' });
  const layout = at(/js\/layout\.js$/);
  if (layout >= 0) scripts.splice(layout + 1, 0, { src: '/portal-db/hook.js' }, { src: '/portal-db/arrays.js' });
  else console.warn('! нет layout.js, hook.js не добавлен:', file);
}

const pages = [];
for (const file of fs.readdirSync(SRC).filter(f => f.endsWith('.html') && !SKIP.has(f))) {
  const $ = cheerio.load(fs.readFileSync(path.join(SRC, file), 'utf8'), { decodeEntities: false });
  const slug = file === 'index.html' ? '' : file.replace(/\.html$/, '');
  const title = $('title').text();
  const description = $('meta[name=description]').attr('content') || '';
  const bodyAttrs = { ...$('body').attr() };
  // порядок выполнения скриптов: сначала head, затем body
  const scripts = [];
  $('head script, body script').each((_, el) => {
    const s = $(el);
    const src = s.attr('src');
    const text = s.html() || '';
    if (src) scripts.push({ src: src.startsWith('http') || src.startsWith('/') ? src : '/' + src });
    else if (!text.includes("localStorage.getItem('portal_theme')")) scripts.push({ code: text }); // тему ставит layout.tsx
  });
  $('body script').remove();
  injectDb(scripts, file);
  const html = $('body').html().trim();
  const name = slug || 'home';
  if (REACT_PAGES.has(name)) continue;
  fs.writeFileSync(path.join(ROOT, 'content/pages', name + '.json'), JSON.stringify({ title, description, bodyAttrs, scripts, html }));
  pages.push({ slug, name, title, description });
}

for (const p of pages) {
  const dir = path.join(ROOT, 'app', p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'page.tsx'), `import { legacyPage } from '@/lib/legacy';
import LegacyPage from '@/components/LegacyPage';

const page = legacyPage(${JSON.stringify(p.name)});

export const metadata = { title: page.title, description: page.description || undefined };

export default function Page() {
  return <LegacyPage html={page.html} scripts={page.scripts} bodyAttrs={page.bodyAttrs} />;
}
`);
}
console.log('Страниц сгенерировано:', pages.length, pages.map(p => p.slug || '/').join(', '));
