import { createHash, randomBytes } from 'node:crypto'

const DEFAULT_INVITATION_EXPIRATION_DAYS = 7
const INVITATION_TOKEN_BYTES = 32

export function normalizeInvitationEmail(email: string) {
  return email.trim().toLowerCase()
}

export function generateInvitationToken() {
  return randomBytes(INVITATION_TOKEN_BYTES).toString('base64url')
}

export function hashInvitationToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function getInvitationExpirationDate(days = DEFAULT_INVITATION_EXPIRATION_DAYS) {
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + days)
  return expiresAt
}
