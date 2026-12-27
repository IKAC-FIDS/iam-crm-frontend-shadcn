import fs from "node:fs"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

const read = (relative: string) =>
  fs.readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8")

describe("theme bootstrap and design tokens", () => {
  it("applies the stored theme before first paint inside the document head", () => {
    const html = read("../../index.html")
    const headEnd = html.indexOf("</head>")
    const scriptStart = html.indexOf('localStorage.getItem("iam-crm-theme")')
    const classAdd = html.indexOf("document.documentElement.classList.add(resolved)")
    const root = html.indexOf('<div id="root">')

    expect(scriptStart).toBeGreaterThan(-1)
    expect(scriptStart).toBeLessThan(headEnd)
    expect(classAdd).toBeGreaterThan(-1)
    expect(classAdd).toBeLessThan(headEnd)
    expect(headEnd).toBeLessThan(root)
  })

  it("defines the Neshane semantic and navigation tokens for both themes", () => {
    const css = read("../../../../packages/ui/src/styles/globals.css").toLowerCase()

    for (const token of [
      "--bg: #eef1ef",
      "--surface: #ffffff",
      "--surface-muted: #f6f8f7",
      "--border: #dfe5e2",
      "--text: #0f1a18",
      "--text-muted: #586864",
      "--primary: #0b4f4a",
      "--on-primary: #ffffff",
      "--primary-soft: #e4efeb",
      "--accent: #d7e36b",
      "--warning: #a67834",
      "--danger: #b3402e",
      "--focus-ring: #0b4f4a",
      "--nav-bg: #0b2421",
      "--nav-border: #294640",
      "--nav-text: #e9f0ed",
      "--nav-muted: #a3b8af",
      "--nav-active: #1b3c34",
      "--nav-accent: #b7e368",
      "--bg: #0a1412",
      "--surface: #101d1a",
      "--surface-muted: #162522",
      "--border: #22322e",
      "--text: #e9f0ed",
      "--text-muted: #a6b3ac",
      "--primary: #5fc4b2",
      "--on-primary: #0a1412",
      "--primary-soft: #17352f",
      "--danger: #c25a4a",
      "--focus-ring: #5fc4b2",
      "--nav-bg: #101d1a",
      "--nav-border: #22322e",
      "--nav-active: #203a32",
      "--nav-accent: #c9ee79",
    ]) {
      expect(css).toContain(token)
    }
  })

  it("bootstraps the stored primary palette before first paint", () => {
    const html = read("../../index.html")
    const scriptStart = html.indexOf('localStorage.getItem("iam-crm-palette")')
    const paletteApply = html.indexOf("dataset.palette")

    expect(scriptStart).toBeGreaterThan(-1)
    expect(scriptStart).toBeLessThan(html.indexOf("</head>"))
    expect(paletteApply).toBeGreaterThan(scriptStart)
    expect(html).toContain('storedPalette === "navy" ? "navy" : "green"')
  })

  it("defines light and dark navy palette tokens", () => {
    const css = read("../../../../packages/ui/src/styles/globals.css").toLowerCase()
    const lightStart = css.indexOf('html[data-palette="navy"]:not(.dark)')
    const darkStart = css.indexOf('html.dark[data-palette="navy"]')
    const baseStart = css.indexOf("@layer base", darkStart)
    expect(lightStart).toBeGreaterThan(-1)
    expect(darkStart).toBeGreaterThan(lightStart)
    expect(baseStart).toBeGreaterThan(darkStart)
    const lightNavy = css.slice(lightStart, darkStart)
    const darkNavy = css.slice(darkStart, baseStart)

    expect(css).toContain("--palette-green-swatch:")
    expect(css).toContain("--palette-navy-swatch:")
    for (const token of [
      "--bg:",
      "--surface:",
      "--surface-muted:",
      "--text:",
      "--text-muted:",
      "--primary:",
      "--on-primary:",
      "--primary-soft:",
      "--accent:",
      "--warning:",
      "--danger:",
      "--focus-ring:",
      "--border:",
      "--nav-bg:",
      "--nav-border:",
      "--nav-text:",
      "--nav-muted:",
      "--nav-active:",
      "--nav-accent:",
    ]) {
      expect(lightNavy).toContain(token)
      expect(darkNavy).toContain(token)
    }
    const primaryValue = (block: string) =>
      block.match(/--primary:\s*([^;]+);/)?.[1]?.trim()
    expect(primaryValue(lightNavy)).toBeTruthy()
    expect(primaryValue(darkNavy)).toBeTruthy()
    expect(primaryValue(lightNavy)).not.toBe(primaryValue(darkNavy))
  })

  it("loads Vazirmatn locally with a 400-800 weight range and keeps the OFL license", () => {
    const appCss = read("../../src/styles/globals.css")
    const license = read("../../public/fonts/persian/OFL.txt")
    const fontText = read("../../public/fonts/persian/vazirmatn.woff2")

    expect(appCss).toContain('font-family: "Vazirmatn"')
    expect(appCss).toContain('url("/fonts/persian/vazirmatn.woff2")')
    expect(appCss).toContain("font-weight: 400 800")
    expect(appCss).not.toContain("fonts.googleapis.com")
    expect(license).toContain("SIL Open Font License")
    expect(fontText.length).toBeGreaterThan(10_000)
  })
})
