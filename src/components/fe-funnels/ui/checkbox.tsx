'use client';

import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from './cn';

interface CheckboxProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

/** Radix-compatible API (checked / onCheckedChange) without the dependency. */
export function Checkbox({ className, checked = false, onCheckedChange, ...p }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      data-state={checked ? 'checked' : 'unchecked'}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        'peer h-5 w-5 shrink-0 rounded-sm border border-fe-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fe-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center',
        checked ? 'bg-fe-primary text-fe-primary-foreground' : 'bg-fe-background',
        className,
      )}
      {...p}
    >
      {checked && <Check className="h-4 w-4" />}
    </button>
  );
}
