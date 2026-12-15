'use client';

import { PpcLandingTemplate } from './PpcLandingTemplate';
import type { FaqItem } from './hub';

const FAQS: FaqItem[] = [
  {
    question: 'How much burial insurance do I need?',
    answer:
      'Many families choose between $10,000 and $25,000 to help cover the funeral service, burial plot, headstone, and any small outstanding debts. Funerals in the U.S. commonly cost $7,000–$12,000.',
  },
  {
    question: 'Do I need a medical exam to qualify?',
    answer:
      'Many burial insurance plans do not require a medical exam — just a short health questionnaire, with no doctor visit or blood work. For people with serious health conditions, some plans ask fewer health questions but usually include a waiting period (a graded benefit) before the full benefit is paid.',
  },
  {
    question: 'How fast does burial insurance pay out?',
    answer:
      'Timing varies by carrier. Many claims are paid within days once your beneficiary submits the death certificate and claim forms.',
  },
  {
    question: 'Will my rate go up over time?',
    answer:
      'On most whole-life burial plans, no — the premium stays level and the coverage does not expire as long as premiums are paid. Your licensed agent will confirm the terms of any plan you consider.',
  },
  {
    question: 'Can the funeral home be paid directly?',
    answer:
      'Yes. You can assign the policy benefit to a funeral home so the bill is paid directly, or leave it to a family member as the named beneficiary.',
  },
];

export default function BurialInsuranceLP() {
  return (
    <PpcLandingTemplate
      adGroup="burial-insurance"
      keyword="Burial Insurance"
      subheadline="Coverage options from $5,000 to $50,000* for those who qualify. No medical exam for many plansº — just a few health questions."
      introParagraph="Burial insurance is a small whole-life policy designed to help cover funeral costs, burial expenses, and other end-of-life bills after you pass away. Many plans require no medical exam — just a few health questions — and on most whole-life plans the premium stays the same for life. A licensed agent can walk you through your options in about 5 minutes."
      reasons={[
        {
          title: 'A simple process',
          body: 'Many applications take just minutes, and some carriers can make a decision quickly. Some plans include a waiting period before the full benefit is paid.',
        },
        {
          title: 'No medical exam for many plans',
          body: 'Many plans need just a short health questionnaire — no doctor visit, no blood work, no waiting weeks for results.',
        },
        {
          title: 'Rates that don’t go up',
          body: 'On most whole-life plans, your monthly premium stays the same and the coverage doesn’t expire as long as premiums are paid.',
        },
      ]}
      faqs={FAQS}
    />
  );
}
