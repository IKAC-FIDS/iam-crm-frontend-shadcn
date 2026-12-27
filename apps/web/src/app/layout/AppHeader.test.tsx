import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SidebarProvider } from "@workspace/ui/components/sidebar"

import { ThemeProvider } from "@/components/theme-provider"
import { useAuthStore } from "@/store/authStore"
import { user } from "@/test/fixtures"

import { AppHeader } from "./AppHeader"

vi.mock("@/features/notifications/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: 3 }),
}))

beforeEach(() => {
  localStorage.clear()
  document.documentElement.className = ""
  document.documentElement.removeAttribute("style")
  document.documentElement.removeAttribute("data-theme")
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  )
  useAuthStore.setState({
    user: {
      ...user,
      fullName: "سارا موسوی",
      permissions: [...user.permissions, "notification:view"],
    },
    status: "authenticated",
  })
})

function renderHeader(path = "/companies") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider defaultTheme="light">
        <SidebarProvider>
          <AppHeader />
        </SidebarProvider>
      </ThemeProvider>
    </MemoryRouter>
  )
}

describe("AppHeader top bar", () => {
  it("shows compact branded breadcrumbs, mobile menu trigger, notifications and theme toggler", () => {
    renderHeader("/companies")

    expect(screen.getByRole("navigation", { name: "مسیر صفحه" })).toHaveTextContent(
      "فروش و مشتریانشرکت‌ها"
    )
    expect(screen.getByRole("button", { name: "باز کردن منو" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "اعلان‌ها" })).toBeInTheDocument()
    expect(screen.getByText("۳")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "تغییر به تم تیره" })
    ).toBeInTheDocument()
  })

  it("uses the Velora circular View Transition when toggling the theme", async () => {
    const interaction = userEvent.setup()
    const startViewTransition = vi.fn((callback: () => void) => {
      callback()
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
      }
    })
    const animate = vi.fn()
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: startViewTransition,
    })
    Object.defineProperty(document.documentElement, "animate", {
      configurable: true,
      value: animate,
    })

    renderHeader()
    await interaction.click(
      screen.getByRole("button", { name: "تغییر به تم تیره" })
    )

    expect(startViewTransition).toHaveBeenCalledOnce()
    expect(animate).toHaveBeenCalledWith(
      expect.objectContaining({
        clipPath: expect.any(Array),
      }),
      expect.objectContaining({
        duration: 480,
        pseudoElement: "::view-transition-new(root)",
      })
    )
    expect(localStorage.getItem("iam-crm-theme")).toBe("dark")
    await waitFor(() => {
      expect(document.documentElement).toHaveClass("dark")
    })
    expect(
      screen.getByRole("button", { name: "تغییر به تم روشن" })
    ).toBeInTheDocument()
  })
})
