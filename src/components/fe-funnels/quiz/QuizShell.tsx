'use client';

/**
 * /fe/quote — the FET 9-step pre-qual quiz, ported (WO-1880).
 *
 * Call mode: …zipCode → quiz_complete → /quote/calculating → thank-you (dial).
 * Lead mode: …zipCode → contact step (phone, email, TCPA) → lead submit →
 *            /quote/calculating → thank-you.
 *
 * DQ answers (serious health, no checking account) end on a soft-exit/call
 * screen, log a `dq` event and never reach the lead pipeline.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Phone } from 'lucide-react';
import { useFe } from '@/components/fe-funnels/FeFunnelProvider';
import BrandMark from '@/components/fe-funnels/BrandMark';
import CallLink from '@/components/fe-funnels/CallLink';
import FeFooter from '@/components/fe-funnels/FeFooter';
import LanguageSwitcher from '@/components/fe-funnels/LanguageSwitcher';
import LeadCapture, { FE_ANSWERS_KEY } from '@/components/fe-funnels/LeadCapture';
import StickyCta from '@/components/fe-funnels/StickyCta';
import { Progress } from '@/components/fe-funnels/ui/progress';
import StepCoveragePurpose from './steps/StepCoveragePurpose';
import StepDateOfBirth from './steps/StepDateOfBirth';
import StepSmoker from './steps/StepSmoker';
import StepHealthTier from './steps/StepHealthTier';
import StepCoverageAmount from './steps/StepCoverageAmount';
import StepInsuranceStage from './steps/StepInsuranceStage';
import StepCheckingAccount from './steps/StepCheckingAccount';
import StepName from './steps/StepName';
import StepZipCode from './steps/StepZipCode';

export interface QuizAnswers {
  coveragePurpose: string;
  dateOfBirth: string;
  smoker: string;
  healthTier: string;
  coverageAmount: string;
  insuranceStage: string;
  checkingAccount: string;
  firstName: string;
  lastName: string;
  zipCode: string;
}

const STEPS = [
  'coveragePurpose',
  'dateOfBirth',
  'smoker',
  'healthTier',
  'coverageAmount',
  'insuranceStage',
  'checkingAccount',
  'name',
  'zipCode',
  'contact',
] as const;

const EMPTY: QuizAnswers = {
  coveragePurpose: '',
  dateOfBirth: '',
  smoker: '',
  healthTier: '',
  coverageAmount: '',
  insuranceStage: '',
  checkingAccount: '',
  firstName: '',
  lastName: '',
  zipCode: '',
};

export default function QuizShell() {
  const fe = useFe();
  const { t, isLead } = fe;
  const stepCount = isLead ? STEPS.length : STEPS.length - 1;
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswers>(EMPTY);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const completing = useRef(false);

  // Landers can pre-fill the ZIP (CallLanding hero form). Browser-only read.
  useEffect(() => {
    try {
      const z = window.sessionStorage.getItem('landing_zip');
      if (z) setAnswers((a) => ({ ...a, zipCode: a.zipCode || z }));
    } catch {
      /* storage disabled */
    }
  }, []);

  useEffect(() => {
    fe.track('page_view', { page_label: 'quiz' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fe.track('quiz_step_viewed', { step_number: step + 1, step_name: STEPS[step], step_count: stepCount });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const advance = useCallback(() => {
    setDirection('forward');
    setStep((s) => Math.min(s + 1, stepCount - 1));
  }, [stepCount]);

  const back = useCallback(() => {
    setDirection('back');
    setStep((s) => Math.max(0, s - 1));
  }, []);

  const answer = useCallback(
    (field: keyof QuizAnswers, value: string) => {
      setAnswers((prev) => ({ ...prev, [field]: value }));
      fe.track('question_answer', { step_number: step + 1, step_name: STEPS[step], answer: value });
      advance();
    },
    [advance, fe, step],
  );

  const dq = useCallback(
    (reason: string, stepName: string) => {
      fe.track('dq', { reason, step_name: stepName, step_number: step + 1 });
    },
    [fe, step],
  );

  const onName = useCallback(
    (firstName: string, lastName: string) => {
      setAnswers((prev) => ({ ...prev, firstName, lastName }));
      // Never put the visitor's name in the ledger.
      fe.track('question_answer', { step_number: step + 1, step_name: 'name', answer: '[provided]' });
      advance();
    },
    [advance, fe, step],
  );

  const onZip = useCallback(
    (zipCode: string) => {
      if (completing.current) return;
      const final = { ...answers, zipCode };
      setAnswers(final);
      fe.track('question_answer', { step_number: step + 1, step_name: 'zipCode', answer: zipCode });

      const { firstName: _f, lastName: _l, ...safe } = final;
      fe.track('quiz_complete', { answers: safe, step_count: stepCount });
      try {
        window.sessionStorage.setItem(FE_ANSWERS_KEY, JSON.stringify({ ...final, mode: fe.mode }));
      } catch {
        /* non-fatal */
      }

      if (isLead) {
        advance(); // → contact step
        return;
      }
      completing.current = true;
      fe.go('quote/calculating');
    },
    [advance, answers, fe, isLead, step, stepCount],
  );

  const progress = ((step + 1) / stepCount) * 100;
  const transition = direction === 'forward' ? 'animate-fe-slide-in-right' : 'animate-fe-slide-in-left';
  const showPhone = !isLead && step >= 4;

  return (
    <div className="min-h-screen bg-fe-background flex flex-col">
      <header className="sticky top-0 z-40 border-b border-fe-border bg-fe-card px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <BrandMark />
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            {showPhone && (
              <CallLink
                placement="quiz_header"
                className="inline-flex items-center justify-center gap-2 border-2 border-fe-cta text-fe-cta font-semibold rounded-full text-sm hover:bg-fe-cta hover:text-fe-cta-foreground transition-colors h-10 w-10 md:w-auto md:h-9 md:px-4 md:py-1.5 animate-fe-fade-in"
                aria-label={t('Call a licensed agent', 'Llame a un agente licenciado')}
              >
                {(display) => (
                  <>
                    <Phone className="h-5 w-5 md:h-3.5 md:w-3.5" />
                    <span className="hidden md:inline">{display}</span>
                  </>
                )}
              </CallLink>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-xl mx-auto w-full px-4 pt-3">
        <div className="flex items-center gap-3">
          <Progress value={progress} className="h-2 flex-1" />
          <span className="text-xs font-medium text-fe-muted-foreground whitespace-nowrap">
            {t('Step', 'Paso')} {step + 1} {t('of', 'de')} {stepCount}
          </span>
        </div>
      </div>

      <main className="flex-1 flex items-start justify-center px-4 pt-4 pb-32">
        <div key={step} className={`w-full max-w-xl ${transition}`}>
          {step === 0 && <StepCoveragePurpose value={answers.coveragePurpose} onNext={(v) => answer('coveragePurpose', v)} />}
          {step === 1 && <StepDateOfBirth value={answers.dateOfBirth} onNext={(v) => answer('dateOfBirth', v)} onBack={back} />}
          {step === 2 && <StepSmoker value={answers.smoker} onNext={(v) => answer('smoker', v)} onBack={back} />}
          {step === 3 && (
            <StepHealthTier
              value={answers.healthTier}
              onNext={(v) => answer('healthTier', v)}
              onBack={back}
              onDQ={() => dq('high_risk_health', 'healthTier')}
            />
          )}
          {step === 4 && <StepCoverageAmount value={answers.coverageAmount} onNext={(v) => answer('coverageAmount', v)} onBack={back} />}
          {step === 5 && <StepInsuranceStage value={answers.insuranceStage} onNext={(v) => answer('insuranceStage', v)} onBack={back} />}
          {step === 6 && (
            <StepCheckingAccount
              value={answers.checkingAccount}
              onNext={(v) => answer('checkingAccount', v)}
              onBack={back}
              onDQ={() => dq('no_checking_account', 'checkingAccount')}
            />
          )}
          {step === 7 && <StepName firstName={answers.firstName} lastName={answers.lastName} onNext={onName} onBack={back} />}
          {step === 8 && <StepZipCode value={answers.zipCode} onNext={onZip} onBack={back} />}
          {step === 9 && isLead && (
            <div className="px-2">
              <LeadCapture
                answers={{
                  coveragePurpose: answers.coveragePurpose,
                  smoker: answers.smoker,
                  healthTier: answers.healthTier,
                  coverageAmount: answers.coverageAmount,
                  insuranceStage: answers.insuranceStage,
                  checkingAccount: answers.checkingAccount,
                }}
                firstName={answers.firstName}
                lastName={answers.lastName}
                zipCode={answers.zipCode}
                dateOfBirth={answers.dateOfBirth}
                smoker={answers.smoker}
                coverageAmount={answers.coverageAmount}
                coveragePurpose={answers.coveragePurpose}
                title={t('Last step: where should we send your options?', 'Último paso: ¿a dónde enviamos sus opciones?')}
                next="quote/calculating"
              />
              <button type="button" onClick={back} className="mt-3 w-full text-sm text-fe-muted-foreground underline">
                {t('Back', 'Atrás')}
              </button>
            </div>
          )}
        </div>
      </main>

      <FeFooter />
      {showPhone && <StickyCta alwaysVisible placement="quiz_sticky" />}
    </div>
  );
}
