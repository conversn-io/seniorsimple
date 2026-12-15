'use client';

/**
 * WO-1880 — /fe and /fe/es. Ported from FET src/pages/CallLanding.tsx.
 * Call mode: tap-to-call hero + sticky call bar. Lead mode: every primary
 * CTA goes into the quote quiz and no phone number is shown.
 */

import { useCallback, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import ChatBubble from '@/components/fe-funnels/ChatBubble';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LanguageSwitcher from '@/components/fe-funnels/LanguageSwitcher';
import StickyCta from '@/components/fe-funnels/StickyCta';

const CARRIERS = [
  { name: 'Corebridge Financial', logo: '/fe/carrier-corebridge.png', w: 267 },
  { name: 'Mutual of Omaha', logo: '/fe/carrier-mutual-omaha.png', w: 257 },
  { name: 'Protective', logo: '/fe/carrier-protective.png', w: 248 },
  { name: 'Prudential', logo: '/fe/carrier-prudential.png', w: 247 },
  { name: 'Pacific Life', logo: '/fe/carrier-pacific-life.png', w: 213 },
  { name: 'Legal & General', logo: '/fe/carrier-legal-general.png', w: 143 },
  { name: 'Symetra', logo: '/fe/carrier-symetra.png', w: 213 },
  { name: 'William Penn', logo: '/fe/carrier-william-penn.png', w: 226 },
];

const BIG_CTA =
  'inline-flex flex-col items-center justify-center w-full max-w-md mx-auto h-[80px] rounded-2xl shadow-lg bg-fe-cta text-fe-cta-foreground hover:bg-fe-cta/90 transition-colors';

export default function CallLanding() {
  const { t, isLead, href, track } = useFe();

  useEffect(() => {
    track('page_view', { page_label: 'call_landing' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQuizClick = useCallback(
    (placement: string) => track('cta_click', { cta_type: 'quiz', placement }),
    [track],
  );

  const copy = {
    topBar: t('Final expense options for adults 50–80', 'Opciones de gastos finales para adultos de 50 a 80 años'),
    aboutUs: t('About Us', 'Quiénes Somos'),
    calculator: t('Calculator', 'Calculadora'),
    eyebrow: t(
      'Coverage options for ages 50–80 — no medical exam for many plansº',
      'Opciones de cobertura para edades 50–80 — sin examen médico en muchos planesº',
    ),
    headline: t(
      <>
        Give Your Family Peace of Mind About <span className="text-fe-secondary">Funeral Costs</span>
      </>,
      <>
        Dé a Su Familia Tranquilidad Ante los <span className="text-fe-secondary">Gastos Funerarios</span>
      </>,
    ),
    subhead: t(
      <>
        <span>See your options in minutes. </span>
        <strong>No medical exam for many plans — just a few health questions.º</strong>
        <br />
        <span>Plans may start around </span>
        <span className="font-bold text-fe-foreground">$15/month*</span>
        <span> for those who qualify.</span>
      </>,
      <>
        <span>Vea sus opciones en minutos. </span>
        <strong>Sin examen médico en muchos planes — solo unas preguntas de salud.º</strong>
        <br />
        <span>Los planes pueden comenzar alrededor de </span>
        <span className="font-bold text-fe-foreground">$15/mes*</span>
        <span> para quienes califiquen.</span>
      </>,
    ),
    callCta: t('Call Now to Check Your Options', 'Llame Ahora para Ver Sus Opciones'),
    callSub: t('Free, no-obligation call', 'Llamada gratuita y sin compromiso'),
    leadCta: t('Check My Options', 'Ver Mis Opciones'),
    leadSub: t('Takes about a minute — no obligation', 'Toma alrededor de un minuto — sin compromiso'),
    checkOnline: t('Check My Options Online', 'Ver Mis Opciones En Línea'),
    compareTitle: t(
      'Licensed agents work with carriers like these',
      'Los agentes licenciados trabajan con compañías como estas',
    ),
    carrierNote: t('Carrier availability varies by state.', 'La disponibilidad de compañías varía según el estado.'),
    whatTitle: t('What Is Funeral Insurance?', '¿Qué es el Seguro Funerario?'),
    whatBody: t(
      "Funeral insurance, also called burial or final expense insurance, is typically a small whole life policy (often $5,000 to $25,000) that is paid when the insured passes away to a designated beneficiary, such as the executor of an estate or the family member making funeral arrangements. In some cases it can also be assigned to a funeral home where you've made prior arrangements.",
      'El seguro funerario, también llamado seguro de entierro o de gastos finales, normalmente es una póliza de vida entera pequeña (a menudo de $5,000 a $25,000) que se paga al fallecer el asegurado a un beneficiario designado, como el albacea del patrimonio o el familiar que organiza el funeral. En algunos casos también puede asignarse a una funeraria donde haya hecho arreglos previos.',
    ),
    coversTitle: t('What It Can Cover', 'Qué Puede Cubrir'),
    coversBody: t(
      'The benefit can help pay for the funeral ceremony, cremation if you prefer, and burial — including a headstone, a cemetery plot, or an urn. Because it is paid to your beneficiary, your family decides how to use it.',
      'El beneficio puede ayudar a pagar la ceremonia funeraria, la cremación si la prefiere, y el entierro — incluyendo la lápida, el lote del cementerio o una urna. Como se paga a su beneficiario, su familia decide cómo usarlo.',
    ),
    costsTitle: t('What It May Cost', 'Cuánto Podría Costar'),
    costsBody: t(
      'Many burial insurance policies cost around $50 per month* for a $10,000 benefit, for those who qualify. Your actual premium may be higher or lower depending on your age, gender, health, state, and the coverage amount you choose.',
      'Muchas pólizas de seguro de entierro cuestan alrededor de $50 por mes* por un beneficio de $10,000, para quienes califiquen. Su prima real puede ser mayor o menor según su edad, género, salud, estado y el monto de cobertura que elija.',
    ),
    bottomCtaTitle: t(
      'Give Your Family One Less Thing to Worry About',
      'Dé a Su Familia Una Preocupación Menos',
    ),
    bottomCtaSub: t(
      'See if you may qualify in about a minute — no obligation.',
      'Vea si podría calificar en alrededor de un minuto — sin compromiso.',
    ),
  };

  const primaryCta = (placement: string) =>
    isLead ? (
      <Link
        href={href('quote')}
        prefetch={false}
        onClick={() => handleQuizClick(placement)}
        className={BIG_CTA}
      >
        <span className="inline-flex items-center gap-2 text-xl font-bold">
          {copy.leadCta} <ArrowRight className="h-5 w-5" />
        </span>
        <span className="text-sm font-semibold text-fe-cta-foreground/80 tracking-wide">{copy.leadSub}</span>
      </Link>
    ) : (
      <CallLink placement={placement} className={BIG_CTA}>
        {(display) => (
          <>
            <span className="inline-flex items-center gap-2 text-xl font-bold">
              <Phone className="h-5 w-5" />
              {copy.callCta}
            </span>
            <span className="text-sm font-semibold text-fe-cta-foreground/80 tracking-wide">
              {display} — {copy.callSub}
            </span>
          </>
        )}
      </CallLink>
    );

  return (
    <div className="min-h-screen bg-fe-background">
      {/* Neutral top bar */}
      <div className="bg-[var(--fe-alert-bar)] text-[var(--fe-alert-bar-foreground)] py-2 px-4 text-center text-sm font-medium tracking-wide">
        {copy.topBar}
      </div>

      {/* Header */}
      <header className="border-b border-fe-border bg-fe-card px-4 py-3">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between">
          <Link href={href('')} prefetch={false} className="flex items-center gap-2" aria-label="SeniorSimple">
            <BrandMark />
          </Link>
          <nav className="hidden sm:flex items-center gap-4">
            <Link
              href="/about"
              prefetch={false}
              className="text-sm font-medium text-fe-muted-foreground hover:text-fe-foreground transition-colors"
            >
              {copy.aboutUs}
            </Link>
            <Link
              href={href('calculator')}
              prefetch={false}
              className="text-sm font-medium text-fe-muted-foreground hover:text-fe-foreground transition-colors"
            >
              {copy.calculator}
            </Link>
            <LanguageSwitcher />
            {!isLead && (
              <CallLink
                placement="header"
                className="inline-flex items-center gap-2 border-2 border-fe-cta text-fe-cta font-semibold rounded-full px-4 py-1.5 hover:bg-fe-cta hover:text-fe-cta-foreground transition-colors text-sm"
              >
                {(display) => (
                  <>
                    <Phone className="h-4 w-4" />
                    <span>{display}</span>
                  </>
                )}
              </CallLink>
            )}
          </nav>
          <div className="sm:hidden">
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="hero-call-cta" className="relative bg-fe-muted overflow-hidden">
        <Image
          src="/fe/hero-couple.webp"
          alt=""
          width={1920}
          height={1071}
          sizes="100vw"
          priority
          className="absolute inset-0 h-full w-full object-cover object-[75%_top] md:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-fe-background/80 via-fe-background/65 to-fe-background/40 md:from-fe-background/75 md:via-fe-background/55 md:to-transparent" />
        <div className="relative max-w-[800px] mx-auto px-4 py-12 md:py-24 text-center space-y-6">
          <span className="inline-block text-sm font-semibold tracking-wider uppercase text-fe-secondary">
            {copy.eyebrow}
          </span>

          <h1 className="text-[1.75rem] md:text-[2.75rem] font-extrabold leading-[1.15] text-fe-foreground">
            {copy.headline}
          </h1>

          <p className="text-lg text-fe-muted-foreground leading-relaxed">{copy.subhead}</p>

          {primaryCta("hero")}

          {!isLead && (
            <div className="text-center">
              <Link
                href={href('quote')}
                prefetch={false}
                onClick={() => handleQuizClick('hero_secondary')}
                className="text-lg font-semibold text-blue-600 hover:text-blue-700 underline underline-offset-2 transition-colors"
              >
                {copy.checkOnline}
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Carrier strip */}
      <section className="py-10 px-4 border-b border-fe-border">
        <div className="max-w-[1000px] mx-auto text-center space-y-4">
          <p className="text-sm font-semibold uppercase tracking-wider text-fe-muted-foreground">{copy.compareTitle}</p>
          <div className="flex justify-center items-center gap-x-6 md:gap-x-10 overflow-x-auto">
            {CARRIERS.map((c) => (
              <img
                key={c.name}
                src={c.logo}
                alt={c.name}
                width={c.w}
                height={104}
                loading="lazy"
                className="h-12 md:h-16 w-auto object-contain flex-shrink-0"
              />
            ))}
          </div>
          <p className="text-xs text-fe-muted-foreground">{copy.carrierNote}</p>
        </div>
      </section>

      {/* What Is Funeral Insurance */}
      <section className="py-14 px-4 border-b border-fe-border bg-fe-muted/40">
        <div className="max-w-[800px] mx-auto space-y-10">
          <div className="text-center space-y-4">
            <h2 className="text-2xl md:text-3xl font-bold text-fe-foreground">{copy.whatTitle}</h2>
            <p className="text-lg text-fe-muted-foreground leading-relaxed">{copy.whatBody}</p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-fe-card border border-fe-border rounded-2xl p-6 space-y-3">
              <h3 className="text-xl font-bold text-fe-foreground">{copy.coversTitle}</h3>
              <p className="text-fe-muted-foreground leading-relaxed">{copy.coversBody}</p>
            </div>
            <div className="bg-fe-card border border-fe-border rounded-2xl p-6 space-y-3">
              <h3 className="text-xl font-bold text-fe-foreground">{copy.costsTitle}</h3>
              <p className="text-fe-muted-foreground leading-relaxed">{copy.costsBody}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-fe-primary py-14 px-4">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold text-fe-primary-foreground">{copy.bottomCtaTitle}</h2>
          <p className="text-fe-primary-foreground/80 text-lg">{copy.bottomCtaSub}</p>
          {primaryCta("bottom")}
          {!isLead && (
            <div className="text-center">
              <Link
                href={href('quote')}
                prefetch={false}
                onClick={() => handleQuizClick('bottom_secondary')}
                className="text-lg font-semibold text-blue-300 hover:text-blue-200 underline underline-offset-2 transition-colors"
              >
                {copy.checkOnline}
              </Link>
            </div>
          )}
        </div>
      </section>

      <FeFooter />

      <StickyCta triggerId="hero-call-cta" placement="sticky" />
      <ChatBubble />
    </div>
  );
}
