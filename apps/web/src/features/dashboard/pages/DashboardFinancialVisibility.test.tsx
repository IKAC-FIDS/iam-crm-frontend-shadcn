import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useAuthStore } from "@/store/authStore"
import {
  createDashboardSummary,
  createLatestActivities,
} from "@/test/dashboardFixture"
import { user } from "@/test/fixtures"
import { DashboardPage } from "./DashboardPage"

const hookState = vi.hoisted(() => ({
  summary: {} as Record<string, unknown>,
  activities: {} as Record<string, unknown>,
  summaryCalls: [] as Array<{ enabled: boolean; query: unknown }>,
  activitiesCalls: [] as boolean[],
}))

vi.mock("../hooks/useDashboard", () => ({
  useDashboardSummary: (enabled: boolean, query: unknown) => {
    hookState.summaryCalls.push({ enabled, query })
    return hookState.summary
  },
  useDashboardLatestActivities: (enabled: boolean) => {
    hookState.activitiesCalls.push(enabled)
    return hookState.activities
  },
}))

vi.mock("@/features/activities/components/ActivityFormDialog", () => ({
  ActivityFormDialog: ({ open }: { open: boolean }) =>
    open ? <div data-testid="activity-dialog" /> : null,
}))

vi.mock("@/features/operations/components/OperationsWorkspace", () => ({
  OperationsWorkspace: () => <div data-testid="operations-workspace" />,
}))

vi.mock("../components/IndustrySalesCard", () => ({
  IndustrySalesCard: () => <div data-testid="industry-sales-card" />,
}))

vi.mock(
  "@/features/activities/components/ActivityPersianDateRangePicker",
  () => ({
    ActivityPersianDateRangePicker: () => (
      <span
        role="button"
        tabIndex={0}
        data-testid="custom-range-trigger"
      >
        بازه دلخواه
      </span>
    ),
  })
)

const nonFinancialPermissions = [
  "report:view",
  "activity:view",
  "opportunity:view",
  "task:view",
  "meeting:view",
  "company:view",
]
const financialPermissions = [...nonFinancialPermissions, "financial:view"]

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe("dashboard financial visibility", () => {
  beforeEach(() => {
    hookState.summaryCalls.length = 0
    hookState.activitiesCalls.length = 0
    hookState.summary = {
      data: createDashboardSummary(),
      isPending: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn().mockResolvedValue({ isError: false }),
    }
    hookState.activities = {
      data: createLatestActivities(),
      isPending: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn().mockResolvedValue({ isError: false }),
    }
  })

  it("keeps non-financial dashboard content and hides monetary widgets without financial:view", () => {
    useAuthStore.setState({
      status: "authenticated",
      user: { ...user, permissions: nonFinancialPermissions },
    })
    renderPage()

    expect(
      screen.getByRole("heading", { name: "پایپ‌لاین فعال" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "ترکیب سبد فرصت‌ها" })
    ).toBeInTheDocument()
    expect(
      screen.getAllByText("نمایش ارزش مالی نیازمند مجوز مالی است").length
    ).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(/۴ فرصت فعال داری/)).toBeInTheDocument()
    expect(screen.queryByText(/میلیارد ریال/)).toBeNull()
    expect(screen.queryByRole("button", { name: "ارزش" })).toBeNull()
    expect(screen.queryByText("ترکیب کانال‌های فروش")).toBeNull()
    expect(screen.queryByText("سلامت داده و قیمت‌گذاری")).toBeNull()
    expect(screen.queryByTestId("industry-sales-card")).toBeNull()
    expect(screen.queryByText("مبلغ:")).toBeNull()
    expect(screen.queryByText(/FINANCE_SHOULD_NOT_RENDER/)).toBeNull()
  })

  it("shows financial widgets with financial:view while still hiding finance", async () => {
    const actor = userEvent.setup()
    useAuthStore.setState({
      status: "authenticated",
      user: { ...user, permissions: financialPermissions },
    })
    renderPage()

    expect(screen.getAllByText(/میلیارد ریال/).length).toBeGreaterThan(0)
    expect(
      screen.getAllByText(/۱۵٫۰ میلیارد ریال/).length
    ).toBeGreaterThanOrEqual(1)
    expect(
      screen.getByTestId("industry-sales-card")
    ).toBeInTheDocument()
    expect(screen.getByText("مبلغ:")).toBeInTheDocument()

    const valueModeButton = screen.getByRole("button", { name: "ارزش" })
    expect(valueModeButton).toBeInTheDocument()
    await actor.click(valueModeButton)
    expect(screen.getByText("ارزش (میلیارد ریال)")).toBeInTheDocument()
    expect(screen.getAllByText(/میلیارد ریال/).length).toBeGreaterThan(0)

    expect(screen.queryByText(/FINANCE_SHOULD_NOT_RENDER/)).toBeNull()
  })
})
