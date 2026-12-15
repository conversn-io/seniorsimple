import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-normal rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fe-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-fe-primary text-fe-primary-foreground hover:bg-fe-primary/90',
        destructive: 'bg-fe-destructive text-fe-destructive-foreground hover:bg-fe-destructive/90',
        outline: 'border border-fe-input bg-fe-background hover:bg-fe-accent hover:text-fe-accent-foreground',
        secondary: 'bg-fe-secondary text-fe-secondary-foreground hover:bg-fe-secondary/80',
        ghost: 'hover:bg-fe-accent hover:text-fe-accent-foreground',
        link: 'text-fe-primary underline-offset-4 hover:underline',
        cta: 'bg-fe-cta text-fe-cta-foreground hover:bg-fe-cta/90 shadow-lg',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button ref={ref} type={type} className={cn(buttonVariants({ variant, size, className }))} {...props} />
  ),
);
Button.displayName = 'Button';
