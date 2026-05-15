import type { ReactNode } from 'react'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { AppTopbar } from '@/components/layout/app-topbar'

type AppShellProps = {
  title?: string
  description?: string
  userName?: string | null
  userEmail?: string | null
  organizationName?: string | null
  role?: string | null
  children: ReactNode
}

export function AppShell({
  title,
  description,
  userName,
  userEmail,
  organizationName,
  role,
  children,
}: AppShellProps) {
  const topbarTitle = title ?? 'LexCore'

  return (
    <div className="min-h-screen bg-[#f6f3ee] text-slate-950">
      <AppSidebar organizationName={organizationName} role={role} />
      <div className="min-h-screen lg:pl-72">
        <AppTopbar
          title={topbarTitle}
          userName={userName}
          userEmail={userEmail}
          organizationName={organizationName}
        />
        <main className="px-5 py-6 sm:px-8 lg:px-10">
          {title ? (
            <div className="mb-8 max-w-4xl">
              <p className="mb-2 text-xs font-semibold uppercase text-[#b8944d]">
                LexCore SaaS
              </p>
              <h1 className="text-3xl font-semibold text-slate-950">{title}</h1>
              {description ? (
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{description}</p>
              ) : null}
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  )
}
