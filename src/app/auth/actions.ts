'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { asString, redirectWithMessage } from '@/lib/form-utils'
import { provisionAuthenticatedUser } from '@/lib/onboarding'
import { createClient } from '@/lib/supabase/server'

function isInvitationAcceptPath(next: string) {
  return next.startsWith('/invitations/accept')
}

function safeNextPath(value: string) {
  return value.startsWith('/') && !value.startsWith('//') ? value : '/dashboard'
}

export async function signInWithPassword(formData: FormData) {
  const email = asString(formData.get('email')).toLowerCase()
  const password = asString(formData.get('password'))
  const next = safeNextPath(asString(formData.get('next')) || '/dashboard')

  if (!email || !password) {
    redirectWithMessage('/login', 'Ingresa email y contrasena.')
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    if (error.message.toLowerCase().includes('email not confirmed')) {
      redirectWithMessage('/login', 'Confirma tu email antes de iniciar sesion. Revisa el enlace que te enviamos.')
    }

    redirectWithMessage('/login', 'No se pudo iniciar sesion.')
  }

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()

  if (!authUser) {
    redirectWithMessage('/login', 'No se pudo crear una sesion activa.')
  }

  if (isInvitationAcceptPath(next)) {
    redirect(next)
  }

  try {
    await provisionAuthenticatedUser(authUser)
  } catch (error) {
    console.error('Prisma onboarding failed after Supabase signIn', error)
    await supabase.auth.signOut()
    redirectWithMessage('/login', 'No se pudo preparar tu espacio de trabajo.')
  }

  redirect(next)
}

export async function registerWithPassword(formData: FormData) {
  const name = asString(formData.get('name'))
  const organizationName = asString(formData.get('organizationName')) || 'Mi bufete'
  const email = asString(formData.get('email')).toLowerCase()
  const password = asString(formData.get('password'))
  const next = safeNextPath(asString(formData.get('next')) || '/dashboard')

  if (!name || !email || !password) {
    redirectWithMessage('/register', 'Completa nombre, email y contrasena.')
  }

  const headerStore = await headers()
  const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') ?? headerStore.get('origin')
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: origin
        ? `${origin}/auth/callback?next=${encodeURIComponent(next)}`
        : undefined,
      data: {
        name,
        organization_name: organizationName,
      },
    },
  })

  if (error) {
    redirectWithMessage('/register', 'No se pudo crear la cuenta.')
  }

  const authUser = data.user

  if (!authUser) {
    return redirectWithMessage('/register', 'No se pudo crear el usuario de autenticacion.')
  }

  if (!data.session) {
    const params = new URLSearchParams({
      message: 'Cuenta creada. Confirma tu email para terminar el onboarding.',
      next,
    })

    redirect(`/login?${params.toString()}`)
  }

  if (isInvitationAcceptPath(next)) {
    redirect(next)
  }

  try {
    await provisionAuthenticatedUser(authUser)
  } catch (error) {
    console.error('Prisma onboarding failed after Supabase signUp', error)
    await supabase.auth.signOut()
    redirectWithMessage('/register', 'No se pudo preparar tu espacio de trabajo.')
  }

  redirect(next)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
