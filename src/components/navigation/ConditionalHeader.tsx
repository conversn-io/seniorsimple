'use client';

import { usePathname } from 'next/navigation';
import { Header } from './Header';
import { FunnelHeader } from './FunnelHeader';
import { useHeader } from '../../contexts/FooterContext';
import { isGatewayPath } from '@/lib/fe-gateway/config';
import { isFeFunnelPath } from '@/lib/fe-funnels/config';

const ConditionalHeader = () => {
  const { headerType } = useHeader();
  const pathname = usePathname();

  // Editorial-native advertorials render with only their own Masthead — no
  // site chrome. See shared-utils/ADVERTORIAL_SPLIT_TESTING.md.
  //
  // The `/bridge/*` funnel target was retired 2026-07-27; stale links now
  // redirect to `/lp/senior-benefits-2026` via vercel.json, so the /lp/
  // prefix guard covers post-redirect too.
  // WO-1899: operator pages (/admin/*) render bare.
  if (pathname?.startsWith('/admin')) return null;
  if (pathname?.startsWith('/lp/')) {
    return null;
  }
  // WO-843: FE gateways render their own Masthead — no site nav, so the page
  // keeps one primary action (call) with nothing to click away to.
  if (isGatewayPath(pathname)) {
    return null;
  }
  // WO-1880: the /fe/* funnels (ported from Final Expense Today) render their
  // own header and compliance footer.
  if (isFeFunnelPath(pathname)) {
    return null;
  }
  if (headerType === 'none') return null;
  return headerType === 'funnel' ? <FunnelHeader /> : <Header />;
};

export default ConditionalHeader;






