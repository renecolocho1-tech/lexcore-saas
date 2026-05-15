import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { hashInvitationToken } from '@/lib/invitations'
import { prisma } from '@/lib/prisma'
import { acceptOrganizationInvitation } from './actions'

type AcceptInvitationPageProps = {
  searchParams?: Promise<{
    message?: string
    token?: string
  }>
}

export default async function AcceptInvitationPage({
  searchParams,
}: AcceptInvitationPageProps) {
  const params = await searchParams
  const token = params?.token?.trim()
  const acceptUrl = token
    ? `/invitations/accept?token=${encodeURIComponent(token)}`
    : '/invitations/accept'
  const now = new Date()
  const invitation = token
    ? await prisma.organizationInvitation.findFirst({
        where: {
          tokenHash: hashInvitationToken(token),
          acceptedAt: null,
          revokedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        select: {
          email: true,
          role: true,
          organization: {
            select: {
              name: true,
            },
          },
        },
      })
    : null

  return (
    <main className="min-h-screen bg-[#f6f3ee] px-5 py-10 text-slate-950">
      <div className="mx-auto max-w-xl">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase text-[#b8944d]">LexCore SaaS</p>
          <h1 className="mt-2 text-3xl font-semibold">Invitacion</h1>
        </div>

        <Card>
          {invitation ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">Invitacion valida</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Inicia sesion o registrate con el mismo email invitado para continuar.
                </p>
              </div>

              {params?.message ? (
                <p className="rounded border border-[#e5ded2] bg-[#f6f3ee] px-3 py-2 text-sm text-slate-700">
                  {params.message}
                </p>
              ) : null}

              <dl className="grid gap-3 text-sm">
                <div>
                  <dt className="font-medium text-slate-500">Email invitado</dt>
                  <dd className="mt-1 text-slate-950">{invitation.email}</dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Organizacion</dt>
                  <dd className="mt-1 text-slate-950">{invitation.organization.name}</dd>
                </div>
                <div>
                  <dt className="font-medium text-slate-500">Rol asignado</dt>
                  <dd className="mt-1 text-slate-950">{invitation.role}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-3">
                <form action={acceptOrganizationInvitation}>
                  <input name="token" type="hidden" value={token} />
                  <button
                    className="h-10 rounded bg-[#172033] px-4 text-sm font-semibold text-white"
                    type="submit"
                  >
                    Aceptar invitacion
                  </button>
                </form>
                <Link
                  className="inline-flex h-10 items-center rounded border border-[#172033] bg-white px-4 text-sm font-semibold text-[#172033]"
                  href={`/login?next=${encodeURIComponent(acceptUrl)}`}
                >
                  Iniciar sesion
                </Link>
                <Link
                  className="inline-flex h-10 items-center rounded border border-[#172033] bg-white px-4 text-sm font-semibold text-[#172033]"
                  href={`/register?next=${encodeURIComponent(acceptUrl)}`}
                >
                  Registrarme
                </Link>
              </div>
            </div>
          ) : (
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                Invitacion invalida, expirada o cancelada.
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Solicita una nueva invitacion a un administrador de la organizacion.
              </p>
            </div>
          )}
        </Card>
      </div>
    </main>
  )
}
