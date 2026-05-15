import type { ReactNode } from 'react'
import { AppShell } from '@/components/layout/app-shell'
import { getCurrentUserContext } from '@/lib/current-user'

export default async function ProtectedAppLayout({ children }: { children: ReactNode }) {
  const { user, membership, organization } = await getCurrentUserContext()

  return (
    <AppShell
      userName={user.name}
      userEmail={user.email}
      organizationName={organization.name}
      role={membership.role}
    >
      {children}
    </AppShell>
  )
}
