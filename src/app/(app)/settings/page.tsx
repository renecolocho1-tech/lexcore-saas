import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { createAuditLog } from '@/lib/audit-log'
import { getCurrentUserContext } from '@/lib/current-user'
import { asString, isOneOf, redirectWithMessage } from '@/lib/form-utils'
import {
  canChangeMemberRole,
  canDeactivateMember,
  canManageMembers,
} from '@/lib/member-permissions'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import {
  createOrganizationInvitation,
  revokeOrganizationInvitation,
} from './invitations-actions'
import { deactivateMember, updateMemberRole } from './member-actions'

type SettingsPageProps = {
  searchParams?: Promise<{
    invitationLink?: string
    message?: string
  }>
}

const INVITATION_ROLES = ['ADMIN', 'LAWYER', 'ASSISTANT', 'READ_ONLY'] as const
const MEMBERSHIP_ROLES = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT', 'READ_ONLY'] as const
const OPERATIONAL_MEMBERSHIP_ROLES = ['LAWYER', 'ASSISTANT', 'READ_ONLY'] as const
const COUNTRY_OPTIONS = ['SV', 'GT', 'HN', 'NI', 'CR', 'PA', 'US'] as const
const CURRENCY_OPTIONS = ['USD', 'GTQ', 'HNL', 'NIO', 'CRC', 'PAB'] as const
const TIMEZONE_OPTIONS = [
  'America/El_Salvador',
  'America/Guatemala',
  'America/Tegucigalpa',
  'America/Managua',
  'America/Costa_Rica',
  'America/Panama',
  'America/New_York',
  'America/Los_Angeles',
] as const

async function updateOrganizationSettings(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const name = asString(formData.get('name'))
  const country = asString(formData.get('country'))
  const currency = asString(formData.get('currency'))
  const timezone = asString(formData.get('timezone'))

  if (!name) {
    redirectWithMessage('/settings', 'Ingresa el nombre de la organización.')
  }

  if (!isOneOf(country, COUNTRY_OPTIONS)) {
    redirectWithMessage('/settings', 'Selecciona un país válido.')
  }

  if (!isOneOf(currency, CURRENCY_OPTIONS)) {
    redirectWithMessage('/settings', 'Selecciona una moneda válida.')
  }

  if (!isOneOf(timezone, TIMEZONE_OPTIONS)) {
    redirectWithMessage('/settings', 'Selecciona una zona horaria válida.')
  }

  const hasChanges =
    organization.name !== name ||
    organization.country !== country ||
    organization.currency !== currency ||
    organization.timezone !== timezone

  if (!hasChanges) {
    redirect('/settings?message=No%20hay%20cambios%20para%20guardar.')
  }

  const result = await prisma.organization.updateMany({
    where: {
      id: organization.id,
      deletedAt: null,
    },
    data: {
      country,
      currency,
      name,
      timezone,
    },
  })

  if (result.count === 0) {
    redirectWithMessage('/settings', 'No se pudo actualizar la organización.')
  }

  const auditMetadata: Record<string, string> = {}

  if (organization.name !== name) {
    auditMetadata.previousName = organization.name
    auditMetadata.newName = name
  }

  if (organization.country !== country) {
    auditMetadata.previousCountry = organization.country
    auditMetadata.newCountry = country
  }

  if (organization.currency !== currency) {
    auditMetadata.previousCurrency = organization.currency
    auditMetadata.newCurrency = currency
  }

  if (organization.timezone !== timezone) {
    auditMetadata.previousTimezone = organization.timezone
    auditMetadata.newTimezone = timezone
  }

  await createAuditLog({
    action: 'UPDATE',
    entityId: organization.id,
    entityType: 'Organization',
    metadata: auditMetadata,
    organizationId: organization.id,
    userId: user.id,
  })

  revalidatePath('/settings')
  revalidatePath('/settings/audit')
  revalidatePath('/dashboard')
  redirect('/settings?message=Datos%20de%20la%20organización%20actualizados.')
}

async function updateUserProfile(formData: FormData) {
  'use server'

  const { user, organization } = await getCurrentUserContext()
  const name = asString(formData.get('name'))

  if (!name) {
    redirectWithMessage('/settings', 'Ingresa el nombre del usuario.')
  }

  if (user.name === name) {
    redirect('/settings?message=No%20hay%20cambios%20para%20guardar.')
  }

  const result = await prisma.user.updateMany({
    where: {
      id: user.id,
      deletedAt: null,
    },
    data: {
      name,
    },
  })

  if (result.count === 0) {
    redirectWithMessage('/settings', 'No se pudo actualizar tu perfil.')
  }

  await createAuditLog({
    action: 'UPDATE',
    entityId: user.id,
    entityType: 'User',
    metadata: {
      newName: name,
      previousName: user.name,
    },
    organizationId: organization.id,
    userId: user.id,
  })

  revalidatePath('/settings')
  revalidatePath('/settings/audit')
  revalidatePath('/dashboard')
  redirect('/settings?message=Perfil%20actualizado.')
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const { user, membership, organization } = await getCurrentUserContext()
  const params = await searchParams
  const canEditSettings = ['OWNER', 'ADMIN'].includes(membership.role)
  const canManageOrganizationMembers = canManageMembers(membership.role)
  const generatedInvitationLink = canEditSettings ? params?.invitationLink : undefined
  const availableInvitationRoles =
    membership.role === 'OWNER' ? ['OWNER', ...INVITATION_ROLES] : OPERATIONAL_MEMBERSHIP_ROLES
  const now = new Date()

  const members = await prisma.membership.findMany({
    where: {
      organizationId: organization.id,
      deletedAt: null,
      user: {
        deletedAt: null,
      },
    },
    include: {
      user: true,
    },
    orderBy: [
      {
        role: 'asc',
      },
      {
        createdAt: 'asc',
      },
    ],
  })
  const activeOwnerCount = members.filter((member) => member.role === 'OWNER').length

  const pendingInvitations = await prisma.organizationInvitation.findMany({
    where: {
      organizationId: organization.id,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: {
        gt: now,
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    select: {
      id: true,
      email: true,
      role: true,
      expiresAt: true,
      createdAt: true,
    },
  })

  return (
    <div className="space-y-4">
      {params?.message ? (
        <Card>
          <p className="text-sm leading-6 text-slate-700">{params.message}</p>
        </Card>
      ) : null}

      <Card>
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-950">Mi perfil</h2>
          <p className="mt-1 text-sm text-slate-600">
            Actualiza tu nombre visible. El email, rol y organización son de solo lectura.
          </p>
        </div>

        <form action={updateUserProfile} className="grid gap-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Nombre</span>
            <input
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
              defaultValue={user.name}
              name="name"
              required
              type="text"
            />
          </label>

          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-medium text-slate-500">Email</dt>
              <dd className="mt-1 text-slate-950">{user.email}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Rol</dt>
              <dd className="mt-1 text-slate-950">{membership.role}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Organización</dt>
              <dd className="mt-1 text-slate-950">{organization.name}</dd>
            </div>
          </dl>

          <div>
            <button
              className="h-10 rounded bg-[#172033] px-4 text-sm font-semibold text-white"
              type="submit"
            >
              Guardar perfil
            </button>
          </div>
        </form>
      </Card>

      <Card>
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-950">Datos de la organización</h2>
          <p className="mt-1 text-sm text-slate-600">
            Gestiona la información básica visible para la organización actual.
          </p>
        </div>

        {canEditSettings ? (
          <form action={updateOrganizationSettings} className="grid gap-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Nombre de la organización</span>
              <input
                className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                defaultValue={organization.name}
                name="name"
                required
                type="text"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">País</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue={organization.country}
                  name="country"
                >
                  {COUNTRY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Moneda</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue={organization.currency}
                  name="currency"
                >
                  {CURRENCY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-700">Zona horaria</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue={organization.timezone}
                  name="timezone"
                >
                  {TIMEZONE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="font-medium text-slate-500">Status</dt>
                <dd className="mt-1 text-slate-950">{organization.status}</dd>
              </div>
            </dl>

            <div>
              <button
                className="h-10 rounded bg-[#172033] px-4 text-sm font-semibold text-white"
                type="submit"
              >
                Guardar organización
              </button>
            </div>
          </form>
        ) : (
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-medium text-slate-500">Nombre</dt>
              <dd className="mt-1 text-slate-950">{organization.name}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Status</dt>
              <dd className="mt-1 text-slate-950">{organization.status}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">País</dt>
              <dd className="mt-1 text-slate-950">{organization.country}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Moneda</dt>
              <dd className="mt-1 text-slate-950">{organization.currency}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-500">Zona horaria</dt>
              <dd className="mt-1 text-slate-950">{organization.timezone}</dd>
            </div>
          </dl>
        )}
      </Card>

      <Card>
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-950">Miembros de la organización</h2>
          <p className="mt-1 text-sm text-slate-600">
            Usuarios activos vinculados a la organización actual.
          </p>
        </div>

        {members.length > 0 ? (
          <div className="divide-y divide-[#e5ded2]">
            {members.map((member) => (
              <div
                className="grid gap-3 py-3 text-sm first:pt-0 last:pb-0 sm:grid-cols-[1fr_auto]"
                key={member.id}
              >
                <div className="grid gap-2 sm:grid-cols-4">
                  <div>
                    <p className="font-medium text-slate-950">{member.user.name}</p>
                    {member.title ? <p className="mt-1 text-xs text-slate-500">{member.title}</p> : null}
                  </div>
                  <p className="text-slate-700 sm:col-span-2">{member.user.email}</p>
                  <p className="font-medium text-slate-700">{member.role}</p>
                </div>

                {(() => {
                  const isLastActiveOwner =
                    member.role === 'OWNER' && activeOwnerCount <= 1
                  const roleOptions =
                    membership.role === 'OWNER'
                      ? MEMBERSHIP_ROLES
                      : OPERATIONAL_MEMBERSHIP_ROLES
                  const availableRoleOptions = roleOptions.filter((role) => {
                    if (
                      member.role === 'OWNER' &&
                      role !== 'OWNER' &&
                      activeOwnerCount <= 1
                    ) {
                      return false
                    }

                    return canChangeMemberRole(membership.role, member.role, role)
                  })
                  const canDeactivateThisMember =
                    canManageOrganizationMembers &&
                    !isLastActiveOwner &&
                    canDeactivateMember(membership.role, member.role)

                  return canManageOrganizationMembers &&
                    (availableRoleOptions.length > 0 || canDeactivateThisMember) ? (
                    <div className="flex flex-wrap items-end gap-2">
                      {availableRoleOptions.length > 0 ? (
                        <form action={updateMemberRole} className="flex flex-wrap items-end gap-2">
                          <input name="membershipId" type="hidden" value={member.id} />
                          <label className="block">
                            <span className="sr-only">Rol</span>
                            <select
                              className="h-8 rounded border border-[#e5ded2] bg-white px-2 text-xs outline-none focus:border-[#b8944d]"
                              defaultValue={member.role}
                              name="role"
                            >
                              {availableRoleOptions.map((role) => (
                                <option key={role} value={role}>
                                  {role}
                                </option>
                              ))}
                            </select>
                          </label>
                          <button
                            className="h-8 rounded border border-[#172033] bg-white px-3 text-xs font-semibold text-[#172033]"
                            type="submit"
                          >
                            Cambiar rol
                          </button>
                        </form>
                      ) : null}

                      {canDeactivateThisMember ? (
                        <form action={deactivateMember}>
                          <input name="membershipId" type="hidden" value={member.id} />
                          <button
                            className="h-8 rounded border border-red-200 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                            type="submit"
                          >
                            Desactivar
                          </button>
                        </form>
                      ) : null}
                    </div>
                  ) : null
                })()}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm leading-6 text-slate-600">No hay miembros activos.</p>
        )}
      </Card>

      <Card>
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-950">Invitaciones pendientes</h2>
          <p className="mt-1 text-sm text-slate-600">
            Invitaciones activas que todavía no han sido aceptadas ni revocadas.
          </p>
        </div>

        {canEditSettings ? (
          <div className="mb-5 grid gap-4 border-b border-[#e5ded2] pb-5">
            {generatedInvitationLink ? (
              <div className="rounded border border-[#d8c395] bg-[#fffaf0] p-4">
                <p className="text-sm font-semibold text-slate-950">
                  Enlace de invitación generado. Cópialo ahora; no se volverá a mostrar.
                </p>
                <input
                  className="mt-3 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm text-slate-700 outline-none"
                  readOnly
                  type="text"
                  value={generatedInvitationLink}
                />
              </div>
            ) : null}

            <form action={createOrganizationInvitation} className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block sm:col-span-2">
                  <span className="text-sm font-medium text-slate-700">Email</span>
                  <input
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    name="email"
                    required
                    type="email"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Rol</span>
                  <select
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                    name="role"
                  >
                    {availableInvitationRoles.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div>
                <button
                  className="h-10 rounded bg-[#172033] px-4 text-sm font-semibold text-white"
                  type="submit"
                >
                  Enviar invitación
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {pendingInvitations.length > 0 ? (
          <div className="divide-y divide-[#e5ded2]">
            {pendingInvitations.map((invitation) => {
              const canRevokeInvitation =
                canEditSettings &&
                (membership.role === 'OWNER' ||
                  (invitation.role !== 'OWNER' && invitation.role !== 'ADMIN'))

              return (
                <div
                  className="grid gap-3 py-3 text-sm first:pt-0 last:pb-0 sm:grid-cols-[1fr_auto]"
                  key={invitation.id}
                >
                  <div className="grid gap-2 sm:grid-cols-4">
                    <div className="sm:col-span-2">
                      <p className="font-medium text-slate-950">{invitation.email}</p>
                      <p className="mt-1 text-xs font-medium text-slate-500">{invitation.role}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase text-slate-500">Expira</p>
                      <p className="mt-1 text-slate-700">
                        {invitation.expiresAt.toLocaleDateString('es-SV', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase text-slate-500">Creada</p>
                      <p className="mt-1 text-slate-700">
                        {invitation.createdAt.toLocaleDateString('es-SV', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>

                  {canRevokeInvitation ? (
                    <form action={revokeOrganizationInvitation}>
                      <input name="invitationId" type="hidden" value={invitation.id} />
                      <button
                        className="h-8 rounded border border-red-200 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                        type="submit"
                      >
                        Revocar
                      </button>
                    </form>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : (
          <p className="text-sm leading-6 text-slate-600">No hay invitaciones pendientes.</p>
        )}
      </Card>

      {canEditSettings ? (
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Auditoría</h2>
              <p className="mt-1 text-sm text-slate-600">
                Consulta los eventos recientes registrados para esta organización.
              </p>
            </div>
            <Link
              className="inline-flex h-10 items-center justify-center rounded border border-[#e5ded2] bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              href="/settings/audit"
            >
              Ver auditoría
            </Link>
          </div>
        </Card>
      ) : null}
    </div>
  )
}
