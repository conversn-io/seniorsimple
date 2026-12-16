'use client';

/**
 * WO-1880 — /fe/coverage and /fe/es/coverage. Ported from FET's EmbedForm.
 *
 * Lead capture in BOTH modes: the form is the shared <LeadCapture> (consent
 * text, TrustedForm and submit live there). Call mode also shows a call CTA
 * next to the form.
 */

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LeadCapture from '@/components/fe-funnels/LeadCapture';

const CARRIERS = [
  { name: 'Corebridge Financial', logo: '/fe/carrier-corebridge.png' },
  { name: 'Mutual of Omaha', logo: '/fe/carrier-mutual-omaha.png' },
  { name: 'Protective', logo: '/fe/carrier-protective.png' },
  { name: 'Prudential', logo: '/fe/carrier-prudential.png' },
  { name: 'Pacific Life', logo: '/fe/carrier-pacific-life.png' },
  { name: 'Legal & General', logo: '/fe/carrier-legal-general.png' },
  { name: 'Symetra', logo: '/fe/carrier-symetra.png' },
  { name: 'William Penn', logo: '/fe/carrier-william-penn.png' },
];

export default function EmbedForm() {
  const { t, isLead, track, href } = useFe();

  useEffect(() => {
    track('page_view', { page_label: 'coverage' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-fe-background text-fe-foreground">
      {/* Neutral top bar */}
      <div className="bg-fe-alert-bar text-fe-alert-bar-foreground py-1.5 px-4 text-center text-xs md:text-sm font-medium tracking-wide">
        {t('Final expense coverage options for adults 50–80', 'Opciones de seguro de gastos finales para adultos de 50 a 80 años')}
      </div>

      {/* Header */}
      <header className="border-b border-fe-border bg-fe-card px-4 py-2 md:py-3">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-3">
          <Link href={href('')} prefetch={false} className="flex items-center" aria-label="SeniorSimple">
            <BrandMark />
          </Link>
          {!isLead && (
            <CallLink
              placement="coverage_header"
              className="inline-flex items-center gap-1.5 text-sm md:text-base font-bold text-fe-primary hover:underline"
            >
              {(display) => (
                <>
                  <Phone className="h-4 w-4" />
                  {display}
                </>
              )}
            </CallLink>
          )}
        </div>
      </header>

      {/* Hero with form */}
      <section id="hero-form" className="relative bg-fe-muted overflow-hidden">
        <Image
          src="/fe/hero-couple.webp"
          alt=""
          aria-hidden
          width={1920}
          height={1071}
          sizes="100vw"
          priority
          className="absolute inset-0 h-full w-full object-cover object-[75%_top] md:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-fe-background/80 via-fe-background/65 to-fe-background/40 md:from-fe-background/75 md:via-fe-background/55 md:to-transparent" />

        <div className="relative max-w-[800px] mx-auto px-4 py-3 md:py-24 text-center space-y-1.5 md:space-y-6">
          <div className="space-y-1 md:space-y-3">
            <span className="inline-block text-xs md:text-sm font-semibold tracking-wider uppercase text-fe-secondary">
              {t('Coverage Options for Ages 50–80', 'Opciones de Cobertura para Edades de 50 a 80')}
            </span>

            <h1 className="text-xl md:text-[2.75rem] font-extrabold leading-[1.15] text-fe-foreground">
              {t('Help Make Sure Your Family Isn’t Left With ', 'Ayude a Que Su Familia No Quede con ')}
              <span className="text-fe-secondary">{t('Funeral Costs', 'los Gastos Funerarios')}</span>
            </h1>
          </div>

          <p className="text-sm md:text-lg text-fe-muted-foreground leading-snug">
            <span className="font-bold text-fe-foreground">{t('Plans from about $15/mo*', 'Planes desde unos $15/mes*')}</span>
            {t(' for those who qualify', ' para quienes califiquen')}
            {' · '}
            <strong>{t('No medical exam for many plansº', 'Muchos planes sin examen médicoº')}</strong>
            {' · '}
            <span>{t('Free quote in minutes', 'Cotización gratis en minutos')}</span>
          </p>

          {/* Form card */}
          <div className="bg-fe-card/95 backdrop-blur border border-fe-border rounded-2xl pt-3 pb-4 px-4 md:p-8 shadow-lg max-w-md mx-auto text-left">
            <LeadCapture
              answers={{}}
              extra={{ form: 'coverage' }}
              title={t('Get Your Free Quote', 'Obtenga Su Cotización Gratis')}
              subtitle={t(
                'A licensed agent will review your options with you. No obligation.',
                'Un agente licenciado revisará sus opciones con usted. Sin compromiso.',
              )}
            />

            {!isLead && (
              <div className="mt-4 pt-4 border-t border-fe-border text-center space-y-2">
                <p className="text-sm text-fe-muted-foreground">
                  {t('Prefer to talk to a licensed agent now?', '¿Prefiere hablar ahora con un agente licenciado?')}
                </p>
                <CallLink
                  placement="coverage_form"
                  className="flex items-center justify-center gap-2 w-full h-14 rounded-xl text-base md:text-lg font-bold border-2 border-fe-cta text-fe-cta hover:bg-fe-cta/10 transition-colors"
                >
                  {(display) => (
                    <>
                      <Phone className="h-5 w-5" />
                      {t('Call Now', 'Llame Ahora')} — {display}
                    </>
                  )}
                </CallLink>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Carrier strip */}
      <section className="py-10 px-4 border-b border-fe-border space-y-8">
        <div className="max-w-[1000px] mx-auto text-center space-y-4">
          <p className="text-sm font-semibold uppercase tracking-wider text-fe-muted-foreground">
            {t('Licensed agents may compare plans from carriers such as', 'Los agentes licenciados pueden comparar planes de compañías como')}
          </p>
          <div className="flex justify-center items-center gap-x-6 md:gap-x-10 overflow-x-auto">
            {CARRIERS.map((c) => (
              <img
                key={c.name}
                src={c.logo}
                alt={c.name}
                width={160}
                height={64}
                loading="lazy"
                className="h-12 md:h-16 w-auto object-contain flex-shrink-0"
              />
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-fe-primary py-14 px-4">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold text-fe-primary-foreground">
            {t('Give Your Family Peace of Mind', 'Dele Tranquilidad a Su Familia')}
          </h2>
          <p className="text-fe-primary-foreground/80 text-lg">
            {t('See what options may be available for you — no obligation.', 'Vea qué opciones pueden estar disponibles para usted — sin compromiso.')}
          </p>
          <a
            href="#hero-form"
            className="inline-flex flex-col items-center justify-center w-full max-w-md mx-auto h-[80px] rounded-2xl shadow-lg bg-fe-cta text-fe-cta-foreground hover:bg-fe-cta/90 transition-colors"
          >
            <span className="text-xl font-bold">{t('Get My Free Quote', 'Obtener Mi Cotización Gratis')}</span>
            <span className="text-sm font-semibold text-fe-cta-foreground/80 tracking-wide">
              {t('Fill out the form above', 'Complete el formulario de arriba')}
            </span>
          </a>
          {!isLead && (
            <p className="text-fe-primary-foreground/90 text-sm">
              {t('Or call a licensed agent: ', 'O llame a un agente licenciado: ')}
              <CallLink placement="coverage_bottom" className="underline font-bold" />
            </p>
          )}
        </div>
      </section>

      <FeFooter />
    </div>
  );
}
