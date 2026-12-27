import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { createDashboardSummary } from "@/test/dashboardFixture"
import { IndustrySalesCard } from "./IndustrySalesCard"

const hookState = vi.hoisted(() => ({
  result: {} as Record<string, unknown>,
}))

vi.mock("../hooks/useIndustrySales", () => ({
  useIndustrySales: () => hookState.result,
}))

function share(...industries: Array<[string, number, number]>) {
  return {
    isLoading: false,
    isError: false,
    isFetching: false,
    error: null,
    refetch: vi.fn().mockResolvedValue({ isError: false }),
    data: {
      totalValueIrr: industries.reduce((sum, item) => sum + item[1], 0),
      totalCount: industries.reduce((sum, item) => sum + item[2], 0),
      industries: industries.map(([label, valueIrr, count], index) => ({
        key: label,
        label,
        count,
        valueIrr,
        percentage:
          (valueIrr /
            industries.reduce((sum, item) => sum + item[1], 0)) *
          100,
        colorVar: index === 0 ? "var(--primary)" : "var(--accent)",
      })),
    },
  }
}

describe("IndustrySalesCard", () => {
  it("renders industry shares with total, amounts and percentages", () => {
    hookState.result = share(
      ["فناوری", 6_000_000_000, 2],
      ["صنعت ساختمان", 4_000_000_000, 1]
    )
    render(
      <IndustrySalesCard
        summary={createDashboardSummary()}
        ownershipScope="all"
        enabled
      />
    )

    expect(
      screen.getByRole("heading", { name: "سهم فروش صنعت‌ها" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("list", { name: "نمودار سهم فروش صنعت‌ها" })
    ).toBeInTheDocument()
    expect(screen.getByText("فناوری")).toBeInTheDocument()
    expect(screen.getByText("صنعت ساختمان")).toBeInTheDocument()
    expect(screen.getAllByText("۶٫۰ میلیارد ریال").length).toBeGreaterThan(0)
    expect(screen.getAllByText("۴٫۰ میلیارد ریال").length).toBeGreaterThan(0)
    expect(screen.getByText("۶۰٪")).toBeInTheDocument()
    expect(screen.getByText("۴۰٪")).toBeInTheDocument()
    expect(screen.getByText("۱۰٫۰ میلیارد ریال")).toBeInTheDocument()
    expect(screen.getAllByText(/۳ فرصت موفق/).length).toBeGreaterThan(0)
  })

  it("renders an empty state when no industry sales exist", () => {
    hookState.result = {
      isLoading: false,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
      data: { totalValueIrr: 0, totalCount: 0, industries: [] },
    }
    render(
      <IndustrySalesCard
        summary={createDashboardSummary()}
        ownershipScope="all"
        enabled
      />
    )
    expect(
      screen.getByText("داده‌ای برای فروش به تفکیک صنعت وجود ندارد")
    ).toBeInTheDocument()
  })

  it("renders loading and retryable error states", async () => {
    const actor = userEvent.setup()
    const refetch = vi.fn().mockResolvedValue({ isError: false })
    hookState.result = {
      isLoading: true,
      isError: false,
      isFetching: true,
      error: null,
      refetch,
      data: undefined,
    }
    const { rerender } = render(
      <IndustrySalesCard
        summary={createDashboardSummary()}
        ownershipScope="all"
        enabled
      />
    )
    expect(
      screen.getByText("در حال محاسبه سهم صنعت‌ها…")
    ).toBeInTheDocument()

    hookState.result = {
      isLoading: false,
      isError: true,
      isFetching: false,
      error: new Error("boom"),
      refetch,
      data: undefined,
    }
    rerender(
      <IndustrySalesCard
        summary={createDashboardSummary()}
        ownershipScope="all"
        enabled
      />
    )
    expect(
      screen.getByText("دریافت فروش به تفکیک صنعت انجام نشد")
    ).toBeInTheDocument()
    await actor.click(screen.getByRole("button", { name: "تلاش دوباره" }))
    expect(refetch).toHaveBeenCalled()
  })

  it("stays hidden when disabled by permissions", () => {
    hookState.result = {
      isLoading: false,
      isError: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
      data: undefined,
    }
    render(
      <IndustrySalesCard
        summary={createDashboardSummary()}
        ownershipScope="all"
        enabled={false}
      />
    )
    expect(
      screen.queryByRole("heading", { name: "سهم فروش صنعت‌ها" })
    ).toBeNull()
  })
})
