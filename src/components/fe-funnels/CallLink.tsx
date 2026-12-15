'use client';

/**
 * Every tel: CTA on /fe/* goes through here, so the number always comes from
 * the DNI/fallback config and every tap fires call_cta_click + Meta Contact.
 */

import { useFe } from './FeFunnelProvider';

interface Props extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'children'> {
  placement: string;
  children?: React.ReactNode | ((display: string) => React.ReactNode);
}

export default function CallLink({ placement, children, onClick, className = '', ...rest }: Props) {
  const { dial, onCallClick } = useFe();
  return (
    <a
      href={dial.tel}
      onClick={(e) => {
        onCallClick(placement);
        onClick?.(e);
      }}
      className={`vwo-call-cta ${className}`}
      {...rest}
    >
      {typeof children === 'function' ? children(dial.display) : children ?? dial.display}
    </a>
  );
}
