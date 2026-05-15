import type { CasePriority } from '@prisma/client'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { createAuditLog } from '@/lib/audit-log'
import { getCurrentUserContext } from '@/lib/current-user'
import { asString, isOneOf, optionalString, redirectWithMessage } from '@/lib/form-utils'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

type CasesPageProps = {
  searchParams?: Promise<{
    message?: string
  }>
}

const CASE_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const

function isCasePriority(value: string): value is CasePriority {
  return isOneOf(value, CASE_PRIORITIES)
}

async function createLegalCase(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const internalNumber = asString(formData.get('internalNumber'))
  const title = asString(formData.get('title'))
  const clientId = asString(formData.get('clientId'))
  const caseType = asString(formData.get('caseType'))
  const legalArea = asString(formData.get('legalArea'))
  const court = asString(formData.get('court'))
  const description = asString(formData.get('description'))
  const priority = asString(formData.get('priority')) || 'MEDIUM'

  if (!internalNumber) {
    redirectWithMessage('/cases', 'Ingresa el numero interno del caso.')
  }

  if (!title) {
    redirectWithMessage('/cases', 'Ingresa el titulo del caso.')
  }

  if (!isCasePriority(priority)) {
    redirectWithMessage('/cases', 'Selecciona una prioridad valida.')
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
      return redirectWithMessage('/cases', 'Selecciona un cliente valido.')
    }

    validClientId = client.id
  }

  const legalCase = await prisma.legalCase.create({
    data: {
      organizationId: organization.id,
      clientId: validClientId,
      internalNumber,
      title,
      caseType: optionalString(caseType),
      legalArea: optionalString(legalArea),
      court: optionalString(court),
      description: optionalString(description),
      priority: priority as CasePriority,
    },
  })

  await createAuditLog({
    action: 'CREATE',
    entityId: legalCase.id,
    entityType: 'LegalCase',
    metadata: {
      clientId: validClientId,
      internalNumber,
      title,
    },
    organizationId: organization.id,
    userId: user.id,
  })

  revalidatePath('/cases')
  redirect('/cases')
}

async function updateLegalCase(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const caseId = asString(formData.get('caseId'))
  const internalNumber = asString(formData.get('internalNumber'))
  const title = asString(formData.get('title'))
  const clientId = asString(formData.get('clientId'))
  const caseType = asString(formData.get('caseType'))
  const legalArea = asString(formData.get('legalArea'))
  const court = asString(formData.get('court'))
  const description = asString(formData.get('description'))
  const priority = asString(formData.get('priority'))

  if (!caseId) {
    redirectWithMessage('/cases', 'Selecciona un caso valido.')
  }

  if (!internalNumber) {
    redirectWithMessage('/cases', 'Ingresa el numero interno del caso.')
  }

  if (!title) {
    redirectWithMessage('/cases', 'Ingresa el titulo del caso.')
  }

  if (!isCasePriority(priority)) {
    redirectWithMessage('/cases', 'Selecciona una prioridad valida.')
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
      return redirectWithMessage('/cases', 'Selecciona un cliente valido.')
    }

    validClientId = client.id
  }

  const result = await prisma.legalCase.updateMany({
    where: {
      id: caseId,
      organizationId: organization.id,
      deletedAt: null,
    },
    data: {
      internalNumber,
      title,
      clientId: validClientId,
      caseType: optionalString(caseType),
      legalArea: optionalString(legalArea),
      court: optionalString(court),
      description: optionalString(description),
      priority: priority as CasePriority,
    },
  })

  if (result.count > 0) {
    await createAuditLog({
      action: 'UPDATE',
      entityId: caseId,
      entityType: 'LegalCase',
      metadata: {
        clientId: validClientId,
        internalNumber,
        title,
      },
      organizationId: organization.id,
      userId: user.id,
    })
  }

  revalidatePath('/cases')
  redirect('/cases')
}

async function deleteLegalCase(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const caseId = asString(formData.get('caseId'))

  if (!caseId) {
    redirectWithMessage('/cases', 'Selecciona un caso valido.')
  }

  const result = await prisma.legalCase.updateMany({
    where: {
      id: caseId,
      organizationId: organization.id,
      deletedAt: null,
    },
    data: {
      deletedAt: new Date(),
    },
  })

  if (result.count > 0) {
    await createAuditLog({
      action: 'DELETE',
      entityId: caseId,
      entityType: 'LegalCase',
      organizationId: organization.id,
      userId: user.id,
    })
  }

  revalidatePath('/cases')
  redirect('/cases')
}

export default async function CasesPage({ searchParams }: CasesPageProps) {
  const { membership, organization } = await getCurrentUserContext()
  const params = await searchParams
  const canCreateCase = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(membership.role)
  const canEditCase = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(membership.role)
  const canDeleteCase = ['OWNER', 'ADMIN'].includes(membership.role)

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
    include: {
      client: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  return (
    <div className="space-y-4">
      {canCreateCase ? (
        <Card>
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-950">Crear caso</h2>
            <p className="mt-1 text-sm text-slate-600">
              Registra un expediente juridico minimo dentro de la organizacion actual.
            </p>
          </div>

          {params?.message ? (
            <p className="mb-4 rounded border border-[#e5ded2] bg-[#f6f3ee] px-3 py-2 text-sm text-slate-700">
              {params.message}
            </p>
          ) : null}

          <form action={createLegalCase} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Numero interno</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="internalNumber"
                  required
                  type="text"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Titulo</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="title"
                  required
                  type="text"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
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
                <span className="text-sm font-medium text-slate-700">Prioridad</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue="MEDIUM"
                  name="priority"
                >
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Area legal</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="legalArea"
                  type="text"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Tipo de caso</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="caseType"
                  type="text"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Juzgado o autoridad</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="court"
                  type="text"
                />
              </label>
            </div>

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
                Crear caso
              </button>
            </div>
          </form>
        </Card>
      ) : null}

      {cases.length > 0 ? (
        cases.map((legalCase) => (
          <Card key={legalCase.id}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase text-[#b8944d]">
                  {legalCase.internalNumber}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-950">{legalCase.title}</h2>
                {legalCase.client ? (
                  <p className="mt-1 text-sm text-slate-600">Cliente: {legalCase.client.displayName}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium uppercase">
                  <span className="rounded border border-[#e5ded2] bg-[#f6f3ee] px-2 py-1 text-slate-700">
                    {legalCase.status}
                  </span>
                  <span className="rounded border border-[#e5ded2] bg-white px-2 py-1 text-slate-700">
                    {legalCase.priority}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:items-end">
                <p className="text-sm text-slate-500">
                  Creado el{' '}
                  {legalCase.createdAt.toLocaleDateString('es-SV', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })}
                </p>
                {canDeleteCase ? (
                  <form action={deleteLegalCase}>
                    <input name="caseId" type="hidden" value={legalCase.id} />
                    <button
                      className="h-8 rounded border border-[#e5ded2] px-3 text-xs font-medium text-slate-600 hover:border-[#b8944d] hover:text-slate-950"
                      type="submit"
                    >
                      Eliminar
                    </button>
                  </form>
                ) : null}
              </div>
            </div>

            {legalCase.legalArea || legalCase.court ? (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                {legalCase.legalArea ? (
                  <div>
                    <dt className="font-medium text-slate-500">Area legal</dt>
                    <dd className="mt-1 text-slate-950">{legalCase.legalArea}</dd>
                  </div>
                ) : null}
                {legalCase.court ? (
                  <div>
                    <dt className="font-medium text-slate-500">Juzgado o autoridad</dt>
                    <dd className="mt-1 text-slate-950">{legalCase.court}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {canEditCase ? (
              <form action={updateLegalCase} className="mt-5 border-t border-[#e5ded2] pt-4">
              <input name="caseId" type="hidden" value={legalCase.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Numero interno</span>
                  <input
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={legalCase.internalNumber}
                    name="internalNumber"
                    required
                    type="text"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Titulo</span>
                  <input
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={legalCase.title}
                    name="title"
                    required
                    type="text"
                  />
                </label>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Cliente</span>
                  <select
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={legalCase.clientId ?? ''}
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
                  <span className="text-sm font-medium text-slate-700">Prioridad</span>
                  <select
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={legalCase.priority}
                    name="priority"
                  >
                    {CASE_PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Area legal</span>
                  <input
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={legalCase.legalArea ?? ''}
                    name="legalArea"
                    type="text"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Tipo de caso</span>
                  <input
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={legalCase.caseType ?? ''}
                    name="caseType"
                    type="text"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Juzgado o autoridad</span>
                  <input
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={legalCase.court ?? ''}
                    name="court"
                    type="text"
                  />
                </label>
              </div>

              <label className="mt-4 block">
                <span className="text-sm font-medium text-slate-700">Descripcion</span>
                <textarea
                  className="mt-1 min-h-20 w-full rounded border border-[#e5ded2] px-3 py-2 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue={legalCase.description ?? ''}
                  name="description"
                />
              </label>

              <div className="mt-4">
                <button
                  className="h-9 rounded bg-[#172033] px-4 text-sm font-semibold text-white"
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
          <p className="text-sm leading-6 text-slate-600">No hay casos registrados todavia.</p>
        </Card>
      )}
    </div>
  )
}
