import { lazyRoute } from "../lazyRoute"
import { routeGroup } from "./routeGroup"
export const adminRoutes = [
  routeGroup(
    "admin-customer-request-types",
    lazyRoute(
      () => import("@/features/customerRequests/InternalCustomerRequestPages"),
      "CustomerRequestTypesAdminPage"
    ),
    [
      {
        path: "/admin/customer-request-types/:id",
        element: lazyRoute(
          () =>
            import("@/features/customerRequests/InternalCustomerRequestPages"),
          "CustomerRequestTypeEditorPage"
        ),
      },
    ]
  ),
  routeGroup(
    "customer-requests",
    lazyRoute(
      () => import("@/features/customerRequests/InternalCustomerRequestPages"),
      "CustomerRequestsInboxPage"
    ),
    [
      {
        path: "/customer-requests/:id",
        element: lazyRoute(
          () =>
            import("@/features/customerRequests/InternalCustomerRequestPages"),
          "CustomerRequestInternalDetailPage"
        ),
      },
    ]
  ),
  routeGroup(
    "admin-work-schedules",
    lazyRoute(
      () => import("@/features/timesheets/WorkSchedulesPage"),
      "WorkSchedulesPage"
    )
  ),
  routeGroup(
    "admin-timesheets",
    lazyRoute(
      () => import("@/features/timesheets/TimesheetPages"),
      "ManagerTimesheetsPage"
    )
  ),
  routeGroup(
    "admin-timesheet-reports",
    lazyRoute(
      () => import("@/features/timesheets/TimesheetPages"),
      "TimesheetReportsPage"
    )
  ),
  routeGroup(
    "admin-users",
    lazyRoute(
      () => import("@/features/admin/users/pages/AdminUsersPage"),
      "AdminUsersPage"
    ),
    [
      {
        path: "/admin/users/:userId",
        element: lazyRoute(
          () => import("@/features/admin/users/pages/AdminUserDetailsPage"),
          "AdminUserDetailsPage"
        ),
      },
    ]
  ),
  routeGroup(
    "admin-teams",
    lazyRoute(
      () => import("@/features/admin/teams/pages/AdminTeamsPage"),
      "AdminTeamsPage"
    ),
    [
      {
        path: "/admin/teams/:teamId",
        element: lazyRoute(
          () => import("@/features/admin/teams/pages/AdminTeamDetailsPage"),
          "AdminTeamDetailsPage"
        ),
      },
    ]
  ),
  routeGroup(
    "admin-exchange-rates",
    lazyRoute(
      () =>
        import("@/features/admin/exchange-rates/pages/AdminExchangeRatesPage"),
      "AdminExchangeRatesPage"
    )
  ),
  routeGroup(
    "admin-permissions",
    lazyRoute(
      () => import("@/features/admin/permissions/pages/AdminPermissionsPage"),
      "AdminPermissionsPage"
    )
  ),
  routeGroup(
    "admin-pipeline",
    lazyRoute(
      () => import("@/features/admin/pipeline/pages/AdminPipelinePage"),
      "AdminPipelinePage"
    )
  ),
  routeGroup(
    "admin-execution-pipelines",
    lazyRoute(
      () => import("@/features/execution/pages/ExecutionPipelinesPage"),
      "ExecutionPipelinesPage"
    )
  ),
  routeGroup(
    "admin-email-settings",
    lazyRoute(
      () => import("@/features/admin/email/pages/AdminEmailSettingsPage"),
      "AdminEmailSettingsPage"
    )
  ),
  routeGroup(
    "admin-notifications",
    lazyRoute(
      () => import("@/features/notification-core/pages/AdminNotificationsPage"),
      "AdminNotificationsPage"
    ),
    [
      {
        path: "/admin/notification-rules",
        element: lazyRoute(
          () =>
            import("@/features/notification-core/pages/AdminNotificationsPage"),
          "AdminNotificationsPage"
        ),
      },
    ]
  ),
  routeGroup(
    "admin-audit-logs",
    lazyRoute(
      () => import("@/features/admin/audit-logs/pages/AdminAuditLogsPage"),
      "AdminAuditLogsPage"
    )
  ),
  routeGroup(
    "admin-libraries",
    lazyRoute(
      () => import("@/features/admin/libraries/pages/AdminLibrariesPage"),
      "AdminLibrariesPage"
    ),
    [
      {
        path: "/admin/libraries/:sectionId",
        element: lazyRoute(
          () => import("@/features/admin/libraries/pages/AdminLibrariesPage"),
          "AdminLibrariesPage"
        ),
      },
      {
        path: "/admin/libraries/leads",
        element: lazyRoute(
          () => import("@/features/admin/leadBank/LeadBankPage"),
          "LeadBankPage"
        ),
      },
    ]
  ),
]
