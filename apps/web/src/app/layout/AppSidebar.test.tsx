import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, useNavigate } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SidebarProvider } from "@workspace/ui/components/sidebar"

import { appMenuRoutes } from "@/app/navigation/routeRegistry"
import { useAuthStore } from "@/store/authStore"
import { user } from "@/test/fixtures"
import { ThemeProvider } from "@/components/theme-provider"

import { AppSidebar } from "./AppSidebar"
import { MobileNavigation } from "./MobileNavigation"

const { logoutMock } = vi.hoisted(() => ({ logoutMock: vi.fn() }))

vi.mock("@/features/notifications/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: 3 }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ logout: logoutMock, isLoggingOut: false }),
}))

function allPermissions() {
  const permissions = new Set<string>()
  for (const route of appMenuRoutes) {
    if (route.access.type === "permissions") {
      for (const permission of route.access.permissions) {
        permissions.add(permission)
      }
    }
  }
  return [...permissions]
}

function setViewportMobile(isMobile: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("719px") ? isMobile : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  )
}

function renderSidebar({
  path = "/companies",
  defaultOpen = true,
  mobile = false,
  includeTrigger = false,
}: {
  path?: string
  defaultOpen?: boolean
  mobile?: boolean
  includeTrigger?: boolean
} = {}) {
  setViewportMobile(mobile)
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider defaultTheme="light">
        <SidebarProvider defaultOpen={defaultOpen}>
          {includeTrigger ? <MobileNavigation /> : null}
          <AppSidebar />
        </SidebarProvider>
      </ThemeProvider>
    </MemoryRouter>
  )
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ""
  document.documentElement.removeAttribute("style")
  vi.clearAllMocks()
  setViewportMobile(false)
  useAuthStore.setState({
    user: {
      ...user,
      fullName: "سارا موسوی",
      roleName: "مدیر فروش",
      permissions: allPermissions(),
    },
    status: "authenticated",
  })
})

describe("AppSidebar Velora navigation", () => {
  it("groups routes, opens only the active section and connects all menu destinations", () => {
    renderSidebar({ path: "/companies" })

    expect(screen.getByRole("link", { name: "داشبورد" })).toHaveAttribute(
      "href",
      "/dashboard"
    )
    expect(
      screen.queryByRole("link", { name: "عملیات من" })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "مرکز همکاری" })
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "شرکت‌ها" })).toHaveAttribute(
      "aria-current",
      "page"
    )
    expect(
      screen.getByRole("link", { name: /اعلان‌ها، ۳ مورد خوانده‌نشده/ })
    ).toHaveAttribute("href", "/notifications")
    expect(screen.getByText("۳")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "فروش و مشتریان" })
    ).toHaveAttribute("aria-expanded", "true")
    expect(
      screen.getByRole("button", { name: "برنامه‌ریزی و پیگیری" })
    ).toHaveAttribute("aria-expanded", "false")
    expect(
      screen.getByRole("button", { name: "سازمان و دسترسی‌ها" })
    ).toHaveAttribute("aria-expanded", "false")
    expect(
      document.querySelector('[data-group="فروش و مشتریان"]')
    ).toHaveAttribute("data-has-current", "true")

    const renderedHrefs = [
      ...document.querySelectorAll<HTMLAnchorElement>(
        ".portal-nav-primary a[href], .portal-sub-row[href], .portal-notify-btn[href]"
      ),
    ].map((link) => link.getAttribute("href"))
    for (const path of [
      "/dashboard",
      "/collaboration",
      "/notifications",
      "/companies",
      "/opportunities",
      "/people",
      "/activities",
      "/customer-requests",
      "/reports",
      "/tasks",
      "/meetings",
      "/follow-ups",
      "/execution",
      "/technical/library",
      "/technical/collaboration",
      "/admin/users",
      "/admin/teams",
      "/admin/permissions",
      "/admin/audit-logs",
      "/admin/libraries",
      "/admin/pipeline",
      "/admin/execution-pipelines",
      "/admin/exchange-rates",
      "/admin/notifications",
      "/admin/work-schedules",
      "/admin/timesheets",
      "/admin/timesheets/reports",
    ]) {
      expect(renderedHrefs).toContain(path)
    }
    for (const route of appMenuRoutes) {
      expect(route.path).toBeTruthy()
    }
  })

  it("opens the active group after refresh and updates active state on navigation and history back", async () => {
    const interaction = userEvent.setup()
    function HistoryControls() {
      const navigate = useNavigate()
      return (
        <>
          <button type="button" onClick={() => navigate("/admin/users")}>
            go-users
          </button>
          <button type="button" onClick={() => navigate(-1)}>
            go-back
          </button>
        </>
      )
    }

    setViewportMobile(false)
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <ThemeProvider defaultTheme="light">
          <SidebarProvider defaultOpen>
            <AppSidebar />
            <HistoryControls />
          </SidebarProvider>
        </ThemeProvider>
      </MemoryRouter>
    )

    expect(screen.getByRole("link", { name: "داشبورد" })).toHaveAttribute(
      "aria-current",
      "page"
    )
    expect(
      screen.getByRole("button", { name: "سازمان و دسترسی‌ها" })
    ).toHaveAttribute("aria-expanded", "false")

    await interaction.click(screen.getByRole("button", { name: "go-users" }))
    expect(screen.getByRole("link", { name: "کاربران" })).toHaveAttribute(
      "aria-current",
      "page"
    )
    expect(
      screen.getByRole("button", { name: "سازمان و دسترسی‌ها" })
    ).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByRole("link", { name: "داشبورد" })).not.toHaveAttribute(
      "aria-current"
    )

    await interaction.click(screen.getByRole("button", { name: "go-back" }))
    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "داشبورد" })
      ).toHaveAttribute("aria-current", "page")
    })
    expect(screen.getByRole("link", { name: "کاربران" })).not.toHaveAttribute(
      "aria-current"
    )
  })

  it("keeps section state independent and marks a closed active parent", async () => {
    const interaction = userEvent.setup()
    renderSidebar({ path: "/companies" })

    const sales = screen.getByRole("button", { name: "فروش و مشتریان" })
    await interaction.click(sales)
    expect(sales).toHaveAttribute("aria-expanded", "false")
    expect(
      document.querySelector('[data-group="فروش و مشتریان"]')
    ).toHaveAttribute("data-open", "false")
    expect(
      document.querySelector('[data-group="فروش و مشتریان"]')
    ).toHaveAttribute("data-has-current", "true")
    expect(
      document.querySelector('[data-group="فروش و مشتریان"]')
    ).toHaveClass("portal-nav-group")

    const planning = screen.getByRole("button", {
      name: "برنامه‌ریزی و پیگیری",
    })
    await interaction.click(planning)
    expect(planning).toHaveAttribute("aria-expanded", "true")
    expect(sales).toHaveAttribute("aria-expanded", "false")
    await interaction.click(sales)
    expect(sales).toHaveAttribute("aria-expanded", "true")
    expect(planning).toHaveAttribute("aria-expanded", "true")
  })

  it("persists pinned state, expands on hover and pins plus opens when a collapsed group is clicked", async () => {
    const interaction = userEvent.setup()
    const { unmount } = renderSidebar({ path: "/companies" })

    const pinButton = screen.getByRole("button", {
      name: "منو ثابت بماند",
    })
    expect(pinButton).toHaveAttribute("aria-pressed", "true")
    await interaction.click(pinButton)
    expect(localStorage.getItem("iam-crm-sidebar-open")).toBe("false")
    expect(
      screen.getByRole("button", { name: "ثابت کردن منو" })
    ).toHaveAttribute("aria-pressed", "false")
    expect(
      document.querySelector('[data-slot="sidebar-nav"]')
    ).toHaveAttribute("data-expanded", "false")
    unmount()

    renderSidebar({ path: "/companies" })
    const collapsedNav = document.querySelector('[data-slot="sidebar-nav"]')
    expect(collapsedNav).toHaveAttribute("data-expanded", "false")
    expect(
      document.querySelector('[data-slot="sidebar-shell"]')
    ).toHaveAttribute("data-pinned", "false")

    fireEvent.pointerEnter(collapsedNav as Element, { pointerType: "mouse" })
    expect(collapsedNav).toHaveAttribute("data-expanded", "true")
    expect(
      document.querySelector('[data-slot="sidebar-shell"]')
    ).toHaveAttribute("data-pinned", "false")
    fireEvent.pointerLeave(collapsedNav as Element, { pointerType: "mouse" })
    expect(collapsedNav).toHaveAttribute("data-expanded", "false")

    await interaction.click(
      screen.getByRole("button", { name: "برنامه‌ریزی و پیگیری" })
    )
    expect(localStorage.getItem("iam-crm-sidebar-open")).toBe("true")
    expect(
      document.querySelector('[data-slot="sidebar-shell"]')
    ).toHaveAttribute("data-pinned", "true")
    expect(
      screen.getByRole("button", { name: "برنامه‌ریزی و پیگیری" })
    ).toHaveAttribute("aria-expanded", "true")
  })

  it("renders the account popover, closes it on outside click and Escape, and keeps logout", async () => {
    const interaction = userEvent.setup()
    renderSidebar({ path: "/account/security" })

    const account = screen.getByRole("button", {
      name: "حساب کاربری: سارا موسوی",
    })
    expect(account).toHaveAttribute("aria-expanded", "false")
    expect(
      document.querySelector(".portal-account-wrap")
    ).toHaveAttribute("data-has-current", "true")

    await interaction.click(account)
    expect(account).toHaveAttribute("aria-expanded", "true")
    expect(
      screen.getByRole("link", { name: "امنیت حساب" })
    ).toHaveAttribute("aria-current", "page")
    expect(
      screen.getByRole("link", { name: "مصرف و سهمیه" })
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "کارکرد من" })).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "مرخصی‌های من" })
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "پروفایل" })).toBeInTheDocument()

    await interaction.click(document.body)
    await waitFor(() => {
      expect(account).toHaveAttribute("aria-expanded", "false")
    })

    await interaction.click(account)
    await interaction.keyboard("{Escape}")
    await waitFor(() => {
      expect(account).toHaveAttribute("aria-expanded", "false")
    })
    await waitFor(() => expect(account).toHaveFocus())

    await interaction.click(account)
    await interaction.click(
      screen.getByRole("button", { name: "خروج از حساب" })
    )
    expect(logoutMock).toHaveBeenCalledOnce()
  })

  it("opens the mobile drawer from the right, traps focus, closes on Escape and returns focus", async () => {
    const interaction = userEvent.setup()
    renderSidebar({
      path: "/dashboard",
      mobile: true,
      includeTrigger: true,
    })

    const trigger = screen.getByRole("button", { name: "باز کردن منو" })
    expect(trigger).toHaveAttribute("aria-expanded", "false")
    await interaction.click(trigger)
    expect(trigger).toHaveAttribute("aria-expanded", "true")

    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveTextContent("مرکز عملیات نشانه")
    expect(dialog).toHaveTextContent("پرتال سازمانی")
    expect(screen.getByRole("button", { name: "بستن منو" })).toBeInTheDocument()
    await waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true)
    })

    await interaction.keyboard("{Escape}")
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    await waitFor(() => {
      expect(trigger).toHaveFocus()
    })
    expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  it("closes the mobile drawer after navigating and returns focus to the menu button", async () => {
    const interaction = userEvent.setup()
    renderSidebar({
      path: "/dashboard",
      mobile: true,
      includeTrigger: true,
    })

    const trigger = screen.getByRole("button", { name: "باز کردن منو" })
    await interaction.click(trigger)
    await screen.findByRole("dialog")

    await interaction.click(
      screen.getByRole("button", { name: "فروش و مشتریان" })
    )
    await interaction.click(await screen.findByRole("link", { name: "شرکت‌ها" }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    await waitFor(() => {
      expect(trigger).toHaveFocus()
    })
  })

  it("closes the mobile drawer on backdrop click and via the close button", async () => {
    const interaction = userEvent.setup()
    renderSidebar({
      path: "/dashboard",
      mobile: true,
      includeTrigger: true,
    })

    const trigger = screen.getByRole("button", { name: "باز کردن منو" })
    await interaction.click(trigger)
    await screen.findByRole("dialog")

    const backdrop = document.querySelector('[data-slot="sheet-overlay"]')
    expect(backdrop).not.toBeNull()
    await interaction.click(backdrop as Element)
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    await waitFor(() => {
      expect(trigger).toHaveFocus()
    })

    await interaction.click(trigger)
    await screen.findByRole("dialog")
    await interaction.click(screen.getByRole("button", { name: "بستن منو" }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    await waitFor(() => {
      expect(trigger).toHaveFocus()
    })
  })
})
