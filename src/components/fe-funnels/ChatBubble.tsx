'use client';

import { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { useFe } from './FeFunnelProvider';

/** Floating chat launcher; opens the burial-chat funnel in a panel. */
export default function ChatBubble() {
  const [open, setOpen] = useState(false);
  const { t, href } = useFe();

  return (
    <>
      {open && (
        <>
          <div className="fixed inset-0 z-[60] bg-black/40 sm:hidden" onClick={() => setOpen(false)} aria-hidden />
          <div
            className="fixed z-[70] bg-fe-card shadow-2xl border border-fe-border overflow-hidden flex flex-col inset-x-2 bottom-2 top-16 rounded-2xl sm:inset-auto sm:bottom-24 sm:right-6 sm:top-auto sm:w-[380px] sm:h-[620px]"
            role="dialog"
            aria-label={t('Chat with an agent', 'Chatee con un agente')}
          >
            <div className="flex items-center justify-between bg-fe-primary text-fe-primary-foreground px-4 py-3">
              <span className="font-semibold text-sm">{t('Chat with Sarah', 'Chatee con Sarah')}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('Close chat', 'Cerrar chat')}
                className="rounded-full p-1 hover:bg-fe-primary-foreground/10 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <iframe src={href('burial-chat')} title={t('Burial coverage chat', 'Chat de cobertura funeraria')} className="flex-1 w-full border-0" />
          </div>
        </>
      )}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('Open chat', 'Abrir chat')}
          className="fixed bottom-24 right-5 z-[70] h-14 w-14 rounded-full bg-fe-cta text-fe-cta-foreground shadow-xl flex items-center justify-center hover:bg-fe-cta/90 transition-colors"
        >
          <MessageCircle className="h-7 w-7" />
        </button>
      )}
    </>
  );
}
