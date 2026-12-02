import { json } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { runImport } from '@/lib/import';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE = 5_000_000;

/** Импорт из .xlsx: поле file и mode=check (только проверка) или mode=apply (записать). */
export async function POST(req: Request) {
  const a = requireAdmin(req);
  if ('denied' in a) return a.denied;
  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: 'Ожидалась форма с файлом.' }, 400); }
  const file = form.get('file');
  if (!(file instanceof File)) return json({ error: 'Выберите файл .xlsx.' }, 400);
  if (file.size > MAX_FILE) return json({ error: 'Файл больше 5 МБ.' }, 413);
  if (!/\.xlsx$/i.test(file.name)) return json({ error: 'Нужен файл в формате .xlsx.' }, 400);
  const mode = String(form.get('mode') || 'check');
  try {
    const res = await runImport(Buffer.from(await file.arrayBuffer()), mode === 'apply');
    return json(res);
  } catch (e) {
    const m = (e as Error).message;
    return json({ error: /листов/.test(m) ? m : 'Не удалось прочитать файл. Убедитесь, что это .xlsx по шаблону.' }, 400);
  }
}
