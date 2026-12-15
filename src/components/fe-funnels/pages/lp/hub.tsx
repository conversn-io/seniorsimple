'use client';

/**
 * The pieces of FET's components/hub that the PPC landers use: the FAQ type,
 * the FAQPage JSON-LD builder and the FAQ accordion. The SEO hub pages
 * themselves are not part of the /fe port.
 */

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/fe-funnels/ui/accordion';

export interface FaqItem {
  question: string;
  answer: string;
}

export function buildFaqSchema(faqs: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

interface FAQAccordionProps {
  faqs: FaqItem[];
  title?: string;
}

export function FAQAccordion({ faqs, title = 'Common questions' }: FAQAccordionProps) {
  if (!faqs.length) return null;
  return (
    <section className="rounded-3xl border border-fe-border bg-fe-card p-6 shadow-sm md:p-10">
      <h2 className="text-2xl font-bold text-fe-foreground md:text-3xl">{title}</h2>
      <Accordion type="single" collapsible className="mt-6">
        {faqs.map((faq, idx) => (
          <AccordionItem key={idx} value={`faq-${idx}`} className="border-b border-fe-border last:border-b-0">
            <AccordionTrigger className="py-5 text-left text-lg font-semibold text-fe-foreground hover:no-underline">
              {faq.question}
            </AccordionTrigger>
            <AccordionContent className="pb-5 text-base leading-relaxed text-fe-foreground/85">
              {faq.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
