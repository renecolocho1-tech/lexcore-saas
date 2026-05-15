import 'server-only'

import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

export const DOCUMENTS_BUCKET = 'documents'
export const MAX_DOCUMENT_FILE_SIZE_BYTES = 10 * 1024 * 1024

const ALLOWED_DOCUMENT_TYPES = new Map([
  ['pdf', 'application/pdf'],
  ['doc', 'application/msword'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['xls', 'application/vnd.ms-excel'],
  ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['png', 'image/png'],
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['webp', 'image/webp'],
])

const ALLOWED_EXTENSIONS = Array.from(ALLOWED_DOCUMENT_TYPES.keys())
const SIGNED_URL_EXPIRES_IN_SECONDS = 60 * 5

function getStorageClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_STORAGE_CONFIG_MISSING')
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
    },
  })
}

export function sanitizeFileName(fileName: string) {
  const trimmed = fileName.trim() || 'documento'
  const normalized = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  return normalized || 'documento'
}

function fileExtension(fileName: string) {
  return fileName.split('.').pop()?.toLowerCase() ?? ''
}

export function validateDocumentFile(file: File) {
  if (!file || file.size <= 0) {
    return 'Selecciona un archivo valido.'
  }

  if (file.size > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return 'El archivo no puede superar 10 MB.'
  }

  const extension = fileExtension(file.name)

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return 'Tipo de archivo no permitido.'
  }

  const expectedMimeType = ALLOWED_DOCUMENT_TYPES.get(extension)

  if (file.type && expectedMimeType && file.type !== expectedMimeType) {
    return 'El tipo del archivo no coincide con su extension.'
  }

  return null
}

export function documentStoragePath(organizationId: string, originalFileName: string) {
  const safeFileName = sanitizeFileName(originalFileName)

  return {
    safeFileName,
    storageKey: `organizations/${organizationId}/documents/${randomUUID()}-${safeFileName}`,
  }
}

export async function uploadDocumentFile(file: File, storageKey: string) {
  const supabase = getStorageClient()
  const { error } = await supabase.storage.from(DOCUMENTS_BUCKET).upload(storageKey, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  })

  if (error) {
    throw new Error('DOCUMENT_UPLOAD_FAILED')
  }
}

export async function deleteDocumentFile(storageKey: string) {
  const supabase = getStorageClient()
  const { error } = await supabase.storage.from(DOCUMENTS_BUCKET).remove([storageKey])

  if (error) {
    throw new Error('DOCUMENT_DELETE_FAILED')
  }
}

export async function createDocumentSignedUrl(storageKey: string) {
  const supabase = getStorageClient()
  const { data, error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(storageKey, SIGNED_URL_EXPIRES_IN_SECONDS)

  if (error || !data?.signedUrl) {
    throw new Error('DOCUMENT_SIGNED_URL_FAILED')
  }

  return data.signedUrl
}
