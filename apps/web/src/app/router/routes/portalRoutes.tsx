import { Outlet, type RouteObject } from "react-router-dom"
import { PortalUsersPage } from "@/features/customerAccess/PortalUsersPage"
import { PortalShell } from "@/app/layout/PortalShell"
import { PortalAccountPage } from "@/features/portalAuth/PortalAccountPage"
import { PortalCompanySelectionPage } from "@/features/portalAuth/PortalCompanySelectionPage"
import { PortalHomePage } from "@/features/portalAuth/PortalHomePage"
import { PortalInvitationPage } from "@/features/portalAuth/PortalInvitationPage"
import { PortalLoginPage } from "@/features/portalAuth/PortalLoginPage"
import { PortalResetPasswordPage } from "@/features/portalAuth/PortalResetPasswordPage"
import { PortalProtectedRoute } from "@/features/portalAuth/PortalProtectedRoute"
import { PortalSessionBoundary } from "@/features/portalAuth/PortalSessionBoundary"
import {
  PortalNewRequestPage,
  PortalRequestDetailPage,
  PortalRequestsListPage,
  PortalRequestsHome,
} from "@/features/customerRequests/PortalRequestPages"

export const portalRoutes: RouteObject[] = [
  {
    element: (
      <PortalSessionBoundary>
        <Outlet />
      </PortalSessionBoundary>
    ),
    children: [
      { path: "/portal/login", element: <PortalLoginPage /> },
      { path: "/portal/reset-password/:token", element: <PortalResetPasswordPage /> },
      { path: "/portal/invitation/:token", element: <PortalInvitationPage /> },
      {
        path: "/portal/select-company",
        element: <PortalCompanySelectionPage />,
      },
      {
        element: <PortalProtectedRoute />,
        children: [
          {
            element: <PortalShell />,
            children: [
              { path: "/portal/home", element: <PortalHomePage /> },
              { path: "/portal/services", element: <PortalRequestsHome /> },
              { path: "/portal/users", element: <PortalUsersPage /> },
              { path: "/portal/account", element: <PortalAccountPage /> },
              { path: "/portal/requests", element: <PortalRequestsListPage /> },
              {
                path: "/portal/requests/new",
                element: <PortalNewRequestPage />,
              },
              {
                path: "/portal/requests/:id",
                element: <PortalRequestDetailPage />,
              },
            ],
          },
        ],
      },
    ],
  },
]
