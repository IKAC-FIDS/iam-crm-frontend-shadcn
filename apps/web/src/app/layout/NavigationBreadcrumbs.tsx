import { ChevronLeft } from "lucide-react"
import { Fragment } from "react"
import { Link, useLocation } from "react-router-dom"

import { cn } from "@workspace/ui/lib/utils"

import { getTopbarBreadcrumbs } from "@/app/navigation/routeNavigation"

export function NavigationBreadcrumbs() {
  const location = useLocation()
  const breadcrumbs = getTopbarBreadcrumbs(
    location.pathname,
    location.search
  )

  return (
    <nav aria-label="مسیر صفحه" className="portal-crumbs">
      {breadcrumbs.map((crumb, index) => {
        const isLast = index === breadcrumbs.length - 1
        return (
          <Fragment key={`${crumb.label}-${index}`}>
            {index > 0 ? (
              <ChevronLeft
                className={cn(
                  "portal-crumb-sep",
                  index === 1 && "portal-crumb-sep-first"
                )}
                strokeWidth={1.65}
                aria-hidden="true"
              />
            ) : null}
            {crumb.to && !isLast ? (
              <Link
                to={crumb.to}
                className="portal-crumb-group truncate"
              >
                {crumb.label}
              </Link>
            ) : isLast ? (
              <strong className="truncate" aria-current="page">
                {crumb.label}
              </strong>
            ) : (
              <span
                className={cn(
                  "truncate",
                  index === 0 && "portal-crumb-group"
                )}
              >
                {crumb.label}
              </span>
            )}
          </Fragment>
        )
      })}
    </nav>
  )
}
