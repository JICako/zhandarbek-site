import { NextResponse } from 'next/server';

export const noStore = { 'Cache-Control': 'no-store' };
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });

/** Тело запроса ограничено 1 МБ; при ошибке разбора возвращается null. */
export async function readBody<T>(req: Request): Promise<T | null> {
  try {
    const text = await req.text();
    if (text.length > 1_000_000) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
