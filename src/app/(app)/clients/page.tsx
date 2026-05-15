import type { ClientType } from '@prisma/client'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { createAuditLog } from '@/lib/audit-log'
import { getCurrentUserContext } from '@/lib/current-user'
import { asString, optionalString, redirectWithMessage } from '@/lib/form-utils'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

type ClientsPageProps = {
  searchParams?: Promise<{
    message?: string
  }>
}

async function createClient(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const displayName = asString(formData.get('displayName'))
  const type = asString(formData.get('type'))
  const email = asString(formData.get('email')).toLowerCase()
  const phone = asString(formData.get('phone'))
  const mobile = asString(formData.get('mobile'))
  const notes = asString(formData.get('notes'))

  if (!displayName) {
    redirectWithMessage('/clients', 'Ingresa el nombre del cliente.')
  }

  if (type !== 'PERSON' && type !== 'COMPANY') {
    redirectWithMessage('/clients', 'Selecciona un tipo de cliente valido.')
  }

  const client = await prisma.client.create({
    data: {
      organizationId: organization.id,
      displayName,
      type: type as ClientType,
      email: optionalString(email),
      phone: optionalString(phone),
      mobile: optionalString(mobile),
      notes: optionalString(notes),
    },
  })

  await createAuditLog({
    action: 'CREATE',
    entityId: client.id,
    entityType: 'Client',
    metadata: {
      displayName,
      type,
    },
    organizationId: organization.id,
    userId: user.id,
  })

  revalidatePath('/clients')
  redirect('/clients')
}

async function deleteClient(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const clientId = asString(formData.get('clientId'))

  if (!clientId) {
    redirectWithMessage('/clients', 'Selecciona un cliente para eliminar.')
  }

  const result = await prisma.client.updateMany({
    where: {
      id: clientId,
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
      entityId: clientId,
      entityType: 'Client',
      organizationId: organization.id,
      userId: user.id,
    })
  }

  revalidatePath('/clients')
  redirect('/clients')
}

async function updateClient(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const clientId = asString(formData.get('clientId'))
  const displayName = asString(formData.get('displayName'))
  const type = asString(formData.get('type'))
  const email = asString(formData.get('email')).toLowerCase()
  const phone = asString(formData.get('phone'))
  const mobile = asString(formData.get('mobile'))
  const notes = asString(formData.get('notes'))

  if (!clientId) {
    redirectWithMessage('/clients', 'Selecciona un cliente para editar.')
  }

  if (!displayName) {
    redirectWithMessage('/clients', 'Ingresa el nombre del cliente.')
  }

  if (type !== 'PERSON' && type !== 'COMPANY') {
    redirectWithMessage('/clients', 'Selecciona un tipo de cliente valido.')
  }

  const result = await prisma.client.updateMany({
    where: {
      id: clientId,
      organizationId: organization.id,
      deletedAt: null,
    },
    data: {
      displayName,
      type: type as ClientType,
      email: optionalString(email),
      phone: optionalString(phone),
      mobile: optionalString(mobile),
      notes: optionalString(notes),
    },
  })

  if (result.count > 0) {
    await createAuditLog({
      action: 'UPDATE',
      entityId: clientId,
      entityType: 'Client',
      metadata: {
        displayName,
        type,
      },
      organizationId: organization.id,
      userId: user.id,
    })
  }

  revalidatePath('/clients')
  redirect('/clients')
}

export default async function ClientsPage({ searchParams }: ClientsPageProps) {
  const { membership, organization } = await getCurrentUserContext()
  const params = await searchParams
  const canCreateClient = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(membership.role)
  const canEditClient = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(membership.role)
  const canDeleteClient = ['OWNER', 'ADMIN'].includes(membership.role)

  const clients = await prisma.client.findMany({
    where: {
      organizationId: organization.id,
      deletedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  return (
    <div className="space-y-4">
      {canCreateClient ? (
        <Card>
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-950">Crear cliente</h2>
            <p className="mt-1 text-sm text-slate-600">
              Registra una persona natural o juridica para la organizacion actual.
            </p>
          </div>

          {params?.message ? (
            <p className="mb-4 rounded border border-[#e5ded2] bg-[#f6f3ee] px-3 py-2 text-sm text-slate-700">
              {params.message}
            </p>
          ) : null}

          <form action={createClient} className="grid gap-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Nombre visible del cliente</span>
              <input
                className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                name="displayName"
                required
                type="text"
              />
            </label>

            <fieldset>
              <legend className="text-sm font-medium text-slate-700">Tipo</legend>
              <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input defaultChecked name="type" type="radio" value="PERSON" />
                  PERSON
                </label>
                <label className="flex items-center gap-2">
                  <input name="type" type="radio" value="COMPANY" />
                  COMPANY
                </label>
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Email</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="email"
                  type="email"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Telefono</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="phone"
                  type="tel"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Movil</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="mobile"
                  type="tel"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Notas</span>
              <textarea
                className="mt-1 min-h-24 w-full rounded border border-[#e5ded2] px-3 py-2 text-sm outline-none focus:border-[#b8944d]"
                name="notes"
              />
            </label>

            <div>
              <button
                className="h-10 rounded bg-[#172033] px-4 text-sm font-semibold text-white"
                type="submit"
              >
                Crear cliente
              </button>
            </div>
          </form>
        </Card>
      ) : null}

      {clients.length > 0 ? (
        clients.map((client) => (
          <Card key={client.id}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">{client.displayName}</h2>
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium uppercase">
                  <span className="rounded border border-[#e5ded2] bg-[#f6f3ee] px-2 py-1 text-slate-700">
                    {client.type}
                  </span>
                  <span className="rounded border border-[#e5ded2] bg-white px-2 py-1 text-slate-700">
                    {client.status}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:items-end">
                <p className="text-sm text-slate-500">
                  Creado el{' '}
                  {client.createdAt.toLocaleDateString('es-SV', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })}
                </p>
                {canDeleteClient ? (
                  <form action={deleteClient}>
                    <input name="clientId" type="hidden" value={client.id} />
                    <button
                      className="rounded border border-[#e5ded2] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      type="submit"
                    >
                      Eliminar
                    </button>
                  </form>
                ) : null}
              </div>
            </div>

            {client.email || client.phone || client.mobile ? (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                {client.email ? (
                  <div>
                    <dt className="font-medium text-slate-500">Email</dt>
                    <dd className="mt-1 text-slate-950">{client.email}</dd>
                  </div>
                ) : null}
                {client.phone ? (
                  <div>
                    <dt className="font-medium text-slate-500">Telefono</dt>
                    <dd className="mt-1 text-slate-950">{client.phone}</dd>
                  </div>
                ) : null}
                {client.mobile ? (
                  <div>
                    <dt className="font-medium text-slate-500">Movil</dt>
                    <dd className="mt-1 text-slate-950">{client.mobile}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {client.notes ? (
              <div className="mt-4 border-t border-[#e5ded2] pt-4 text-sm">
                <p className="font-medium text-slate-500">Notas</p>
                <p className="mt-1 leading-6 text-slate-700">{client.notes}</p>
              </div>
            ) : null}

            {canEditClient ? (
              <form action={updateClient} className="mt-5 border-t border-[#e5ded2] pt-5">
                <input name="clientId" type="hidden" value={client.id} />
                <div className="grid gap-4">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Nombre visible</span>
                    <input
                      className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                      defaultValue={client.displayName}
                      name="displayName"
                      required
                      type="text"
                    />
                  </label>

                  <fieldset>
                    <legend className="text-sm font-medium text-slate-700">Tipo</legend>
                    <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-700">
                      <label className="flex items-center gap-2">
                        <input
                          defaultChecked={client.type === 'PERSON'}
                          name="type"
                          type="radio"
                          value="PERSON"
                        />
                        PERSON
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          defaultChecked={client.type === 'COMPANY'}
                          name="type"
                          type="radio"
                          value="COMPANY"
                        />
                        COMPANY
                      </label>
                    </div>
                  </fieldset>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Email</span>
                      <input
                        className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                        defaultValue={client.email ?? ''}
                        name="email"
                        type="email"
                      />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Telefono</span>
                      <input
                        className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                        defaultValue={client.phone ?? ''}
                        name="phone"
                        type="tel"
                      />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium text-slate-700">Movil</span>
                      <input
                        className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                        defaultValue={client.mobile ?? ''}
                        name="mobile"
                        type="tel"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Notas</span>
                    <textarea
                      className="mt-1 min-h-20 w-full rounded border border-[#e5ded2] px-3 py-2 text-sm outline-none focus:border-[#b8944d]"
                      defaultValue={client.notes ?? ''}
                      name="notes"
                    />
                  </label>

                  <div>
                    <button
                      className="h-10 rounded border border-[#172033] bg-white px-4 text-sm font-semibold text-[#172033] transition hover:bg-[#172033] hover:text-white"
                      type="submit"
                    >
                      Guardar cambios
                    </button>
                  </div>
                </div>
              </form>
            ) : null}
          </Card>
        ))
      ) : (
        <Card>
          <p className="text-sm leading-6 text-slate-600">No hay clientes registrados todavia.</p>
        </Card>
      )}
    </div>
  )
}
