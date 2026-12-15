import * as React from 'react';
import { cn } from './cn';

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number;
}

export function Progress({ className, value = 0, ...p }: ProgressProps) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      className={cn('relative h-4 w-full overflow-hidden rounded-full bg-fe-secondary/20', className)}
      {...p}
    >
      <div className="h-full w-full flex-1 bg-fe-primary transition-all" style={{ transform: `translateX(-${100 - v}%)` }} />
    </div>
  );
}
