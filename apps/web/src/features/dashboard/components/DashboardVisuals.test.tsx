import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it } from "vitest"

import type { DashboardSummary } from "../types/dashboard.types"
import { OpportunityStatusDonut, OpportunityTrendChart } from "./DashboardVisuals"

const trendData: DashboardSummary["opportunityTrend12m"] = [
  {
    periodStart: "2026-01-21T00:00:00.000Z",
    periodEnd: "2026-02-20T00:00:00.000Z",
    createdCount: 3,
    wonCount: 2,
    lostCount: 1,
    createdValueIrr: "3000000000",
    wonValueIrr: "2000000000",
    lostValueIrr: "1000000000",
  },
  {
    periodStart: "2026-02-20T00:00:00.000Z",
    periodEnd: "2026-03-21T00:00:00.000Z",
    createdCount: 4,
    wonCount: 3,
    lostCount: 0,
    createdValueIrr: "7000000000",
    wonValueIrr: "4000000000",
    lostValueIrr: "0",
  },
]

function portfolio(
  onHold?: DashboardSummary["portfolio"]["onHold"]
): DashboardSummary["portfolio"] {
  return {
    total: { count: 10, estimatedValueIrr: "10000000000" },
    active: { count: 3, estimatedValueIrr: "4000000000", percentage: 30 },
    won: { count: 2, estimatedValueIrr: "3000000000", percentage: 20 },
    lost: { count: 1, estimatedValueIrr: "1000000000", percentage: 10 },
    onHold,
  }
}

describe("OpportunityTrendChart", () => {
  it("toggles count/value mode with consistent axis, table and keyboard tooltip", async () => {
    const actor = userEvent.setup()
    const { container } = render(
      <MemoryRouter>
        <OpportunityTrendChart data={trendData} canViewValues />
      </MemoryRouter>
    )

    expect(screen.getByText("تعداد فرصت")).toBeInTheDocument()
    expect(screen.getAllByText("۳ فرصت").length).toBeGreaterThan(0)
    expect(screen.getByText("خلاصه متنی نمودار")).toBeInTheDocument()

    await actor.click(screen.getByRole("button", { name: "ارزش" }))
    expect(screen.getByText("ارزش (میلیارد ریال)")).toBeInTheDocument()
    expect(screen.getAllByText("۳٫۰ میلیارد ریال").length).toBeGreaterThan(0)
    expect(screen.getAllByText("۷٫۰ میلیارد ریال").length).toBeGreaterThan(0)

    const firstMonth = container.querySelector('[data-month-index="0"]')
    expect(firstMonth).not.toBeNull()
    fireEvent.focus(firstMonth as Element)
    expect(screen.getByRole("status")).toHaveTextContent("۳٫۰ میلیارد ریال")

    const svg = container.querySelector("svg")
    expect(svg).not.toBeNull()
    fireEvent.keyDown(svg as Element, { key: "ArrowRight" })
    expect(screen.getByRole("status")).toHaveTextContent("۷٫۰ میلیارد ریال")
  })

  it("does not offer value mode when values are restricted", () => {
    render(
      <MemoryRouter>
        <OpportunityTrendChart data={trendData} canViewValues={false} />
      </MemoryRouter>
    )
    expect(screen.getByText("تعداد فرصت")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "ارزش" })).toBeNull()
    expect(screen.queryByText(/میلیارد ریال/)).toBeNull()
  })
})

describe("OpportunityStatusDonut", () => {
  it("renders the derived residual without a fake monetary value", () => {
    render(
      <MemoryRouter>
        <OpportunityStatusDonut portfolio={portfolio()} canViewValues />
      </MemoryRouter>
    )
    const label = screen.getByText("متوقف‌شده / سایر")
    const row = label.closest("div.grid")
    expect(row).not.toBeNull()
    expect(row).toHaveTextContent(/تعداد:\s*۴/)
    expect(row).toHaveTextContent(/سهم:\s*۴۰٪/)
    expect(
      within(row as HTMLElement).getByText("ارزش: بدون مقدار ریالی")
    ).toBeInTheDocument()
    expect(
      within(row as HTMLElement).queryByText(/میلیارد ریال/)
    ).toBeNull()
  })

  it("uses explicit onHold amount when it covers the residual", () => {
    render(
      <MemoryRouter>
        <OpportunityStatusDonut
          portfolio={portfolio({
            count: 4,
            estimatedValueIrr: "3000000000",
            percentage: 40,
          })}
          canViewValues
        />
      </MemoryRouter>
    )
    const label = screen.getByText("متوقف‌شده / سایر")
    const row = label.closest("div.grid") as HTMLElement
    expect(
      within(row).getByText("ارزش: ۳٫۰ میلیارد ریال")
    ).toBeInTheDocument()
  })
})
