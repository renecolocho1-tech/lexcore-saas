import { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <section
      className={cn('rounded border border-[#e5ded2] bg-white p-5 shadow-sm', className)}
      {...props}
    />
  )
}

