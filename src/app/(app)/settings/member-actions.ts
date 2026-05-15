'use server'

import type { MembershipRole } from '@prisma/client'
import { revalidatePath } from 'next/cache'
import { createAuditLog } from '@/lib/audit-log'
import { redirectWithMessage, asString, isOneOf } from '@/lib/form-utils'
import { canChangeMemberRole, canDeactivateMember, isOwnerRole } from '@/lib/member-permissions'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

const MEMBERSHIP_ROLES = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT', 'READ_ONLY'] as const

export async function updateMemberRole(formData: FormData) {
  const { user, membership, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const membershipId = asString(formData.get('membershipId'))
  const role = asString(formData.get('role'))

  if (!membershipId) {
    redirectWithMessage('/settings', 'Selecciona un miembro valido.')
  }

  if (!isOneOf(role, MEMBERSHIP_ROLES)) {
    redirectWithMessage('/settings', 'Selecciona un rol valido.')
  }

  const nextRole: MembershipRole = role

  try {
    await prisma.$transaction(async (tx) => {
      const targetMembership = await tx.membership.findFirst({
        where: {
          id: membershipId,
          organizationId: organization.id,
          deletedAt: null,
        },
        select: {
          id: true,
          role: true,
          userId: true,
        },
      })

      if (!targetMembership) {
        throw new Error('MEMBERSHIP_NOT_FOUND')
      }

      if (!canChangeMemberRole(membership.role, targetMembership.role, nextRole)) {
        throw new Error('ROLE_CHANGE_NOT_ALLOWED')
      }

      if (isOwnerRole(targetMembership.role) && !isOwnerRole(nextRole)) {
        const activeOwnerCount = await tx.membership.count({
          where: {
            organizationId: organization.id,
            role: 'OWNER',
            deletedAt: null,
          },
        })

        if (activeOwnerCount <= 1) {
          throw new Error(
            targetMembership.userId === user.id
              ? 'LAST_OWNER_SELF_DEMOTION'
              : 'LAST_OWNER_DEMOTION',
          )
        }
      }

      await tx.membership.update({
        where: {
          id: targetMembership.id,
        },
        data: {
          role: nextRole,
        },
      })

      await createAuditLog({
        action: 'ROLE_CHANGE',
        entityId: targetMembership.id,
        entityType: 'Membership',
        metadata: {
          newRole: nextRole,
          previousRole: targetMembership.role,
          targetUserId: targetMembership.userId,
        },
        organizationId: organization.id,
        userId: user.id,
      })
    })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'ROLE_CHANGE_NOT_ALLOWED') {
        redirectWithMessage('/settings', 'No tienes permiso para cambiar ese rol.')
      }

      if (error.message === 'LAST_OWNER_SELF_DEMOTION') {
        redirectWithMessage('/settings', 'No puedes quitarte OWNER si eres el ultimo OWNER activo.')
      }

      if (error.message === 'LAST_OWNER_DEMOTION') {
        redirectWithMessage('/settings', 'La organizacion debe conservar al menos un OWNER activo.')
      }
    }

    redirectWithMessage('/settings', 'No se pudo actualizar el rol del miembro.')
  }

  revalidatePath('/settings')
  revalidatePath('/dashboard')
  redirectWithMessage('/settings', 'Rol de miembro actualizado.')
}

export async function deactivateMember(formData: FormData) {
  const { user, membership, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const membershipId = asString(formData.get('membershipId'))

  if (!membershipId) {
    redirectWithMessage('/settings', 'Selecciona un miembro valido.')
  }

  try {
    await prisma.$transaction(async (tx) => {
      const targetMembership = await tx.membership.findFirst({
        where: {
          id: membershipId,
          organizationId: organization.id,
          deletedAt: null,
        },
        select: {
          id: true,
          role: true,
          userId: true,
        },
      })

      if (!targetMembership) {
        throw new Error('MEMBERSHIP_NOT_FOUND')
      }

      if (!canDeactivateMember(membership.role, targetMembership.role)) {
        throw new Error('DEACTIVATE_NOT_ALLOWED')
      }

      if (isOwnerRole(targetMembership.role)) {
        const activeOwnerCount = await tx.membership.count({
          where: {
            organizationId: organization.id,
            role: 'OWNER',
            deletedAt: null,
          },
        })

        if (activeOwnerCount <= 1) {
          throw new Error(
            targetMembership.userId === user.id
              ? 'LAST_OWNER_SELF_DEACTIVATION'
              : 'LAST_OWNER_DEACTIVATION',
          )
        }
      }

      await tx.membership.update({
        where: {
          id: targetMembership.id,
        },
        data: {
          deletedAt: new Date(),
        },
      })

      await createAuditLog({
        action: 'DELETE',
        entityId: targetMembership.id,
        entityType: 'Membership',
        metadata: {
          role: targetMembership.role,
          targetUserId: targetMembership.userId,
        },
        organizationId: organization.id,
        userId: user.id,
      })
    })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'DEACTIVATE_NOT_ALLOWED') {
        redirectWithMessage('/settings', 'No tienes permiso para desactivar ese miembro.')
      }

      if (error.message === 'LAST_OWNER_SELF_DEACTIVATION') {
        redirectWithMessage('/settings', 'No puedes desactivarte si eres el ultimo OWNER activo.')
      }

      if (error.message === 'LAST_OWNER_DEACTIVATION') {
        redirectWithMessage('/settings', 'La organizacion debe conservar al menos un OWNER activo.')
      }
    }

    redirectWithMessage('/settings', 'No se pudo desactivar el miembro.')
  }

  revalidatePath('/settings')
  revalidatePath('/dashboard')
  redirectWithMessage('/settings', 'Miembro desactivado.')
}
