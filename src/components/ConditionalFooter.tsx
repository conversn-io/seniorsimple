'use client';

import { usePathname } from 'next/navigation';
import Footer from './Footer';
import FunnelFooter from './FunnelFooter';
import MinimalFunnelFooter from './MinimalFunnelFooter';
import { useFooter } from '../contexts/FooterContext';
import { isGatewayPath } from '@/lib/fe-gateway/config';
import { isFeFunnelPath } from '@/lib/fe-funnels/config';

const ConditionalFooter = () => {
  const { footerType, footerVariant } = useFooter();
  const pathname = usePathname();

  // Editorial-native advertorials render their own inline DisclosureFooter
  // (with the material-connection disclosure + SMN copyright). No site
  // footer here.
  //
  // The `/bridge/*` funnel target was retired 2026-07-27 (calculator now
  // renders inline on the listicle with social proof carried forward). Any
  // stale `/bridge/...` links redirect to `/lp/senior-benefits-2026` via
  // vercel.json — so if someone lands there, the /lp/ prefix guard below
  // still hides the site footer correctly.
  // WO-1899: operator pages (/admin/*) render bare.
  if (pathname?.startsWith('/admin')) return null;
  if (pathname?.startsWith('/lp/')) {
    return null;
  }
  // WO-843: the FE inbound-call gateways (/fe-benefits, /fe-coverage,
  // /fe-qualify) render their own shared ComplianceFooter — the site footer
  // would duplicate the disclosures and dilute the single primary action.
  if (isGatewayPath(pathname)) {
    return null;
  }
  // WO-1880: the /fe/* funnels (ported from Final Expense Today) render their
  // own header and compliance footer.
  if (isFeFunnelPath(pathname)) {
    return null;
  }
  if (footerType === 'none') return null;
  if (footerType === 'minimal') {
    return <MinimalFunnelFooter variant={footerVariant} />;
  }

  return footerType === 'funnel' ? <FunnelFooter /> : <Footer />;
};

export default ConditionalFooter;






