import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const sizes: Record<'sm' | 'md', string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
  };

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] active:bg-[#1E3A8A]',
    secondary:
      'bg-white text-[#0F172A] border border-[#E2E8F0] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]',
    ghost: 'bg-transparent text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]',
    danger:
      'bg-white text-[#B91C1C] border border-[#FECACA] hover:bg-[#FEF2F2]',
  };

  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
