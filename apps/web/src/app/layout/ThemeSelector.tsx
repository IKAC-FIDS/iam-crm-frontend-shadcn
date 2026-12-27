import { Monitor, Moon, Sun } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import { useTheme, type Theme } from "@/components/theme-provider"
import { uiText } from "@/config/uiText"

export function ThemeSelector() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === "dark"
  const Icon = isDark ? Sun : Moon
  const actionLabel = isDark
    ? uiText.common.theme.switchToLight
    : uiText.common.theme.switchToDark

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-10 gap-2 rounded-xl border-[var(--app-divider)] bg-[var(--app-surface)] px-3 text-xs font-medium text-[var(--app-heading)] hover:bg-[var(--app-surface-soft)]"
            aria-label={actionLabel}
            title={uiText.common.theme.label}
          />
        }
      >
        <Icon className="size-4" strokeWidth={1.65} aria-hidden="true" />
        <span>{actionLabel}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" dir="rtl" className="w-52">
        <DropdownMenuRadioGroup
          aria-label={uiText.common.theme.label}
          value={theme}
          onValueChange={(value) => setTheme(value as Theme)}
        >
          <DropdownMenuRadioItem value="light">
            <Sun strokeWidth={1.65} aria-hidden="true" />
            {uiText.common.theme.light}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon strokeWidth={1.65} aria-hidden="true" />
            {uiText.common.theme.dark}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor strokeWidth={1.65} aria-hidden="true" />
            {uiText.common.theme.system}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
