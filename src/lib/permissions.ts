import { redirect } from 'next/navigation'
import { getCurrentUserContext } from './current-user'

export type AppRole = 'OWNER' | 'ADMIN' | 'LAWYER' | 'ASSISTANT' | 'READ_ONLY'

type RequireRoleOptions = {
  allowedRoles: AppRole[]
  redirectTo?: string
}

export async function requireRole({
  allowedRoles,
  redirectTo = '/dashboard',
}: RequireRoleOptions) {
  const context = await getCurrentUserContext()

  if (!context?.membership) {
    redirect('/login')
  }

  const role = context.membership.role as AppRole

  if (!allowedRoles.includes(role)) {
    redirect(redirectTo)
  }

  return context
}
