import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { buildTemplate } from '@/lib/import';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Шаблон Excel для импорта студентов, учителей и групп. */
export async function GET(req: Request) {
  const a = requireAdmin(req);
  if ('denied' in a) return a.denied;
  const buf = await buildTemplate();
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': "attachment; filename=\"import-template.xlsx\"; filename*=UTF-8''%D1%88%D0%B0%D0%B1%D0%BB%D0%BE%D0%BD-%D0%B8%D0%BC%D0%BF%D0%BE%D1%80%D1%82%D0%B0.xlsx",
      'Cache-Control': 'no-store',
    },
  });
}
