import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from "axios"
import { apiBaseUrl } from "@/lib/httpConfig"
import { unwrapApiResponse } from "@/lib/apiResponse"
import { publishSessionEvent, readSessionEvent, subscribeSessionEvents, withSessionLock } from "@/features/auth/services/sessionCoordinator"
import { usePortalAuthStore, type PortalCompany, type PortalUser } from "./portalAuth.store"

export interface PortalSession { accessToken: string; portalSessionId?: string; user: PortalUser; activeCompany: PortalCompany }
export interface PortalSelection { requiresCompanySelection: true; selectionToken: string; companies: PortalCompany[] }
interface Retryable extends InternalAxiosRequestConfig { _retry?: boolean; _revision?: number }

const raw = axios.create({ baseURL: apiBaseUrl, withCredentials: true, timeout: 30_000 })
export const portalApi = axios.create({ baseURL: apiBaseUrl, withCredentials: true, timeout: 30_000 })
let portalRefreshPromise: Promise<PortalSession> | null = null
const eventKey = "crm-portal-session-event-v1"
function coordinationError(message: string) { const error = new Error(message); error.name = "PortalCoordinationError"; return error }
function marker() { try { const event = readSessionEvent(eventKey); localStorage.setItem("crm-portal-storage-check", "1"); localStorage.removeItem("crm-portal-storage-check"); return event?.id } catch { throw coordinationError("برای هماهنگی امن نشست پرتال، دسترسی مرورگر به ذخیره‌سازی لازم است") } }
function authorize() { return { headers: { Authorization: `Bearer ${usePortalAuthStore.getState().accessToken ?? ""}` } } }
async function operation<T>(work: () => Promise<T>): Promise<T> {
  if (!navigator.locks) throw coordinationError("مرورگر از Web Locks پشتیبانی نمی‌کند؛ برای نشست امن پرتال از مرورگر به‌روز در HTTPS استفاده کنید")
  const revision = usePortalAuthStore.getState().revision, generation = marker()
  return withSessionLock(async () => {
    if (revision !== usePortalAuthStore.getState().revision || generation !== marker()) throw new axios.CanceledError("Portal context superseded")
    const result = await work()
    // Applying a boundary is done by the caller inside the lock, not after releasing it.
    return result
  }, 45_000, "crm-portal-refresh-cookie-v1")
}
function assertRevision(revision: number) { if (revision !== usePortalAuthStore.getState().revision) throw new axios.CanceledError("Portal context changed") }
function publish(kind: "changed" | "logout") { publishSessionEvent(kind, eventKey) }
export function subscribePortalSessionEvents() { return subscribeSessionEvents(event => { usePortalAuthStore.getState().clear(); if (event.kind === "changed") usePortalAuthStore.getState().setStatus("loading") }, eventKey) }

portalApi.interceptors.request.use((config: Retryable) => {
  const state = usePortalAuthStore.getState(); config._revision ??= state.revision
  if (config._revision !== state.revision) throw new axios.CanceledError("Portal request belongs to a previous context")
  if (state.accessToken) config.headers.set("Authorization", `Bearer ${state.accessToken}`)
  return config
})
portalApi.interceptors.response.use((response) => {
  const config = response.config as Retryable
  if (config._revision !== usePortalAuthStore.getState().revision) {
    throw new axios.CanceledError("Portal session changed")
  }
  return response
}, async (error: unknown) => {
  if (!axios.isAxiosError(error) || !error.config) throw error
  const original = error.config as Retryable
  if (original._revision !== usePortalAuthStore.getState().revision) throw new axios.CanceledError("Portal response belongs to a previous context")
  if (error.response?.status !== 401) throw error
  if (original._retry || original.url?.includes("/portal/auth/")) { usePortalAuthStore.getState().clear(); throw error }
  original._retry = true
  const session = await refreshPortalSession()
  if (original._revision !== usePortalAuthStore.getState().revision) throw new axios.CanceledError("Portal context changed while refreshing")
  original.headers = AxiosHeaders.from(original.headers); original.headers.set("Authorization", `Bearer ${session.accessToken}`)
  return portalApi(original)
})

function apply(session: PortalSession) { usePortalAuthStore.getState().setSession(session); return session }
export async function resetPortalPassword(token: string, password: string) { return operation(async () => { await raw.post("/portal/auth/reset-password", { token, password }); usePortalAuthStore.getState().clear(); publish("logout") }) }
export async function loginPortal(email: string, password: string) {
  return operation(async () => {
  const revision = usePortalAuthStore.getState().revision
  const data = unwrapApiResponse<PortalSession | PortalSelection>((await raw.post("/portal/auth/login", { email, password })).data)
  assertRevision(revision)
  if ("requiresCompanySelection" in data) usePortalAuthStore.getState().requireSelection(data.companies, data.selectionToken); else apply(data)
  publish("changed")
  return data
  })
}
export async function selectPortalCompany(companyId: string) {
  return operation(async () => {
  const revision = usePortalAuthStore.getState().revision
  const token = usePortalAuthStore.getState().selectionToken
  const data = unwrapApiResponse<PortalSession>((await raw.post("/portal/auth/select-company", { companyId, selectionToken: token })).data); assertRevision(revision); apply(data); publish("changed"); return data
  })
}
export function refreshPortalSession(): Promise<PortalSession> {
  if (portalRefreshPromise) return portalRefreshPromise
  const revision = usePortalAuthStore.getState().revision
  portalRefreshPromise = operation(async () => {
    const response = await raw.post("/portal/auth/refresh")
    if (revision !== usePortalAuthStore.getState().revision) throw new Error("Portal session superseded")
    return apply(unwrapApiResponse<PortalSession>(response.data))
  }).catch(error => { if (revision === usePortalAuthStore.getState().revision) usePortalAuthStore.getState().clear(); throw error }).finally(() => { portalRefreshPromise = null })
  return portalRefreshPromise
}
export async function switchPortalCompany(companyId: string) { return operation(async () => { const revision = usePortalAuthStore.getState().revision; const data = unwrapApiResponse<PortalSession>((await raw.post("/portal/auth/switch-company", { companyId }, authorize())).data); assertRevision(revision); apply(data); publish("changed"); return data }) }
export async function logoutPortal() { usePortalAuthStore.getState().clear(); return operation(async () => { try { await raw.post("/portal/auth/logout") } finally { usePortalAuthStore.getState().clear(); publish("logout") } }) }
export async function listPortalCompanies() { const revision = usePortalAuthStore.getState().revision; const data = unwrapApiResponse<PortalCompany[]>((await portalApi.get("/portal/auth/companies")).data); assertRevision(revision); usePortalAuthStore.getState().setCompanies(data); return data }
export async function acceptPortalInvitation(token: string, password: string, fullName?: string) { return operation(async () => { const revision = usePortalAuthStore.getState().revision; const data = unwrapApiResponse<PortalSession>((await raw.post("/portal/auth/accept-invitation", { token, password, fullName })).data); assertRevision(revision); apply(data); publish("changed"); return data }) }
export async function logoutAllPortal() { const auth = authorize(); usePortalAuthStore.getState().clear(); return operation(async () => { try { await raw.post("/portal/auth/logout-all", {}, auth) } catch (error) { await raw.post("/portal/auth/logout"); throw error } finally { publish("logout") } }) }
export async function changePortalPassword(currentPassword: string, newPassword: string) { return operation(async () => { await raw.post("/portal/account/password", { currentPassword, newPassword }, authorize()); usePortalAuthStore.getState().clear(); publish("logout") }) }
export async function revokePortalSession(id: string) { return operation(async () => { const data = unwrapApiResponse<{ revokedCurrentSession: boolean }>((await raw.delete(`/portal/account/sessions/${id}`, authorize())).data); if (data.revokedCurrentSession) { usePortalAuthStore.getState().clear(); publish("logout") } return data }) }
