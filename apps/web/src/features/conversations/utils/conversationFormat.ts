const dateTimeFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

const timeFormatter = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

const sizeFormatter = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 1,
})

const dayFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  weekday: "long",
  day: "numeric",
  month: "long",
})

export function formatConversationDateTime(value?: string | null) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return dateTimeFormatter.format(date)
}

export function formatConversationTime(value?: string | null) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return timeFormatter.format(date)
}

export function formatConversationDay(
  value?: string | null,
  now: Date = new Date()
) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  const label = dayFormatter.format(date)
  return sameDay ? `امروز، ${label}` : label
}

export function formatConversationFileSize(value?: number | null) {
  if (!value || value <= 0) return ""
  if (value < 1024) return `${sizeFormatter.format(value)} بایت`
  if (value < 1024 ** 2) {
    return `${sizeFormatter.format(value / 1024)} کیلوبایت`
  }
  return `${sizeFormatter.format(value / 1024 ** 2)} مگابایت`
}
