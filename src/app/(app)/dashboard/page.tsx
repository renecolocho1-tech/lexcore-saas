import { Card } from '@/components/ui/card'
import { getCurrentUserContext } from '@/lib/current-user'
import { prisma } from '@/lib/prisma'

export default async function DashboardPage() {
  const { organization } = await getCurrentUserContext()
  const now = new Date()

  const [
    activeClients,
    activeCases,
    pendingTasks,
    upcomingEvents,
    activeDocuments,
    upcomingCalendarEvents,
  ] =
    await Promise.all([
      prisma.client.count({
        where: {
          organizationId: organization.id,
          deletedAt: null,
          status: 'ACTIVE',
        },
      }),
      prisma.legalCase.count({
        where: {
          organizationId: organization.id,
          deletedAt: null,
          status: {
            in: ['OPEN', 'IN_PROGRESS', 'ON_HOLD'],
          },
        },
      }),
      prisma.task.count({
        where: {
          organizationId: organization.id,
          deletedAt: null,
          status: {
            in: ['TODO', 'IN_PROGRESS'],
          },
        },
      }),
      prisma.calendarEvent.count({
        where: {
          organizationId: organization.id,
          deletedAt: null,
          startsAt: {
            gte: now,
          },
        },
      }),
      prisma.document.count({
        where: {
          organizationId: organization.id,
          deletedAt: null,
          status: {
            in: ['DRAFT', 'FINAL'],
          },
        },
      }),
      prisma.calendarEvent.findMany({
        where: {
          organizationId: organization.id,
          deletedAt: null,
          startsAt: {
            gte: now,
          },
        },
        orderBy: {
          startsAt: 'asc',
        },
        take: 5,
        select: {
          id: true,
          title: true,
          type: true,
          startsAt: true,
        },
      }),
    ])

  const metrics = [
    { label: 'Clientes activos', value: activeClients },
    { label: 'Expedientes activos', value: activeCases },
    { label: 'Tareas pendientes', value: pendingTasks },
    { label: 'Eventos proximos', value: upcomingEvents },
    { label: 'Documentos activos', value: activeDocuments },
  ]

  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {metrics.map((metric) => (
          <Card key={metric.label}>
            <p className="text-sm text-slate-500">{metric.label}</p>
            <strong className="mt-3 block text-3xl text-slate-950">{metric.value}</strong>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <h2 className="text-lg font-semibold text-slate-950">Proximos eventos</h2>
        {upcomingCalendarEvents.length > 0 ? (
          <ul className="mt-4 divide-y divide-[#e5ded2]">
            {upcomingCalendarEvents.map((event) => (
              <li key={event.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-medium text-slate-950">{event.title}</p>
                    <p className="mt-1 text-xs font-semibold uppercase text-[#b8944d]">
                      {event.type}
                    </p>
                  </div>
                  <time className="text-sm text-slate-500" dateTime={event.startsAt.toISOString()}>
                    {event.startsAt.toLocaleString('es-SV', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm leading-6 text-slate-600">
            No hay eventos proximos registrados.
          </p>
        )}
      </Card>
    </>
  )
}
