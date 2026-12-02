import { fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"

import { ReportsPage } from "./ReportsPage"

vi.mock("../hooks/useReportsAnalytics", () => ({
  useReportFilterOptions: () => ({ data: { teams: [] }, isLoading: false }),
  useReportsAnalytics: () => ({
    data: undefined,
    error: null,
    isError: false,
    isFetching: false,
    isLoading: false,
    refetch: vi.fn(),
  }),
}))

vi.mock("../components/MonthlyPerformanceReport", () => ({
  MonthlyPerformanceReport: () => <div>گزارش مقایسه اعضا</div>,
}))

vi.mock('../api/monthlyReports', () => ({
  useMonthlyReport: () => ({ data: { period: { year: 1405, month: 8, start: '2026-10-23T00:00:00Z', cutoff: '2026-11-22T00:00:00Z' } }, isLoading: false, isError: false, refetch: vi.fn() }),
}))

describe("ReportsPage", () => {
  it("switches report views from the standard PageHero control", () => {
    render(
      <MemoryRouter initialEntries={["/reports"]}>
        <ReportsPage />
      </MemoryRouter>
    )

    const salesView = screen.getByRole("button", {
      name: "سلامت مسیر فروش",
    })
    const usersView = screen.getByRole("button", { name: "عملکرد کاربران" })

    expect(salesView).toHaveAttribute("aria-pressed", "false")
    expect(usersView).toHaveAttribute("aria-pressed", "true")
    fireEvent.click(salesView)
    expect(screen.getByRole("button", { name: "همه" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    expect(
      screen.queryByRole("button", { name: "به‌روزرسانی" })
    ).not.toBeInTheDocument()

    fireEvent.click(usersView)

    expect(usersView).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByText("گزارش مقایسه اعضا")).toBeInTheDocument()
  })
})
