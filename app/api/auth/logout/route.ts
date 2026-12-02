import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/auth';
import { noStore } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function POST() {
  const res = NextResponse.json({ ok: true }, { headers: noStore });
  clearSessionCookie(res);
  return res;
}
