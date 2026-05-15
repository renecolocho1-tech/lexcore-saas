import Link from 'next/link'
import { appConfig } from '@/config/app'
import { mainNavigation } from '@/config/navigation'

type AppSidebarProps = {
  organizationName?: string | null
  role?: string | null
}

export function AppSidebar({ organizationName, role }: AppSidebarProps) {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 border-r border-white/10 bg-[#172033] px-5 py-6 text-white lg:block">
      <div className="mb-8">
        <div className="flex h-11 w-11 items-center justify-center rounded bg-[#b8944d] text-sm font-bold text-[#172033]">
          LC
        </div>
        <h2 className="mt-4 text-xl font-semibold">{appConfig.name}</h2>
        <p className="mt-1 text-sm text-slate-300">
          {organizationName ?? 'Gestion juridica profesional'}
        </p>
        {role ? <p className="mt-2 text-xs font-medium uppercase text-[#d6bd7a]">{role}</p> : null}
      </div>

      <nav className="space-y-1">
        {mainNavigation.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block rounded px-3 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            {item.title}
          </Link>
        ))}
      </nav>
    </aside>
  )
}
