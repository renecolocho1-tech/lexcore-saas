'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createAuditLog } from '@/lib/audit-log'
import { sendInvitationEmail } from '@/lib/email'
import { asString, isOneOf, redirectWithMessage } from '@/lib/form-utils'
import {
  generateInvitationToken,
  getInvitationExpirationDate,
  hashInvitationToken,
  normalizeInvitationEmail,
} from '@/lib/invitations'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

const INVITABLE_ROLES = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT', 'READ_ONLY'] as const

async function getInvitationLink(token: string) {
  const invitationPath = `/invitations/accept?token=${encodeURIComponent(token)}`
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '')

  if (appUrl) {
    return `${appUrl}${invitationPath}`
  }

  const headerStore = await headers()
  const origin = headerStore.get('origin')

  return origin ? `${origin}${invitationPath}` : invitationPath
}

export async function createOrganizationInvitation(formData: FormData) {
  const { user, membership, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const email = normalizeInvitationEmail(asString(formData.get('email')))
  const role = asString(formData.get('role'))
  const now = new Date()

  if (!email) {
    redirectWithMessage('/settings', 'Ingresa el email a invitar.')
  }

  if (!isOneOf(role, INVITABLE_ROLES)) {
    redirectWithMessage('/settings', 'Selecciona un rol valido.')
  }

  if (role === 'OWNER' && membership.role !== 'OWNER') {
    redirectWithMessage('/settings', 'Solo un OWNER puede invitar a otro OWNER.')
  }

  if (role === 'ADMIN' && membership.role !== 'OWNER') {
    redirectWithMessage('/settings', 'Solo un OWNER puede invitar a un ADMIN.')
  }

  const activeMembership = await prisma.user.findFirst({
    where: {
      email,
      deletedAt: null,
      memberships: {
        some: {
          organizationId: organization.id,
          deletedAt: null,
        },
      },
    },
    select: {
      id: true,
    },
  })

  if (activeMembership) {
    redirectWithMessage('/settings', 'Ese email ya pertenece a la organizacion.')
  }

  await prisma.organizationInvitation.updateMany({
    where: {
      organizationId: organization.id,
      email,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: {
        lte: now,
      },
    },
    data: {
      revokedAt: now,
    },
  })

  const activeInvitation = await prisma.organizationInvitation.findFirst({
    where: {
      organizationId: organization.id,
      email,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: {
        gt: now,
      },
    },
    select: {
      id: true,
    },
  })

  if (activeInvitation) {
    redirectWithMessage('/settings', 'Ya existe una invitacion activa para ese email.')
  }

  const token = generateInvitationToken()

  const invitation = await prisma.organizationInvitation.create({
    data: {
      organizationId: organization.id,
      email,
      role,
      tokenHash: hashInvitationToken(token),
      expiresAt: getInvitationExpirationDate(),
      invitedById: user.id,
    },
  })

  await createAuditLog({
    action: 'CREATE',
    entityId: invitation.id,
    entityType: 'OrganizationInvitation',
    metadata: {
      email,
      role,
    },
    organizationId: organization.id,
    userId: user.id,
  })

  revalidatePath('/settings')
  const invitationLink = await getInvitationLink(token)
  const emailResult = await sendInvitationEmail({
    email,
    invitationLink,
    invitedByName: user.name,
    organizationName: organization.name,
    role,
  })
  const params = new URLSearchParams({
    message: emailResult.ok
      ? 'Invitacion creada y correo enviado.'
      : 'Invitacion creada. No se pudo enviar el correo; copia el enlace temporal.',
    invitationLink,
  })

  redirect(`/settings?${params.toString()}`)
}

export async function revokeOrganizationInvitation(formData: FormData) {
  const { user, membership, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const invitationId = asString(formData.get('invitationId'))

  if (!invitationId) {
    redirectWithMessage('/settings', 'Selecciona una invitacion valida.')
  }

  const invitation = await prisma.organizationInvitation.findFirst({
    where: {
      id: invitationId,
      organizationId: organization.id,
      acceptedAt: null,
      revokedAt: null,
    },
    select: {
      email: true,
      id: true,
      role: true,
    },
  })

  if (!invitation) {
    redirectWithMessage('/settings', 'Selecciona una invitacion valida.')
  }

  if ((invitation.role === 'OWNER' || invitation.role === 'ADMIN') && membership.role !== 'OWNER') {
    redirectWithMessage('/settings', 'Solo un OWNER puede revocar esa invitacion.')
  }

  await prisma.organizationInvitation.update({
    where: {
      id: invitation.id,
    },
    data: {
      revokedAt: new Date(),
    },
  })

  await createAuditLog({
    action: 'DELETE',
    entityId: invitation.id,
    entityType: 'OrganizationInvitation',
    metadata: {
      email: invitation.email,
      role: invitation.role,
    },
    organizationId: organization.id,
    userId: user.id,
  })

  revalidatePath('/settings')
  redirectWithMessage('/settings', 'Invitacion revocada.')
}
