import { z } from "zod"
import { api } from "@/lib/api"
import { unwrapApiResponse } from "@/lib/apiResponse"
import { parsePaginatedResponse } from "@/lib/pagination"

const optionSchema = z.object({ id: z.string(), name: z.string() })
const assignmentOptionSchema = z.object({ id: z.string(), label: z.string() })
const leadSchema = z.object({
  sourceCompanyId: z.string().nullish(),
  id: z.string(), legalName: z.string(), nationalId: z.string().nullable(),
  industryId: z.string(), industry: optionSchema, revision: z.number(),
  status: z.enum(["READY", "CONVERTED"]), companyId: z.string().nullable(),
})
export type BankLead = z.infer<typeof leadSchema>
export type LeadInput = { legalName: string; nationalId: string | null; industryId: string }
export const leadBankApi = {
  fromCompany: (id: string) => api.post(`/lead-bank/from-company/${id}`),
  async list(params: { page: number; search: string; industryId?: string; status: string }) {
    return parsePaginatedResponse((await api.get("/lead-bank", { params })).data, leadSchema)
  },
  async industries() { return z.array(optionSchema).parse(unwrapApiResponse((await api.get("/lead-bank/industries")).data)) },
  async owners() { return z.array(z.object({ id: z.string(), fullName: z.string() })).parse(unwrapApiResponse((await api.get("/lead-bank/owners")).data)) },
  async assignmentOptions(kind: "teams" | "owners", params: { page: number; search: string; teamId?: string }) {
    return parsePaginatedResponse((await api.get(`/lead-bank/assignment-${kind}`, { params })).data, assignmentOptionSchema)
  },
  async save(input: LeadInput, row?: BankLead) {
    return row
      ? api.patch(`/lead-bank/${row.id}`, { ...input, expectedRevision: row.revision })
      : api.post("/lead-bank", input)
  },
  async remove(row: BankLead) { return api.delete(`/lead-bank/${row.id}`, { data: { expectedRevision: row.revision } }) },
  async lookup(id: string, nationalId: string) {
    return z.object({ nationalId: z.string(), legalName: z.string().optional(), registrationNumber: z.string().optional(), headOfficeCity: z.string().optional() })
      .parse(unwrapApiResponse((await api.post(`/lead-bank/${id}/lookup`, { nationalId })).data))
  },
  async convert(row: BankLead, input: { nationalId: string; ownerId: string; industryId: string; acceptedRegistryLegalName?: string; assignmentScope?: "SELF" | "TEAM" | "ORGANIZATION"; teamId?: string }) {
    return z.object({ companyId: z.string(), alreadyConverted: z.boolean() }).parse(unwrapApiResponse((await api.post(`/lead-bank/${row.id}/convert`, { ...input, expectedRevision: row.revision })).data))
  },
}
export function normalizeLeadNationalId(value: string) {
  return value.replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).trim()
}
export function normalizeLeadCompanyName(value: string) {
  return value.normalize("NFKC").replace(/ي/g, "ی").replace(/ك/g, "ک")
    .replace(/(?:\s|\u200c|\u200d|\u200e|\u200f)+/g, " ").trim().toLowerCase()
}
