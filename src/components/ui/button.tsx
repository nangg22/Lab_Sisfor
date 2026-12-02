import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'accent' | 'ghost' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}

const variantClasses: Record<string, string> = {
  primary:
    'bg-[#5C1624] text-[#F6F1E7] border border-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] hover:bg-[#47101B] disabled:bg-[#E3BCC3]',
  secondary:
    'bg-[#F6F1E7] text-[#1F1A17] border border-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] hover:bg-[#EDE6D8] disabled:opacity-50',
  danger:
    'bg-[#C43127] text-[#F6F1E7] border border-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] hover:bg-[#A1241C] disabled:bg-[#FADFD9]',
  success:
    'bg-[#1B4332] text-[#F6F1E7] border border-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] hover:bg-[#133124] disabled:bg-[#D8E8DF]',
  accent:
    'bg-[#D4952A] text-[#1F1A17] border border-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] hover:bg-[#BC801D] disabled:opacity-50',
  ghost:
    'text-[#574E48] hover:bg-[#E6DEC8] border border-transparent disabled:text-[#857A73]',
  outline:
    'border border-[#CFC5B2] text-[#1F1A17] bg-[#F6F1E7] hover:bg-[#EDE6D8] disabled:text-[#857A73]',
}

const sizeClasses: Record<string, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-3 text-base',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-lg font-bold',
          'transition-[transform,box-shadow,background-color] duration-[100ms,100ms,150ms]',
          'hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-[3px_3px_0px_0px_#1F1A17]',
          'active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
          'focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#D4952A]/50',
          'disabled:cursor-not-allowed disabled:translate-x-0 disabled:translate-y-0 disabled:shadow-none',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading && (
          <svg
            className="h-4 w-4 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12" cy="12" r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
        )}
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
