import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
    const errorId = `${inputId}-error`
    const hintId = `${inputId}-hint`
    const describedBy = [props['aria-describedby'], hint && !error ? hintId : null, error ? errorId : null]
      .filter(Boolean)
      .join(' ') || undefined

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
<<<<<<< Updated upstream
          <label htmlFor={inputId} className="text-[11px] font-black uppercase tracking-wide text-[#1F1A17]">
=======
          <label htmlFor={inputId} className="text-xs font-black uppercase tracking-wide text-slate-700">
>>>>>>> Stashed changes
            {label}
            {props.required && <span className="ml-1 text-[#C83228]">*</span>}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          {...props}
          aria-invalid={error ? true : props['aria-invalid']}
          aria-describedby={describedBy}
          className={cn(
            'block w-full rounded-lg border-2 border-[#1F1A17] bg-[#FCFBF8] px-3 py-2 text-sm font-medium text-[#1F1A17]',
            'shadow-[2px_2px_0px_0px_#1F1A17]',
            'placeholder:text-[#857A73] placeholder:font-normal',
            'focus:outline-none focus:ring-2 focus:ring-[#6D1A29]/20',
            'disabled:cursor-not-allowed disabled:bg-[#EFEAE0] disabled:opacity-60',
            error && 'border-[#C83228] shadow-[2px_2px_0px_0px_#C83228]',
            className
          )}
        />
<<<<<<< Updated upstream
        {error && <p className="text-xs font-bold text-[#C83228]">{error}</p>}
        {hint && !error && <p className="text-xs font-bold text-[#5C534E]">{hint}</p>}
=======
        {error && <p id={errorId} role="alert" className="text-xs font-bold text-rose-600">{error}</p>}
        {hint && !error && <p id={hintId} className="text-xs font-bold text-slate-600">{hint}</p>}
>>>>>>> Stashed changes
      </div>
    )
  }
)
Input.displayName = 'Input'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  hint?: string
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-')
    const errorId = `${inputId}-error`
    const hintId = `${inputId}-hint`
    const describedBy = [props['aria-describedby'], hint && !error ? hintId : null, error ? errorId : null]
      .filter(Boolean)
      .join(' ') || undefined

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
<<<<<<< Updated upstream
          <label htmlFor={inputId} className="text-[11px] font-black uppercase tracking-wide text-[#1F1A17]">
=======
          <label htmlFor={inputId} className="text-xs font-black uppercase tracking-wide text-slate-700">
>>>>>>> Stashed changes
            {label}
            {props.required && <span className="ml-1 text-[#C83228]">*</span>}
          </label>
        )}
        <textarea
          id={inputId}
          ref={ref}
          {...props}
          aria-invalid={error ? true : props['aria-invalid']}
          aria-describedby={describedBy}
          rows={3}
          className={cn(
            'block w-full rounded-lg border-2 border-[#1F1A17] bg-[#FCFBF8] px-3 py-2 text-sm font-medium text-[#1F1A17]',
            'shadow-[2px_2px_0px_0px_#1F1A17] resize-none',
            'placeholder:text-[#857A73] placeholder:font-normal',
            'focus:outline-none focus:ring-2 focus:ring-[#6D1A29]/20',
            'disabled:cursor-not-allowed disabled:bg-[#EFEAE0]',
            error && 'border-[#C83228] shadow-[2px_2px_0px_0px_#C83228]',
            className
          )}
        />
<<<<<<< Updated upstream
        {error && <p className="text-xs font-bold text-[#C83228]">{error}</p>}
        {hint && !error && <p className="text-xs font-bold text-[#5C534E]">{hint}</p>}
=======
        {error && <p id={errorId} role="alert" className="text-xs font-bold text-rose-600">{error}</p>}
        {hint && !error && <p id={hintId} className="text-xs font-bold text-slate-600">{hint}</p>}
>>>>>>> Stashed changes
      </div>
    )
  }
)
Textarea.displayName = 'Textarea'
