/**
 * WO-1880 — Final Expense Today funnels, ported to seniorsimple.org under /fe/*.
 *
 * Single source of truth for: the route registry, call/lead mode, call
 * routing, the consent text and the pixel these funnels report to. Pages never
 * hard-code a phone number, a disclosure or a pixel id; they read them here.
 *
 * Decisions (Keenan, 2026-12-14):
 *   D1 mode      → every funnel supports call AND lead; default is `lead`.
 *                  Override per visit with ?mode=call / ?mode=lead.
 *   D2 calls     → a NEW Retreaver campaign. Until its key is set in
 *                  NEXT_PUBLIC_RETREAVER_FE_FUNNELS_CAMPAIGN_KEY, DNI is skipped
 *                  and every call CTA shows the fallback number below.
 *   D3 Spanish   → ported, under /fe/es/*.
 *   D4 trust     → carrier logos, BBB/HIPAA/PCI seals, the "Sarah" persona and
 *                  testimonial photos are approved for the SeniorSimple brand.
 */

import { FALLBACK_NUMBER, LEGAL_ENTITY, formatPhoneDisplay } from '@/lib/fe-gateway/config';

export { LEGAL_ENTITY };

/* ------------------------------------------------------------------ *
 * Mode
 * ------------------------------------------------------------------ */

export type FeMode = 'call' | 'lead';

/** D1 default for every /fe/* route. Per-route overrides live in FE_ROUTES. */
export const FE_DEFAULT_MODE: FeMode =
  process.env.NEXT_PUBLIC_FE_FUNNEL_MODE === 'call' ? 'call' : 'lead';

/* ------------------------------------------------------------------ *
 * WO-1890 feature flags. Each has a per-visit QA override in the URL.
 * ------------------------------------------------------------------ */

/**
 * The checking-account question (and its no_checking_account DQ). Off at
 * launch. Turning NEXT_PUBLIC_FE_ASK_CHECKING=true back on is the only change
 * needed to restore it; ?checking=1 / ?checking=0 override per visit.
 */
export const FE_ASK_CHECKING_DEFAULT = process.env.NEXT_PUBLIC_FE_ASK_CHECKING === 'true';

/** On-page OTP (RateRoots HELOC method). Off at launch; ?otp=1 / ?otp=0 override. */
export const FE_OTP_DEFAULT = process.env.NEXT_PUBLIC_FE_OTP === 'true';

function flagFromParam(raw: string | undefined, fallback: boolean): boolean {
  const v = (raw || '').toLowerCase();
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;
  return fallback;
}

export function askChecking(params: Record<string, string>): boolean {
  return flagFromParam(params.checking, FE_ASK_CHECKING_DEFAULT);
}

export function otpEnabled(params: Record<string, string>): boolean {
  return flagFromParam(params.otp, FE_OTP_DEFAULT);
}

/* ------------------------------------------------------------------ *
 * Site + pixel
 * ------------------------------------------------------------------ */

export const FE_SITE_KEY = 'seniorsimple.org';

/**
 * The pixel Meta Campaign B's quiz ad set optimizes on. /fe/* reports ONLY
 * here: browser events use fbq('trackSingle', …) and the server half passes
 * this id explicitly, so a funnel_type containing "final-expense" can never
 * route the event to the FEX pixel (1963989871164856).
 */
export const FE_META_PIXEL_ID = '24221789587508633';

/* ------------------------------------------------------------------ *
 * Call routing (D2)
 * ------------------------------------------------------------------ */

export const FE_RETREAVER = {
  /** Public Retreaver show_key for the NEW /fe campaign. Empty = no DNI. */
  campaignKey: process.env.NEXT_PUBLIC_RETREAVER_FE_FUNNELS_CAMPAIGN_KEY || '',
} as const;

const fallbackE164 =
  (process.env.NEXT_PUBLIC_FE_FUNNELS_FALLBACK_E164 || '').replace(/[^\d+]/g, '') ||
  FALLBACK_NUMBER.e164;

/** Shown whenever DNI has no number (campaign not set, paused, blocked, slow). */
export const FE_FALLBACK_NUMBER = {
  e164: fallbackE164,
  display: formatPhoneDisplay(fallbackE164),
} as const;

/* ------------------------------------------------------------------ *
 * Consent (lead mode) — express written TCPA consent, shown directly above
 * the submit button and stored verbatim with the lead.
 * ------------------------------------------------------------------ */

export const FE_CONSENT_VERSION = 'ss-fe-funnels-v1';

export function feConsentText(locale: 'en' | 'es', buttonLabel: string): string {
  if (locale === 'es') {
    return (
      `Al hacer clic en "${buttonLabel}", doy mi consentimiento expreso por escrito para que ` +
      `${LEGAL_ENTITY} y uno o más agentes de seguros licenciados o sus socios me contacten ` +
      'al número de teléfono y correo electrónico que proporcioné, incluso mediante marcador ' +
      'automático, voz pregrabada o artificial y SMS, sobre seguros de gastos finales y ' +
      'productos relacionados. Entiendo que el consentimiento no es una condición de compra, ' +
      'que pueden aplicarse tarifas de mensajes y datos, y que puedo revocar mi consentimiento ' +
      'en cualquier momento respondiendo STOP. Soy el titular o usuario habitual de este número ' +
      'y tengo al menos 18 años.'
    );
  }
  return (
    `By clicking "${buttonLabel}", I give my express written consent for ${LEGAL_ENTITY} ` +
    'and one or more licensed insurance agents or their partners to contact me at the phone ' +
    'number and email address I provided — including by autodialer, pre-recorded or ' +
    'artificial voice, and SMS — about final expense and related insurance products. I ' +
    'understand consent is not a condition of purchase, that message and data rates may ' +
    'apply, and that I may revoke consent at any time by replying STOP. I am the subscriber ' +
    'or customary user of this number and am at least 18 years old.'
  );
}

/* ------------------------------------------------------------------ *
 * Route registry
 * ------------------------------------------------------------------ */

export type FePageKey =
  | 'call-landing'
  | 'quote'
  | 'calculating'
  | 'thank-you'
  | 'chat'
  | 'burial'
  | 'burial-chat'
  | 'calculator'
  | 'lead'
  | 'advertorial'
  | 'coverage'
  | 'ppc-burial-insurance'
  | 'ppc-funeral-insurance'
  | 'ppc-final-expense-insurance';

export interface FeRoute {
  /** Path segments under /fe, locale prefix excluded. '' = /fe itself. */
  slug: string;
  page: FePageKey;
  /** analytics_events.properties.funnel_type — always contains "final-expense". */
  funnelType: string;
  title: { en: string; es: string };
  description: { en: string; es: string };
  /** Defaults to FE_DEFAULT_MODE. */
  defaultMode?: FeMode;
  /** false = English only (PPC landers were never translated). */
  hasSpanish?: boolean;
}

const t = (en: string, es: string) => ({ en, es });

export const FE_ROUTES: FeRoute[] = [
  {
    slug: '',
    page: 'call-landing',
    funnelType: 'final-expense-fe-landing',
    title: t('Final Expense Coverage for Seniors', 'Seguro de Gastos Finales para Personas Mayores'),
    description: t(
      'Compare final expense coverage options with a licensed agent. No medical exam for many plans — just a few health questions.',
      'Compare opciones de seguro de gastos finales con un agente licenciado. Muchos planes no requieren examen médico.',
    ),
  },
  {
    slug: 'quote',
    page: 'quote',
    funnelType: 'final-expense-fe-quiz',
    title: t('Final Expense Quote', 'Cotización de Gastos Finales'),
    description: t('Answer a few questions to see final expense options.', 'Responda unas preguntas para ver sus opciones.'),
  },
  {
    slug: 'quote/calculating',
    page: 'calculating',
    funnelType: 'final-expense-fe-quiz',
    title: t('Finding Your Options', 'Buscando Sus Opciones'),
    description: t('Matching your answers with available options.', 'Comparando sus respuestas con las opciones disponibles.'),
  },
  {
    slug: 'quote/thank-you',
    page: 'thank-you',
    funnelType: 'final-expense-fe-quiz',
    title: t('Your Final Expense Options', 'Sus Opciones de Gastos Finales'),
    description: t('Next steps for your final expense quote.', 'Próximos pasos para su cotización.'),
  },
  {
    slug: 'chat',
    page: 'chat',
    funnelType: 'final-expense-fe-chat',
    title: t('Final Expense Coverage Check', 'Verificación de Cobertura de Gastos Finales'),
    description: t('Answer a few quick questions with our assistant.', 'Responda unas preguntas rápidas.'),
  },
  {
    slug: 'burial',
    page: 'burial',
    funnelType: 'final-expense-fe-burial',
    title: t('Burial Insurance for Seniors', 'Seguro de Entierro para Personas Mayores'),
    description: t('Compare burial insurance options with a licensed agent.', 'Compare opciones de seguro de entierro con un agente licenciado.'),
  },
  {
    slug: 'burial-chat',
    page: 'burial-chat',
    funnelType: 'final-expense-fe-burial-chat',
    title: t('Burial Coverage Check', 'Verificación de Cobertura de Entierro'),
    description: t('Answer a few quick questions about burial coverage.', 'Responda unas preguntas sobre cobertura de entierro.'),
  },
  {
    slug: 'calculator',
    page: 'calculator',
    funnelType: 'final-expense-fe-calculator',
    title: t('Final Expense Coverage Calculator', 'Calculadora de Cobertura de Gastos Finales'),
    description: t('Estimate how much final expense coverage you may need.', 'Calcule cuánta cobertura podría necesitar.'),
  },
  {
    slug: 'lead',
    page: 'lead',
    funnelType: 'final-expense-fe-lead',
    title: t('Final Expense Insurance Options', 'Opciones de Seguro de Gastos Finales'),
    description: t('See final expense options available in your area.', 'Vea las opciones disponibles en su área.'),
  },
  {
    slug: 'advertorial',
    page: 'advertorial',
    funnelType: 'final-expense-fe-advertorial',
    title: t('What Final Expense Coverage Can Do for Your Family', 'Lo Que el Seguro de Gastos Finales Puede Hacer por Su Familia'),
    description: t('How final expense coverage works, and who it may help.', 'Cómo funciona el seguro de gastos finales.'),
  },
  {
    slug: 'coverage',
    page: 'coverage',
    funnelType: 'final-expense-fe-coverage',
    title: t('Request Final Expense Options', 'Solicite Opciones de Gastos Finales'),
    description: t('Tell us where to reach you and a licensed agent will follow up.', 'Díganos cómo contactarle.'),
  },
  {
    slug: 'burial-insurance',
    page: 'ppc-burial-insurance',
    funnelType: 'final-expense-fe-ppc-burial-insurance',
    title: t('Burial Insurance', 'Seguro de Entierro'),
    description: t('Compare burial insurance options with a licensed agent.', ''),
    hasSpanish: false,
  },
  {
    slug: 'funeral-insurance',
    page: 'ppc-funeral-insurance',
    funnelType: 'final-expense-fe-ppc-funeral-insurance',
    title: t('Funeral Insurance', 'Seguro Funerario'),
    description: t('Compare funeral insurance options with a licensed agent.', ''),
    hasSpanish: false,
  },
  {
    slug: 'final-expense-insurance',
    page: 'ppc-final-expense-insurance',
    funnelType: 'final-expense-fe-ppc-final-expense-insurance',
    title: t('Final Expense Insurance', 'Seguro de Gastos Finales'),
    description: t('Compare final expense insurance options with a licensed agent.', ''),
    hasSpanish: false,
  },
];

export type FeLocale = 'en' | 'es';

export interface ResolvedFeRoute {
  route: FeRoute;
  locale: FeLocale;
}

/** Resolve the [[...slug]] segments under /fe to a route + locale. */
export function resolveFeRoute(segments: string[] | undefined): ResolvedFeRoute | null {
  const parts = [...(segments ?? [])];
  let locale: FeLocale = 'en';
  if (parts[0] === 'es') {
    locale = 'es';
    parts.shift();
  }
  const slug = parts.join('/');
  const route = FE_ROUTES.find((r) => r.slug === slug);
  if (!route) return null;
  if (locale === 'es' && route.hasSpanish === false) return null;
  return { route, locale };
}

/** Every static path under /fe, for generateStaticParams. */
export function allFeSlugs(): string[][] {
  const out: string[][] = [];
  for (const r of FE_ROUTES) {
    const segs = r.slug ? r.slug.split('/') : [];
    out.push(segs);
    if (r.hasSpanish !== false) out.push(['es', ...segs]);
  }
  return out;
}

/** Public path of a route in a locale, e.g. ('quote','es') → /fe/es/quote. */
export function fePath(slug: string, locale: FeLocale = 'en'): string {
  const base = locale === 'es' ? '/fe/es' : '/fe';
  return slug ? `${base}/${slug}` : base;
}

/** True on /fe and every /fe/* route — used to hide site header/footer. */
export function isFeFunnelPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === '/fe' || pathname.startsWith('/fe/');
}
