'use client';

/**
 * WO-1880 — /fe/calculator and /fe/es/calculator. Ported from FET src/pages/Calculator.tsx.
 * Call mode: quote button + tap-to-call after the result. Lead mode: the
 * contact form renders inline under the result, carrying the calculator inputs.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Calculator as CalcIcon, Check, MapPin, Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import ChatBubble from '@/components/fe-funnels/ChatBubble';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LanguageSwitcher from '@/components/fe-funnels/LanguageSwitcher';
import LeadCapture from '@/components/fe-funnels/LeadCapture';
import { buttonVariants } from '@/components/fe-funnels/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/fe-funnels/ui/accordion';

/** State multipliers vs national NFDA baseline (1.0). Rough COL-based estimates. */
const STATE_MULTIPLIERS: Record<string, number> = {
  AL: 0.9, AK: 1.25, AZ: 0.98, AR: 0.88, CA: 1.3, CO: 1.05, CT: 1.2, DE: 1.05,
  FL: 1.0, GA: 0.95, HI: 1.4, ID: 0.92, IL: 1.05, IN: 0.92, IA: 0.9, KS: 0.9,
  KY: 0.9, LA: 0.92, ME: 1.05, MD: 1.15, MA: 1.25, MI: 0.98, MN: 1.0, MS: 0.85,
  MO: 0.92, MT: 0.95, NE: 0.92, NV: 1.05, NH: 1.1, NJ: 1.2, NM: 0.95, NY: 1.3,
  NC: 0.95, ND: 0.95, OH: 0.95, OK: 0.88, OR: 1.08, PA: 1.05, RI: 1.15, SC: 0.93,
  SD: 0.92, TN: 0.92, TX: 1.0, UT: 0.98, VT: 1.08, VA: 1.05, WA: 1.12, WV: 0.88,
  WI: 0.95, WY: 0.95, DC: 1.3,
};

const STATES: { code: string; name: string }[] = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'],
  ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'],
  ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'],
  ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'],
  ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
  ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'],
  ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'],
  ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'],
  ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'],
  ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
].map(([code, name]) => ({ code, name }));

interface CostItem {
  key: string;
  en: string;
  es: string;
  base: number;
}

const BURIAL_ITEMS: CostItem[] = [
  { key: 'casket', en: 'Casket', es: 'Ataúd', base: 2700 },
  { key: 'plot', en: 'Burial Plot', es: 'Lote de entierro', base: 1620 },
  { key: 'ceremony', en: 'Funeral Ceremony', es: 'Ceremonia funeraria', base: 594 },
  { key: 'viewing', en: 'Open Casket Viewing', es: 'Velorio con ataúd abierto', base: 1852 },
  { key: 'vault', en: 'Vault', es: 'Bóveda', base: 1296 },
];

const CREMATION_ITEMS: CostItem[] = [
  { key: 'cremation', en: 'Cremation Fee', es: 'Tarifa de cremación', base: 1100 },
  { key: 'urn', en: 'Urn', es: 'Urna', base: 295 },
  { key: 'memorial', en: 'Memorial Service', es: 'Servicio conmemorativo', base: 594 },
  { key: 'certificate', en: 'Death Certificate & Permits', es: 'Acta de defunción y permisos', base: 185 },
];

function fmt(n: number) {
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

export default function Calculator() {
  const { t, isLead, href, track } = useFe();
  const [stateCode, setStateCode] = useState('TX');
  const [preference, setPreference] = useState<'burial' | 'cremation'>('burial');

  useEffect(() => {
    track('page_view', { page_label: 'calculator' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const multiplier = STATE_MULTIPLIERS[stateCode] ?? 1.0;
  const rows = useMemo(() => {
    const items = preference === 'burial' ? BURIAL_ITEMS : CREMATION_ITEMS;
    return items.map((i) => ({ key: i.key, label: t(i.en, i.es), amount: Math.round(i.base * multiplier) }));
  }, [preference, multiplier, t]);
  const total = rows.reduce((sum, r) => sum + r.amount, 0);

  const stateName = STATES.find((s) => s.code === stateCode)?.name ?? 'Texas';

  const changeState = (code: string) => {
    setStateCode(code);
    track('question_answer', { step_name: 'calculator_state', answer: code });
  };
  const changePreference = (p: 'burial' | 'cremation') => {
    setPreference(p);
    track('question_answer', { step_name: 'calculator_preference', answer: p });
  };

  const answers = {
    source: 'calculator',
    calculator_state: stateCode,
    burial_preference: preference,
    estimated_final_expenses: total,
  };

  return (
    <div className="min-h-screen bg-fe-background">
      {/* Header */}
      <header className="border-b border-fe-border bg-fe-card px-4 py-3">
        <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-3">
          <Link href={href('')} prefetch={false} className="flex items-center gap-2" aria-label="SeniorSimple">
            <BrandMark />
          </Link>
          <nav className="flex items-center gap-4">
            <Link
              href="/about"
              prefetch={false}
              className="hidden sm:inline text-sm font-medium text-fe-muted-foreground hover:text-fe-foreground transition-colors"
            >
              {t('About Us', 'Quiénes Somos')}
            </Link>
            <Link
              href={href('calculator')}
              prefetch={false}
              className="hidden sm:inline text-sm font-medium text-fe-foreground transition-colors"
            >
              {t('Calculator', 'Calculadora')}
            </Link>
            <LanguageSwitcher />
          </nav>
        </div>
      </header>

      <main className="bg-fe-muted">
        <div className="max-w-3xl mx-auto px-4 py-12 md:py-16 space-y-8">
          {/* Hero */}
          <div className="text-center space-y-4">
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-fe-secondary/10 mx-auto">
              <CalcIcon className="h-8 w-8 text-fe-secondary" />
            </div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-fe-foreground">
              {t('Final Expenses Calculator', 'Calculadora de Gastos Finales')}
            </h1>
            <p className="text-fe-muted-foreground text-lg max-w-xl mx-auto">
              {t(
                "Estimate what final expenses might cost in your state, and get a sense of a coverage amount that could give your family peace of mind.",
                'Calcule cuánto podrían costar los gastos finales en su estado y tenga una idea del monto de cobertura que podría darle tranquilidad a su familia.',
              )}
            </p>
          </div>

          {/* Inputs card */}
          <div className="bg-fe-card border border-fe-border rounded-2xl p-6 space-y-6 shadow-sm">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-fe-secondary" />
                  <h2 className="font-bold text-fe-foreground">{t('Location Settings', 'Ubicación')}</h2>
                </div>
                <p className="text-sm text-fe-muted-foreground">
                  {t('Funeral costs vary significantly by state.', 'Los costos funerarios varían mucho según el estado.')}
                </p>
              </div>
              <select
                value={stateCode}
                onChange={(e) => changeState(e.target.value)}
                aria-label={t('State', 'Estado')}
                className="h-11 min-w-[180px] rounded-lg border-2 border-fe-border bg-fe-background px-3 text-sm font-medium focus:outline-none focus:border-fe-secondary"
              >
                {STATES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <hr className="border-fe-border" />

            <div className="space-y-3">
              <h2 className="font-bold text-fe-foreground">{t('Burial Preference', 'Preferencia de Entierro')}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <PrefCard
                  active={preference === 'burial'}
                  onClick={() => changePreference('burial')}
                  title={t('Traditional Burial', 'Entierro Tradicional')}
                  desc={t(
                    'In this option, the body is placed into the ground, typically in a casket and vault.',
                    'En esta opción, el cuerpo se coloca en la tierra, normalmente en un ataúd y una bóveda.',
                  )}
                  range={t('Est. $3,000 - $8,000+', 'Aprox. $3,000 - $8,000+')}
                />
                <PrefCard
                  active={preference === 'cremation'}
                  onClick={() => changePreference('cremation')}
                  title={t('Cremation', 'Cremación')}
                  desc={t(
                    'Cremation is a simpler process. It reduces the body to ashes and is generally more cost effective.',
                    'La cremación es un proceso más sencillo. Reduce el cuerpo a cenizas y generalmente es más económica.',
                  )}
                  range={t('Est. $1,500 - $3,500+', 'Aprox. $1,500 - $3,500+')}
                />
              </div>
            </div>
          </div>

          {/* Results card */}
          <div className="bg-fe-card border border-fe-border rounded-2xl p-6 space-y-6 shadow-sm">
            <div className="text-center space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-fe-secondary">
                {t('Estimated Final Expenses', 'Gastos Finales Estimados')}
              </p>
              <p className="text-5xl md:text-6xl font-extrabold text-fe-foreground">{fmt(total)}</p>
              <p className="text-sm text-fe-muted-foreground inline-flex items-center justify-center gap-1">
                <MapPin className="h-4 w-4" /> {stateName}
              </p>
            </div>

            <div className="text-sm text-fe-muted-foreground bg-fe-muted rounded-xl p-4 space-y-2">
              <p>
                <strong className="text-fe-foreground">{t('Disclaimer:', 'Aviso:')}</strong>{' '}
                {t(
                  'Estimates are based on national pricing from the National Funeral Directors Association, adjusted by rough state cost-of-living factors.',
                  'Los estimados se basan en precios nacionales de la National Funeral Directors Association, ajustados con factores aproximados del costo de vida por estado.',
                )}
              </p>
              <p>
                {t(
                  'This estimate includes the main expenses of a funeral. It may not cover add-ons such as flowers, obituary, or travel costs, which vary between funeral homes.',
                  'Este estimado incluye los gastos principales de un funeral. Puede no incluir extras como flores, obituario o gastos de viaje, que varían entre funerarias.',
                )}
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-fe-border">
              <table className="w-full text-sm">
                <thead className="bg-fe-muted">
                  <tr>
                    <th className="text-left font-semibold text-fe-foreground px-4 py-2">{t('Service', 'Servicio')}</th>
                    <th className="text-right font-semibold text-fe-foreground px-4 py-2">{t('Amount', 'Monto')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className="border-t border-fe-border">
                      <td className="px-4 py-2 text-fe-foreground">{r.label}</td>
                      <td className="px-4 py-2 text-right text-fe-foreground">{fmt(r.amount)}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-fe-border bg-fe-muted">
                    <td className="px-4 py-3 font-bold text-fe-foreground">{t('Estimated Total', 'Total Estimado')}</td>
                    <td className="px-4 py-3 text-right font-bold text-fe-foreground">{fmt(total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Next step: lead mode = inline contact form; call mode = quote + call CTA */}
          {isLead ? (
            <div id="calculator-lead-capture" className="bg-fe-card border border-fe-border rounded-2xl p-6 shadow-sm">
              <LeadCapture
                answers={{ coverage_purpose: 'end_of_life' }}
                extra={answers}
                coverageNumber={total}
                title={t('See coverage options for your estimate', 'Vea opciones de cobertura para su estimado')}
                subtitle={t(
                  `A licensed agent can walk you through final expense options near ${fmt(total)} for your family. No medical exam for many plans — just a few health questions.º`,
                  `Un agente licenciado puede explicarle opciones de gastos finales cercanas a ${fmt(total)} para su familia. Sin examen médico en muchos planes — solo unas preguntas de salud.º`,
                )}
              />
            </div>
          ) : (
            <div className="bg-fe-primary text-fe-primary-foreground rounded-2xl p-8 text-center space-y-4 shadow-lg">
              <h2 className="text-2xl md:text-3xl font-bold">
                {t("Plan ahead for your family's peace of mind", 'Planifique con anticipación para la tranquilidad de su familia')}
              </h2>
              <p className="text-fe-primary-foreground/80">
                {t(
                  'No medical exam for many plans — just a few health questions.º With most whole life policies, premiums stay level once issued.',
                  'Sin examen médico en muchos planes — solo unas preguntas de salud.º En la mayoría de las pólizas de vida entera, las primas se mantienen fijas una vez emitidas.',
                )}
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <Link
                  href={href('quote')}
                  prefetch={false}
                  onClick={() => track('cta_click', { cta_type: 'quiz', placement: 'calculator_result' })}
                  className={buttonVariants({ variant: 'cta', className: 'h-14 text-base font-bold rounded-xl px-8' })}
                >
                  {t('Get a Free Quote', 'Obtener una Cotización Gratis')}
                </Link>
                <CallLink
                  placement="calculator_result"
                  className="inline-flex items-center justify-center gap-2 h-14 rounded-xl px-8 border-2 border-fe-primary-foreground text-fe-primary-foreground hover:bg-fe-primary-foreground hover:text-fe-primary transition-colors font-bold"
                >
                  {(display) => (
                    <>
                      <Phone className="h-5 w-5" />
                      <span>
                        {t('Call', 'Llamar al')} {display}
                      </span>
                    </>
                  )}
                </CallLink>
              </div>
            </div>
          )}

          {/* FAQ */}
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-fe-foreground text-center">
              {t('Understanding Final Expenses', 'Entendiendo los Gastos Finales')}
            </h2>
            <p className="text-center text-fe-muted-foreground">
              {t(
                'Planning ahead is one of the best ways to look after your loved ones.',
                'Planificar con anticipación es una de las mejores maneras de cuidar a sus seres queridos.',
              )}
            </p>
            <Accordion type="single" collapsible className="space-y-3 pt-2">
              <AccordionItem value="cost" className="bg-fe-card border border-fe-border rounded-2xl px-6">
                <AccordionTrigger className="text-base font-semibold text-fe-foreground">
                  {t('Are funeral costs really this high?', '¿De verdad son tan altos los costos funerarios?')}
                </AccordionTrigger>
                <AccordionContent className="text-fe-muted-foreground">
                  {t(
                    'They can be. According to the National Funeral Directors Association, the national median cost of a funeral with burial and a vault runs into several thousand dollars, and costs have tended to rise over time.',
                    'Pueden serlo. Según la National Funeral Directors Association, el costo medio nacional de un funeral con entierro y bóveda llega a varios miles de dólares, y los costos han tendido a subir con el tiempo.',
                  )}
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="medicare" className="bg-fe-card border border-fe-border rounded-2xl px-6">
                <AccordionTrigger className="text-base font-semibold text-fe-foreground">
                  {t('Does health insurance or Medicare cover this?', '¿El seguro médico o Medicare cubre esto?')}
                </AccordionTrigger>
                <AccordionContent className="text-fe-muted-foreground">
                  {t(
                    'Generally, no. Medicare and most health insurance plans do not cover funeral or burial expenses. Without a dedicated plan, these costs often fall on surviving family members.',
                    'Generalmente, no. Medicare y la mayoría de los seguros médicos no cubren gastos funerarios ni de entierro. Sin un plan dedicado, estos costos a menudo recaen en los familiares.',
                  )}
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="how" className="bg-fe-card border border-fe-border rounded-2xl px-6">
                <AccordionTrigger className="text-base font-semibold text-fe-foreground">
                  {t('How does final expense insurance help?', '¿Cómo ayuda el seguro de gastos finales?')}
                </AccordionTrigger>
                <AccordionContent className="text-fe-muted-foreground">
                  {t(
                    'Final expense insurance is a whole life policy designed to help cover end-of-life costs. The benefit is paid to your beneficiary and can be used for funeral costs, medical bills, or any other expense your family faces. Some policies have a graded or limited benefit period in the first years.',
                    'El seguro de gastos finales es una póliza de vida entera diseñada para ayudar a cubrir los costos al final de la vida. El beneficio se paga a su beneficiario y puede usarse para gastos funerarios, facturas médicas o cualquier otro gasto de su familia. Algunas pólizas tienen un periodo de beneficio graduado o limitado en los primeros años.',
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </main>

      <FeFooter />
      <ChatBubble />
    </div>
  );
}

function PrefCard({
  active,
  onClick,
  title,
  desc,
  range,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  desc: string;
  range: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`text-left rounded-xl border-2 p-4 transition-colors ${
        active ? 'border-fe-secondary bg-fe-secondary/5' : 'border-fe-border bg-fe-card hover:border-fe-secondary/50'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold text-fe-foreground">{title}</h3>
        <span
          className={`h-5 w-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
            active ? 'border-fe-secondary bg-fe-secondary' : 'border-fe-border'
          }`}
        >
          {active && <Check className="h-3 w-3 text-fe-secondary-foreground" />}
        </span>
      </div>
      <p className="text-sm text-fe-muted-foreground mt-2">{desc}</p>
      <span className="inline-block mt-3 text-xs font-semibold text-fe-foreground bg-fe-muted rounded-full px-3 py-1">
        {range}
      </span>
    </button>
  );
}
