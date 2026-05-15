import 'server-only'

import type { AuditAction, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

type CreateAuditLogInput = {
  action: AuditAction
  entityId?: string | null
  entityType: string
  metadata?: Prisma.InputJsonValue
  organizationId: string
  userId?: string | null
}

export async function createAuditLog({
  action,
  entityId,
  entityType,
  metadata,
  organizationId,
  userId,
}: CreateAuditLogInput) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        entityId,
        entityType,
        metadata,
        organizationId,
        userId,
      },
    })
  } catch (error) {
    console.error('Audit log write failed', error)
  }
}
