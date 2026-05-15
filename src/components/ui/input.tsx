import { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[#b8944d] focus:ring-2 focus:ring-[#b8944d]/20',
        className,
      )}
      {...props}
    />
  )
}

