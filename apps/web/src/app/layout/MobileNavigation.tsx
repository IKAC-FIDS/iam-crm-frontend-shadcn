import { Menu } from "lucide-react"
import { useEffect, useRef } from "react"

import { Button } from "@workspace/ui/components/button"
import { useSidebar } from "@workspace/ui/hooks/use-sidebar"
import { uiText } from "@/config/uiText"

export function MobileNavigation() {
  const { toggleSidebar, openMobile, isMobile } = useSidebar()
  const wasOpen = useRef(openMobile)

  useEffect(() => {
    if (isMobile && wasOpen.current && !openMobile) {
      document
        .querySelector<HTMLElement>('[data-slot="mobile-navigation-trigger"]')
        ?.focus()
    }
    wasOpen.current = openMobile
  }, [isMobile, openMobile])

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      data-slot="mobile-navigation-trigger"
      className="portal-icon-btn portal-mobile-menu"
      aria-label={uiText.common.mobileMenuTrigger}
      aria-expanded={openMobile}
      onClick={toggleSidebar}
    >
      <Menu strokeWidth={1.65} aria-hidden="true" />
    </Button>
  )
}
