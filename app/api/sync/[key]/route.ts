import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { readSession, sameOrigin } from '@/lib/auth';
import { isKey, pull, push, type Rec } from '@/lib/store';
import { json } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ key: string }> };

const MAX_BODY = 40_000_000; // материалы (portal_files_v1) могут содержать вложения
const parseKey = (raw: string) => raw.replace(/\.json$/i, '');

/** Записи ключа, видимые текущему пользователю: {uid: запись}. Поддерживает ETag, чтобы опрос раз в 15 с стоил почти ничего. */
export async function GET(req: Request, { params }: Ctx) {
  const key = parseKey((await params).key);
  const s = readSession(req);
  if (!s) return json({ error: 'Нужен вход', code: 'auth' }, 401);
  if (!isKey(key)) return json({ error: 'Неизвестный ключ' }, 404);

  const data = pull(key, s);
  const body = JSON.stringify(data ?? {}); // заблокированные ключи — пустой набор: клиенту нечего подтягивать
  const etag = '"' + crypto.createHash('sha1').update(body).digest('base64url') + '"';
  const headers = { 'Cache-Control': 'private, no-cache', ETag: etag, Vary: 'Cookie' };
  if (req.headers.get('if-none-match') === etag) return new NextResponse(null, { status: 304, headers });
  return new NextResponse(body, { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } });
}

/** Принять пачку записей {uid: запись}. Недопустимые записи пропускаются, ответ всегда 200 для вошедшего. */
export async function PATCH(req: Request, { params }: Ctx) {
  const bad = sameOrigin(req);
  if (bad) return bad;
  const key = parseKey((await params).key);
  const s = readSession(req);
  if (!s) return json({ error: 'Нужен вход', code: 'auth' }, 401);
  if (!isKey(key)) return json({ error: 'Неизвестный ключ' }, 404);

  let body: Record<string, Rec>;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ error: 'Слишком большой запрос' }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ error: 'Некорректный JSON' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Ожидался объект' }, 400);

  const r = push(key, s, body);
  return json(r ?? { applied: 0, skipped: Object.keys(body).length }); // заблокированный ключ — принимаем и игнорируем
}
