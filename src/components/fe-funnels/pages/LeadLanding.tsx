'use client';

/**
 * WO-1880 — /fe/lead and /fe/es/lead. Ported from FET src/pages/Index.tsx.
 * ZIP-first hero (HeroSection) → quote quiz. Call mode adds the header phone
 * and a secondary call button; lead mode shows no phone number.
 */

import { useEffect } from 'react';
import Link from 'next/link';
import { CheckCircle2, HeartPulse, Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LanguageSwitcher from '@/components/fe-funnels/LanguageSwitcher';
import { Button } from '@/components/fe-funnels/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/fe-funnels/ui/accordion';
import HeroSection from './HeroSection';

export default function LeadLanding() {
  const { t, isLead, href, track } = useFe();

  useEffect(() => {
    track('page_view', { page_label: 'lead_landing' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trustPoints = [
    t('No medical exam for many plansº', 'Sin examen médico en muchos planesº'),
    t('Coverage amounts up to $50,000* for those who qualify', 'Montos de cobertura de hasta $50,000* para quienes califiquen'),
    t('Plans may start around $15/mo* for those who qualify', 'Planes desde alrededor de $15/mes* para quienes califiquen'),
    t('Options for many health histories', 'Opciones para muchos historiales de salud'),
  ];

  const faqs = [
    {
      value: 'what',
      q: t('What is final expense insurance?', '¿Qué es el seguro de gastos finales?'),
      a: t(
        'Final expense insurance is a type of whole life insurance designed to help cover end-of-life costs such as funeral expenses, medical bills, and other outstanding debts. Policies typically range from $5,000 to $50,000 in coverage.',
        'El seguro de gastos finales es un tipo de seguro de vida entera diseñado para ayudar a cubrir los costos al final de la vida, como gastos funerarios, facturas médicas y otras deudas pendientes. Las pólizas normalmente van de $5,000 a $50,000 de cobertura.',
      ),
    },
    {
      value: 'exam',
      q: t('Do I need a medical exam?', '¿Necesito un examen médico?'),
      a: t(
        "Many final expense plans don't require a medical exam — instead, you answer a few health questions, and your answers affect eligibility, benefit amount, and price.º Some plans are designed for people with more serious health conditions and usually include a graded or limited benefit period.",
        'Muchos planes de gastos finales no requieren examen médico — en su lugar, usted responde algunas preguntas de salud, y sus respuestas afectan la elegibilidad, el monto del beneficio y el precio.º Algunos planes están diseñados para personas con condiciones de salud más serias y normalmente incluyen un periodo de beneficio graduado o limitado.',
      ),
    },
    {
      value: 'cost',
      q: t('How much does final expense insurance cost?', '¿Cuánto cuesta el seguro de gastos finales?'),
      a: t(
        'Plans may start around $15 per month* for those who qualify. Rates vary based on your age, gender, health, location, and the coverage amount you select. A free quote can show the options available to you.',
        'Los planes pueden comenzar alrededor de $15 por mes* para quienes califiquen. Las tarifas varían según su edad, género, salud, ubicación y el monto de cobertura que elija. Una cotización gratuita puede mostrarle las opciones disponibles para usted.',
      ),
    },
    {
      value: 'age',
      q: t('What ages are eligible for coverage?', '¿Qué edades pueden obtener cobertura?'),
      a: t(
        'Final expense policies are generally available to people roughly 50 to 85, though age limits vary by policy, carrier, and state.',
        'Las pólizas de gastos finales generalmente están disponibles para personas de aproximadamente 50 a 85 años, aunque los límites de edad varían según la póliza, la compañía y el estado.',
      ),
    },
    {
      value: 'use',
      q: t('Can the benefit be used for anything?', '¿Se puede usar el beneficio para cualquier cosa?'),
      a: t(
        'Generally, yes. Benefits are paid to your named beneficiary(ies) and can be used for funeral costs, outstanding bills, mortgage payments, or anything else your family needs.',
        'Generalmente, sí. Los beneficios se pagan a su(s) beneficiario(s) designado(s) y pueden usarse para gastos funerarios, facturas pendientes, pagos de hipoteca o cualquier otra cosa que su familia necesite.',
      ),
    },
    {
      value: 'locked',
      q: t('Are my premiums locked in?', '¿Mis primas quedan fijas?'),
      a: t(
        "With most whole life final expense policies, your premium is set when the policy is issued and doesn't increase as long as you keep paying your premiums on time and in full. A licensed agent can confirm the terms of any specific policy.",
        'En la mayoría de las pólizas de vida entera de gastos finales, su prima se fija cuando se emite la póliza y no aumenta mientras siga pagando sus primas a tiempo y en su totalidad. Un agente licenciado puede confirmar los términos de cualquier póliza específica.',
      ),
    },
  ];

  const scrollToZip = () => {
    track('cta_click', { cta_type: 'scroll_to_zip', placement: 'bottom' });
    document.getElementById('final-expense-hero')?.scrollIntoView({ behavior: 'smooth' });
    window.setTimeout(() => document.getElementById('hero-zip')?.focus(), 500);
  };

  return (
    <div className="min-h-screen bg-fe-background">
      {/* Header */}
      <header className="border-b border-fe-border bg-fe-card px-4 py-3">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <Link href={href('lead')} prefetch={false} className="flex items-center gap-2" aria-label="SeniorSimple">
              <BrandMark />
            </Link>
            <nav className="hidden sm:flex items-center gap-4">
              <Link
                href="/about"
                prefetch={false}
                className="text-sm font-medium text-fe-muted-foreground hover:text-fe-foreground transition-colors"
              >
                {t('About Us', 'Quiénes Somos')}
              </Link>
              <Link
                href={href('calculator')}
                prefetch={false}
                className="text-sm font-medium text-fe-muted-foreground hover:text-fe-foreground transition-colors"
              >
                {t('Calculator', 'Calculadora')}
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            {!isLead && (
              <CallLink
                placement="header"
                className="hidden sm:inline-flex items-center gap-2 border-2 border-fe-cta text-fe-cta font-semibold rounded-full px-5 py-2 hover:bg-fe-cta hover:text-fe-cta-foreground transition-colors"
              >
                {(display) => (
                  <>
                    <Phone className="h-4 w-4" />
                    <span>{display}</span>
                  </>
                )}
              </CallLink>
            )}
          </div>
        </div>
      </header>

      <HeroSection />

      {/* Trust points grid */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto text-center space-y-10">
          <h2 className="text-2xl md:text-3xl font-bold text-fe-foreground">
            {t(
              <>
                Why Use <span className="text-fe-secondary">SeniorSimple</span>?
              </>,
              <>
                ¿Por Qué Usar <span className="text-fe-secondary">SeniorSimple</span>?
              </>,
            )}
          </h2>
          <div className="grid sm:grid-cols-2 gap-6">
            {trustPoints.map((point) => (
              <div
                key={point}
                className="flex items-center gap-4 bg-fe-card rounded-2xl p-6 shadow-sm border border-fe-border text-left"
              >
                <CheckCircle2 className="h-8 w-8 text-fe-icon-positive shrink-0" />
                <span className="text-lg font-medium text-fe-foreground">{point}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-fe-muted py-16 px-4">
        <div className="max-w-3xl mx-auto space-y-8">
          <h2 className="text-2xl md:text-3xl font-bold text-fe-foreground text-center">
            {t('Frequently Asked Questions', 'Preguntas Frecuentes')}
          </h2>
          <Accordion type="single" collapsible className="space-y-3">
            {faqs.map((f) => (
              <AccordionItem key={f.value} value={f.value} className="bg-fe-card border border-fe-border rounded-2xl px-6">
                <AccordionTrigger className="text-base font-semibold text-fe-foreground">{f.q}</AccordionTrigger>
                <AccordionContent className="text-fe-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-fe-primary py-16 px-4">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <HeartPulse className="h-12 w-12 text-fe-icon-attention mx-auto" />
          <h2 className="text-2xl md:text-3xl font-bold text-fe-primary-foreground">
            {t('Help Protect Your Loved Ones', 'Ayude a Proteger a Sus Seres Queridos')}
          </h2>
          <p className="text-fe-primary-foreground/80 text-lg">
            {t(
              'See your free, no-obligation options in about 2 minutes.',
              'Vea sus opciones gratuitas y sin compromiso en unos 2 minutos.',
            )}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button variant="cta" className="h-16 text-xl font-bold rounded-xl px-10" onClick={scrollToZip}>
              {t('Get My Free Quote', 'Obtener Mi Cotización Gratis')}
            </Button>
            {!isLead && (
              <CallLink
                placement="bottom"
                className="inline-flex items-center justify-center gap-2 h-16 text-xl font-bold rounded-xl px-10 border-2 border-fe-primary-foreground text-fe-primary-foreground hover:bg-fe-primary-foreground hover:text-fe-primary transition-colors"
              >
                {(display) => (
                  <>
                    <Phone className="h-6 w-6" />
                    <span>
                      {t('Call', 'Llamar al')} {display}
                    </span>
                  </>
                )}
              </CallLink>
            )}
          </div>
        </div>
      </section>

      <FeFooter />
    </div>
  );
}
