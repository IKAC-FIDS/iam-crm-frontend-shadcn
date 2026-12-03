import { api } from "@/lib/api"
import { unwrapApiResponse } from "@/lib/apiResponse"
import { portalApi } from "@/features/portalAuth/portalAuth.api"
export type CustomerRole="CUSTOMER_ADMIN"|"CUSTOMER_USER"; export type MembershipStatus="INVITED"|"ACTIVE"|"SUSPENDED"|"REVOKED"
export interface PortalMembership { id:string; role:CustomerRole; status:MembershipStatus; activatedAt:string|null; lastAccessAt:string|null; user:{id:string;fullName:string;email:string;isActive:boolean} }
export type InvitationStatus = "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED" | "SUPERSEDED"
export interface PortalInvitation { id:string;normalizedEmail:string;role:CustomerRole;expiresAt:string;createdAt:string;status?:InvitationStatus;emailDispatchStatus?:"NOT_SENT"|"SENT"|"FAILED";emailDispatchFailure?:string|null }
export interface IssuedInvitation extends PortalInvitation { invitationUrl: string; email: string }
export interface InvitationDeliveryApi {
  invite: (email: string, role: CustomerRole) => Promise<IssuedInvitation>
  resend: (id: string) => Promise<IssuedInvitation>
  generateLink: (id: string) => Promise<IssuedInvitation>
  revoke: (id: string) => Promise<unknown>
}
export interface CompanyPortalAccess { portalEnabled:boolean;portalEnabledAt:string|null;memberships:PortalMembership[];invitations:PortalInvitation[] }
const base=(companyId:string)=>`/companies/${companyId}/portal-access`
export async function sendCustomerPasswordRecovery(companyId: string, membershipId: string) { return api.post(`${base(companyId)}/memberships/${membershipId}/password-recovery`) }
export async function activateCustomerAccount(companyId: string, membershipId: string, reason: string) { return unwrapApiResponse<CompanyPortalAccess>((await api.post(`${base(companyId)}/memberships/${membershipId}/activate-account`, { reason })).data) }
export interface ManualRecoveryLink { recoveryUrl: string; email: string; expiresAt: string }
export async function generateCustomerRecoveryLink(companyId: string, membershipId: string, reason: string) { return unwrapApiResponse<ManualRecoveryLink>((await api.post(`${base(companyId)}/memberships/${membershipId}/password-recovery/generate-link`, { reason })).data) }
export async function adminRevokeCustomerMembership(companyId: string, membershipId: string, reason: string) { return unwrapApiResponse<CompanyPortalAccess>((await api.post(`${base(companyId)}/memberships/${membershipId}/admin-revoke`, { reason })).data) }
export async function getCompanyPortalAccess(companyId:string){return unwrapApiResponse<CompanyPortalAccess>((await api.get(base(companyId))).data)}
export async function setCompanyPortalAccess(companyId:string,enabled:boolean){return unwrapApiResponse<CompanyPortalAccess>((await api.patch(base(companyId),{enabled})).data)}
export async function inviteCustomer(companyId:string,email:string,role:CustomerRole){return unwrapApiResponse<IssuedInvitation>((await api.post(`${base(companyId)}/invitations`,{email,role})).data)}
export async function resendCustomerInvitation(companyId:string,id:string){return unwrapApiResponse<IssuedInvitation>((await api.post(`${base(companyId)}/invitations/${id}/resend`)).data)}
export async function generateCustomerInvitationLink(companyId:string,id:string){return unwrapApiResponse<IssuedInvitation>((await api.post(`${base(companyId)}/invitations/${id}/generate-link`)).data)}
export async function revokeCustomerInvitation(companyId:string,id:string){return unwrapApiResponse((await api.delete(`${base(companyId)}/invitations/${id}`)).data)}
export async function updateCustomerMembership(companyId:string,id:string,input:{role?:CustomerRole;status?:MembershipStatus}){return unwrapApiResponse<CompanyPortalAccess>((await api.patch(`${base(companyId)}/memberships/${id}`,input)).data)}

export const internalInvitations = (companyId: string): InvitationDeliveryApi => ({
  invite: (email, role) => inviteCustomer(companyId, email, role),
  resend: id => resendCustomerInvitation(companyId, id),
  generateLink: id => generateCustomerInvitationLink(companyId, id),
  revoke: id => revokeCustomerInvitation(companyId, id),
})
export const portalInvitations: InvitationDeliveryApi = {
  invite: async (email, role) => unwrapApiResponse<IssuedInvitation>((await portalApi.post("/portal/company/invitations", { email, role })).data),
  resend: async id => unwrapApiResponse<IssuedInvitation>((await portalApi.post(`/portal/company/invitations/${id}/resend`)).data),
  generateLink: async id => unwrapApiResponse<IssuedInvitation>((await portalApi.post(`/portal/company/invitations/${id}/generate-link`)).data),
  revoke: id => portalApi.delete(`/portal/company/invitations/${id}`),
}
export async function getPortalUsers() { return unwrapApiResponse<CompanyPortalAccess>((await portalApi.get("/portal/company/users")).data) }
export async function updatePortalMembership(id: string, input: { role?: CustomerRole; status?: MembershipStatus }) { return unwrapApiResponse<CompanyPortalAccess>((await portalApi.patch(`/portal/company/users/${id}`, input)).data) }
