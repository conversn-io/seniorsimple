'use client';

import { PpcLandingTemplate } from './PpcLandingTemplate';
import type { FaqItem } from './hub';

const FAQS: FaqItem[] = [
  {
    question: 'What does funeral insurance cover?',
    answer:
      'Funeral insurance pays your beneficiary in cash. They can use the money for the funeral service, casket or cremation, burial plot, headstone, outstanding medical bills, or any other end-of-life expenses.',
  },
  {
    question: 'How much funeral insurance do I need?',
    answer:
      'Funerals in the U.S. commonly cost $7,000–$12,000. Many families choose $10,000–$25,000 of coverage to help cover the funeral plus a buffer for medical bills and small debts.',
  },
  {
    question: 'Is there a waiting period?',
    answer:
      'It depends on the plan. Level-benefit policies, for those who qualify, generally pay the full benefit once the policy is in force. Plans that ask fewer health questions often have a graded benefit period of about two years for natural-cause death, while accidental death is often covered in full. Your licensed agent will explain what applies to you.',
  },
  {
    question: 'Can I qualify with health conditions?',
    answer:
      'Often, yes. Many people with conditions like diabetes, COPD, or a history of heart problems may still qualify for coverage. If a standard plan isn’t available, plans that ask fewer health questions may be an option, usually with a graded benefit period.',
  },
  {
    question: 'How is funeral insurance different from pre-need?',
    answer:
      'Pre-need policies are bought directly through a funeral home and pay only that specific funeral home. Funeral insurance pays cash to your beneficiary, who can use any funeral home and apply the money however they choose.',
  },
];

export default function FuneralInsuranceLP() {
  return (
    <PpcLandingTemplate
      adGroup="funeral-insurance"
      keyword="Funeral Insurance"
      subheadline="Help your family with the cost of your funeral. Coverage options from $5,000–$50,000* for those who qualify, with no medical exam for many plansº."
      introParagraph="Funeral insurance is a small whole-life policy that pays your loved ones in cash to help cover the cost of your funeral — service, casket, burial plot, headstone, and any remaining medical bills. Many plans require no medical exam, and on most whole-life plans premiums don’t increase. A licensed agent can compare options from several carriers with you in about 5 minutes."
      reasons={[
        {
          title: 'Funerals often cost $7,000 or more',
          body: 'A small policy can help your family cover those costs, so they can focus on each other instead of the bill.',
        },
        {
          title: 'A simple process',
          body: 'Many applications take just minutes, and some carriers can make a decision quickly. Some plans include a waiting period before the full benefit is paid.',
        },
        {
          title: 'Pays cash to your family',
          body: 'Unlike pre-need plans, funeral insurance pays your beneficiary directly — they can use any funeral home and any vendor.',
        },
      ]}
      faqs={FAQS}
    />
  );
}
