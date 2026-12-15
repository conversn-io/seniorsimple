'use client';

import { PpcLandingTemplate } from './PpcLandingTemplate';
import type { FaqItem } from './hub';

const FAQS: FaqItem[] = [
  {
    question: 'What is final expense insurance?',
    answer:
      'Final expense insurance is a small whole-life policy (often $5,000–$50,000) designed to help cover funeral costs, medical bills, and other end-of-life expenses. On most plans, premiums stay level and the coverage does not expire as long as premiums are paid.',
  },
  {
    question: 'How much does final expense insurance cost?',
    answer:
      'As an example, a healthy 65-year-old non-smoker may pay roughly $47–$58/month for $10,000 of coverage, for those who qualify. Rates depend on age, gender, health, smoking status, state, and the coverage amount. A licensed agent can help you see your actual options in about 5 minutes.',
  },
  {
    question: 'Do I qualify if I have health problems?',
    answer:
      'You may. Many final expense carriers consider applicants with diabetes, COPD, controlled heart conditions, and other diagnoses. If you have been declined for traditional life insurance, plans that ask fewer health questions may be available, usually with a graded benefit period before the full benefit is paid.',
  },
  {
    question: 'What ages can buy final expense insurance?',
    answer: 'Most carriers accept new applicants between age 50 and 85. A few specialty plans extend up to age 89.',
  },
  {
    question: 'How fast does the policy pay out?',
    answer:
      'Timing varies by carrier. Many claims are paid to the named beneficiary within days of submitting the death certificate and claim forms. The benefit is paid in cash and can be used for any purpose.',
  },
];

export default function FinalExpenseInsuranceLP() {
  return (
    <PpcLandingTemplate
      adGroup="final-expense-insurance"
      keyword="Final Expense Insurance"
      subheadline="Coverage options up to $50,000* for those who qualify. No medical exam for many plansº. On most whole-life plans, premiums never increase."
      introParagraph="Final expense insurance is a small whole-life policy built to help cover the bills your family may face after you pass away — funeral costs, burial, outstanding medical expenses, and small debts. Many plans require no medical exam — just a few health questions — and on most whole-life plans the premium is fixed for life. A licensed agent can compare options from several carriers with you in about 5 minutes."
      reasons={[
        {
          title: 'A simple process',
          body: 'Many applications take just minutes, and some carriers can make a decision quickly. Some plans include a waiting period before the full benefit is paid.',
        },
        {
          title: 'Rates that don’t go up',
          body: 'On most whole-life plans, your monthly premium stays the same and the policy doesn’t expire as long as premiums are paid.',
        },
        {
          title: 'No medical exam for many plans',
          body: 'Many plans ask just a few health questions — no doctor visit, no blood draw, no weeks of waiting.',
        },
      ]}
      faqs={FAQS}
    />
  );
}
