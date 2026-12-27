import axios from "axios"

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null
}

function extractMessage(value: unknown): string {
  if (typeof value === "string") return value.trim()
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .join(" ")
  }
  return ""
}

/** Prefer the backend's own (Persian) business error message, even for 403. */
export function getConversationErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (!axios.isAxiosError(error)) return fallback
  const body = asRecord(error.response?.data)
  if (!body) return fallback
  const nested = asRecord(body.error)
  const message =
    extractMessage(nested?.message) ||
    extractMessage(body.message) ||
    extractMessage(asRecord(body.data)?.message)
  return message || fallback
}

export function isForbiddenConversationError(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 403
}
