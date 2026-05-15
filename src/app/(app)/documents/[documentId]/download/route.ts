import { NextResponse, type NextRequest } from 'next/server'
import { createAuditLog } from '@/lib/audit-log'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import { createDocumentSignedUrl } from '@/lib/storage'

type DownloadDocumentRouteProps = {
  params: Promise<{
    documentId: string
  }>
}

export async function GET(request: NextRequest, { params }: DownloadDocumentRouteProps) {
  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT', 'READ_ONLY'],
  })
  const { documentId } = await params

  const document = await prisma.document.findFirst({
    where: {
      id: documentId,
      organizationId: organization.id,
      deletedAt: null,
      fileAsset: {
        organizationId: organization.id,
        deletedAt: null,
      },
    },
    select: {
      id: true,
      title: true,
      fileAsset: {
        select: {
          originalName: true,
          storageKey: true,
        },
      },
    },
  })

  if (!document?.fileAsset) {
    return NextResponse.redirect(new URL('/documents?message=Documento%20no%20encontrado.', request.url))
  }

  try {
    const signedUrl = await createDocumentSignedUrl(document.fileAsset.storageKey)

    await createAuditLog({
      action: 'DOWNLOAD',
      entityId: document.id,
      entityType: 'Document',
      metadata: {
        fileName: document.fileAsset.originalName,
        title: document.title,
      },
      organizationId: organization.id,
      userId: user.id,
    })

    return NextResponse.redirect(signedUrl)
  } catch {
    return NextResponse.redirect(new URL('/documents?message=No%20se%20pudo%20preparar%20la%20descarga.', request.url))
  }
}
