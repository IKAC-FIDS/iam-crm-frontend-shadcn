import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"

import { OpportunityExecutionCasesSection } from "./OpportunityExecutionCasesSection"
import type { ExecutionCase } from "../types"

const executionCasesState = vi.hoisted(() => ({
  query: {
    data: { data: [] as ExecutionCase[], meta: { total: 0 } },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  },
}))

vi.mock("../hooks", () => ({
  useExecutionCases: () => executionCasesState.query,
}))

vi.mock("./ExecutionCaseFormDialog", () => ({
  CreateExecutionCaseDialog: () => <div>فرم ایجاد پرونده</div>,
}))

const permissions = [
  "opportunity:view",
  "execution-case:view",
  "execution-case:create",
  "execution-pipeline:view",
]

function renderSection(stage: { isTerminal: boolean; terminalType: string }, archivedAt: string | null = null) {
  return render(
    <MemoryRouter>
      <OpportunityExecutionCasesSection
        opportunity={{ id: "opp-1", title: "فروش سامانه", archivedAt, stage }}
        permissions={permissions}
      />
    </MemoryRouter>
  )
}

describe("OpportunityExecutionCasesSection", () => {
  it("allows case creation only for an active won opportunity", () => {
    renderSection({ isTerminal: true, terminalType: "WON" })
    expect(screen.getByRole("button", { name: "ایجاد پرونده اجرایی" })).toBeEnabled()
  })

  it("disables case creation for an opportunity that is not won", () => {
    renderSection({ isTerminal: false, terminalType: "NONE" })
    expect(screen.getByRole("button", { name: "ایجاد پرونده اجرایی" })).toBeDisabled()
    expect(screen.getByText(/مرحله فروش آن‌ها «موفق/i)).toBeInTheDocument()
  })

  it("hides creation for archived won opportunities but keeps case history visible", () => {
    renderSection({ isTerminal: true, terminalType: "WON" }, "2026-12-01T00:00:00.000Z")
    expect(screen.getByRole("button", { name: "ایجاد پرونده اجرایی" })).toBeDisabled()
    expect(screen.getByText(/فرصت بایگانی شده است/i)).toBeInTheDocument()
    expect(screen.getByText("پرونده اجرایی برای این فرصت ثبت نشده است")).toBeInTheDocument()
  })

  it("renders cases linked to the opportunity", () => {
    executionCasesState.query.data = {
      data: [
        {
          id: "case-1",
          opportunityId: "opp-1",
          pipelineId: "pipe-1",
          stageId: "start",
          title: "نصب شعبه مرکزی",
          priority: "HIGH",
          status: "ACTIVE",
          stageEnteredAt: "2026-12-01T00:00:00.000Z",
          revision: 1,
          createdAt: "2026-12-01T00:00:00.000Z",
          pipeline: { id: "pipe-1", code: "INSTALL", name: "نصب", isActive: true },
          stage: {
            id: "start",
            code: "START",
            name: "دریافت از فروش",
            sortOrder: 0,
            isInitial: true,
            isActive: true,
            outcome: null,
            requireChecklist: false,
          },
          opportunity: {
            id: "opp-1",
            title: "فروش سامانه",
            company: { id: "company-1", legalName: "شرکت نمونه" },
          },
          checklist: [],
        },
      ],
      meta: { total: 1 },
    }
    renderSection({ isTerminal: true, terminalType: "WON" })
    expect(screen.getByText("نصب شعبه مرکزی")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /نصب شعبه مرکزی/ })).toHaveAttribute(
      "href",
      "/execution/cases/case-1"
    )
    executionCasesState.query.data = { data: [], meta: { total: 0 } }
  })
})
