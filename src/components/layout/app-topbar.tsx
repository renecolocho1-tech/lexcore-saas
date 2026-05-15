type AppTopbarProps = {
  title: string
  userName?: string | null
  userEmail?: string | null
  organizationName?: string | null
}

export function AppTopbar({ title, userName, userEmail, organizationName }: AppTopbarProps) {
  return (
    <header className="sticky top-0 z-10 border-b border-[#e5ded2] bg-white/90 px-5 py-4 backdrop-blur sm:px-8 lg:px-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase text-slate-500">Modulo</p>
          <p className="mt-1 text-sm font-semibold text-slate-950">{title}</p>
        </div>
        <div className="min-w-0 text-right">
          {userName || userEmail ? (
            <>
              <p className="truncate text-sm font-semibold text-slate-950">{userName ?? userEmail}</p>
              <p className="truncate text-xs text-slate-500">{userEmail}</p>
              {organizationName ? (
                <p className="truncate text-xs font-medium text-[#b8944d]">{organizationName}</p>
              ) : null}
            </>
          ) : (
            <div className="rounded border border-[#e5ded2] bg-[#f6f3ee] px-3 py-2 text-sm text-slate-700">
              America/El_Salvador
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
