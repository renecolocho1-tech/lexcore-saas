import { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border border-[#e5ded2] bg-[#f6f3ee] px-2.5 py-1 text-xs font-medium text-slate-700',
        className,
      )}
      {...props}
    />
  )
}

