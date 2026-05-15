import type { MembershipRole } from '@prisma/client'

const MANAGER_ROLES = ['OWNER', 'ADMIN'] as const
const OPERATIONAL_ROLES = ['LAWYER', 'ASSISTANT', 'READ_ONLY'] as const

export function isOwnerRole(role: MembershipRole) {
  return role === 'OWNER'
}

export function isOperationalRole(role: MembershipRole) {
  return OPERATIONAL_ROLES.includes(role as (typeof OPERATIONAL_ROLES)[number])
}

export function canManageMembers(actorRole: MembershipRole) {
  return MANAGER_ROLES.includes(actorRole as (typeof MANAGER_ROLES)[number])
}

export function canChangeMemberRole(
  actorRole: MembershipRole,
  targetRole: MembershipRole,
  nextRole: MembershipRole,
) {
  if (actorRole === 'OWNER') {
    return true
  }

  if (actorRole === 'ADMIN') {
    return isOperationalRole(targetRole) && isOperationalRole(nextRole)
  }

  return false
}

export function canDeactivateMember(actorRole: MembershipRole, targetRole: MembershipRole) {
  if (actorRole === 'OWNER') {
    return true
  }

  if (actorRole === 'ADMIN') {
    return isOperationalRole(targetRole)
  }

  return false
}
