import { Bell } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { uiText } from "@/config/uiText"
import { useUnreadCount } from "../hooks/useNotifications"

export function NotificationBell({
  enabled,
  className,
}: {
  enabled: boolean
  className?: string
}) {
  const navigate = useNavigate()
  const query = useUnreadCount(enabled)
  if (!enabled) return null
  const count = typeof query.data === "number" ? query.data : 0
  const countLabel =
    count > 99 ? "99+" : count.toLocaleString("fa-IR")

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn("portal-icon-btn", className)}
      aria-label={uiText.common.notifications}
      onClick={() => navigate("/notifications")}
    >
      <Bell strokeWidth={1.65} aria-hidden="true" />
      {count > 0 ? (
        <span className="portal-badge">{countLabel}</span>
      ) : null}
    </Button>
  )
}
