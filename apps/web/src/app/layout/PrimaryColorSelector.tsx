import { Palette } from "lucide-react"
import { useState } from "react"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"

import {
  useTheme,
  type ThemePalette,
} from "@/components/theme-provider"
import { uiText } from "@/config/uiText"

const paletteText = uiText.common.palette

const palettes: Array<{
  value: ThemePalette
  label: string
  description: string
  swatch: string
}> = [
  {
    value: "green",
    label: paletteText.green,
    description: paletteText.greenDescription,
    swatch: "var(--palette-green-swatch)",
  },
  {
    value: "navy",
    label: paletteText.navy,
    description: paletteText.navyDescription,
    swatch: "var(--palette-navy-swatch)",
  },
]

export function PrimaryColorSelector({ className }: { className?: string }) {
  const { palette, setPalette } = useTheme()
  const [open, setOpen] = useState(false)
  const current = palettes.find((item) => item.value === palette) ?? palettes[0]
  const label = `${paletteText.trigger} (${current.label})`

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            className={cn("portal-palette-trigger relative", className)}
            aria-label={label}
            title={label}
          />
        }
      >
        <span
          className="relative grid size-6 place-items-center"
          aria-hidden="true"
        >
          <Palette
            className="absolute size-4 opacity-45"
            strokeWidth={1.65}
          />
          <span
            className="relative size-2.5 rounded-full border border-current/30 shadow-sm"
            style={{ backgroundColor: current.swatch }}
          />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" dir="rtl" className="w-56">
        <DropdownMenuRadioGroup
          aria-label={paletteText.label}
          value={palette}
          onValueChange={(value) => {
            setPalette(value as ThemePalette)
            setOpen(false)
          }}
        >
          {palettes.map((item) => (
            <DropdownMenuRadioItem
              key={item.value}
              value={item.value}
              aria-label={item.label}
            >
              <span
                className="size-4 shrink-0 rounded-full border border-current/25 shadow-sm"
                style={{ backgroundColor: item.swatch }}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-xs font-semibold">
                  {item.label}
                </span>
                <span className="mt-0.5 block text-[10px] text-[var(--app-text-secondary)]">
                  {item.description}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
