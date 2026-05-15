import 'server-only'

type SendInvitationEmailInput = {
  email: string
  invitationLink: string
  invitedByName: string
  organizationName: string
  role: string
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function invitationEmailHtml(input: SendInvitationEmailInput) {
  const organizationName = escapeHtml(input.organizationName)
  const invitedByName = escapeHtml(input.invitedByName)
  const role = escapeHtml(input.role)
  const invitationLink = escapeHtml(input.invitationLink)

  return `
    <div style="font-family: Arial, sans-serif; color: #172033; line-height: 1.6;">
      <h1 style="font-size: 20px; margin: 0 0 16px;">Invitacion a LexCore SaaS</h1>
      <p>${invitedByName} te invito a unirte a ${organizationName} con rol ${role}.</p>
      <p>
        <a href="${invitationLink}" style="display: inline-block; background: #172033; color: #ffffff; padding: 10px 16px; text-decoration: none; border-radius: 4px;">
          Aceptar invitacion
        </a>
      </p>
      <p>Si el boton no funciona, copia y pega este enlace en tu navegador:</p>
      <p><a href="${invitationLink}">${invitationLink}</a></p>
      <p>Debes iniciar sesion o registrarte con el mismo email que recibio esta invitacion.</p>
      <p>Este enlace expira automaticamente.</p>
    </div>
  `
}

function invitationEmailText(input: SendInvitationEmailInput) {
  return [
    'Invitacion a LexCore SaaS',
    '',
    `${input.invitedByName} te invito a unirte a ${input.organizationName} con rol ${input.role}.`,
    '',
    `Acepta la invitacion aqui: ${input.invitationLink}`,
    '',
    'Debes iniciar sesion o registrarte con el mismo email que recibio esta invitacion.',
    '',
    'Este enlace expira automaticamente.',
  ].join('\n')
}

export async function sendInvitationEmail(input: SendInvitationEmailInput) {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM_EMAIL

  if (!apiKey || !from) {
    return {
      ok: false,
      reason: 'MISSING_RESEND_CONFIG',
    }
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [input.email],
      subject: `Invitacion a ${input.organizationName} en LexCore`,
      html: invitationEmailHtml(input),
      text: invitationEmailText(input),
    }),
  })

  if (!response.ok) {
    console.error('Resend invitation email failed', response.status)

    return {
      ok: false,
      reason: 'RESEND_SEND_FAILED',
    }
  }

  return {
    ok: true,
  }
}
