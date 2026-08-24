import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/80 focus-visible:ring-offset-2 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer select-none',
  {
    variants: {
      variant: {
        default:
          'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 shadow-xs shadow-emerald-600/20',
        primary:
          'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 shadow-xs shadow-emerald-600/20',
        destructive:
          'bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 shadow-xs shadow-rose-600/20',
        outline:
          'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 active:bg-slate-100 shadow-2xs',
        secondary:
          'bg-slate-100 text-slate-800 hover:bg-slate-200 active:bg-slate-300/80 border border-slate-200/60',
        ghost:
          'text-slate-600 hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200/70',
        link:
          'text-emerald-600 underline-offset-4 hover:underline active:text-emerald-800 p-0 h-auto font-medium',

        // ── Soft / Subtle Family (Table Actions & Status Badges) ─────────
        'soft-emerald':
          'bg-emerald-50/90 text-emerald-700 hover:bg-emerald-100/90 hover:text-emerald-800 active:bg-emerald-200/70 border border-emerald-200/60 shadow-2xs',
        'soft-blue':
          'bg-sky-50/90 text-sky-700 hover:bg-sky-100/90 hover:text-sky-800 active:bg-sky-200/70 border border-sky-200/60 shadow-2xs',
        'soft-info':
          'bg-sky-50/90 text-sky-700 hover:bg-sky-100/90 hover:text-sky-800 active:bg-sky-200/70 border border-sky-200/60 shadow-2xs',
        'soft-amber':
          'bg-amber-50/90 text-amber-700 hover:bg-amber-100/90 hover:text-amber-800 active:bg-amber-200/70 border border-amber-200/60 shadow-2xs',
        'soft-warning':
          'bg-amber-50/90 text-amber-700 hover:bg-amber-100/90 hover:text-amber-800 active:bg-amber-200/70 border border-amber-200/60 shadow-2xs',
        'soft-rose':
          'bg-rose-50/90 text-rose-700 hover:bg-rose-100/90 hover:text-rose-800 active:bg-rose-200/70 border border-rose-200/60 shadow-2xs',
        'soft-danger':
          'bg-rose-50/90 text-rose-700 hover:bg-rose-100/90 hover:text-rose-800 active:bg-rose-200/70 border border-rose-200/60 shadow-2xs',
        'soft-slate':
          'bg-slate-100/80 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300/60 border border-slate-200/70 shadow-2xs',
        'soft-neutral':
          'bg-slate-100/80 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300/60 border border-slate-200/70 shadow-2xs',
      },
      size: {
        xs: 'h-7 rounded-md px-2 text-xs font-medium gap-1 [&_svg]:size-3.5',
        sm: 'h-8 rounded-lg px-3 text-xs font-medium gap-1.5 [&_svg]:size-4',
        default: 'h-10 rounded-xl px-4 text-sm font-semibold gap-2 [&_svg]:size-4',
        md: 'h-10 rounded-xl px-4 text-sm font-semibold gap-2 [&_svg]:size-4',
        lg: 'h-12 rounded-xl px-6 text-base font-semibold gap-2.5 [&_svg]:size-5',

        // ── Icon Only Sizes ──────────────────────────────────────────────
        'icon-xs': 'h-7 w-7 p-0 rounded-md [&_svg]:size-3.5',
        'icon-sm': 'h-8 w-8 p-0 rounded-lg [&_svg]:size-4',
        icon: 'h-10 w-10 p-0 rounded-xl [&_svg]:size-4.5',
        'icon-lg': 'h-12 w-12 p-0 rounded-xl [&_svg]:size-5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="animate-spin" />
        ) : (
          leftIcon
        )}
        {children}
        {!isLoading && rightIcon}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };

