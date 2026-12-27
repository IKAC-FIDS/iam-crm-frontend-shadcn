import { flushSync } from "react-dom"

import { ThemeToggler as VeloraThemeToggler } from "@workspace/ui/components/velora/theme-toggler"

import { useTheme } from "@/components/theme-provider"
import { uiText } from "@/config/uiText"

export function ThemeToggler({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"

  return (
    <VeloraThemeToggler
      isDark={isDark}
      onToggle={() => {
        flushSync(() => {
          setTheme(isDark ? "light" : "dark")
        })
      }}
      labels={{
        toDark: uiText.common.theme.togglerToDark,
        toLight: uiText.common.theme.togglerToLight,
      }}
      className={className}
    />
  )
}
