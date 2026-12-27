import { Navigate } from "react-router-dom"
import { lazyRoute } from "../lazyRoute"
import { routeGroup } from "./routeGroup"
export const coreRoutes = [
  routeGroup(
    "collaboration",
    lazyRoute(
      () => import("@/features/collaboration/pages/CollaborationPage"),
      "CollaborationPage"
    )
  ),
  routeGroup(
    "dashboard",
    lazyRoute(
      () => import("@/features/dashboard/pages/DashboardPage"),
      "DashboardPage"
    ),
    [
      {
        path: "/operations",
        element: <Navigate to="/dashboard" replace />,
      },
    ]
  ),
]
