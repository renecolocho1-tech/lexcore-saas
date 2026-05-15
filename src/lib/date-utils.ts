export function parseDateInput(value: string) {
  if (!value) {
    return undefined
  }

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return date
}

export function formatDateInput(value: Date | null) {
  if (!value) {
    return ''
  }

  return value.toISOString().slice(0, 10)
}

export function parseDateTimeInput(value: string) {
  if (!value) {
    return undefined
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return date
}

export function formatDateTimeLocal(value: Date | null) {
  if (!value) {
    return ''
  }

  const pad = (part: number) => part.toString().padStart(2, '0')

  return [
    value.getFullYear(),
    '-',
    pad(value.getMonth() + 1),
    '-',
    pad(value.getDate()),
    'T',
    pad(value.getHours()),
    ':',
    pad(value.getMinutes()),
  ].join('')
}
