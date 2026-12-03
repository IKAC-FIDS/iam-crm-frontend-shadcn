import axios from "axios"
import { getApiErrorMessage } from "@/lib/apiResponse"

// Public authentication failures are not expired authenticated sessions.
export function getPortalAuthErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.name === "PortalCoordinationError") return error.message
  if (axios.isAxiosError(error) && error.response?.status === 401) {
    const body = error.response.data
    const message = body?.error?.message ?? body?.message
    if (typeof message === "string" && message.trim() && message !== "Unauthorized") return message
    return fallback
  }
  return getApiErrorMessage(error, fallback)
}
