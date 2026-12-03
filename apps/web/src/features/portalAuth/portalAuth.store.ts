import { create } from "zustand"
import { queryClient } from "@/lib/queryClient"

export type CustomerRole = "CUSTOMER_ADMIN" | "CUSTOMER_USER"
export interface PortalCompany { membershipId: string; organizationId?: string; companyId: string; legalName: string; brandName: string | null; role: CustomerRole }
export interface PortalUser { id: string; fullName: string; email: string; principalType: "CUSTOMER" }
type Status = "loading" | "authenticated" | "anonymous" | "selection" | "error"

interface PortalState {
  portalSessionId: string | null
  user: PortalUser | null
  activeCompany: PortalCompany | null
  companies: PortalCompany[]
  accessToken: string | null
  selectionToken: string | null
  status: Status
  revision: number
  setSession: (input: { user: PortalUser; activeCompany: PortalCompany; accessToken: string; portalSessionId?: string }) => void
  requireSelection: (companies: PortalCompany[], token: string) => void
  setCompanies: (companies: PortalCompany[]) => void
  setStatus: (status: Status) => void
  clear: () => void
}

function clearPortalQueries() {
  queryClient.removeQueries({
    predicate: (query) =>
      typeof query.queryKey[0] === "string" &&
      query.queryKey[0].startsWith("portal"),
  })
}

export const usePortalAuthStore = create<PortalState>((set, get) => ({
  portalSessionId: null,
  user: null, activeCompany: null, companies: [], accessToken: null, selectionToken: null, status: "loading", revision: 0,
  setSession: ({ user, activeCompany, accessToken, portalSessionId }) => {
    const previous = get()
    const boundary = previous.user?.id !== user.id || previous.activeCompany?.membershipId !== activeCompany.membershipId || previous.activeCompany?.companyId !== activeCompany.companyId || previous.activeCompany?.organizationId !== activeCompany.organizationId || previous.activeCompany?.role !== activeCompany.role || previous.portalSessionId !== (portalSessionId ?? null)
    if (boundary) {
      clearPortalQueries()
    }
    set((state) => ({ user, activeCompany, accessToken, portalSessionId: portalSessionId ?? null, selectionToken: null, status: "authenticated", revision: state.revision + (boundary ? 1 : 0) }))
  },
  requireSelection: (companies, selectionToken) => { clearPortalQueries(); set(state => ({ user: null, activeCompany: null, accessToken: null, portalSessionId: null, companies, selectionToken, status: "selection", revision: state.revision + 1 })) },
  setCompanies: (companies) => set({ companies }),
  setStatus: (status) => set({ status }),
  clear: () => { clearPortalQueries(); set((s) => ({ user: null, activeCompany: null, portalSessionId: null, companies: [], accessToken: null, selectionToken: null, status: "anonymous", revision: s.revision + 1 })); },
}))

export function usePortalQueryScope() {
  return usePortalAuthStore(state => [state.user?.id, state.activeCompany?.organizationId, state.activeCompany?.companyId, state.activeCompany?.membershipId, state.activeCompany?.role, state.portalSessionId].join(":"))
}
