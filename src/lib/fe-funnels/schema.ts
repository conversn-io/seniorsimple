/**
 * WO-1890 — one field schema for every /fe/* funnel.
 *
 * The quiz (/fe/quote), the chat (/fe/chat) and every other /fe page write the
 * SAME keys with the SAME values to analytics_events (question_answer), the
 * lead payload and GHL. This module is the only place that maps anything; the
 * client, /api/fe-funnels/event and the lead route all call it, and the
 * server re-runs it before writing so an old client can't write old keys.
 *
 * Isomorphic: no browser or Node APIs.
 */

export const FE_VARIANTS = ['lead', 'quote', 'chat'] as const;
export type FeVariant = (typeof FE_VARIANTS)[number];
export type FeAssignment = 'random' | 'cookie' | 'override' | 'direct';
export type FeOtpStatus = 'none' | 'pending' | 'verified' | 'failed';

export function isFeVariant(v: unknown): v is FeVariant {
  return typeof v === 'string' && (FE_VARIANTS as readonly string[]).includes(v);
}

/* ------------------------------------------------------------------ *
 * Canonical keys + values
 * ------------------------------------------------------------------ */

export const CANONICAL_VALUES = {
  coverage_purpose: ['family', 'mortgage', 'end_of_life'],
  age_range: ['under_50', '50-59', '60-69', '70-79', '80_plus'],
  tobacco_use: ['yes', 'no'],
  health_tier: ['healthy', 'moderate', 'serious'],
  coverage_amount_range: ['5000-15000', '15000-30000', '30000-50000'],
  insurance_stage: ['has_coverage', 'no_coverage'],
  checking_account: ['yes', 'no'],
} as const;

export type CanonicalKey = keyof typeof CANONICAL_VALUES;
export const CANONICAL_KEYS = Object.keys(CANONICAL_VALUES) as CanonicalKey[];

export interface FeCanonicalAnswers {
  coverage_purpose?: string | null;
  age_range?: string | null;
  /** Quiz only (from the birth-year step). Never a full date of birth. */
  birth_year?: number | null;
  tobacco_use?: string | null;
  health_tier?: string | null;
  coverage_amount_range?: string | null;
  insurance_stage?: string | null;
  /** null = not asked (flag off, or chat). Never defaulted to 'yes'. */
  checking_account?: string | null;
}

/** Old keys from the WO-1880 quiz and chat → canonical key. */
const KEY_ALIASES: Record<string, CanonicalKey | 'birth_year' | 'date_of_birth'> = {
  coverage_purpose: 'coverage_purpose',
  coveragePurpose: 'coverage_purpose',
  coverage: 'coverage_purpose',
  age_range: 'age_range',
  ageRange: 'age_range',
  age: 'age_range',
  birth_year: 'birth_year',
  dateOfBirth: 'date_of_birth',
  date_of_birth: 'date_of_birth',
  tobacco_use: 'tobacco_use',
  tobaccoUse: 'tobacco_use',
  smoker: 'tobacco_use',
  smoking: 'tobacco_use',
  health_tier: 'health_tier',
  healthTier: 'health_tier',
  coverage_amount_range: 'coverage_amount_range',
  coverageAmount: 'coverage_amount_range',
  coverageAmountRange: 'coverage_amount_range',
  amount: 'coverage_amount_range',
  insurance_stage: 'insurance_stage',
  insuranceStage: 'insurance_stage',
  insurance: 'insurance_stage',
  checking_account: 'checking_account',
  checkingAccount: 'checking_account',
};

/** Legacy value spellings → canonical value. Anything else that isn't canonical becomes null. */
const VALUE_ALIASES: Partial<Record<CanonicalKey, Record<string, string>>> = {
  tobacco_use: { y: 'yes', s: 'yes', 'sí': 'yes', si: 'yes', true: 'yes', n: 'no', false: 'no' },
  insurance_stage: { 'has-coverage': 'has_coverage', 'no-coverage': 'no_coverage' },
  age_range: {
    '50–59': '50-59',
    '60–69': '60-69',
    '70–79': '70-79',
    '80+': '80_plus',
    '80-plus': '80_plus',
    'under-50': 'under_50',
    under50: 'under_50',
  },
  checking_account: { 'sí': 'yes', si: 'yes' },
};

export function currentYear(): number {
  return new Date().getFullYear();
}

export function ageRangeFromBirthYear(year: number | null | undefined, now = currentYear()): string | null {
  if (!year || !Number.isFinite(year)) return null;
  const age = now - year;
  if (age < 50) return 'under_50';
  if (age < 60) return '50-59';
  if (age < 70) return '60-69';
  if (age < 80) return '70-79';
  return '80_plus';
}

function birthYearFrom(raw: unknown): number | null {
  const y = parseInt(String(raw ?? '').slice(0, 4), 10);
  return Number.isFinite(y) && y > 1900 && y <= currentYear() ? y : null;
}

/** Canonical value for a canonical key, or null if it isn't one. */
export function canonicalValue(key: CanonicalKey, raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  let v = String(raw).trim();
  const lower = v.toLowerCase();
  const alias = VALUE_ALIASES[key]?.[lower] ?? VALUE_ALIASES[key]?.[v];
  if (alias) v = alias;
  else v = lower;
  return (CANONICAL_VALUES[key] as readonly string[]).includes(v) ? v : null;
}

/**
 * Map any answer bag (canonical, WO-1880 quiz or WO-1880 chat keys) to the
 * canonical schema. Unknown keys are dropped; non-canonical values become
 * null. Idempotent.
 */
export function canonicalizeAnswers(input: Record<string, unknown> | null | undefined): FeCanonicalAnswers {
  const out: FeCanonicalAnswers = {};
  if (!input || typeof input !== 'object') return out;
  for (const [rawKey, rawVal] of Object.entries(input)) {
    const key = KEY_ALIASES[rawKey];
    if (!key) continue;
    if (key === 'date_of_birth' || key === 'birth_year') {
      const y = birthYearFrom(rawVal);
      if (y) {
        out.birth_year = y;
        if (!out.age_range) out.age_range = ageRangeFromBirthYear(y);
      }
      continue;
    }
    // The WO-1880 chat asked "older than 55?" (yes/no) — not an age band.
    if (key === 'age_range' && rawKey === 'age' && /^(yes|no)$/i.test(String(rawVal))) continue;
    const v = canonicalValue(key, rawVal);
    // Don't let a later null alias overwrite a real value.
    if (v !== null || !(key in out)) out[key] = v;
  }
  if (!('checking_account' in out)) out.checking_account = null;
  return out;
}

/* ------------------------------------------------------------------ *
 * Steps — canonical step_key per question, shared by quiz and chat.
 * ------------------------------------------------------------------ */

export type FeStepKey = CanonicalKey | 'contact' | 'name' | 'zip';

/** Old step names → canonical step_key (events). */
export function canonicalStepKey(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw) return null;
  const k = KEY_ALIASES[raw];
  if (k === 'date_of_birth' || k === 'birth_year') return 'age_range';
  if (k) return k;
  if (raw === 'zipCode' || raw === 'zip_code') return 'zip';
  if (raw === 'name' || raw === 'contact') return raw;
  return raw.slice(0, 60);
}

/* ------------------------------------------------------------------ *
 * GHL + lead payload derivations
 * ------------------------------------------------------------------ */

/** Coverage bucket → the single dollar figure GHL's monetary field takes (midpoint). */
const COVERAGE_POINT: Record<string, number> = {
  '5000-15000': 10000,
  '15000-30000': 20000,
  '30000-50000': 40000,
};

export function coverageMidpoint(range: string | null | undefined): number | null {
  return (range && COVERAGE_POINT[range]) || null;
}

/** fex__beneficiary (existing WO-1880 map). */
const PURPOSE_TO_BENEFICIARY: Record<string, string> = {
  family: 'Family (protect from funeral costs)',
  mortgage: 'Loved ones (leave money behind)',
  end_of_life: 'Burial & final expenses',
};

export function beneficiaryFor(purpose: string | null | undefined): string | null {
  return (purpose && PURPOSE_TO_BENEFICIARY[purpose]) || null;
}

/** fex__tobacco_use keeps its Yes/No picklist. */
export function ghlTobacco(v: string | null | undefined): string | null {
  return v === 'yes' ? 'Yes' : v === 'no' ? 'No' : null;
}

export function isUnder50(ageRange: string | null | undefined): boolean {
  return ageRange === 'under_50';
}

/** The answer label shown to the visitor, trimmed for the ledger. */
export function answerLabel(label: unknown): string | null {
  return typeof label === 'string' && label ? label.replace(/<[^>]+>/g, '').slice(0, 120) : null;
}
