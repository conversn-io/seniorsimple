'use client';

/**
 * Google PPC lander template (/fe/burial-insurance, /fe/funeral-insurance,
 * /fe/final-expense-insurance). English only.
 *
 * Mode (D1): lead (default) sends every primary CTA into the quote quiz and
 * hides the header phone; `?mode=call` restores the call-first lander with
 * tap-to-call CTAs (CallLink) and the sticky call bar.
 */

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Clock, Phone, ShieldCheck } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import CallLink from '@/components/fe-funnels/CallLink';
import StickyCta from '@/components/fe-funnels/StickyCta';
import FeFooter from '@/components/fe-funnels/FeFooter';
import BrandMark from '@/components/fe-funnels/BrandMark';
import { FAQAccordion, buildFaqSchema, type FaqItem } from './hub';
import { useDynamicKeyword } from './useDynamicKeyword';

export interface PpcLandingProps {
  /** Ad group identifier — flows into tracking events as `ad_group`. */
  adGroup: string;
  /** Above-fold H1 — matches the ad headline for Quality Score (DKI may swap it). */
  keyword: string;
  /** Subhead immediately under the H1. */
  subheadline: string;
  /** First paragraph (intro) — includes the keyword phrase for relevance. */
  introParagraph: string;
  /** 3 quick reasons to talk to an agent / check options. */
  reasons: Array<{ title: string; body: string }>;
  /** 4-6 FAQ items tuned to the ad group. Same text is used in the FAQPage JSON-LD. */
  faqs: FaqItem[];
}

const CARRIERS = [
  { src: '/fe/carrier-mutual-omaha.png', alt: 'Mutual of Omaha', w: 257 },
  { src: '/fe/carrier-corebridge.png', alt: 'Corebridge (AIG)', w: 267 },
  { src: '/fe/carrier-legal-general.png', alt: 'Legal & General', w: 143 },
  { src: '/fe/carrier-protective.png', alt: 'Protective', w: 248 },
  { src: '/fe/carrier-pacific-life.png', alt: 'Pacific Life', w: 213 },
  { src: '/fe/carrier-prudential.png', alt: 'Prudential', w: 247 },
  { src: '/fe/carrier-symetra.png', alt: 'Symetra', w: 213 },
  { src: '/fe/carrier-william-penn.png', alt: 'William Penn', w: 226 },
];

const RATES: Array<[string, string, string]> = [
  ['55', '$30', '$36'],
  ['60', '$36', '$45'],
  ['65', '$47', '$58'],
  ['70', '$62', '$78'],
  ['75', '$89', '$110'],
  ['80', '$132', '$165'],
];

const CTA_CLS =
  'inline-flex h-14 items-center justify-center gap-3 rounded-2xl bg-fe-cta px-8 text-lg font-bold text-fe-cta-foreground transition hover:scale-[1.02] hover:bg-fe-cta/90';

/** Primary CTA: tap-to-call in call mode, link into the quiz in lead mode. */
function PrimaryCta({
  placement,
  adGroup,
  callLabel,
  leadLabel,
  className = '',
}: {
  placement: string;
  adGroup: string;
  callLabel: string;
  leadLabel: string;
  className?: string;
}) {
  const { isLead, href, track } = useFe();
  if (isLead) {
    return (
      <Link
        href={href('quote')}
        prefetch={false}
        onClick={() => track('lp_quiz_cta_click', { placement, ad_group: adGroup })}
        className={`${CTA_CLS} ${className}`}
      >
        <span>{leadLabel}</span>
        <ArrowRight className="h-6 w-6" />
      </Link>
    );
  }
  return (
    <CallLink placement={`${adGroup}:${placement}`} className={`${CTA_CLS} ${className}`}>
      {(display) => (
        <>
          <Phone className="h-6 w-6" />
          <span>
            {callLabel} {display}
          </span>
        </>
      )}
    </CallLink>
  );
}

export function PpcLandingTemplate({ adGroup, keyword, subheadline, introParagraph, reasons, faqs }: PpcLandingProps) {
  const { isLead, href, track } = useFe();
  const dki = useDynamicKeyword(keyword, adGroup);
  const liveKeyword = dki.keyword;

  useEffect(() => {
    track('page_view', { page_label: `ppc-lp:${adGroup}`, ad_group: adGroup });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const faqSchema = buildFaqSchema(faqs);

  return (
    <div className="min-h-screen bg-fe-background pb-24 text-fe-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      {/* Minimal top bar — logo (+ phone in call mode), no nav */}
      <header className="border-b border-fe-border bg-fe-card">
        <div className="container mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <BrandMark />
          {!isLead && (
            <CallLink
              placement={`${adGroup}:header`}
              className="inline-flex items-center gap-2 text-base font-bold text-fe-cta hover:underline md:text-lg"
            >
              {(display) => (
                <>
                  <Phone className="h-5 w-5" />
                  {display}
                </>
              )}
            </CallLink>
          )}
        </div>
      </header>

      {/* HERO — H1 keyword match + primary CTA above the fold */}
      <section id="hero" className="bg-gradient-to-b from-fe-primary to-fe-secondary text-white">
        <div className="container mx-auto max-w-5xl px-4 py-10 md:py-14">
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-white/80">
                Ages 50–85 • No medical exam for many plansº • Licensed agents
              </p>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight md:text-5xl">{liveKeyword}</h1>
              <p className="mt-4 text-lg text-white/90 md:text-xl">{subheadline}</p>

              <div className="mt-7 space-y-3">
                <PrimaryCta
                  placement="hero"
                  adGroup={adGroup}
                  callLabel="Call"
                  leadLabel="Check My Options"
                  className="w-full shadow-xl md:w-auto"
                />
                {isLead ? (
                  <p className="text-sm text-white/80">Free, no-obligation. Answer a few quick questions to see your options.</p>
                ) : (
                  <p className="text-sm text-white/80">
                    Free, no-obligation quote — usually about 5 minutes.{' '}
                    <Link
                      href={href('quote')}
                      prefetch={false}
                      onClick={() => track('lp_secondary_cta_click', { ad_group: adGroup })}
                      className="text-white underline underline-offset-2 hover:text-white/90"
                    >
                      Or check your options online →
                    </Link>
                  </p>
                )}
              </div>
            </div>

            <Image
              src="/fe/hero-couple.webp"
              alt="Senior couple smiling together"
              width={1920}
              height={1071}
              sizes="(min-width: 768px) 480px, 100vw"
              priority
              className="hidden h-auto w-full rounded-2xl shadow-2xl md:block"
            />
          </div>
        </div>
      </section>

      {/* TRUST strip */}
      <section className="border-b border-fe-border bg-fe-card">
        <div className="container mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-6 px-4 py-5 text-fe-foreground/70 md:gap-10">
          <img src="/fe/seal-bbb.png" alt="BBB Accredited" width={200} height={42} loading="lazy" className="h-10 w-auto" />
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-5 w-5 text-fe-icon-positive" />
            <span>Plans from well-known, highly rated carriers</span>
          </div>
        </div>
      </section>

      {/* INTRO paragraph — keyword reinforcement */}
      <section className="bg-fe-background">
        <div className="container mx-auto max-w-4xl px-4 py-10">
          <p className="text-lg leading-relaxed text-fe-foreground md:text-xl">{introParagraph}</p>
        </div>
      </section>

      {/* 3 reasons */}
      <section className="bg-fe-muted/40 py-10">
        <div className="container mx-auto max-w-5xl px-4">
          <h2 className="text-center text-2xl font-bold text-fe-foreground md:text-3xl">
            {isLead ? 'Why compare your options' : 'Why talk to a licensed agent'}
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {reasons.map((r) => (
              <div key={r.title} className="rounded-2xl border border-fe-border bg-fe-card p-6 shadow-sm">
                <CheckCircle2 className="h-7 w-7 text-fe-icon-positive" />
                <h3 className="mt-3 text-lg font-bold text-fe-foreground">{r.title}</h3>
                <p className="mt-2 text-base text-fe-foreground/80">{r.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <PrimaryCta
              placement="reasons"
              adGroup={adGroup}
              callLabel="Call"
              leadLabel="Check My Options"
              className="shadow-md"
            />
          </div>
        </div>
      </section>

      {/* CARRIERS row */}
      <section className="bg-fe-background py-10">
        <div className="container mx-auto max-w-5xl px-4">
          <p className="text-center text-sm font-semibold uppercase tracking-wider text-fe-foreground/60">
            Licensed agents can compare options from carriers such as
          </p>
          <div className="mt-5 grid grid-cols-2 items-center gap-x-6 gap-y-4 sm:grid-cols-4">
            {CARRIERS.map((c) => (
              <img
                key={c.alt}
                src={c.src}
                alt={c.alt}
                width={c.w}
                height={104}
                loading="lazy"
                className="mx-auto h-10 w-auto opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0"
              />
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-fe-muted-foreground">
            Carrier availability varies by state. Carrier names and logos are trademarks of their respective owners.
          </p>
        </div>
      </section>

      {/* RATES table — illustrative only */}
      <section className="bg-fe-muted/40 py-10">
        <div className="container mx-auto max-w-3xl px-4">
          <h2 className="text-center text-2xl font-bold text-fe-foreground md:text-3xl">
            Sample monthly rates for $10,000 of coverage*
          </h2>
          <p className="mt-2 text-center text-base text-fe-foreground/70">
            Illustrative non-smoker rates for those who qualify. Your actual rate depends on your age, health, state,
            and the carrier and coverage amount chosen.
          </p>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-fe-border bg-fe-card shadow-sm">
            <table className="w-full text-base">
              <thead className="bg-fe-primary/5">
                <tr>
                  <th className="px-6 py-3 text-left font-semibold">Age</th>
                  <th className="px-6 py-3 text-left font-semibold">Female</th>
                  <th className="px-6 py-3 text-left font-semibold">Male</th>
                </tr>
              </thead>
              <tbody>
                {RATES.map(([age, f, m]) => (
                  <tr key={age} className="border-t border-fe-border">
                    <td className="px-6 py-3 font-semibold">{age}</td>
                    <td className="px-6 py-3">{f}/mo*</td>
                    <td className="px-6 py-3">{m}/mo*</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6 text-center">
            <PrimaryCta
              placement="after-rates"
              adGroup={adGroup}
              callLabel="See my rate — Call"
              leadLabel="See My Options"
              className="shadow-md"
            />
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-fe-muted/40 py-10">
        <div className="container mx-auto max-w-3xl px-4">
          <FAQAccordion faqs={faqs} title="Common questions" />
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="bg-fe-primary py-12 text-white">
        <div className="container mx-auto max-w-3xl px-4 text-center">
          <Clock className="mx-auto h-10 w-10 text-fe-accent" />
          <h2 className="mt-3 text-3xl font-extrabold md:text-4xl">
            {dki.isDynamic ? `Compare ${liveKeyword} options in minutes` : 'Compare your options in minutes'}
          </h2>
          <p className="mt-2 text-lg text-white/90">
            {isLead
              ? 'Answer a few quick questions and a licensed agent can walk you through your options.'
              : 'A licensed agent can walk you through your options — free, with no obligation.'}
          </p>
          <PrimaryCta
            placement="footer-cta"
            adGroup={adGroup}
            callLabel="Call"
            leadLabel="Check My Options"
            className="mt-6 shadow-xl"
          />
        </div>
      </section>

      <FeFooter />

      <StickyCta triggerId="hero" placement={`${adGroup}:sticky`} />
    </div>
  );
}

export default PpcLandingTemplate;
