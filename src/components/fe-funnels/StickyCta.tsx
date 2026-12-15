'use client';

/**
 * Bottom sticky CTA. Call mode: tap-to-call with the DNI number. Lead mode:
 * a link into the quote quiz (no phone shown). Appears once `triggerId`
 * scrolls out of view, or immediately with `alwaysVisible`.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Phone } from 'lucide-react';
import { useFe } from './FeFunnelProvider';
import CallLink from './CallLink';

interface Props {
  triggerId?: string;
  alwaysVisible?: boolean;
  placement?: string;
}

export default function StickyCta({ triggerId, alwaysVisible = false, placement = 'sticky' }: Props) {
  const { isLead, t, href, slug } = useFe();
  const [visible, setVisible] = useState(alwaysVisible);

  useEffect(() => {
    if (alwaysVisible || !triggerId) return;
    const el = document.getElementById(triggerId);
    if (!el) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [triggerId, alwaysVisible]);

  // In lead mode the quiz itself is the destination; no sticky inside it.
  if (isLead && slug.startsWith('quote')) return null;

  const cls =
    'flex items-center justify-center gap-2 max-w-md mx-auto h-14 rounded-2xl bg-fe-cta text-fe-cta-foreground font-bold text-lg shadow-lg hover:bg-fe-cta/90 transition-colors';

  return (
    <div
      className={`fixed bottom-0 inset-x-0 z-50 transition-transform duration-300 ${
        visible ? 'animate-fe-bounce-in' : 'translate-y-[200%] pointer-events-none'
      }`}
      aria-hidden={!visible}
    >
      <div className="px-4 py-3">
        {isLead ? (
          <Link href={href('quote')} className={cls} prefetch={false}>
            {t('Check My Options', 'Ver Mis Opciones')} <ArrowRight className="h-5 w-5" />
          </Link>
        ) : (
          <CallLink placement={placement} className={cls}>
            {(display) => (
              <>
                <Phone className="h-5 w-5" />
                <span>
                  {t('Call Now', 'Llamar Ahora')} — {display}
                </span>
              </>
            )}
          </CallLink>
        )}
      </div>
    </div>
  );
}
