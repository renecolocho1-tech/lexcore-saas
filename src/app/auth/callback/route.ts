import { NextResponse, type NextRequest } from 'next/server'
import { provisionAuthenticatedUser } from '@/lib/onboarding'
import { createClient } from '@/lib/supabase/server'

function isInvitationAcceptPath(next: string) {
  return next.startsWith('/invitations/accept')
}

function safeNextPath(value: string) {
  return value.startsWith('/') && !value.startsWith('//') ? value : '/dashboard'
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const next = safeNextPath(requestUrl.searchParams.get('next') ?? '/dashboard')

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (error) {
      const url = new URL('/login', request.url)
      url.searchParams.set('message', 'No se pudo confirmar tu email. Intenta iniciar sesion nuevamente.')
      return NextResponse.redirect(url)
    }

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      const url = new URL('/login', request.url)
      url.searchParams.set('message', 'No se pudo crear una sesion activa.')
      return NextResponse.redirect(url)
    }

    if (!isInvitationAcceptPath(next)) {
      try {
        await provisionAuthenticatedUser(user)
      } catch (error) {
        console.error('Prisma onboarding failed after Supabase callback', error)
        await supabase.auth.signOut()

        const url = new URL('/login', request.url)
        url.searchParams.set('message', 'No se pudo preparar tu espacio de trabajo.')
        return NextResponse.redirect(url)
      }
    }
  }

  return NextResponse.redirect(new URL(next, request.url))
}
