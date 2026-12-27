import type { LucideIcon } from "lucide-react"
import {
  Bell,
  ChevronLeft,
  LogOut,
  PanelRight,
  UserRound,
  X,
} from "lucide-react"
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
} from "react"
import { Link, useLocation } from "react-router-dom"

import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { useSidebar } from "@workspace/ui/hooks/use-sidebar"
import { cn } from "@workspace/ui/lib/utils"

import {
  getNavigationMenu,
  type NavigationDestination,
  type NavigationLinkItem,
  type NavigationSection,
} from "@/app/navigation/navigationConfig"
import { isMenuRouteActive } from "@/app/navigation/routeNavigation"
import { useAuth } from "@/features/auth/hooks/useAuth"
import { useUnreadCount } from "@/features/notifications/hooks/useNotifications"
import { uiText } from "@/config/uiText"
import { useAuthStore } from "@/store/authStore"

import { ThemeToggler } from "./ThemeToggler"
import { PrimaryColorSelector } from "./PrimaryColorSelector"

const iconStroke = 1.65
const accountTriggerId = "portal-account-trigger"
const accountMenuId = "portal-account-menu"

function brandMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 13V6a2 2 0 0 1 2-2h6m4 0h2a2 2 0 0 1 2 2v3m0 4v5a2 2 0 0 1-2 2h-5m-4 0H6a2 2 0 0 1-2-2v-1m4-4 3 3 5-7" />
    </svg>
  )
}

function SidebarLinkRow({
  item,
  active,
  home = false,
  expanded,
  onNavigate,
}: {
  item: NavigationLinkItem
  active: boolean
  home?: boolean
  expanded: boolean
  onNavigate: () => void
}) {
  const Icon = item.icon
  return (
    <Link
      to={item.route.path}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={expanded ? undefined : item.label}
      className={cn("portal-nav-row", home && "portal-nav-home")}
    >
      <Icon
        className="portal-nav-ico"
        strokeWidth={iconStroke}
        aria-hidden="true"
      />
      <span className="portal-label portal-reveal">{item.label}</span>
    </Link>
  )
}

function SidebarSubLink({
  route,
  active,
  index,
  onNavigate,
}: {
  route: NavigationDestination
  active: boolean
  index: number
  onNavigate: () => void
}) {
  return (
    <Link
      to={route.path}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className="portal-sub-row"
      style={{ "--i": index } as CSSProperties}
    >
      <span className="portal-sub-dot" aria-hidden="true" />
      <span className="portal-label">{route.label}</span>
    </Link>
  )
}

function SidebarSection({
  section,
  active,
  open,
  expanded,
  pathname,
  onToggle,
  onNavigate,
}: {
  section: NavigationSection
  active: boolean
  open: boolean
  expanded: boolean
  pathname: string
  onToggle: () => void
  onNavigate: () => void
}) {
  const Icon: LucideIcon = section.icon
  const submenuId = `portal-section-${section.id}`
  return (
    <section
      className="portal-nav-group"
      data-group={section.label}
      data-has-current={active ? "true" : undefined}
      data-open={open ? "true" : "false"}
    >
      <Button
        type="button"
        variant="ghost"
        aria-expanded={open}
        aria-controls={submenuId}
        aria-label={expanded ? undefined : section.label}
        onClick={onToggle}
        className="portal-nav-row portal-group-toggle"
      >
        <Icon
          className="portal-nav-ico"
          strokeWidth={iconStroke}
          aria-hidden="true"
        />
        <span className="portal-label portal-reveal">{section.label}</span>
        <ChevronLeft
          className="portal-chevron"
          strokeWidth={iconStroke}
          aria-hidden="true"
        />
      </Button>
      <div
        id={submenuId}
        className="portal-submenu"
        inert={open ? undefined : true}
      >
        <div className="portal-submenu-inner">
          {section.routes.map((route, index) => (
            <SidebarSubLink
              key={route.id}
              route={route}
              index={index}
              active={isMenuRouteActive(route.path, pathname)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export function AppSidebar() {
  const user = useAuthStore((state) => state.user)
  const location = useLocation()
  const { pathname } = location
  const { state, isMobile, openMobile, setOpen, setOpenMobile } = useSidebar()
  const menu = useMemo(() => getNavigationMenu(user), [user])
  const { logout, isLoggingOut } = useAuth()

  const pinned = state === "expanded"
  const setPinned = (next: boolean) => setOpen(next)
  const [hovered, setHovered] = useState(false)
  const [suppressHover, setSuppressHover] = useState(false)
  const [keyboardFocus, setKeyboardFocus] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const accountWrapRef = useRef<HTMLDivElement>(null)

  const expanded = isMobile || pinned || hovered || keyboardFocus
  const accountMenuVisible = accountOpen && expanded

  const activeSectionId =
    menu.sections.find((section) =>
      section.routes.some((route) =>
        isMenuRouteActive(route.path, pathname)
      )
    )?.id ?? null
  const accountActive =
    menu.account.some((route) =>
      isMenuRouteActive(route.path, pathname)
    ) || pathname === "/account/profile"

  const [openState, setOpenState] = useState<{
    activeSectionId: string | null
    open: Set<string>
  }>(() => ({
    activeSectionId,
    open: new Set(activeSectionId ? [activeSectionId] : []),
  }))

  if (openState.activeSectionId !== activeSectionId) {
    setOpenState((current) => ({
      activeSectionId,
      open: activeSectionId
        ? new Set(current.open).add(activeSectionId)
        : current.open,
    }))
  }

  const openSections = openState.open

  const notificationsEnabled = Boolean(menu.notifications)
  const unreadQuery = useUnreadCount(notificationsEnabled)
  const unreadCount =
    typeof unreadQuery.data === "number" ? unreadQuery.data : 0
  const unreadLabel =
    unreadCount > 0
      ? unreadCount.toLocaleString("fa-IR")
      : null
  const notificationsActive =
    isMenuRouteActive("/notifications", pathname) ||
    (pathname === "/attention" &&
      new URLSearchParams(location.search).get("tab") === "notifications")
  const notificationAriaLabel =
    unreadCount > 0
      ? `${menu.labels.notifications}، ${unreadCount.toLocaleString("fa-IR")} مورد خوانده‌نشده`
      : menu.labels.notifications

  useEffect(() => {
    if (!accountOpen) return undefined

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !accountWrapRef.current?.contains(event.target)
      ) {
        setAccountOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      setAccountOpen(false)
      document.getElementById(accountTriggerId)?.focus()
    }

    document.addEventListener("pointerdown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown, true)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown, true)
    }
  }, [accountOpen])

  const closeAccountMenu = () => setAccountOpen(false)

  const handleNavigate = () => {
    closeAccountMenu()
    if (isMobile) setOpenMobile(false)
  }

  const handleMobileOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) closeAccountMenu()
    setOpenMobile(nextOpen)
  }

  const toggleSection = (id: string) => {
    if (!pinned && !isMobile) setPinned(true)
    setOpenState((current) => {
      const next = new Set(current.open)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { ...current, open: next }
    })
  }

  const toggleAccount = () => {
    if (!pinned && !isMobile) setPinned(true)
    setAccountOpen((current) => !current)
  }

  const togglePin = () => {
    closeAccountMenu()
    if (pinned) {
      setHovered(false)
      setSuppressHover(true)
      setKeyboardFocus(false)
      setPinned(false)
    } else {
      setSuppressHover(false)
      setPinned(true)
    }
  }

  const handlePointerEnter = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse" || isMobile || suppressHover) return
    setHovered(true)
  }

  const handlePointerLeave = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return
    setSuppressHover(false)
    setHovered(false)
    if (!pinned && !keyboardFocus) closeAccountMenu()
  }

  const handleFocusCapture = (event: ReactFocusEvent<HTMLElement>) => {
    if (isMobile) return
    const target = event.target as HTMLElement
    let focusVisible: boolean
    try {
      focusVisible = target.matches(":focus-visible")
    } catch {
      focusVisible = true
    }
    if (focusVisible) setKeyboardFocus(true)
  }

  const handleBlurCapture = (event: ReactFocusEvent<HTMLElement>) => {
    const currentTarget = event.currentTarget
    window.setTimeout(() => {
      if (!currentTarget.contains(document.activeElement)) {
        setKeyboardFocus(false)
        if (!pinned) closeAccountMenu()
      }
    }, 0)
  }

  const initial =
    user?.fullName?.trim().charAt(0) || uiText.common.fallbackUserInitial
  const pinLabel = pinned ? uiText.common.pinMenu : uiText.common.unpinMenu
  const accountLabel = user?.fullName
    ? `${menu.labels.account}: ${user.fullName}`
    : menu.labels.account

  const sidebarContent = (
    <nav
      aria-label="ناوبری پرتال"
      data-slot={isMobile ? "sidebar" : "sidebar-nav"}
      data-sidebar="sidebar"
      data-mobile={isMobile ? "true" : "false"}
      data-expanded={expanded ? "true" : "false"}
      data-pinned={pinned ? "true" : "false"}
      className="portal-sidebar"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
    >
      <div className="portal-brand">
        <span className="portal-brand-mark" aria-hidden="true">
          {brandMark()}
        </span>
        <span className="portal-brand-copy portal-reveal">
          <strong>{menu.labels.portalTitle}</strong>
          <small>{menu.labels.portalSubtitle}</small>
        </span>
        {isMobile ? (
          <span className="portal-brand-actions">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="portal-icon-btn"
              aria-label={uiText.common.closeMenu}
              onClick={() => {
                closeAccountMenu()
                setOpenMobile(false)
              }}
            >
              <X strokeWidth={iconStroke} aria-hidden="true" />
            </Button>
          </span>
        ) : null}
      </div>

      <div className="portal-nav-primary">
        {menu.home ? (
          <SidebarLinkRow
            item={menu.home}
            home
            active={isMenuRouteActive(menu.home.route.path, pathname)}
            expanded={expanded}
            onNavigate={handleNavigate}
          />
        ) : null}
        <span className="portal-section-label portal-reveal">
          {menu.labels.workspace}
        </span>
        {menu.workspace.map((item) => (
          <SidebarLinkRow
            key={item.id}
            item={item}
            active={isMenuRouteActive(item.route.path, pathname)}
            expanded={expanded}
            onNavigate={handleNavigate}
          />
        ))}
      </div>

      <div className="portal-nav-scroll" data-testid="portal-sidebar-scroll">
        <span className="portal-section-label portal-reveal">
          {menu.labels.portalSections}
        </span>
        {menu.sections.map((section) => (
          <SidebarSection
            key={section.id}
            section={section}
            active={section.routes.some((route) =>
              isMenuRouteActive(route.path, pathname)
            )}
            open={openSections.has(section.id)}
            expanded={expanded}
            pathname={pathname}
            onToggle={() => toggleSection(section.id)}
            onNavigate={handleNavigate}
          />
        ))}
      </div>

      <div className="portal-nav-footer">
        <div className="portal-utility-row">
          {menu.notifications ? (
            <Link
              to={menu.notifications.path}
              onClick={handleNavigate}
              aria-current={notificationsActive ? "page" : undefined}
              aria-label={notificationAriaLabel}
              className="portal-notify-btn"
            >
              <span className="portal-utility-icon" aria-hidden="true">
                <Bell strokeWidth={iconStroke} />
              </span>
              <span className="portal-label portal-reveal">
                {menu.labels.notifications}
              </span>
              {unreadLabel ? (
                <span className="portal-badge">{unreadLabel}</span>
              ) : null}
            </Link>
          ) : null}
          <PrimaryColorSelector className="portal-utility-btn" />
          <ThemeToggler className="portal-utility-btn" />
        </div>

        <div
          ref={accountWrapRef}
          className="portal-account-wrap"
          data-has-current={accountActive ? "true" : undefined}
          data-open={accountMenuVisible ? "true" : "false"}
        >
          <Button
            type="button"
            variant="ghost"
            id={accountTriggerId}
            aria-label={accountLabel}
            aria-expanded={accountMenuVisible}
            aria-controls={accountMenuId}
            onClick={toggleAccount}
            className="portal-account-btn"
          >
            <span className="portal-avatar" aria-hidden="true">
              {initial}
            </span>
            <span className="portal-account-copy portal-reveal">
              <strong>{user?.fullName}</strong>
              <small>{user?.roleName || user?.role}</small>
            </span>
            <ChevronLeft
              className="portal-chevron portal-reveal"
              strokeWidth={iconStroke}
              aria-hidden="true"
            />
          </Button>

          {accountMenuVisible ? (
            <div
              id={accountMenuId}
              className="portal-account-menu"
              aria-label={menu.labels.account}
            >
              {menu.account.map((route) => {
                const Icon = route.icon
                const active = isMenuRouteActive(route.path, pathname)
                return (
                  <Link
                    key={route.id}
                    to={route.path}
                    onClick={handleNavigate}
                    aria-current={active ? "page" : undefined}
                    className="portal-account-item"
                  >
                    <Icon
                      className="portal-account-item-icon"
                      strokeWidth={iconStroke}
                      aria-hidden="true"
                    />
                    <span>{route.label}</span>
                  </Link>
                )
              })}
              <div
                className="portal-account-divider"
                role="separator"
              />
              <Link
                to="/account/profile"
                onClick={handleNavigate}
                aria-current={pathname === "/account/profile" ? "page" : undefined}
                className="portal-account-item"
              >
                <UserRound
                  className="portal-account-item-icon"
                  strokeWidth={iconStroke}
                  aria-hidden="true"
                />
                <span>{uiText.common.profile}</span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                disabled={isLoggingOut}
                data-tone="danger"
                className="portal-account-item"
                onClick={() => {
                  closeAccountMenu()
                  void logout()
                }}
              >
                <LogOut
                  className="portal-account-item-icon"
                  strokeWidth={iconStroke}
                  aria-hidden="true"
                />
                <span>
                  {isLoggingOut
                    ? uiText.common.loggingOut
                    : uiText.common.logoutFromAccount}
                </span>
              </Button>
            </div>
          ) : null}
        </div>

        <Button
          type="button"
          variant="ghost"
          aria-pressed={pinned}
          title={pinLabel}
          onClick={togglePin}
          className="portal-pin-toggle"
        >
          <PanelRight
            className="portal-pin-icon"
            strokeWidth={iconStroke}
            aria-hidden="true"
          />
          <span className="portal-label portal-reveal">{pinLabel}</span>
        </Button>
      </div>
    </nav>
  )

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={handleMobileOpenChange}>
        <SheetContent
          side="right"
          dir="rtl"
          showCloseButton={false}
          overlayClassName="portal-sheet-overlay"
          className="portal-sheet-content w-[min(304px,88vw)] gap-0 border-0 bg-[var(--nav-bg)] p-0 text-[var(--nav-text)] shadow-[var(--portal-shadow-lg)] data-[side=right]:w-[min(304px,88vw)] data-[side=right]:border-0 data-[side=right]:sm:max-w-none"
          style={
            {
              "--portal-nav-w": "min(304px, 88vw)",
            } as CSSProperties
          }
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{menu.labels.portalTitle}</SheetTitle>
            <SheetDescription>{menu.labels.portalSubtitle}</SheetDescription>
          </SheetHeader>
          {sidebarContent}
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <div
      className="portal-sidebar-shell"
      data-slot="sidebar-shell"
      data-pinned={pinned ? "true" : "false"}
    >
      {sidebarContent}
    </div>
  )
}
