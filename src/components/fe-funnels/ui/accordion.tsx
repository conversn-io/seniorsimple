'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from './cn';

/**
 * Radix-compatible API (type="single" collapsible) without the dependency.
 * Only the single/collapsible mode the funnels use is implemented.
 */

const RootCtx = React.createContext<{ open: string | null; toggle: (v: string) => void } | null>(null);
const ItemCtx = React.createContext<{ value: string; open: boolean } | null>(null);

interface AccordionProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: 'single';
  collapsible?: boolean;
  defaultValue?: string;
}

export function Accordion({ className, defaultValue, type: _type, collapsible: _c, ...p }: AccordionProps) {
  const [open, setOpen] = React.useState<string | null>(defaultValue ?? null);
  const toggle = React.useCallback((v: string) => setOpen((cur) => (cur === v ? null : v)), []);
  return (
    <RootCtx.Provider value={{ open, toggle }}>
      <div className={className} {...p} />
    </RootCtx.Provider>
  );
}

export function AccordionItem({ value, className, ...p }: React.HTMLAttributes<HTMLDivElement> & { value: string }) {
  const root = React.useContext(RootCtx);
  const open = root?.open === value;
  return (
    <ItemCtx.Provider value={{ value, open }}>
      <div data-state={open ? 'open' : 'closed'} className={cn('border-b', className)} {...p} />
    </ItemCtx.Provider>
  );
}

export function AccordionTrigger({ className, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const root = React.useContext(RootCtx);
  const item = React.useContext(ItemCtx);
  return (
    <h3 className="flex">
      <button
        type="button"
        aria-expanded={item?.open ?? false}
        onClick={() => item && root?.toggle(item.value)}
        className={cn(
          'flex flex-1 items-center justify-between py-4 font-medium transition-all hover:underline text-left',
          className,
        )}
        {...p}
      >
        {children}
        <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform duration-200', item?.open && 'rotate-180')} />
      </button>
    </h3>
  );
}

export function AccordionContent({ className, children, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  const item = React.useContext(ItemCtx);
  if (!item?.open) return null;
  return (
    <div className="overflow-hidden text-sm" {...p}>
      <div className={cn('pb-4 pt-0', className)}>{children}</div>
    </div>
  );
}
