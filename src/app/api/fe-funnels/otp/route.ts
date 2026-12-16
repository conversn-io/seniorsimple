/**
 * WO-1890 — on-page OTP for the /fe/* funnels (RateRoots HELOC method).
 *
 *   GET                       prewarm: wakes this lambda and the Supabase edge
 *                             function while the visitor types their phone.
 *   POST {action:'send'}      sends a code through the CRM `send-otp` edge
 *                             function — the same one RateRoots uses.
 *                             (SeniorSimple's /api/send-otp only stores a code
 *                             and never sends an SMS, so it is not used here.)
 *   POST {action:'verify'}    checks the code through `verify-otp`; on success
 *                             promotes the pending lead: otp_status=verified,
 *                             then the WO-1878 GHL path (tags → opportunity),
 *                             then Meta Lead (CAPI half, the browser's id).
 *
 * The lead row was written at submit with otp_status=pending and a stash of
 * its GHL + CAPI inputs (ghl_status.fe_otp_pending). Verify is idempotent:
 * a lead that is already verified is not promoted twice.
 */

import { NextRequest, NextResponse } from 'next/server';
import { callreadyQuizDb } from '@/lib/callready-quiz-db';
import { sendLeadEvent } from '@/lib/meta-capi-service';
import { FEX_TAGS, syncFexLeadToGhl, type FexGhlInput } from '@/lib/ghl/seniorsimple-fex';
import { FE_META_PIXEL_ID } from '@/lib/fe-funnels/config';

interface OtpBody {
  action?: string;
  phone?: unknown;
  code?: unknown;
  leadId?: unknown;
  eventId?: unknown;
}

/** The leads columns this route reads (jsonb columns kept loose). */
interface OtpLeadRow {
  id: string;
  is_verified?: boolean | null;
  is_test?: boolean | null;
  otp_attempts?: number | null;
  quiz_answers?: Record<string, unknown> | null;
  fb_data?: Record<string, unknown> | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- stash shape is written by submit-without-otp
  ghl_status?: Record<string, any> | null;
  [key: string]: unknown;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_ATTEMPTS = 3;
const EDGE_TIMEOUT_MS = 8000;

/**
 * send-otp / verify-otp run with verify_jwt=false. The CRM project has its
 * legacy (JWT) API keys disabled, and the gateway rejects a disabled key with
 * 401, so only a new-style key (sb_publishable_ / sb_secret_) is forwarded.
 */
function edgeBase(): { url: string; headers: Record<string, string> } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_QUIZ_URL || process.env.SUPABASE_QUIZ_URL;
  if (!url) return null;
  const key = [
    process.env.SUPABASE_QUIZ_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_QUIZ_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_QUIZ_ANON_KEY,
    process.env.SUPABASE_QUIZ_ANON_KEY,
  ].find((k) => k && k.startsWith('sb_'));
  return { url, headers: key ? { apikey: key } : {} };
}

async function callEdge(fn: 'send-otp' | 'verify-otp', body: Record<string, unknown>) {
  const base = edgeBase();
  if (!base) return { ok: false, status: 0, json: { error: 'otp_not_configured' } };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EDGE_TIMEOUT_MS);
  try {
    const res = await fetch(`${base.url}/functions/v1/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...base.headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, json };
  } catch (err) {
    return { ok: false, status: 0, json: { error: err instanceof Error ? err.message : 'edge_error' } };
  } finally {
    clearTimeout(timer);
  }
}

/** 10-digit US number → +1XXXXXXXXXX, or null. */
function toE164(raw: unknown): string | null {
  const d = String(raw ?? '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? `+1${d}` : null;
}

const digits10 = (v: unknown) => String(v ?? '').replace(/\D/g, '').slice(-10);

export async function GET() {
  const base = edgeBase();
  if (base) {
    // OPTIONS wakes the function host without sending an SMS.
    fetch(`${base.url}/functions/v1/send-otp`, { method: 'OPTIONS', headers: base.headers }).catch(
      () => {},
    );
  }
  return NextResponse.json({ ok: true, prewarmed: true });
}

export async function POST(req: NextRequest) {
  let body: OtpBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'bad_json' }, { status: 400 });
  }

  const phone = toE164(body?.phone);
  if (!phone) return NextResponse.json({ ok: false, error: 'bad_phone' }, { status: 400 });

  if (body?.action === 'send') {
    const r = await callEdge('send-otp', { action: 'send', phoneNumber: phone });
    const sent = r.ok && (r.json?.success === true || r.json?.sent === true);
    if (!sent) console.warn('[fe-funnels/otp] send failed', r.status, r.json?.error);
    return NextResponse.json({ ok: sent, error: sent ? undefined : 'send_failed' }, { status: sent ? 200 : 502 });
  }

  if (body?.action !== 'verify') {
    return NextResponse.json({ ok: false, error: 'bad_action' }, { status: 400 });
  }

  const code = String(body?.code ?? '');
  if (!/^\d{6}$/.test(code)) return NextResponse.json({ ok: false, verified: false, error: 'bad_code' }, { status: 400 });

  const leadId = typeof body?.leadId === 'string' && /^[0-9a-f-]{36}$/i.test(body.leadId) ? body.leadId : null;
  let lead: OtpLeadRow | null = null;
  if (leadId) {
    const { data } = await callreadyQuizDb
      .from('leads')
      .select('id, funnel_type, contact, quiz_answers, ghl_status, fb_data, is_verified, otp_attempts, is_test')
      .eq('id', leadId)
      .maybeSingle();
    // The code must be for this lead's phone; anything else is a mismatch.
    if (data && data.funnel_type === 'final-expense-quote' && digits10(data.contact?.phone) === digits10(phone)) lead = data;
  }

  if (lead?.is_verified && lead?.quiz_answers?.otp_status === 'verified') {
    return NextResponse.json({ ok: true, verified: true, already: true });
  }
  const priorAttempts = Number(lead?.otp_attempts) || 0;
  if (lead && priorAttempts >= MAX_ATTEMPTS) {
    return NextResponse.json({ ok: false, verified: false, locked: true, attempts: priorAttempts }, { status: 429 });
  }

  const r = await callEdge('verify-otp', { action: 'verify', phoneNumber: phone, otp: code });
  const verified = r.ok && r.json?.verified === true;
  const now = new Date().toISOString();

  if (!verified) {
    const attempts = priorAttempts + 1;
    if (lead) {
      await callreadyQuizDb
        .from('leads')
        .update({
          otp_attempts: attempts,
          otp_failed_at: now,
          quiz_answers: { ...(lead.quiz_answers || {}), otp_status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending' },
        })
        .eq('id', lead.id);
    }
    return NextResponse.json({ ok: false, verified: false, attempts, locked: attempts >= MAX_ATTEMPTS });
  }

  if (!lead) {
    // Verified, but no pending lead to promote (its write failed or the id
    // didn't match). The client still finishes; the gap shows in the ledger.
    return NextResponse.json({ ok: true, verified: true, promoted: false });
  }

  const pending = lead.ghl_status?.fe_otp_pending ?? null;
  const fbData = lead.fb_data || {};
  await callreadyQuizDb
    .from('leads')
    .update({
      is_verified: true,
      verified_at: now,
      otp_verified_at: now,
      quiz_answers: { ...(lead.quiz_answers || {}), otp_status: 'verified' },
      fb_data: { ...fbData, fe_funnel: { ...(fbData.fe_funnel || {}), otp_status: 'verified' } },
    })
    .eq('id', lead.id);

  /* ---- WO-1878 path, now that the phone is verified ---- */
  let ghl: { contactId: string | null; opportunityId: string | null; ok: boolean; errors: string[]; tagsApplied: string[] } | null =
    null;
  if (pending?.sync) {
    const syncInput = pending.sync as FexGhlInput;
    ghl = await syncFexLeadToGhl({
      ...syncInput,
      otpStatus: 'verified',
      removeTags: [FEX_TAGS.otpUnverified],
      createOpportunity: true,
    });
    await callreadyQuizDb
      .from('leads')
      .update({
        ghl_contact_id: ghl.contactId,
        ghl_opportunity_id: ghl.opportunityId,
        ghl_synced_at: ghl.contactId ? now : null,
        ghl_status: {
          ...(lead.ghl_status || {}),
          fe_otp_pending: null,
          path: 'api',
          success: ghl.ok,
          tags: ghl.tagsApplied,
          errors: ghl.errors,
          otp_promoted_at: now,
          timestamp: now,
        },
      })
      .eq('id', lead.id);
  }

  /* ---- Meta Lead: server half, same id as the browser fires now ---- */
  const isTest = lead.is_test === true || pending?.is_test === true;
  const eventId = typeof body?.eventId === 'string' ? body.eventId.slice(0, 120) : undefined;
  if (!isTest && pending?.capi && eventId) {
    const c = pending.capi;
    try {
      const capi = await sendLeadEvent({
        leadId: lead.id,
        eventId,
        email: c.email,
        phone: c.phone,
        firstName: c.firstName,
        lastName: c.lastName,
        fbp: c.fbp,
        fbc: c.fbc,
        ipAddress: c.ipAddress,
        userAgent: c.userAgent,
        city: c.city,
        state: c.state,
        zipCode: c.zipCode,
        country: 'US',
        externalId: lead.id,
        value: c.value || 0,
        currency: 'USD',
        customData: { quiz_type: c.funnelType, content_category: c.funnelType, content_name: `${c.funnelType} Lead` },
        options: { pixelId: FE_META_PIXEL_ID },
      });
      if (capi.success) {
        const { data: fresh } = await callreadyQuizDb.from('leads').select('ghl_status').eq('id', lead.id).maybeSingle();
        await callreadyQuizDb
          .from('leads')
          .update({ ghl_status: { ...(fresh?.ghl_status || {}), capi_lead_sent: now, capi_lead_event_id: capi.eventId } })
          .eq('id', lead.id);
      } else {
        console.warn('[fe-funnels/otp] CAPI Lead failed', capi.error);
      }
    } catch (err) {
      console.warn('[fe-funnels/otp] CAPI Lead threw', err);
    }
  }

  return NextResponse.json({
    ok: true,
    verified: true,
    promoted: !!ghl,
    ghlOpportunityId: ghl?.opportunityId ?? null,
  });
}
