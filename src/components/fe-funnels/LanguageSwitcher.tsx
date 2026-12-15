'use client';

import { useRouter } from 'next/navigation';
import { FE_ROUTES, fePath } from '@/lib/fe-funnels/config';
import { withFeParams } from '@/lib/fe-funnels/client';
import { useFe } from './FeFunnelProvider';

export default function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { locale, slug, params } = useFe();
  const router = useRouter();
  const route = FE_ROUTES.find((r) => r.slug === slug);
  if (route?.hasSpanish === false) return null;

  const go = (target: 'en' | 'es') => {
    if (target === locale) return;
    router.push(withFeParams(fePath(slug, target), params));
  };

  const btn = (l: 'en' | 'es') =>
    `px-2.5 py-1 transition-colors ${
      locale === l ? 'bg-fe-primary text-fe-primary-foreground' : 'text-fe-muted-foreground hover:text-fe-foreground'
    }`;

  return (
    <div
      role="group"
      aria-label="Language"
      className={`inline-flex items-center rounded-full border border-fe-border bg-fe-card overflow-hidden text-xs font-semibold ${className}`}
    >
      <button type="button" onClick={() => go('en')} aria-pressed={locale === 'en'} className={btn('en')}>
        EN
      </button>
      <button type="button" onClick={() => go('es')} aria-pressed={locale === 'es'} className={btn('es')}>
        ES
      </button>
    </div>
  );
}
