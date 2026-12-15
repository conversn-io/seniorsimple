'use client';

/**
 * Compliance footer on every /fe/* page (WO-1880 §2). English text is the
 * WO-843 COMPLIANCE block verbatim; Spanish is a translation of it.
 */

import Link from 'next/link';
import { COMPLIANCE, LEGAL_ENTITY } from '@/lib/fe-gateway/config';
import { useFe } from './FeFunnelProvider';

const ES = {
  advertisement: 'Este es un anuncio de seguro de vida.',
  notACarrier:
    `${LEGAL_ENTITY} no es una compañía de seguros, no está afiliada a ninguna agencia ` +
    'gubernamental y no emite pólizas ni toma decisiones de suscripción o elegibilidad. Somos ' +
    'una organización de mercadeo que conecta a los consumidores con agentes de seguros licenciados.',
  gradedTitle: 'Periodos de beneficio graduado o limitado',
  gradedBenefit:
    'Algunas pólizas de gastos finales se emiten con un beneficio por fallecimiento graduado o ' +
    'limitado, lo que significa que es posible que el beneficio completo no se pague si el ' +
    'fallecimiento ocurre dentro de los primeros dos años de la póliza; normalmente se devuelven ' +
    'las primas pagadas más intereses. Los periodos de espera, montos y términos varían según la ' +
    'compañía, el producto, el estado y el solicitante. Su agente le explicará lo que aplica.',
  stateAvailability:
    'Los productos y montos de beneficio no están disponibles en todos los estados y están sujetos ' +
    'a la suscripción de la compañía. No todos los solicitantes calificarán.',
  licensedAgent:
    'Se le conectará con un agente de seguros licenciado que puede hablar de los productos que está ' +
    'autorizado a vender en su estado.',
  callsRecorded: 'Las llamadas pueden ser grabadas o monitoreadas con fines de calidad y capacitación.',
  healthQuestion:
    'º Los productos de emisión simplificada que se usan comúnmente para gastos finales no requieren ' +
    'examen médico. La solicitud incluye algunas preguntas de salud, y las respuestas afectan la ' +
    'elegibilidad, el monto del beneficio y la prima.',
  rateBasis:
    '* Cualquier prima o beneficio mostrado es solo ilustrativo. Las tarifas reales dependen de su ' +
    'edad, género, estado, uso de tabaco, respuestas de salud y la compañía y el monto elegidos. Las ' +
    'cifras mostradas no son una oferta, una cotización ni una garantía de cobertura o precio.',
  rights: 'Todos los derechos reservados.',
  privacy: 'Política de Privacidad',
  terms: 'Términos de Servicio',
  disclaimers: 'Avisos Legales',
  contact: 'Contacto',
};

export default function FeFooter({ className = '' }: { className?: string }) {
  const { locale } = useFe();
  const es = locale === 'es';
  const year = new Date().getFullYear();

  return (
    <footer className={`border-t border-fe-border bg-fe-muted px-5 py-8 text-[13px] leading-relaxed text-fe-muted-foreground ${className}`}>
      <div className="mx-auto max-w-3xl space-y-3">
        <p className="text-sm font-semibold text-fe-foreground">{es ? ES.advertisement : COMPLIANCE.advertisement}</p>
        <p>{es ? ES.notACarrier : COMPLIANCE.notACarrier}</p>
        <p>
          <span className="font-semibold text-fe-foreground">{es ? ES.gradedTitle : 'Graded and limited benefit periods'}. </span>
          {es ? ES.gradedBenefit : COMPLIANCE.gradedBenefit}
        </p>
        <p>{es ? ES.stateAvailability : COMPLIANCE.stateAvailability}</p>
        <p>
          {es ? ES.licensedAgent : COMPLIANCE.licensedAgent} {es ? ES.callsRecorded : COMPLIANCE.callsRecorded}
        </p>
        <p className="text-xs">{es ? ES.healthQuestion : COMPLIANCE.footnotes.healthQuestion}</p>
        <p className="text-xs">{es ? ES.rateBasis : COMPLIANCE.footnotes.rateBasis}</p>
        <div className="flex flex-col gap-2 border-t border-fe-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <nav className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/privacy-policy" prefetch={false} className="underline">{es ? ES.privacy : 'Privacy Policy'}</Link>
            <Link href="/terms-of-service" prefetch={false} className="underline">{es ? ES.terms : 'Terms of Service'}</Link>
            <Link href="/disclaimers" prefetch={false} className="underline">{es ? ES.disclaimers : 'Disclaimers'}</Link>
            <Link href="/contact" prefetch={false} className="underline">{es ? ES.contact : 'Contact'}</Link>
          </nav>
          <p className="text-xs">© {year} {LEGAL_ENTITY}. {es ? ES.rights : 'All rights reserved.'}</p>
        </div>
      </div>
    </footer>
  );
}
