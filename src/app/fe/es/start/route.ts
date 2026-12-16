import type { NextRequest } from 'next/server';
import { handleFeStart } from '@/lib/fe-funnels/split';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
  return handleFeStart(req, 'es');
}
