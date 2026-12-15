'use client';

/**
 * WO-1880 — /fe/burial and /fe/es/burial. Ported from FET src/pages/BurialLanding.tsx.
 * The primary CTA opens the burial chat funnel in both modes (the chat itself
 * ends in a call CTA or LeadCapture depending on mode).
 */

import { useCallback, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LanguageSwitcher from '@/components/fe-funnels/LanguageSwitcher';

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

export default function BurialLanding() {
  const { t, href, track } = useFe();

  useEffect(() => {
    track('page_view', { page_label: 'burial_landing' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChatClick = useCallback(
    (placement: string) => track('cta_click', { cta_type: 'chat', placement }),
    [track],
  );

  const copy = {
    topBar: t('Burial insurance options for adults 50–80', 'Opciones de seguro de entierro para adultos de 50 a 80 años'),
    aboutUs: t('About Us', 'Quiénes Somos'),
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
    chatCta: t('Chat With Sarah, Your SeniorSimple Assistant', 'Chatee con Sarah, Su Asistente de SeniorSimple'),
    chatSub: t(
      'A few quick questions to see your options',
      'Unas preguntas rápidas para ver sus opciones',
    ),
    compareTitle: t(
      'Licensed agents work with carriers like these',
      'Los agentes licenciados trabajan con compañías como estas',
    ),
    carrierNote: t('Carrier availability varies by state.', 'La disponibilidad de compañías varía según el estado.'),
    bottomCtaTitle: t(
      'Give Your Family One Less Thing to Worry About',
      'Dé a Su Familia Una Preocupación Menos',
    ),
    bottomCtaSub: t(
      'See if you may qualify in about a minute — no obligation.',
      'Vea si podría calificar en alrededor de un minuto — sin compromiso.',
    ),
  };

  const chatCta = (placement: string) => (
    <Link href={href('burial-chat')} prefetch={false} onClick={() => handleChatClick(placement)} className={BIG_CTA}>
      <span className="inline-flex items-center gap-2 text-xl font-bold">
        <MessageCircle className="h-5 w-5" />
        {copy.chatCta}
      </span>
      <span className="text-sm font-semibold text-fe-cta-foreground/80 tracking-wide">{copy.chatSub}</span>
    </Link>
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
          <Link href={href('burial')} prefetch={false} className="flex items-center gap-2" aria-label="SeniorSimple">
            <BrandMark />
          </Link>
          <nav className="flex items-center gap-4">
            <Link
              href="/about"
              prefetch={false}
              className="hidden sm:inline text-sm font-medium text-fe-muted-foreground hover:text-fe-foreground transition-colors"
            >
              {copy.aboutUs}
            </Link>
            <LanguageSwitcher />
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section id="hero-burial-cta" className="relative bg-fe-muted overflow-hidden">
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
          {chatCta('hero')}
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

      {/* Bottom CTA */}
      <section className="bg-fe-primary py-14 px-4">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold text-fe-primary-foreground">{copy.bottomCtaTitle}</h2>
          <p className="text-fe-primary-foreground/80 text-lg">{copy.bottomCtaSub}</p>
          {chatCta('bottom')}
        </div>
      </section>

      <FeFooter />
    </div>
  );
}
