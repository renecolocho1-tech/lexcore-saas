import type { User as SupabaseUser } from '@supabase/supabase-js'
import { prisma } from '@/lib/prisma'

function metadataString(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function onboardingProfile(authUser: SupabaseUser) {
  const name =
    metadataString(authUser.user_metadata?.name) ||
    metadataString(authUser.user_metadata?.full_name) ||
    authUser.email?.split('@')[0] ||
    'Usuario'

  const organizationName =
    metadataString(authUser.user_metadata?.organization_name) ||
    metadataString(authUser.user_metadata?.organizationName) ||
    'Mi bufete'

  return {
    name,
    organizationName,
    email: authUser.email?.toLowerCase() ?? '',
    emailVerified: authUser.email_confirmed_at ? new Date(authUser.email_confirmed_at) : null,
  }
}

export async function provisionAuthenticatedUser(authUser: SupabaseUser) {
  const profile = onboardingProfile(authUser)

  if (!profile.email) {
    throw new Error('Supabase user is missing an email address.')
  }

  return prisma.$transaction(async (tx) => {
    const existingByEmail = await tx.user.findUnique({
      where: {
        email: profile.email,
      },
      select: {
        id: true,
      },
    })

    if (existingByEmail && existingByEmail.id !== authUser.id) {
      throw new Error('A local user already exists for this email with a different Supabase id.')
    }

    const user = await tx.user.upsert({
      where: {
        id: authUser.id,
      },
      update: {
        email: profile.email,
        emailVerified: profile.emailVerified,
      },
      create: {
        id: authUser.id,
        name: profile.name,
        email: profile.email,
        emailVerified: profile.emailVerified,
        status: 'ACTIVE',
      },
    })

    const activeMembership = await tx.membership.findFirst({
      where: {
        userId: user.id,
        deletedAt: null,
      },
      include: {
        organization: true,
      },
      orderBy: [
        {
          isDefault: 'desc',
        },
        {
          createdAt: 'asc',
        },
      ],
    })

    if (activeMembership) {
      return {
        user,
        membership: activeMembership,
        organization: activeMembership.organization,
      }
    }

    const organization = await tx.organization.create({
      data: {
        name: profile.organizationName,
        status: 'TRIAL',
      },
    })

    // With the current @@unique([organizationId, userId]) constraint this is idempotent
    // for the new organization, but concurrent first-time provisioning still needs a
    // future user/default-level database constraint to be fully race-proof.
    const membership = await tx.membership.upsert({
      where: {
        organizationId_userId: {
          organizationId: organization.id,
          userId: user.id,
        },
      },
      update: {},
      create: {
        organizationId: organization.id,
        userId: user.id,
        role: 'OWNER',
        isDefault: true,
      },
    })

    return {
      user,
      membership,
      organization,
    }
  })
}
