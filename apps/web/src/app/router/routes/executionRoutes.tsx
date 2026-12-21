import { lazyRoute } from "../lazyRoute"
import { routeGroup } from "./routeGroup"

export const executionRoutes = [
  routeGroup(
    "execution",
    lazyRoute(
      () => import("@/features/execution/pages/ExecutionWorkspacePage"),
      "ExecutionWorkspacePage"
    ),
    [
      {
        path: "/execution/cases/:caseId",
        element: lazyRoute(
          () => import("@/features/execution/pages/ExecutionCaseDetailPage"),
          "ExecutionCaseDetailPage"
        ),
      },
    ]
  ),
]
