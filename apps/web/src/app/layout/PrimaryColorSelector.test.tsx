import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ThemeProvider } from "@/components/theme-provider"
import { PrimaryColorSelector } from "./PrimaryColorSelector"

describe("PrimaryColorSelector", () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ""
    document.documentElement.removeAttribute("style")
    document.documentElement.removeAttribute("data-theme")
    document.documentElement.removeAttribute("data-palette")
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: false,
        media: "(prefers-color-scheme: dark)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })
    )
  })

  it("offers green and navy palettes and persists the selection", async () => {
    const user = userEvent.setup()
    render(
      <ThemeProvider defaultTheme="light" defaultPalette="green">
        <PrimaryColorSelector />
      </ThemeProvider>
    )

    expect(document.documentElement.dataset.palette).toBe("green")
    const trigger = screen.getByRole("button", {
      name: /انتخاب رنگ مادر \(سبز\)/,
    })
    await user.click(trigger)

    expect(
      await screen.findByRole("menuitemradio", { name: "سبز" })
    ).toBeVisible()
    const navy = screen.getByRole("menuitemradio", { name: "سرمه‌ای" })
    expect(navy).toBeVisible()
    await user.click(navy)

    expect(localStorage.getItem("iam-crm-palette")).toBe("navy")
    await waitFor(() => {
      expect(document.documentElement.dataset.palette).toBe("navy")
    })
    expect(
      await screen.findByRole("button", {
        name: /انتخاب رنگ مادر \(سرمه‌ای\)/,
      })
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(
        screen.queryByRole("menuitemradio", { name: "سرمه‌ای" })
      ).toBeNull()
    })

    await user.click(
      screen.getByRole("button", { name: /انتخاب رنگ مادر \(سرمه‌ای\)/ })
    )
    await user.click(await screen.findByRole("menuitemradio", { name: "سبز" }))
    expect(localStorage.getItem("iam-crm-palette")).toBe("green")
    await waitFor(() => {
      expect(document.documentElement.dataset.palette).toBe("green")
    })
  })

  it("restores the stored palette on load", async () => {
    localStorage.setItem("iam-crm-palette", "navy")
    render(
      <ThemeProvider defaultTheme="dark" defaultPalette="green">
        <PrimaryColorSelector />
      </ThemeProvider>
    )

    await waitFor(() => {
      expect(document.documentElement.dataset.palette).toBe("navy")
      expect(document.documentElement).toHaveClass("dark")
    })
    expect(
      screen.getByRole("button", { name: /انتخاب رنگ مادر \(سرمه‌ای\)/ })
    ).toBeInTheDocument()
  })
})
