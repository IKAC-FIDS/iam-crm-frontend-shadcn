import { NotificationBell } from "@/features/notifications/components/NotificationBell"
import { useAuthStore } from "@/store/authStore"
import { MobileNavigation } from "./MobileNavigation"
import { NavigationBreadcrumbs } from "./NavigationBreadcrumbs"
import { PrimaryColorSelector } from "./PrimaryColorSelector"
import { ThemeToggler } from "./ThemeToggler"

export function AppHeader() {
  const user = useAuthStore((state) => state.user)
  const notificationsEnabled = Boolean(
    user?.permissions?.includes("notification:view")
  )

  return (
    <header className="portal-topbar">
      <div className="portal-topbar-start">
        <MobileNavigation />
        <NavigationBreadcrumbs />
      </div>
      <div className="portal-topbar-actions">
        <NotificationBell
          enabled={notificationsEnabled}
          className="portal-top-mobile"
        />
        <PrimaryColorSelector className="portal-icon-btn portal-top-mobile" />
        <ThemeToggler className="portal-icon-btn portal-top-mobile" />
      </div>
    </header>
  )
}
