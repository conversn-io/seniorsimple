import { BRAND } from '@/lib/fe-gateway/config';

/** SeniorSimple wordmark (replaces the Final Expense Today logo + favicon). */
export default function BrandMark({ className = '', size = 'md' }: { className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const px = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  return (
    <span className={`font-bold tracking-tight ${px} ${className}`} style={{ color: BRAND.primary }}>
      Senior<span style={{ color: BRAND.accentDeep }}>Simple</span>
    </span>
  );
}
