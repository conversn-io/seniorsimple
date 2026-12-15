/**
 * WO-1880 — every /fe/* route (EN + /fe/es/*) resolves through the registry in
 * src/lib/fe-funnels/config.ts. One file, so adding a funnel is a registry
 * entry plus a component, and each page still ships as its own chunk.
 */

import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import { notFound } from 'next/navigation';
import FeFunnelProvider from '@/components/fe-funnels/FeFunnelProvider';
import {
  FE_DEFAULT_MODE,
  allFeSlugs,
  resolveFeRoute,
  type FePageKey,
} from '@/lib/fe-funnels/config';

const PAGES: Record<FePageKey, React.ComponentType> = {
  'call-landing': dynamic(() => import('@/components/fe-funnels/pages/CallLanding')),
  quote: dynamic(() => import('@/components/fe-funnels/quiz/QuizShell')),
  calculating: dynamic(() => import('@/components/fe-funnels/pages/Calculating')),
  'thank-you': dynamic(() => import('@/components/fe-funnels/pages/ThankYou')),
  chat: dynamic(() => import('@/components/fe-funnels/pages/ChatFunnel')),
  burial: dynamic(() => import('@/components/fe-funnels/pages/BurialLanding')),
  'burial-chat': dynamic(() => import('@/components/fe-funnels/pages/BurialChat')),
  calculator: dynamic(() => import('@/components/fe-funnels/pages/Calculator')),
  lead: dynamic(() => import('@/components/fe-funnels/pages/LeadLanding')),
  advertorial: dynamic(() => import('@/components/fe-funnels/pages/Advertorial')),
  coverage: dynamic(() => import('@/components/fe-funnels/pages/EmbedForm')),
  'ppc-burial-insurance': dynamic(() => import('@/components/fe-funnels/pages/lp/BurialInsurance')),
  'ppc-funeral-insurance': dynamic(() => import('@/components/fe-funnels/pages/lp/FuneralInsurance')),
  'ppc-final-expense-insurance': dynamic(() => import('@/components/fe-funnels/pages/lp/FinalExpenseInsurance')),
};

type Params = Promise<{ slug?: string[] }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return allFeSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const resolved = resolveFeRoute(slug);
  if (!resolved) return {};
  const { route, locale } = resolved;
  return {
    title: route.title[locale],
    description: route.description[locale] || route.description.en,
    robots: { index: false, follow: false },
  };
}

export default async function FePage({ params }: { params: Params }) {
  const { slug } = await params;
  const resolved = resolveFeRoute(slug);
  if (!resolved) notFound();
  const { route, locale } = resolved;
  const Page = PAGES[route.page];

  return (
    <div lang={locale}>
      <FeFunnelProvider
        slug={route.slug}
        funnelType={route.funnelType}
        locale={locale}
        defaultMode={route.defaultMode ?? FE_DEFAULT_MODE}
      >
        <Page />
      </FeFunnelProvider>
    </div>
  );
}
