import { Navigate } from "react-router-dom"
import { usePortalAuthStore } from "@/features/portalAuth/portalAuth.store"
import { CompanyCustomerAccessSection } from "./CompanyCustomerAccessSection"

export function PortalUsersPage() {
  const company = usePortalAuthStore(state => state.activeCompany)
  const user = usePortalAuthStore(state => state.user)
  if (!company || company.role !== "CUSTOMER_ADMIN") return <Navigate to="/portal/home" replace />
  return <div className="grid gap-5"><h1 className="text-xl font-bold">مدیریت کاربران</h1><CompanyCustomerAccessSection key={`${user?.id}:${company.membershipId}`} companyId={company.companyId} canManage portalMode /></div>
}
