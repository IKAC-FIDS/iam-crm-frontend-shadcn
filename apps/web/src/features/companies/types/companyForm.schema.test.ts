import { describe, expect, it } from "vitest"

import {
  companyFormSchema,
  createCompanyFormSchema,
} from "./companyForm.schema"

describe("companyFormSchema", () => {
  it("accepts a head-office address", () => {
    const result = companyFormSchema.safeParse({
      legalName: "شرکت نمونه",
      nationalId: "10101234567",
      headOfficeAddress: "تهران، خیابان نمونه، پلاک ۱۲",
    })

    expect(result.success).toBe(true)
  })

  it("rejects an address longer than the backend limit", () => {
    const result = companyFormSchema.safeParse({
      legalName: "شرکت نمونه",
      nationalId: "10101234567",
      headOfficeAddress: "آ".repeat(1001),
    })

    expect(result.success).toBe(false)
  })

  it("requires an 11-digit national ID when creating a company", () => {
    expect(
      createCompanyFormSchema.safeParse({ legalName: "شرکت نمونه" }).success,
    ).toBe(false)
    expect(
      createCompanyFormSchema.safeParse({
        legalName: "شرکت نمونه",
        nationalId: "123",
      }).success,
    ).toBe(false)
    expect(
      createCompanyFormSchema.safeParse({
        legalName: "شرکت نمونه",
        nationalId: "10101234567",
      }).success,
    ).toBe(true)
  })

  it("keeps national ID optional when editing a legacy company", () => {
    expect(companyFormSchema.safeParse({ legalName: "شرکت قدیمی" }).success).toBe(
      true,
    )
  })
})
