import type { CalendarEventType } from '@prisma/client'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { getCurrentUserContext } from '@/lib/current-user'
import { formatDateTimeLocal, parseDateTimeInput } from '@/lib/date-utils'
import { asString, isOneOf, optionalString, redirectWithMessage } from '@/lib/form-utils'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

type CalendarPageProps = {
  searchParams?: Promise<{
    message?: string
  }>
}

const CALENDAR_EVENT_TYPES = [
  'HEARING',
  'MEETING',
  'DEADLINE',
  'CLIENT_APPOINTMENT',
  'INTERNAL_TASK',
  'OTHER',
] as const

function isCalendarEventType(value: string): value is CalendarEventType {
  return isOneOf(value, CALENDAR_EVENT_TYPES)
}

async function createCalendarEvent(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const title = asString(formData.get('title'))
  const type = asString(formData.get('type')) || 'OTHER'
  const caseId = asString(formData.get('caseId'))
  const startsAtValue = asString(formData.get('startsAt'))
  const endsAtValue = asString(formData.get('endsAt'))
  const location = asString(formData.get('location'))
  const description = asString(formData.get('description'))

  if (!title) {
    redirectWithMessage('/calendar', 'Ingresa el titulo del evento.')
  }

  if (!isCalendarEventType(type)) {
    redirectWithMessage('/calendar', 'Selecciona un tipo de evento valido.')
  }

  if (!startsAtValue) {
    redirectWithMessage('/calendar', 'Ingresa la fecha y hora de inicio.')
  }

  const startsAt = parseDateTimeInput(startsAtValue)

  if (!startsAt) {
    return redirectWithMessage('/calendar', 'Ingresa un inicio valido.')
  }

  const endsAt = parseDateTimeInput(endsAtValue)

  if (endsAt === null) {
    redirectWithMessage('/calendar', 'Ingresa un fin valido.')
  }

  if (endsAt && endsAt < startsAt) {
    redirectWithMessage('/calendar', 'El fin no puede ser anterior al inicio.')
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
      return redirectWithMessage('/calendar', 'Selecciona un caso valido.')
    }

    validCaseId = legalCase.id
  }

  await prisma.calendarEvent.create({
    data: {
      organizationId: organization.id,
      createdById: user.id,
      caseId: validCaseId,
      title,
      type: type as CalendarEventType,
      startsAt,
      endsAt,
      location: optionalString(location),
      description: optionalString(description),
    },
  })

  revalidatePath('/calendar')
  redirect('/calendar')
}

async function updateCalendarEvent(formData: FormData) {
  'use server'

  const { organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const eventId = asString(formData.get('eventId'))
  const title = asString(formData.get('title'))
  const type = asString(formData.get('type')) || 'OTHER'
  const caseId = asString(formData.get('caseId'))
  const startsAtValue = asString(formData.get('startsAt'))
  const endsAtValue = asString(formData.get('endsAt'))
  const location = asString(formData.get('location'))
  const description = asString(formData.get('description'))

  if (!eventId) {
    redirectWithMessage('/calendar', 'Selecciona un evento valido.')
  }

  if (!title) {
    redirectWithMessage('/calendar', 'Ingresa el titulo del evento.')
  }

  if (!isCalendarEventType(type)) {
    redirectWithMessage('/calendar', 'Selecciona un tipo de evento valido.')
  }

  if (!startsAtValue) {
    redirectWithMessage('/calendar', 'Ingresa la fecha y hora de inicio.')
  }

  const startsAt = parseDateTimeInput(startsAtValue)

  if (!startsAt) {
    return redirectWithMessage('/calendar', 'Ingresa un inicio valido.')
  }

  const endsAt = parseDateTimeInput(endsAtValue)

  if (endsAt === null) {
    redirectWithMessage('/calendar', 'Ingresa un fin valido.')
  }

  if (endsAt && endsAt < startsAt) {
    redirectWithMessage('/calendar', 'El fin no puede ser anterior al inicio.')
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
      return redirectWithMessage('/calendar', 'Selecciona un caso valido.')
    }

    validCaseId = legalCase.id
  }

  await prisma.calendarEvent.updateMany({
    where: {
      id: eventId,
      organizationId: organization.id,
      deletedAt: null,
    },
    data: {
      title,
      type: type as CalendarEventType,
      caseId: validCaseId,
      startsAt,
      endsAt: endsAt ?? null,
      location: optionalString(location) ?? null,
      description: optionalString(description) ?? null,
    },
  })

  revalidatePath('/calendar')
  redirect('/calendar')
}

async function deleteCalendarEvent(formData: FormData) {
  'use server'

  const { organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER'],
  })
  const eventId = asString(formData.get('eventId'))

  if (!eventId) {
    redirectWithMessage('/calendar', 'Selecciona un evento valido.')
  }

  await prisma.calendarEvent.updateMany({
    where: {
      id: eventId,
      organizationId: organization.id,
      deletedAt: null,
    },
    data: {
      deletedAt: new Date(),
    },
  })

  revalidatePath('/calendar')
  redirect('/calendar')
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const { membership, organization } = await getCurrentUserContext()
  const params = await searchParams
  const canCreateCalendarEvent = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(
    membership.role,
  )
  const canEditCalendarEvent = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(
    membership.role,
  )
  const canDeleteCalendarEvent = ['OWNER', 'ADMIN', 'LAWYER'].includes(membership.role)

  const cases = await prisma.legalCase.findMany({
    where: {
      organizationId: organization.id,
      deletedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  const events = await prisma.calendarEvent.findMany({
    where: {
      organizationId: organization.id,
      deletedAt: null,
    },
    include: {
      case: true,
    },
    orderBy: {
      startsAt: 'asc',
    },
  })

  return (
    <div className="space-y-4">
      {canCreateCalendarEvent ? (
        <Card>
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-950">Crear evento</h2>
            <p className="mt-1 text-sm text-slate-600">
              Registra audiencias, reuniones, plazos y recordatorios del despacho.
            </p>
          </div>

          {params?.message ? (
            <p className="mb-4 rounded border border-[#e5ded2] bg-[#f6f3ee] px-3 py-2 text-sm text-slate-700">
              {params.message}
            </p>
          ) : null}

          <form action={createCalendarEvent} className="grid gap-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Titulo</span>
              <input
                className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                name="title"
                required
                type="text"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Tipo</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue="OTHER"
                  name="type"
                >
                  {CALENDAR_EVENT_TYPES.map((eventType) => (
                    <option key={eventType} value={eventType}>
                      {eventType}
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

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Inicio</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="startsAt"
                  required
                  type="datetime-local"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Fin</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="endsAt"
                  type="datetime-local"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Ubicacion</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="location"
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
                Crear evento
              </button>
            </div>
          </form>
        </Card>
      ) : null}

      {events.length > 0 ? (
        events.map((event) => (
          <Card key={event.id}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">{event.title}</h2>
                {event.case ? (
                  <p className="mt-1 text-sm text-slate-600">
                    Caso: {event.case.internalNumber} - {event.case.title}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium uppercase">
                  <span className="rounded border border-[#e5ded2] bg-[#f6f3ee] px-2 py-1 text-slate-700">
                    {event.type}
                  </span>
                </div>
              </div>

              <div className="space-y-1 text-sm text-slate-500 sm:text-right">
                <p>
                  Inicio:{' '}
                  {event.startsAt.toLocaleString('es-SV', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
                {event.endsAt ? (
                  <p>
                    Fin:{' '}
                    {event.endsAt.toLocaleString('es-SV', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                ) : null}
              </div>
            </div>

            {event.location || event.description ? (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                {event.location ? (
                  <div>
                    <dt className="font-medium text-slate-500">Ubicacion</dt>
                    <dd className="mt-1 text-slate-950">{event.location}</dd>
                  </div>
                ) : null}
                {event.description ? (
                  <div>
                    <dt className="font-medium text-slate-500">Descripcion</dt>
                    <dd className="mt-1 text-slate-950">{event.description}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {canEditCalendarEvent ? (
              <form action={updateCalendarEvent} className="mt-5 grid gap-3 border-t border-[#e5ded2] pt-4">
              <input name="eventId" type="hidden" value={event.id} />

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Titulo</span>
                  <input
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={event.title}
                    name="title"
                    required
                    type="text"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Tipo</span>
                  <select
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={event.type}
                    name="type"
                  >
                    {CALENDAR_EVENT_TYPES.map((eventType) => (
                      <option key={eventType} value={eventType}>
                        {eventType}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Caso</span>
                  <select
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={event.caseId ?? ''}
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
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Inicio</span>
                  <input
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={formatDateTimeLocal(event.startsAt)}
                    name="startsAt"
                    required
                    type="datetime-local"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Fin</span>
                  <input
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={formatDateTimeLocal(event.endsAt)}
                    name="endsAt"
                    type="datetime-local"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Ubicacion</span>
                  <input
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={event.location ?? ''}
                    name="location"
                    type="text"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">Descripcion</span>
                  <input
                    className="mt-1 h-9 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={event.description ?? ''}
                    name="description"
                    type="text"
                  />
                </label>
              </div>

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

            {canDeleteCalendarEvent ? (
              <form action={deleteCalendarEvent} className="mt-4">
                <input name="eventId" type="hidden" value={event.id} />
                <button
                  className="rounded border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                  type="submit"
                >
                  Eliminar
                </button>
              </form>
            ) : null}
          </Card>
        ))
      ) : (
        <Card>
          <p className="text-sm leading-6 text-slate-600">No hay eventos registrados todavia.</p>
        </Card>
      )}
    </div>
  )
}
