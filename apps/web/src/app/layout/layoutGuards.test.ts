import fs from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

const read = (relative: string) =>
  fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8")

describe("portal menu layout guards", () => {
  it("keeps desktop and mobile layouts free of horizontal overflow and uses logical RTL properties", () => {
    const shell = read("./AppShell.tsx")
    const appSidebar = read("./AppSidebar.tsx")
    const mobileNavigation = read("./MobileNavigation.tsx")
    const header = read("./AppHeader.tsx")
    const appCss = read("../../styles/globals.css")
    const useMobile = read("../../../../../packages/ui/src/hooks/use-mobile.ts")

    expect(shell).toContain("min-w-0")
    expect(shell).toContain("overflow-x-clip")
    expect(shell).toContain("min-h-dvh")
    expect(shell).toContain('"--sidebar-width": "280px"')
    expect(shell).toContain('"--sidebar-width-icon": "72px"')

    expect(appSidebar).toContain("portal-sidebar-shell")
    expect(appSidebar).toContain("portal-nav-scroll")
    expect(appSidebar).not.toMatch(/(?<![a-z-])(left|right|ml|mr|pl|pr)-/)

    expect(appCss).toContain("--portal-rail: 72px")
    expect(appCss).toContain("--portal-nav-w: 280px")
    expect(appCss).toContain(".portal-nav-scroll")
    expect(appCss).toContain("overflow-y: auto")
    expect(appCss).toContain("@media (max-width: 719px)")

    expect(header).toContain("portal-topbar")
    expect(header).toContain("MobileNavigation")
    expect(mobileNavigation).toContain("portal-mobile-menu")
    expect(useMobile).toContain("(max-width: 719px)")
  })
})
