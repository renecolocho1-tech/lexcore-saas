import { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type ModalProps = HTMLAttributes<HTMLDivElement> & {
  open: boolean
}

export function Modal({ open, className, children, ...props }: ModalProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4">
      <div
        className={cn('w-full max-w-lg rounded border border-[#e5ded2] bg-white p-6 shadow-xl', className)}
        {...props}
      >
        {children}
      </div>
    </div>
  )
}

