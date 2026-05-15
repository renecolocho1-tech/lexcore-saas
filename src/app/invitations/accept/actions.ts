'use server'

import { redirect } from 'next/navigation'
import { createAuditLog } from '@/lib/audit-log'
import { asString } from '@/lib/form-utils'
import { hashInvitationToken, normalizeInvitationEmail } from '@/lib/invitations'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'

function metadataString(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function authUserName(authUser: { email?: string; user_metadata?: Record<string, unknown> }) {
  return (
    metadataString(authUser.user_metadata?.name) ||
    metadataString(authUser.user_metadata?.full_name) ||
    authUser.email?.split('@')[0] ||
    'Usuario'
  )
}

function invitationUrl(token: string, message?: string) {
  const params = new URLSearchParams()
  params.set('token', token)

  if (message) {
    params.set('message', message)
  }

  return `/invitations/accept?${params.toString()}`
}

export async function acceptOrganizationInvitation(formData: FormData) {
  const token = asString(formData.get('token'))

  if (!token) {
    redirect('/invitations/accept')
  }

  const supabase = await createClient()
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  if (!authUser) {
    redirect(`/login?next=${encodeURIComponent(invitationUrl(token))}`)
  }

  const authEmail = normalizeInvitationEmail(authUser.email ?? '')

  if (!authEmail) {
    redirect(invitationUrl(token, 'Tu usuario autenticado no tiene email.'))
  }

  const now = new Date()
  const tokenHash = hashInvitationToken(token)

  try {
    await prisma.$transaction(async (tx) => {
      const invitation = await tx.organizationInvitation.findFirst({
        where: {
          tokenHash,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        select: {
          id: true,
          organizationId: true,
          email: true,
          role: true,
        },
      })

      if (!invitation) {
        throw new Error('INVALID_INVITATION')
      }

      if (normalizeInvitationEmail(invitation.email) !== authEmail) {
        throw new Error('EMAIL_MISMATCH')
      }

      const user = await tx.user.upsert({
        where: {
          id: authUser.id,
        },
        update: {
          email: authEmail,
          emailVerified: authUser.email_confirmed_at
            ? new Date(authUser.email_confirmed_at)
            : null,
        },
        create: {
          id: authUser.id,
          name: authUserName(authUser),
          email: authEmail,
          emailVerified: authUser.email_confirmed_at
            ? new Date(authUser.email_confirmed_at)
            : null,
          status: 'ACTIVE',
        },
      })

      const [existingMembership, activeMembershipCount] = await Promise.all([
        tx.membership.findUnique({
          where: {
            organizationId_userId: {
              organizationId: invitation.organizationId,
              userId: user.id,
            },
          },
          select: {
            id: true,
            deletedAt: true,
          },
        }),
        tx.membership.count({
          where: {
            userId: user.id,
            deletedAt: null,
          },
        }),
      ])

      if (existingMembership?.deletedAt === null) {
        throw new Error('ALREADY_MEMBER')
      }

      if (existingMembership) {
        await tx.membership.update({
          where: {
            id: existingMembership.id,
          },
          data: {
            role: invitation.role,
            deletedAt: null,
            isDefault: activeMembershipCount === 0,
          },
        })

        await createAuditLog({
          action: 'RESTORE',
          entityId: existingMembership.id,
          entityType: 'Membership',
          metadata: {
            invitationId: invitation.id,
            role: invitation.role,
          },
          organizationId: invitation.organizationId,
          userId: user.id,
        })
      } else {
        const membership = await tx.membership.create({
          data: {
            organizationId: invitation.organizationId,
            userId: user.id,
            role: invitation.role,
            isDefault: activeMembershipCount === 0,
          },
        })

        await createAuditLog({
          action: 'CREATE',
          entityId: membership.id,
          entityType: 'Membership',
          metadata: {
            invitationId: invitation.id,
            role: invitation.role,
          },
          organizationId: invitation.organizationId,
          userId: user.id,
        })
      }

      await tx.organizationInvitation.update({
        where: {
          id: invitation.id,
        },
        data: {
          acceptedAt: now,
          acceptedById: user.id,
        },
      })
    })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'EMAIL_MISMATCH') {
        redirect(invitationUrl(token, 'Debes usar el mismo email de la invitacion.'))
      }

      if (error.message === 'ALREADY_MEMBER') {
        redirect('/dashboard')
      }
    }

    redirect('/invitations/accept')
  }

  redirect('/dashboard')
}
