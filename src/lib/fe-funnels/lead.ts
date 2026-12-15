'use client';

/**
 * WO-1880 — lead mode submit.
 *
 * Every /fe/* lead goes through the SAME pipeline as the live SeniorSimple FE
 * quiz: /api/leads/submit-without-otp with funnelType 'final-expense-quote'.
 * That route (WO-1878) derives state from ZIP, writes the CRM lead, applies
 * the fex-* tags and creates the Final Expense New Lead opportunity in GHL
 * vTM82D7FNpIlnPgw6XNC — so /fe leads get the AZ/TX routing and the FEX
 * Delivery Log for free.
 *
 * `feFunnel` tells the route the lead came from /fe/*: it records the route,
 * mode and locale, stores the consent text actually shown, and sends the Lead
 * CAPI event to the /fe pixel only.
 */

import { FE_CONSENT_VERSION, FE_META_PIXEL_ID } from './config';
import { fireFePixel, getFeSessionId, getMetaCookies, newEventId } from './client';
import { getLeadIdToken, getTrustedFormCertUrl } from '@/hooks/useTrustedForm';

/** Same buckets as the live /final-expense-quote quiz (GHL fex__age_range). */
export function ageRangeFromDob(dob: string | null | undefined): string | null {
  if (!dob) return null;
  const year = parseInt(String(dob).slice(0, 4), 10);
  if (!Number.isFinite(year)) return null;
  const age = new Date().getFullYear() - year;
  if (age < 50) return String(age); // keeps WO-1878's fex-under-50 tag working
  if (age < 60) return '50–59';
  if (age < 70) return '60–69';
  if (age < 80) return '70–79';
  return '80+';
}

/** FET coverage ranges → the single dollar figure GHL's monetary field takes. */
const COVERAGE_POINT: Record<string, number> = {
  '5000-15000': 10000,
  '10000-30000': 20000,
  '15000-30000': 20000,
  '30000-50000': 40000,
  '50000+': 50000,
};

export function coverageNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && raw > 0) return raw;
  const s = String(raw ?? '').trim();
  if (COVERAGE_POINT[s]) return COVERAGE_POINT[s];
  const n = parseInt(s.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const PURPOSE_TO_BENEFICIARY: Record<string, string> = {
  family: 'Family (protect from funeral costs)',
  mortgage: 'Loved ones (leave money behind)',
  end_of_life: 'Burial & final expenses',
};

export interface FeLeadInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  zipCode: string;
  /** Every quiz / chat answer, stored as-is on the lead. */
  answers: Record<string, unknown>;
  dateOfBirth?: string | null;
  smoker?: string | null;
  coverageAmount?: unknown;
  coveragePurpose?: string | null;
  consentText: string;
  /** Route context. */
  slug: string;
  funnelType: string;
  locale: 'en' | 'es';
  params: Record<string, string>;
  isTest: boolean;
}

export interface FeLeadResult {
  ok: boolean;
  leadId?: string | null;
  error?: string;
}

export async function submitFeLead(input: FeLeadInput): Promise<FeLeadResult> {
  const capiEventId = newEventId('lead');
  const ageRange = ageRangeFromDob(input.dateOfBirth ?? null);
  const coverage = coverageNumber(input.coverageAmount);
  const tobaccoUse = input.smoker ? (/^y|^s[ií]/i.test(input.smoker) ? 'Yes' : 'No') : null;
  const beneficiary = input.coveragePurpose ? PURPOSE_TO_BENEFICIARY[input.coveragePurpose] ?? input.coveragePurpose : null;
  const trustedFormCertUrl = getTrustedFormCertUrl();
  const jornayaLeadId = getLeadIdToken();
  const cookies = getMetaCookies(input.params);

  const quizAnswers = {
    ...input.answers,
    zipCode: input.zipCode,
    dateOfBirth: input.dateOfBirth ?? undefined,
    ageRange,
    coverageAmount: coverage,
    coverageAmountRange: input.coverageAmount ?? null,
    tobaccoUse,
    beneficiaryRelationship: beneficiary,
    coveragePurpose: input.coveragePurpose ?? null,
    fe_route: input.slug,
    fe_funnel_type: input.funnelType,
    fe_locale: input.locale,
    fe_mode: 'lead',
  };

  // Browser half of the Lead pair; the route fires the server half with the
  // same id. Test visits never reach Meta.
  fireFePixel('Lead', capiEventId, { content_name: input.funnelType, content_category: 'final_expense' }, input.isTest);

  const utmParams: Record<string, string> = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id']) {
    if (input.params[k]) utmParams[k] = input.params[k];
  }

  try {
    const res = await fetch('/api/leads/submit-without-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: input.email,
        phoneNumber: input.phone,
        firstName: input.firstName,
        lastName: input.lastName,
        zipCode: input.zipCode,
        funnelType: 'final-expense-quote',
        quizAnswers,
        calculatedResults: { leadScore: 75 },
        coverageAmount: coverage,
        ageRange,
        tobaccoUse,
        beneficiaryRelationship: beneficiary,
        utmParams,
        trackingParams: input.params,
        sessionId: getFeSessionId(),
        trustedFormCertUrl,
        jornayaLeadId,
        consent: true,
        isTest: input.isTest,
        capiEventId: input.isTest ? undefined : capiEventId,
        metaCookies: { fbp: cookies.fbp, fbc: cookies.fbc, fbLoginId: null },
        landingPage: typeof window !== 'undefined' ? window.location.href : null,
        referrer: typeof document !== 'undefined' ? document.referrer || null : null,
        feFunnel: {
          route: input.slug,
          funnelType: input.funnelType,
          locale: input.locale,
          mode: 'lead',
          consentVersion: FE_CONSENT_VERSION,
          consentText: input.consentText,
          pixelId: FE_META_PIXEL_ID,
        },
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      return { ok: false, error: json?.error || `HTTP ${res.status}` };
    }
    return { ok: true, leadId: json?.leadId ?? json?.lead?.id ?? null };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'network_error' };
  }
}
