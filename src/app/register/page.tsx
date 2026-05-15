import Link from 'next/link'
import { registerWithPassword } from '@/app/auth/actions'

type RegisterPageProps = {
  searchParams?: Promise<{
    message?: string
    next?: string
  }>
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f3ee] px-5 py-10">
      <section className="w-full max-w-md rounded border border-[#e5ded2] bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase text-[#b8944d]">LexCore SaaS</p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-950">Crear cuenta</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Crea tu usuario y la primera organizacion del despacho.
        </p>

        {params?.message ? (
          <p className="mt-4 rounded border border-[#e5ded2] bg-[#f6f3ee] px-3 py-2 text-sm text-slate-700">
            {params.message}
          </p>
        ) : null}

        <form action={registerWithPassword} className="mt-6 space-y-4">
          <input type="hidden" name="next" value={params?.next ?? '/dashboard'} />
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Nombre</span>
            <input
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
              name="name"
              required
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Organizacion</span>
            <input
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
              name="organizationName"
              required
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Email</span>
            <input
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
              name="email"
              type="email"
              required
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Contrasena</span>
            <input
              className="mt-1 h-10 w-full rounded border border-[#e5ded2] px-3 text-sm outline-none focus:border-[#b8944d]"
              name="password"
              type="password"
              required
            />
          </label>
          <button className="h-10 w-full rounded bg-[#172033] px-4 text-sm font-semibold text-white" type="submit">
            Crear cuenta
          </button>
        </form>

        <p className="mt-5 text-sm text-slate-600">
          Ya tienes cuenta?{' '}
          <Link
            className="font-semibold text-[#172033]"
            href={`/login?next=${encodeURIComponent(params?.next ?? '/dashboard')}`}
          >
            Iniciar sesion
          </Link>
        </p>
      </section>
    </main>
  )
}
