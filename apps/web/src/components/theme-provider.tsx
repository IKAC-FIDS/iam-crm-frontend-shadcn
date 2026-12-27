/* eslint-disable react-refresh/only-export-components */
import * as React from "react"

export type Theme = "dark" | "light" | "system"
export type ThemePalette = "green" | "navy"
type ResolvedTheme = "dark" | "light"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  defaultPalette?: ThemePalette
  storageKey?: string
  paletteStorageKey?: string
  disableTransitionOnChange?: boolean
}

type ThemeProviderState = {
  theme: Theme
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
  palette: ThemePalette
  setPalette: (palette: ThemePalette) => void
}

const COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)"
const THEME_VALUES: Theme[] = ["dark", "light", "system"]
const PALETTE_VALUES: ThemePalette[] = ["green", "navy"]

const ThemeProviderContext = React.createContext<
  ThemeProviderState | undefined
>(undefined)

function isTheme(value: string | null): value is Theme {
  if (value === null) {
    return false
  }

  return THEME_VALUES.includes(value as Theme)
}

function isPalette(value: string | null): value is ThemePalette {
  if (value === null) {
    return false
  }

  return PALETTE_VALUES.includes(value as ThemePalette)
}

function getSystemTheme(): ResolvedTheme {
  if (window.matchMedia(COLOR_SCHEME_QUERY).matches) {
    return "dark"
  }

  return "light"
}

function disableTransitionsTemporarily() {
  const style = document.createElement("style")
  style.appendChild(
    document.createTextNode(
      "*,*::before,*::after{-webkit-transition:none!important;transition:none!important}"
    )
  )
  document.head.appendChild(style)

  return () => {
    window.getComputedStyle(document.body)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        style.remove()
      })
    })
  }
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  defaultPalette = "green",
  storageKey = "iam-crm-theme",
  paletteStorageKey = "iam-crm-palette",
  disableTransitionOnChange = true,
  ...props
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(() => {
    const storedTheme = localStorage.getItem(storageKey)
    if (isTheme(storedTheme)) {
      return storedTheme
    }

    return defaultTheme
  })
  const [palette, setPaletteState] = React.useState<ThemePalette>(() => {
    const storedPalette = localStorage.getItem(paletteStorageKey)
    if (isPalette(storedPalette)) {
      return storedPalette
    }

    return defaultPalette
  })
  const [resolvedSystemTheme, setResolvedSystemTheme] =
    React.useState<ResolvedTheme>(() => getSystemTheme())
  const resolvedTheme: ResolvedTheme =
    theme === "system" ? resolvedSystemTheme : theme

  const setTheme = React.useCallback(
    (nextTheme: Theme) => {
      localStorage.setItem(storageKey, nextTheme)
      setThemeState(nextTheme)
    },
    [storageKey]
  )

  const setPalette = React.useCallback(
    (nextPalette: ThemePalette) => {
      localStorage.setItem(paletteStorageKey, nextPalette)
      setPaletteState(nextPalette)
    },
    [paletteStorageKey]
  )

  const applyResolvedTheme = React.useCallback(
    (resolvedTheme: ResolvedTheme) => {
      const root = document.documentElement
      const restoreTransitions = disableTransitionOnChange
        ? disableTransitionsTemporarily()
        : null

      root.classList.remove("light", "dark")
      root.classList.add(resolvedTheme)
      root.style.colorScheme = resolvedTheme
      root.dataset.theme = resolvedTheme
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) {
        meta.setAttribute(
          "content",
          window
            .getComputedStyle(root)
            .getPropertyValue("--bg")
            .trim()
        )
      }

      if (restoreTransitions) {
        restoreTransitions()
      }
    },
    [disableTransitionOnChange]
  )

  React.useLayoutEffect(() => {
    applyResolvedTheme(resolvedTheme)
  }, [resolvedTheme, applyResolvedTheme])

  React.useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.palette = palette
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute(
        "content",
        window.getComputedStyle(root).getPropertyValue("--bg").trim()
      )
    }
  }, [palette])

  React.useEffect(() => {
    if (theme !== "system") {
      return undefined
    }

    const mediaQuery = window.matchMedia(COLOR_SCHEME_QUERY)
    const handleChange = () => {
      setResolvedSystemTheme(getSystemTheme())
    }

    mediaQuery.addEventListener("change", handleChange)

    return () => {
      mediaQuery.removeEventListener("change", handleChange)
    }
  }, [theme])

  React.useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.storageArea !== localStorage) {
        return
      }

      if (event.key === paletteStorageKey) {
        if (isPalette(event.newValue)) {
          setPaletteState(event.newValue)
          return
        }

        setPaletteState(defaultPalette)
        return
      }

      if (event.key !== storageKey) {
        return
      }

      if (isTheme(event.newValue)) {
        setThemeState(event.newValue)
        return
      }

      setThemeState(defaultTheme)
    }

    window.addEventListener("storage", handleStorageChange)

    return () => {
      window.removeEventListener("storage", handleStorageChange)
    }
  }, [defaultPalette, defaultTheme, paletteStorageKey, storageKey])

  const value = React.useMemo(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      palette,
      setPalette,
    }),
    [theme, resolvedTheme, setTheme, palette, setPalette]
  )

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = React.useContext(ThemeProviderContext)

  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider")
  }

  return context
}
