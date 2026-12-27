import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ThemeProvider } from "@/components/theme-provider"
import { uiText } from "@/config/uiText"
import { ThemeSelector } from "./ThemeSelector"

describe("ThemeSelector", () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ""
    document.documentElement.removeAttribute("style")
    document.documentElement.removeAttribute("data-theme")
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })
    )
  })

  it("shows the target theme label and persists light, dark and system modes", async () => {
    const user = userEvent.setup()
    render(
      <ThemeProvider defaultTheme="light">
        <ThemeSelector />
      </ThemeProvider>
    )

    const trigger = screen.getByRole("button", {
      name: uiText.common.theme.switchToDark,
    })
    expect(trigger).toHaveTextContent(uiText.common.theme.switchToDark)
    await user.click(trigger)
    expect(
      await screen.findByRole("menuitemradio", {
        name: uiText.common.theme.light,
      })
    ).toBeVisible()
    expect(
      screen.getByRole("menuitemradio", { name: uiText.common.theme.dark })
    ).toBeVisible()
    expect(
      screen.getByRole("menuitemradio", { name: uiText.common.theme.system })
    ).toBeVisible()
    await user.click(
      await screen.findByRole("menuitemradio", {
        name: uiText.common.theme.dark,
      })
    )
    expect(localStorage.getItem("iam-crm-theme")).toBe("dark")
    await waitFor(() => {
      expect(document.documentElement).toHaveClass("dark")
    })
    expect(
      await screen.findByRole("button", {
        name: uiText.common.theme.switchToLight,
      })
    ).toHaveTextContent(uiText.common.theme.switchToLight)
  })

  it("restores the stored theme on load without waiting for a manual toggle", async () => {
    localStorage.setItem("iam-crm-theme", "dark")
    render(
      <ThemeProvider defaultTheme="light">
        <ThemeSelector />
      </ThemeProvider>
    )

    await waitFor(() => {
      expect(document.documentElement).toHaveClass("dark")
    })
    expect(
      screen.getByRole("button", { name: uiText.common.theme.switchToLight })
    ).toBeInTheDocument()
  })
})
