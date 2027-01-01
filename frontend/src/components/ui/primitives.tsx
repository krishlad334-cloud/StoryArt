'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'terracotta' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-brown text-ivory hover:bg-brown-deep active:scale-[0.99] shadow-xs border border-brown',
      secondary:
        'bg-champagne text-brown hover:bg-[#E2D8C3] border border-border active:scale-[0.99]',
      outline:
        'bg-transparent text-brown border border-brown/35 hover:border-brown hover:bg-champagne/55 active:scale-[0.99]',
      ghost: 'bg-transparent text-brown hover:bg-champagne/50 border border-transparent',
      terracotta:
        'bg-terracotta text-ivory hover:bg-brown-deep border border-terracotta shadow-xs active:scale-[0.99]',
      danger: 'bg-[#9E4747] text-white hover:bg-[#823838] border border-[#9E4747]',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-[11px] font-medium tracking-wider uppercase sm:h-9 sm:px-3.5 sm:text-xs',
      md: 'h-9 px-4 text-xs font-medium tracking-wider uppercase sm:h-11 sm:px-6 sm:text-sm',
      lg: 'h-10 px-5 text-xs font-medium tracking-wider uppercase sm:h-12 sm:px-8 sm:text-sm',
      icon: 'h-9 w-9 p-0 sm:h-10 sm:w-10',
    };

    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-[3px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta disabled:pointer-events-none disabled:opacity-50 sm:gap-2 [&_svg]:shrink-0',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  return (
    <input
      ref={ref}
      className={cn(
        'flex h-11 w-full rounded-[3px] border border-border bg-white px-3.5 py-2 text-sm text-brown placeholder:text-brown-soft transition-colors focus-visible:outline-none focus-visible:border-brown focus-visible:ring-1 focus-visible:ring-brown/20 disabled:cursor-not-allowed disabled:opacity-60',
        className
      )}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[100px] w-full rounded-[3px] border border-border bg-white px-3.5 py-2.5 text-sm text-brown placeholder:text-brown-soft transition-colors focus-visible:outline-none focus-visible:border-brown focus-visible:ring-1 focus-visible:ring-brown/20',
        className
      )}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';

export function Badge({
  children,
  variant = 'default',
  className,
}: {
  children: React.ReactNode;
  variant?: 'default' | 'terracotta' | 'sage' | 'champagne' | 'outline' | 'danger';
  className?: string;
}) {
  const styles: Record<string, string> = {
    default: 'bg-brown text-white',
    terracotta: 'bg-terracotta/90 text-white',
    sage: 'bg-sage/25 text-brown-deep border border-sage/50',
    champagne: 'bg-champagne text-brown',
    outline: 'border border-border text-brown-muted bg-white',
    danger: 'bg-[#F8E4E4] text-[#8E3535] border border-[#E5BABA]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[2px] px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[3px] bg-champagne/60', className)} />;
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  action?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'mb-10 flex flex-col gap-3',
        align === 'center' ? 'items-center text-center' : 'md:flex-row md:items-end md:justify-between'
      )}
    >
      <div className={cn(align === 'center' ? 'max-w-2xl' : 'max-w-xl')}>
        {eyebrow && (
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-brown-muted">
            {eyebrow}
          </p>
        )}
        <h2 className="font-serif text-[32px] font-medium tracking-[-0.01em] text-brown sm:text-[40px] lg:text-[46px] lg:leading-[1.1]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-3 text-sm leading-relaxed text-brown-muted sm:text-base">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
