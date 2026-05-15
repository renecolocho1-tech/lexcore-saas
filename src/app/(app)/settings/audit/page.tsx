import { AuditAction, type Prisma } from '@prisma/client'
import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { Table } from '@/components/ui/table'
import { requireRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

type AuditPageProps = {
  searchParams?: Promise<{
    action?: string
    entityType?: string
  }>
}

const ACTION_OPTIONS = Object.values(AuditAction)
const SENSITIVE_METADATA_KEYS = [
  'content',
  'key',
  'password',
  'secret',
  'service',
  'signed',
  'token',
  'url',
]

function normalizeSearchParam(value?: string) {
  return value?.trim() || undefined
}

function isAuditAction(value?: string): value is AuditAction {
  return ACTION_OPTIONS.includes(value as AuditAction)
}

function isSensitiveMetadataKey(key: string) {
  const normalizedKey = key.toLowerCase()

  return SENSITIVE_METADATA_KEYS.some((sensitiveKey) => normalizedKey.includes(sensitiveKey))
}

function formatMetadataValue(value: unknown) {
  if (value === null || value === undefined) {
    return ''
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }

  if (Array.isArray(value)) {
    return `${value.length} elementos`
  }

  return 'objeto'
}

function summarizeMetadata(metadata: unknown) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return 'Sin metadata'
  }

  const entries = Object.entries(metadata)
    .filter(([key]) => !isSensitiveMetadataKey(key))
    .map(([key, value]) => {
      const formattedValue = formatMetadataValue(value)

      return formattedValue ? `${key}: ${formattedValue}` : key
    })
    .slice(0, 4)

  return entries.length > 0 ? entries.join(' | ') : 'Metadata reservada'
}

function formatDateTime(date: Date) {
  return date.toLocaleString('es-SV', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export default async function AuditPage({ searchParams }: AuditPageProps) {
  const { organization } = await requireRole({
    allowedRoles: ['OWNER', 'ADMIN'],
  })
  const params = await searchParams
  const action = normalizeSearchParam(params?.action)
  const entityType = normalizeSearchParam(params?.entityType)

  const where: Prisma.AuditLogWhereInput = {
    organizationId: organization.id,
  }

  if (isAuditAction(action)) {
    where.action = action
  }

  if (entityType) {
    where.entityType = {
      equals: entityType,
      mode: 'insensitive',
    }
  }

  const auditLogs = await prisma.auditLog.findMany({
    where,
    include: {
      user: {
        select: {
          email: true,
          name: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: 100,
  })

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">Auditoria</h2>
            <p className="mt-1 text-sm text-slate-600">
              Ultimos 100 eventos registrados para la organizacion actual.
            </p>
          </div>
          <Link
            className="inline-flex h-10 items-center justify-center rounded border border-[#e5ded2] bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            href="/settings"
          >
            Volver a Settings
          </Link>
        </div>
      </Card>

      <Card>
        <form className="grid gap-4 sm:grid-cols-[220px_1fr_auto_auto]" method="get">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Accion</span>
            <select
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] bg-white px-3 text-sm outline-none focus:border-[#b8944d]"
              defaultValue={isAuditAction(action) ? action : ''}
              name="action"
            >
              <option value="">Todas</option>
              {ACTION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Entidad</span>
            <input
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
              defaultValue={entityType ?? ''}
              name="entityType"
              placeholder="Client, LegalCase, Document..."
              type="text"
            />
          </label>

          <button
            className="h-10 self-end rounded bg-[#172033] px-4 text-sm font-semibold text-white"
            type="submit"
          >
            Filtrar
          </button>

          <Link
            className="inline-flex h-10 items-center justify-center self-end rounded border border-[#e5ded2] bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            href="/settings/audit"
          >
            Limpiar
          </Link>
        </form>
      </Card>

      <div className="overflow-x-auto">
        <Table>
          <thead className="bg-[#f6f3ee] text-xs font-semibold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Fecha/hora</th>
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Accion</th>
              <th className="px-4 py-3">Entidad</th>
              <th className="px-4 py-3">ID entidad</th>
              <th className="px-4 py-3">Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5ded2] text-sm text-slate-700">
            {auditLogs.length > 0 ? (
              auditLogs.map((log) => (
                <tr key={log.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-950">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    {log.user ? (
                      <>
                        <p className="font-medium text-slate-950">{log.user.name}</p>
                        <p className="mt-1 text-xs text-slate-500">{log.user.email}</p>
                      </>
                    ) : (
                      <span className="text-slate-500">Sistema</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-950">
                    {log.action}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{log.entityType}</td>
                  <td className="max-w-48 break-all px-4 py-3 text-xs text-slate-500">
                    {log.entityId ?? '-'}
                  </td>
                  <td className="min-w-64 px-4 py-3">{summarizeMetadata(log.metadata)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="px-4 py-6 text-center text-slate-600" colSpan={6}>
                  No hay registros de auditoria para los filtros seleccionados.
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
    </div>
  )
}
