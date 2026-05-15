import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'

export async function getCurrentUserContext() {
  const supabase = await createClient()
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  if (!authUser) {
    redirect('/login')
  }

  const user = await prisma.user.findFirst({
    where: {
      id: authUser.id,
      deletedAt: null,
      status: 'ACTIVE',
    },
    include: {
      memberships: {
        where: {
          isDefault: true,
          deletedAt: null,
          organization: {
            deletedAt: null,
          },
        },
        include: {
          organization: true,
        },
        take: 1,
      },
    },
  })

  const membership = user?.memberships[0]
  const organization = membership?.organization

  if (!user || !membership || !organization) {
    redirect('/login')
  }

  return {
    authUser,
    user,
    membership,
    organization,
  }
}
