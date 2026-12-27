import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query"
import {
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, useLocation } from "react-router-dom"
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
  ActivityFormDialog: ({
    open,
    onOpenChange,
    onSaved,
  }: {
    open: boolean
    onOpenChange: (open: boolean) => void
    onSaved?: () => void | Promise<void>
  }) =>
    open ? (
      <div data-testid="activity-dialog">
        <span
          role="button"
          tabIndex={0}
          onClick={() => {
            onOpenChange(false)
            void onSaved?.()
          }}
        >
          بستن فرم فعالیت
        </span>
      </div>
    ) : null,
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
    ActivityPersianDateRangePicker: ({
      onChange,
    }: {
      onChange: (value?: { from?: Date; to?: Date }) => void
    }) => (
      <span
        role="button"
        tabIndex={0}
        data-testid="custom-range-trigger"
        onClick={() =>
          onChange({
            from: new Date(2026, 0, 2),
            to: new Date(2026, 0, 12),
          })
        }
      >
        بازه دلخواه
      </span>
    ),
  })
)

function pageTest(name: string, fn: () => void | Promise<void>) {
  it(name, fn, 15_000)
}

const basePermissions = [
  "report:view",
  "activity:view",
  "opportunity:view",
  "task:view",
  "meeting:view",
  "company:view",
  "financial:view",
]

function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location-search">{location.search}</span>
}

function renderPage(initialEntry = "/dashboard") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <DashboardPage />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

function setAuth(permissions: string[] = basePermissions) {
  useAuthStore.setState({
    status: "authenticated",
    user: { ...user, permissions },
  })
}

describe("DashboardPage", () => {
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

  pageTest("renders the compact daily workbench in the required order", async () => {
    const actor = userEvent.setup()
    setAuth()
    renderPage()

    expect(
      screen.getByRole("heading", { level: 1, name: /سلام، Test/ })
    ).toBeInTheDocument()
    expect(screen.getByText(/۳ کار امروز سررسید دارد/)).toBeInTheDocument()
    expect(screen.getByTestId("dashboard-period-label")).toHaveTextContent(
      "۳۰ روز گذشته"
    )
    expect(
      screen.getByRole("button", { name: "من", pressed: true })
    ).toBeInTheDocument()

    expect(
      screen.getByRole("heading", { name: "امروز و این هفته" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /کارهای امروز/ })
    ).toHaveAttribute("href", "/tasks?dueState=today")
    expect(
      screen.getByRole("link", { name: /کارهای معوق/ })
    ).toHaveAttribute("href", "/tasks?dueState=overdue")
    expect(
      screen.getByRole("link", { name: /جلسات امروز/ })
    ).toHaveAttribute("href", "/meetings?quick=today")
    expect(
      screen.getByRole("link", { name: /جلسات ۷ روز آینده/ })
    ).toHaveAttribute("href", "/meetings?quick=upcoming")

    expect(
      screen.getByRole("heading", { name: "پایپ‌لاین فعال" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: /فروش موفق دوره/ })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "پیش‌بینی ۹۰ روزه" })
    ).toBeInTheDocument()
    expect(screen.getByText("+۲۵٪")).toBeInTheDocument()

    expect(
      screen.getByRole("heading", { name: "نیازمند توجه" })
    ).toBeInTheDocument()
    const attentionList = () =>
      screen.getByRole("list", { name: "نیازمند توجه" })
    const attentionTabs = () =>
      screen.getByRole("group", { name: "نیازمند توجه" })
    expect(
      within(attentionTabs()).getByRole("button", { name: /^همه/ })
    ).toHaveTextContent("۱۵")
    expect(
      within(attentionList()).getByRole("link", { name: /فرصت آزمون یک/ })
    ).toHaveAttribute("href", "/opportunities/opp-1")
    expect(
      within(attentionList()).getByRole("link", { name: /کار آزمون/ })
    ).toHaveAttribute("href", "/tasks/task-1")
    expect(
      within(attentionList()).getByRole("link", { name: /جلسه آزمون/ })
    ).toHaveAttribute("href", "/meetings/meeting-1")
    expect(screen.getByText(/نمایش ۵ مورد نخست/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "کارها" })).toHaveAttribute(
      "href",
      "/tasks?dueState=overdue"
    )
    expect(screen.getByRole("link", { name: "جلسات" })).toHaveAttribute(
      "href",
      "/meetings?quick=past&status=SCHEDULED"
    )
    const opportunityViewAll = screen.getByRole("link", {
      name: "فرصت‌ها",
    })
    expect(opportunityViewAll.getAttribute("href")).toContain(
      "/opportunities?view=list"
    )
    expect(opportunityViewAll.getAttribute("href")).toContain(
      "ownershipScope=mine"
    )

    await actor.click(
      within(attentionTabs()).getByRole("button", { name: /^کارها/ })
    )
    expect(
      within(attentionList()).getByRole("link", { name: /کار آزمون/ })
    ).toBeInTheDocument()
    expect(
      within(attentionList()).queryByText("فرصت آزمون یک")
    ).toBeNull()

    expect(
      screen.getByRole("heading", { name: "روند ۱۲ ماهه فرصت‌ها" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "ترکیب سبد فرصت‌ها" })
    ).toBeInTheDocument()
    const trendHeading = screen.getByRole("heading", {
      name: "روند ۱۲ ماهه فرصت‌ها",
    })
    const attentionHeading = screen.getByRole("heading", {
      name: "نیازمند توجه",
    })
    expect(
      trendHeading.compareDocumentPosition(attentionHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(screen.getAllByText("متوقف‌شده / سایر").length).toBeGreaterThan(0)
    expect(screen.getByText("خلاصه متنی نمودار")).toBeInTheDocument()

    expect(
      screen.getByRole("heading", { name: "آخرین فعالیت‌ها" })
    ).toBeInTheDocument()
    expect(
      attentionHeading.compareDocumentPosition(
        screen.getByRole("heading", { name: "آخرین فعالیت‌ها" })
      ) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(
      screen.getByRole("heading", { level: 3, name: "امروز" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 3, name: "دیروز" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 3, name: "قدیمی‌تر" })
    ).toBeInTheDocument()
    expect(screen.getByText("تماس تلفنی")).toBeInTheDocument()
    expect(screen.getByText("ایمیل")).toBeInTheDocument()
    expect(screen.getByText("تغییر مرحله")).toBeInTheDocument()
    expect(screen.getByText("توضیح تماس با مشتری")).toBeInTheDocument()
    expect(screen.getByText("PROPOSAL ← NEGOTIATION")).toBeInTheDocument()
    expect(
      screen.getByText(/ثبت‌کننده: سارا محمدی/)
    ).toBeInTheDocument()
    const activityLinks = screen.getAllByRole("link")
    expect(
      activityLinks.some(
        (link) => link.getAttribute("href") === "/companies/company-1"
      )
    ).toBe(true)
    expect(
      activityLinks.some(
        (link) => link.getAttribute("href") === "/opportunities/opp-1"
      )
    ).toBe(true)

    expect(screen.getByTestId("industry-sales-card")).toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { name: "سلامت داده و قیمت‌گذاری" })
    ).toBeNull()
    expect(
      screen.queryByRole("heading", { name: "ترکیب کانال‌های فروش" })
    ).toBeNull()

    expect(screen.queryByText(/FINANCE_SHOULD_NOT_RENDER/)).toBeNull()
    expect(screen.queryByRole("button", { name: "ثبت فعالیت" })).toBeNull()
    expect(screen.getByTestId("operations-workspace")).toBeInTheDocument()

    expect(hookState.summaryCalls.length).toBeGreaterThan(0)
    expect(hookState.summaryCalls.at(-1)?.enabled).toBe(true)
    expect(hookState.summaryCalls.at(-1)?.query).toMatchObject({
      ownershipScope: "mine",
    })
    expect(hookState.activitiesCalls.at(-1)).toBe(true)
  })

  pageTest("paginates the attention queue and keeps full-list links available", async () => {
    const actor = userEvent.setup()
    const summary = createDashboardSummary()
    const baseOpp = summary.attention.overdueOpportunities[0]
    const baseTask = summary.attention.overdueTasks[0]
    const baseMeeting = summary.attention.pastScheduledMeetings[0]
    summary.attention = {
      counts: {
        overdueOpportunities: 3,
        overdueTasks: 2,
        pastScheduledMeetings: 1,
      },
      overdueOpportunities: [
        baseOpp,
        { ...baseOpp, id: "opp-2", title: "فرصت آزمون دو" },
        { ...baseOpp, id: "opp-3", title: "فرصت آزمون سه" },
      ],
      overdueTasks: [
        baseTask,
        { ...baseTask, id: "task-2", title: "کار آزمون دو" },
      ],
      pastScheduledMeetings: [baseMeeting],
    }
    hookState.summary = { ...hookState.summary, data: summary }
    setAuth()
    renderPage()

    const attentionList = () =>
      screen.getByRole("list", { name: "نیازمند توجه" })
    expect(within(attentionList()).getAllByRole("link")).toHaveLength(5)
    expect(screen.getByText("صفحه ۱ از ۲")).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "صفحه قبل" })
    ).toBeDisabled()

    await actor.click(screen.getByRole("button", { name: "صفحه بعد" }))
    expect(within(attentionList()).getAllByRole("link")).toHaveLength(1)
    expect(
      within(attentionList()).getByText("جلسه آزمون")
    ).toBeInTheDocument()
    expect(screen.getByText("صفحه ۲ از ۲")).toBeInTheDocument()
    expect(screen.getByText(/نمایش ۶ تا ۶ از ۶ مورد/)).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "صفحه بعد" })
    ).toBeDisabled()

    await actor.click(screen.getByRole("button", { name: "صفحه قبل" }))
    expect(within(attentionList()).getAllByRole("link")).toHaveLength(5)
    expect(screen.getByText("صفحه ۱ از ۲")).toBeInTheDocument()
  })

  pageTest("persists ownership scope, quick range and custom range in the URL", async () => {
    const actor = userEvent.setup()
    setAuth()
    renderPage("/dashboard?range=7&ownershipScope=mine")

    expect(
      screen.getByRole("button", { name: "من", pressed: true })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "۷ روز گذشته", pressed: true })
    ).toBeInTheDocument()
    expect(screen.getByTestId("dashboard-period-label")).toHaveTextContent(
      "۷ روز گذشته"
    )
    expect(hookState.summaryCalls.at(-1)?.query).toMatchObject({
      ownershipScope: "mine",
    })

    await actor.click(screen.getByRole("button", { name: "تیم من" }))
    await waitFor(() =>
      expect(screen.getByTestId("location-search")).toHaveTextContent(
        "ownershipScope=team"
      )
    )
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      "range=7"
    )
    expect(hookState.summaryCalls.at(-1)?.query).toMatchObject({
      ownershipScope: "team",
    })

    await actor.click(
      screen.getByRole("button", { name: "۹۰ روز گذشته" })
    )
    await waitFor(() =>
      expect(screen.getByTestId("location-search")).toHaveTextContent(
        "range=90"
      )
    )
    expect(screen.getByTestId("location-search")).not.toHaveTextContent(
      "startDate="
    )
    expect(screen.getByTestId("dashboard-period-label")).toHaveTextContent(
      "۹۰ روز گذشته"
    )
    expect(hookState.summaryCalls.at(-1)?.query).toMatchObject({
      ownershipScope: "team",
    })

    await actor.click(screen.getByTestId("custom-range-trigger"))
    await waitFor(() =>
      expect(screen.getByTestId("location-search")).toHaveTextContent(
        "startDate=2026-01-02"
      )
    )
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      "endDate=2026-01-12"
    )
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      "ownershipScope=team"
    )
    expect(screen.getByTestId("location-search")).not.toHaveTextContent(
      "range="
    )
    expect(hookState.summaryCalls.at(-1)?.query).toMatchObject({
      startDate: "2026-01-02",
      endDate: "2026-01-12",
      ownershipScope: "team",
    })
  })

  pageTest("shows the activity-create CTA only with activity:create and refreshes after save", async () => {
    const actor = userEvent.setup()
    setAuth([...basePermissions, "activity:create"])
    renderPage()

    await actor.click(screen.getByRole("button", { name: "ثبت فعالیت" }))
    expect(screen.getByTestId("activity-dialog")).toBeInTheDocument()

    const summaryRefetch = hookState.summary.refetch as ReturnType<
      typeof vi.fn
    >
    const activitiesRefetch = hookState.activities.refetch as ReturnType<
      typeof vi.fn
    >
    await actor.click(
      screen.getByRole("button", { name: "بستن فرم فعالیت" })
    )
    await waitFor(() => expect(summaryRefetch).toHaveBeenCalled())
    expect(activitiesRefetch).toHaveBeenCalled()
  })

  pageTest("keeps activities error isolated from summary and retries independently", async () => {
    const actor = userEvent.setup()
    const activitiesRefetch = vi.fn().mockResolvedValue({ isError: false })
    hookState.activities = {
      data: undefined,
      isPending: false,
      isFetching: false,
      isError: true,
      error: new Error("boom"),
      refetch: activitiesRefetch,
    }
    setAuth()
    renderPage()

    expect(
      screen.getByRole("heading", { name: "پایپ‌لاین فعال" })
    ).toBeInTheDocument()
    expect(
      screen.getByText("دریافت آخرین فعالیت‌ها انجام نشد")
    ).toBeInTheDocument()
    expect(
      screen.queryByText("هنوز فعالیتی برای نمایش وجود ندارد")
    ).toBeNull()

    await actor.click(screen.getByRole("button", { name: "تلاش دوباره" }))
    expect(activitiesRefetch).toHaveBeenCalledTimes(1)
  })

  pageTest("shows a summary error without hiding latest activities", async () => {
    const actor = userEvent.setup()
    const summaryRefetch = vi.fn().mockResolvedValue({ isError: false })
    hookState.summary = {
      data: undefined,
      isPending: false,
      isFetching: false,
      isError: true,
      error: new Error("boom"),
      refetch: summaryRefetch,
    }
    setAuth()
    renderPage()

    expect(
      screen.getByText("دریافت اطلاعات داشبورد انجام نشد")
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "آخرین فعالیت‌ها" })
    ).toBeInTheDocument()
    expect(screen.getByText("پیگیری پیشنهاد")).toBeInTheDocument()

    await actor.click(screen.getByRole("button", { name: "تلاش دوباره" }))
    expect(summaryRefetch).toHaveBeenCalledTimes(1)
  })

  pageTest("shows section loading skeletons while summary is pending", () => {
    hookState.summary = {
      data: undefined,
      isPending: true,
      isFetching: true,
      isError: false,
      error: null,
      refetch: vi.fn().mockResolvedValue({ isError: false }),
    }
    setAuth()
    renderPage()

    expect(
      screen.getByText("در حال بارگذاری داشبورد…")
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "آخرین فعالیت‌ها" })
    ).toBeInTheDocument()
    expect(screen.getByText("پیگیری پیشنهاد")).toBeInTheDocument()
  })

  pageTest("renders empty states for empty data and hides optional cards", () => {
    const summary = createDashboardSummary()
    summary.current = {
      activeOpportunities: {
        count: 0,
        estimatedValueIrr: "0",
        weightedValueIrr: "0",
        missingValueCount: 0,
        missingProbabilityCount: 0,
      },
      tasks: {
        openCount: 0,
        overdueCount: 0,
        dueTodayCount: 0,
        dueNextSevenDaysCount: 0,
      },
      meetings: {
        todayCount: 0,
        upcomingSevenDaysCount: 0,
        pastScheduledCount: 0,
      },
    }
    summary.periodPerformance.opportunities = {
      createdCount: 0,
      wonCount: 0,
      lostCount: 0,
      wonEstimatedValueIrr: "0",
      winRate: null,
    }
    summary.forecast = {
      horizonStartDate: "2026-12-27T00:00:00.000Z",
      horizonEndDate: "2027-03-27T00:00:00.000Z",
      opportunityCount: 0,
      estimatedValueIrr: "0",
      weightedValueIrr: "0",
      overdueCloseCount: 0,
      withoutCloseDateCount: 0,
    }
    summary.attention = {
      counts: {
        overdueOpportunities: 0,
        overdueTasks: 0,
        pastScheduledMeetings: 0,
      },
      overdueOpportunities: [],
      overdueTasks: [],
      pastScheduledMeetings: [],
    }
    summary.portfolio = {
      total: { count: 0, estimatedValueIrr: "0" },
      active: { count: 0, estimatedValueIrr: "0", percentage: 0 },
      won: { count: 0, estimatedValueIrr: "0", percentage: 0 },
      lost: { count: 0, estimatedValueIrr: "0", percentage: 0 },
      onHold: null,
    }
    summary.opportunityTrend12m = []
    summary.periodComparison = null
    summary.dataQuality = null
    summary.catalog = null
    summary.salesChannels = {
      wonInPersonAmountIrr: "0",
      wonDigikalaAmountIrr: "0",
      wonOtherAmountIrr: "0",
      wonLegacyUnknownAmountIrr: "0",
    }
    hookState.summary = {
      ...hookState.summary,
      data: summary,
    }
    hookState.activities = {
      ...hookState.activities,
      data: [],
    }
    setAuth()
    renderPage()

    expect(
      screen.getByText("فرصتی در سبد وجود ندارد")
    ).toBeInTheDocument()
    expect(
      screen.getByText("داده‌ای برای نمودار روند وجود ندارد")
    ).toBeInTheDocument()
    expect(
      screen.getByText("موردی برای رسیدگی فوری نیست")
    ).toBeInTheDocument()
    expect(
      screen.getByText("هنوز فعالیتی برای نمایش وجود ندارد")
    ).toBeInTheDocument()
    expect(screen.getByTestId("industry-sales-card")).toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { name: "سلامت داده و قیمت‌گذاری" })
    ).toBeNull()
    expect(
      screen.queryByRole("heading", { name: "ترکیب کانال‌های فروش" })
    ).toBeNull()
    expect(screen.queryByText(/FINANCE_SHOULD_NOT_RENDER/)).toBeNull()
    expect(document.body.textContent).not.toMatch(/NaN|undefined/)
  })

  pageTest("hides the operations workspace without operational view permissions", () => {
    setAuth(["report:view"])
    renderPage()

    expect(
      screen.getByRole("heading", { name: "پایپ‌لاین فعال" })
    ).toBeInTheDocument()
    expect(screen.queryByTestId("operations-workspace")).toBeNull()
  })

  pageTest("shows the permission notice and disables data queries without report:view", () => {
    setAuth(["opportunity:view"])
    renderPage()

    expect(
      screen.getByRole("heading", {
        name: "نمای مدیریتی برای این حساب فعال نیست",
      })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { name: "امروز و این هفته" })
    ).toBeNull()
    expect(
      screen.queryByRole("heading", { name: "آخرین فعالیت‌ها" })
    ).toBeNull()
    expect(hookState.summaryCalls.at(-1)?.enabled).toBe(false)
    expect(hookState.activitiesCalls.at(-1)).toBe(false)
    expect(screen.getByTestId("operations-workspace")).toBeInTheDocument()
  })
})
