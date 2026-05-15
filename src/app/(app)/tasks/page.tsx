import type { TaskPriority } from '@prisma/client'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { getCurrentUserContext } from '@/lib/current-user'
import { formatDateInput, parseDateInput } from '@/lib/date-utils'
import { asString, isOneOf, optionalString, redirectWithMessage } from '@/lib/form-utils'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

type TasksPageProps = {
  searchParams?: Promise<{
    message?: string
  }>
}

const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const

function isTaskPriority(value: string): value is TaskPriority {
  return isOneOf(value, TASK_PRIORITIES)
}

async function createTask(formData: FormData) {
  'use server'

  const { user, organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const title = asString(formData.get('title'))
  const description = asString(formData.get('description'))
  const caseId = asString(formData.get('caseId'))
  const priority = asString(formData.get('priority')) || 'MEDIUM'
  const dueDateValue = asString(formData.get('dueDate'))

  if (!title) {
    redirectWithMessage('/tasks', 'Ingresa el titulo de la tarea.')
  }

  if (!isTaskPriority(priority)) {
    redirectWithMessage('/tasks', 'Selecciona una prioridad valida.')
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
      return redirectWithMessage('/tasks', 'Selecciona un caso valido.')
    }

    validCaseId = legalCase.id
  }

  const dueDate = parseDateInput(dueDateValue)

  if (dueDate === null) {
    redirectWithMessage('/tasks', 'Ingresa una fecha limite valida.')
  }

  await prisma.task.create({
    data: {
      organizationId: organization.id,
      createdById: user.id,
      caseId: validCaseId,
      title,
      description: optionalString(description),
      priority: priority as TaskPriority,
      dueDate,
    },
  })

  revalidatePath('/tasks')
  redirect('/tasks')
}

async function updateTask(formData: FormData) {
  'use server'

  const { organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'],
  })
  const taskId = asString(formData.get('taskId'))
  const title = asString(formData.get('title'))
  const description = asString(formData.get('description'))
  const caseId = asString(formData.get('caseId'))
  const priority = asString(formData.get('priority'))
  const dueDateValue = asString(formData.get('dueDate'))

  if (!taskId) {
    redirectWithMessage('/tasks', 'Selecciona una tarea valida.')
  }

  if (!title) {
    redirectWithMessage('/tasks', 'Ingresa el titulo de la tarea.')
  }

  if (!isTaskPriority(priority)) {
    redirectWithMessage('/tasks', 'Selecciona una prioridad valida.')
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
      return redirectWithMessage('/tasks', 'Selecciona un caso valido.')
    }

    validCaseId = legalCase.id
  }

  const parsedDueDate = parseDateInput(dueDateValue)

  if (parsedDueDate === null) {
    redirectWithMessage('/tasks', 'Ingresa una fecha limite valida.')
  }

  await prisma.task.updateMany({
    where: {
      id: taskId,
      organizationId: organization.id,
      deletedAt: null,
    },
    data: {
      title,
      description: optionalString(description),
      caseId: validCaseId,
      priority: priority as TaskPriority,
      dueDate: parsedDueDate ?? null,
    },
  })

  revalidatePath('/tasks')
  redirect('/tasks')
}

async function deleteTask(formData: FormData) {
  'use server'

  const { organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN', 'LAWYER'],
  })
  const taskId = asString(formData.get('taskId'))

  if (!taskId) {
    redirectWithMessage('/tasks', 'Selecciona una tarea valida.')
  }

  await prisma.task.updateMany({
    where: {
      id: taskId,
      organizationId: organization.id,
      deletedAt: null,
    },
    data: {
      deletedAt: new Date(),
    },
  })

  revalidatePath('/tasks')
  redirect('/tasks')
}

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const { membership, organization } = await getCurrentUserContext()
  const params = await searchParams
  const canCreateTask = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(membership.role)
  const canEditTask = ['OWNER', 'ADMIN', 'LAWYER', 'ASSISTANT'].includes(membership.role)
  const canDeleteTask = ['OWNER', 'ADMIN', 'LAWYER'].includes(membership.role)

  const cases = await prisma.legalCase.findMany({
    where: {
      organizationId: organization.id,
      deletedAt: null,
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  const tasks = await prisma.task.findMany({
    where: {
      organizationId: organization.id,
      deletedAt: null,
    },
    include: {
      case: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  })

  return (
    <div className="space-y-4">
      {canCreateTask ? (
        <Card>
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-950">Crear tarea</h2>
            <p className="mt-1 text-sm text-slate-600">
              Registra una tarea interna, plazo o recordatorio operativo.
            </p>
          </div>

          {params?.message ? (
            <p className="mb-4 rounded border border-[#e5ded2] bg-[#f6f3ee] px-3 py-2 text-sm text-slate-700">
              {params.message}
            </p>
          ) : null}

          <form action={createTask} className="grid gap-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Titulo</span>
              <input
                className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                name="title"
                required
                type="text"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-3">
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
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Prioridad</span>
                <select
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                  defaultValue="MEDIUM"
                  name="priority"
                >
                  {TASK_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Fecha limite</span>
                <input
                  className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                  name="dueDate"
                  type="date"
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
                Crear tarea
              </button>
            </div>
          </form>
        </Card>
      ) : null}

      {tasks.length > 0 ? (
        tasks.map((task) => (
          <Card key={task.id}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">{task.title}</h2>
                {task.case ? (
                  <p className="mt-1 text-sm text-slate-600">
                    Caso: {task.case.internalNumber} - {task.case.title}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium uppercase">
                  <span className="rounded border border-[#e5ded2] bg-[#f6f3ee] px-2 py-1 text-slate-700">
                    {task.status}
                  </span>
                  <span className="rounded border border-[#e5ded2] bg-white px-2 py-1 text-slate-700">
                    {task.priority}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:items-end">
                <div className="space-y-1 text-sm text-slate-500 sm:text-right">
                  {task.dueDate ? (
                    <p>
                      Limite:{' '}
                      {task.dueDate.toLocaleDateString('es-SV', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </p>
                  ) : null}
                  <p>
                    Creada el{' '}
                    {task.createdAt.toLocaleDateString('es-SV', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                {canDeleteTask ? (
                  <form action={deleteTask}>
                    <input name="taskId" type="hidden" value={task.id} />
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

            {task.description ? (
              <div className="mt-4 border-t border-[#e5ded2] pt-4 text-sm">
                <p className="font-medium text-slate-500">Descripcion</p>
                <p className="mt-1 leading-6 text-slate-700">{task.description}</p>
              </div>
            ) : null}

            {canEditTask ? (
              <form action={updateTask} className="mt-5 border-t border-[#e5ded2] pt-4">
                <input name="taskId" type="hidden" value={task.id} />
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Titulo</span>
                  <input
                    className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={task.title}
                    name="title"
                    required
                    type="text"
                  />
                </label>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Caso</span>
                    <select
                      className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                      defaultValue={task.caseId ?? ''}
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
                    <span className="text-sm font-medium text-slate-700">Prioridad</span>
                    <select
                      className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
                      defaultValue={task.priority}
                      name="priority"
                    >
                      {TASK_PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Fecha limite</span>
                    <input
                      className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
                      defaultValue={formatDateInput(task.dueDate)}
                      name="dueDate"
                      type="date"
                    />
                  </label>
                </div>

                <label className="mt-4 block">
                  <span className="text-sm font-medium text-slate-700">Descripcion</span>
                  <textarea
                    className="mt-1 min-h-20 w-full rounded border border-[#e5ded2] px-3 py-2 text-sm outline-none focus:border-[#b8944d]"
                    defaultValue={task.description ?? ''}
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
          <p className="text-sm leading-6 text-slate-600">No hay tareas registradas todavia.</p>
        </Card>
      )}
    </div>
  )
}
