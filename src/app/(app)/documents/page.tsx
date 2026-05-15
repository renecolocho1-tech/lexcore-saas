import type { DocumentStatus, Prisma } from '@prisma/client'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { createAuditLog } from '@/lib/audit-log'
import { getCurrentUserContext } from '@/lib/current-user'
import { asString, isOneOf, optionalString, redirectWithMessage } from '@/lib/form-utils'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import {
  deleteDocumentFile,
  documentStoragePath,
  uploadDocumentFile,
  validateDocumentFile,
} from '@/lib/storage'

type DocumentsPageProps = {
  searchParams?: Promise<{
    caseId?: string
    clientId?: string
    message?: string
    q?: string
  }>
}

const DOCUMENT_STATUSES = ['DRAFT', 'FINAL', 'ARCHIVED', 'DELETED'] as const

function isDocumentStatus(value: string): value is DocumentStatus {
  return isOneOf(value, DOCUMENT_STATUSES)
}

function formatFileSize(sizeBytes: number) {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`
  }

  if (sizeBytes < 1024 * 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`
  }

  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
}

function fileTypeLabel(fileName: string, mimeType: string) {
  const extension = fileName.split('.').pop()?.toUpperCase()

  return extension || mimeType
}

async function createDocument(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const title = asString(formData.get('title'))
  const status = asString(formData.get('status')) || 'DRAFT'
  const category = asString(formData.get('category'))
  const clientId = asString(formData.get('clientId'))
  const caseId = asString(formData.get('caseId'))
  const description = asString(formData.get('description'))
  const file = formData.get('file')

  if (!title) {
    redirectWithMessage('/documents', 'Ingresa el titulo del documento.')
  }

  if (!isDocumentStatus(status)) {
    redirectWithMessage('/documents', 'Selecciona un estado valido.')
  }

  let validClientId: string | undefined

  if (clientId) {
    const client = await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId: organization.id,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    })

    if (!client) {
      return redirectWithMessage('/documents', 'Selecciona un cliente valido.')
    }

    validClientId = client.id
  }

  let validCaseId: string | undefined

  if (caseId) {
    const legalCase = await prisma.legalCase.findFirst({
      where: {
        id: caseId,
        organizationId: organization.id,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    })

    if (!legalCase) {
      return redirectWithMessage('/documents', 'Selecciona un caso valido.')
    }

    validCaseId = legalCase.id
  }

  if (!(file instanceof File)) {
    redirectWithMessage('/documents', 'Selecciona un archivo valido.')
  }

  const fileValidationError = validateDocumentFile(file)

  if (fileValidationError) {
    redirectWithMessage('/documents', fileValidationError)
  }

  const { safeFileName, storageKey } = documentStoragePath(organization.id, file.name)

  try {
    await uploadDocumentFile(file, storageKey)
  } catch {
    redirectWithMessage('/documents', 'No se pudo subir el archivo.')
  }

  try {
    await prisma.$transaction(async (tx) => {
      const fileAsset = await tx.fileAsset.create({
        data: {
          organizationId: organization.id,
          uploadedById: user.id,
          fileName: safeFileName,
          originalName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          storageKey,
          visibility: 'INTERNAL',
        },
      })

      const document = await tx.document.create({
        data: {
          organizationId: organization.id,
          createdById: user.id,
          fileAssetId: fileAsset.id,
          title,
          status: status as DocumentStatus,
          category: optionalString(category),
          clientId: validClientId,
          caseId: validCaseId,
          description: optionalString(description),
        },
      })

      await createAuditLog({
        action: 'CREATE',
        entityId: document.id,
        entityType: 'Document',
        metadata: {
          caseId: validCaseId,
          clientId: validClientId,
          fileName: file.name,
          title,
        },
        organizationId: organization.id,
        userId: user.id,
      })
    })
  } catch {
    try {
      await deleteDocumentFile(storageKey)
    } catch {
      // Best effort cleanup; the database write is still reported as failed.
    }

    redirectWithMessage('/documents', 'No se pudo guardar el documento.')
  }

  revalidatePath('/documents')
  redirect('/documents')
}

async function deleteDocument(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const documentId = asString(formData.get('documentId'))

  if (!documentId) {
    redirectWithMessage('/documents', 'Selecciona un documento valido.')
  }

  const now = new Date()

  try {
    await prisma.$transaction(async (tx) => {
      const document = await tx.document.findFirst({
        where: {
          id: documentId,
          organizationId: organization.id,
          deletedAt: null,
        },
        select: {
          id: true,
          fileAssetId: true,
          title: true,
        },
      })

      if (!document) {
        throw new Error('DOCUMENT_NOT_FOUND')
      }

      await tx.document.update({
        where: {
          id: document.id,
        },
        data: {
          deletedAt: now,
        },
      })

      if (document.fileAssetId) {
        await tx.fileAsset.updateMany({
          where: {
            id: document.fileAssetId,
            organizationId: organization.id,
            deletedAt: null,
          },
          data: {
            deletedAt: now,
          },
        })
      }

      await createAuditLog({
        action: 'DELETE',
        entityId: document.id,
        entityType: 'Document',
        metadata: {
          title: document.title,
        },
        organizationId: organization.id,
        userId: user.id,
      })
    })
  } catch {
    redirectWithMessage('/documents', 'No se pudo eliminar el documento.')
  }

  revalidatePath('/documents')
  redirect('/documents')
}

async function updateDocument(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER'],
  })
  const documentId = asString(formData.get('documentId'))
  const title = asString(formData.get('title'))
  const status = asString(formData.get('status')) || 'DRAFT'
  const category = asString(formData.get('category'))
  const clientId = asString(formData.get('clientId'))
  const caseId = asString(formData.get('caseId'))
  const description = asString(formData.get('description'))

  if (!documentId) {
    redirectWithMessage('/documents', 'Selecciona un documento valido.')
  }

  if (!title) {
    redirectWithMessage('/documents', 'Ingresa el titulo del documento.')
  }

  if (!isDocumentStatus(status)) {
    redirectWithMessage('/documents', 'Selecciona un estado valido.')
  }

  let validClientId: string | null = null

  if (clientId) {
    const client = await prisma.client.findFirst({
      where: {
        id: clientId,
        organizationId: organization.id,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    })

    if (!client) {
      return redirectWithMessage('/documents', 'Selecciona un cliente valido.')
    }

    validClientId = client.id
  }

  let validCaseId: string | null = null

  if (caseId) {
    const legalCase = await prisma.legalCase.findFirst({
      where: {
        id: caseId,
        organizationId: organization.id,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    })

    if (!legalCase) {
      return redirectWithMessage('/documents', 'Selecciona un caso valido.')
    }

    validCaseId = legalCase.id
  }

  const result = await prisma.document.updateMany({
    where: {
      id: documentId,
      organizationId: organization.id,
      deletedAt: null,
    },
    data: {
      title,
      status: status as DocumentStatus,
      category: optionalString(category) ?? null,
      clientId: validClientId,
      caseId: validCaseId,
      description: optionalString(description) ?? null,
    },
  })

  if (result.count === 0) {
    redirectWithMessage('/documents', 'No se pudo actualizar el documento.')
  }

  await createAuditLog({
    action: 'UPDATE',
    entityId: documentId,
    entityType: 'Document',
    metadata: {
      caseId: validCaseId,
      clientId: validClientId,
      title,
    },
    organizationId: organization.id,
    userId: user.id,
  })

  revalidatePath('/documents')
  redirect('/documents')
}

export default async function DocumentsPage({ searchParams }: DocumentsPageProps) {
  const { membership, organization } = await getCurrentUserContext()
  const params = await searchParams
  const query = asString(params?.q ?? '')
  const canCreateDocument = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(membership.role)
  const canEditDocument = ['OWNER', 'ADMIN', 'LAWYER'].includes(membership.role)
  const canDeleteDocument = ['OWNER', 'ADMIN'].includes(membership.role)
  const canDownloadDocument = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT', 'READ_ONLY'].includes(
    membership.role,
  )

  const clients = await prisma.client.findMany({
    where: {
      organizationId: organization.id,
      deletedAt: null,
    },
    orderBy: {
      displayName: 'asc',
    },
  })

  const cases = await prisma.legalCase.findMany({
    where: {
      organizationId: organization.id,
      deletedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  const selectedClientId = clients.some((client) => client.id === params?.clientId)
    ? params?.clientId ?? ''
    : ''
  const selectedCaseId = cases.some((legalCase) => legalCase.id === params?.caseId)
    ? params?.caseId ?? ''
    : ''
  const documentWhere: Prisma.DocumentWhereInput = {
    organizationId: organization.id,
    deletedAt: null,
    ...(selectedClientId ? { clientId: selectedClientId } : {}),
    ...(selectedCaseId ? { caseId: selectedCaseId } : {}),
    ...(query
      ? {
          OR: [
            {
              title: {
                contains: query,
                mode: 'insensitive',
              },
            },
            {
              fileAsset: {
                originalName: {
                  contains: query,
                  mode: 'insensitive',
                },
              },
            },
          ],
        }
      : {}),
  }
  const hasActiveFilters = Boolean(query || selectedClientId || selectedCaseId)

  const documents = await prisma.document.findMany({
    where: documentWhere,
    include: {
      client: true,
      case: true,
      createdBy: true,
      fileAsset: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  return (
    <div className="space-y-4">
      {params?.message ? (
        <Card>
          <p className="text-sm leading-6 text-slate-700">{params.message}</p>
        </Card>
      ) : null}

      {canCreateDocument ? (
        <Card>
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-950">Crear documento</h2>
            <p className="mt-1 text-sm text-slate-600">
              Carga archivos documentales para clientes y expedientes.
            </p>
          </div>

          <form action={createDocument} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Titulo</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="title"
                  required
                  type="text"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Estado</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue="DRAFT"
                  name="status"
                >
                  {DOCUMENT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Categoria</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="category"
                  type="text"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Cliente</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="clientId"
                >
                  <option value="">Sin cliente asignado</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Caso</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="caseId"
                >
                  <option value="">Sin caso asignado</option>
                  {cases.map((legalCase) => (
                    <option key={legalCase.id} value={legalCase.id}>
                      {legalCase.internalNumber} - {legalCase.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Archivo</span>
              <input
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                className="mt-1 w-full rounded border border-[#e5ded2] px-3 py-2 text-sm outline-none file:mr-3 file:rounded file:border-0 file:bg-[#172033] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white focus:border-[#b8944d]"
                name="file"
                required
                type="file"
              />
              <span className="mt-1 block text-xs text-slate-500">
                PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, JPEG o WEBP. Maximo 10 MB.
              </span>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Descripcion</span>
              <textarea
                className="mt-1 min-h-24 w-full rounded border border-[#e5ded2] px-3 py-2 text-sm outline-none focus:border-[#b8944d]"
                name="description"
              />
            </label>

            <div>
              <button
                className="h-10 rounded bg-[#172033] px-4 text-sm font-semibold text-white"
                type="submit"
              >
                Crear documento
              </button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card>
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-950">Documentos</h2>
          <p className="mt-1 text-sm text-slate-600">
            Busca y filtra archivos de la organizacion actual.
          </p>
        </div>

        <form className="grid gap-4 sm:grid-cols-[1fr_220px_220px_auto]" method="get">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Buscar</span>
            <input
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
              defaultValue={query}
              name="q"
              placeholder="Titulo o archivo"
              type="search"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Cliente</span>
            <select
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
              defaultValue={selectedClientId}
              name="clientId"
            >
              <option value="">Todos</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.displayName}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Caso</span>
            <select
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
              defaultValue={selectedCaseId}
              name="caseId"
            >
              <option value="">Todos</option>
              {cases.map((legalCase) => (
                <option key={legalCase.id} value={legalCase.id}>
                  {legalCase.internalNumber} - {legalCase.title}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end gap-2">
            <button
              className="h-10 rounded bg-[#172033] px-4 text-sm font-semibold text-white"
              type="submit"
            >
              Filtrar
            </button>
            <a
              className="inline-flex h-10 items-center rounded border border-[#172033] bg-white px-4 text-sm font-semibold text-[#172033]"
              href="/documents"
            >
              Limpiar
            </a>
          </div>
        </form>
      </Card>

      {documents.length > 0 ? (
        documents.map((document) => (
          <Card key={document.id}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">{document.title}</h2>
                {document.fileAsset ? (
                  <p className="mt-1 text-sm text-slate-600">{document.fileAsset.originalName}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium uppercase">
                  <span className="rounded border border-[#e5ded2] bg-[#f6f3ee] px-2 py-1 text-slate-700">
                    {document.status}
                  </span>
                  {document.category ? (
                    <span className="rounded border border-[#e5ded2] bg-white px-2 py-1 text-slate-700">
                      {document.category}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="space-y-1 text-sm text-slate-500 sm:text-right">
                <p>
                  Creado el{' '}
                  {document.createdAt.toLocaleDateString('es-SV', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })}
                </p>
                {document.createdBy ? <p>Creado por: {document.createdBy.name}</p> : null}
                {document.fileAsset ? (
                  <p>
                    Subido el{' '}
                    {document.fileAsset.createdAt.toLocaleDateString('es-SV', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                  </p>
                ) : null}
                {canDeleteDocument ? (
                  <form action={deleteDocument} className="pt-2">
                    <input name="documentId" type="hidden" value={document.id} />
                    <button
                      className="rounded border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                      type="submit"
                    >
                      Eliminar
                    </button>
                  </form>
                ) : null}
              </div>
            </div>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {document.fileAsset ? (
                <div className="sm:col-span-2">
                  <dt className="font-medium text-slate-500">Archivo</dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-2 text-slate-950">
                    <span>{document.fileAsset.originalName}</span>
                    <span className="text-xs text-slate-500">
                      {fileTypeLabel(document.fileAsset.originalName, document.fileAsset.mimeType)}
                    </span>
                    <span className="text-xs text-slate-500">
                      {formatFileSize(document.fileAsset.sizeBytes)}
                    </span>
                    {canDownloadDocument ? (
                      <a
                        className="rounded border border-[#172033] px-3 py-1.5 text-xs font-semibold text-[#172033]"
                        href={`/documents/${document.id}/download`}
                      >
                        Descargar
                      </a>
                    ) : null}
                  </dd>
                </div>
              ) : null}
              {document.client ? (
                <div>
                  <dt className="font-medium text-slate-500">Cliente</dt>
                  <dd className="mt-1 text-slate-950">{document.client.displayName}</dd>
                </div>
              ) : null}
              {document.case ? (
                <div>
                  <dt className="font-medium text-slate-500">Caso</dt>
                  <dd className="mt-1 text-slate-950">
                    {document.case.internalNumber} - {document.case.title}
                  </dd>
                </div>
              ) : null}
              {document.description ? (
                <div className="sm:col-span-2">
                  <dt className="font-medium text-slate-500">Descripcion</dt>
                  <dd className="mt-1 leading-6 text-slate-950">{document.description}</dd>
                </div>
              ) : null}
            </dl>

            {canEditDocument ? (
              <form action={updateDocument} className="mt-5 grid gap-3 border-t border-[#e5ded2] pt-4">
              <input name="documentId" type="hidden" value={document.id} />

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Titulo</span>
                  <input
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={document.title}
                    name="title"
                    required
                    type="text"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Estado</span>
                  <select
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={document.status}
                    name="status"
                  >
                    {DOCUMENT_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Categoria</span>
                  <input
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={document.category ?? ''}
                    name="category"
                    type="text"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Cliente</span>
                  <select
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={document.clientId ?? ''}
                    name="clientId"
                  >
                    <option value="">Sin cliente asignado</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.displayName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Caso</span>
                  <select
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={document.caseId ?? ''}
                    name="caseId"
                  >
                    <option value="">Sin caso asignado</option>
                    {cases.map((legalCase) => (
                      <option key={legalCase.id} value={legalCase.id}>
                        {legalCase.internalNumber} - {legalCase.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-600">Descripcion</span>
                <input
                  className="mt-1 h-9 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue={document.description ?? ''}
                  name="description"
                  type="text"
                />
              </label>

              <div>
                <button
                  className="h-9 rounded bg-[#172033] px-3 text-xs font-semibold text-white"
                  type="submit"
                >
                  Guardar cambios
                </button>
              </div>
              </form>
            ) : null}
          </Card>
        ))
      ) : (
        <Card>
          <p className="text-sm leading-6 text-slate-600">
            {hasActiveFilters
              ? 'No hay documentos que coincidan con los filtros.'
              : 'No hay documentos registrados todavia.'}
          </p>
        </Card>
      )}
    </div>
  )
}
