export const ACTIVITY_TYPE_OPTIONS = [
  { value: "CALL", label: "تماس تلفنی" },
  { value: "EMAIL", label: "ایمیل" },
  { value: "LINKEDIN_MESSAGE", label: "پیام لینکدین" },
  { value: "LINKEDIN_ENGAGEMENT", label: "تعامل لینکدین" },
  { value: "MEETING", label: "جلسه" },
  { value: "NOTE", label: "یادداشت" },
  { value: "STAGE_CHANGE", label: "تغییر مرحله" },
] as const

export const MANUAL_ACTIVITY_TYPE_OPTIONS = ACTIVITY_TYPE_OPTIONS.filter(
  (item) => item.value !== "STAGE_CHANGE"
)

export type ActivityType = string
export type ManualActivityType = string
export type ActivityTargetType = "COMPANY" | "TASK"
export interface ActivityTypeOption { id: string; code: string; label: string; isActive: boolean; sortOrder: number }
export type ActivityStatus = "RECORDED" | "COMPLETED"

export interface ActivityPerson {
  id: string
  fullName: string
  title?: string | null
  department?: string | null
}

export interface ActivityUser {
  id: string
  fullName: string
  email?: string | null
  role?: string | null
  team?: string | null
  avatarObjectKey?: string | null
}

export interface ActivityCompany {
  id: string
  legalName: string
  brandName?: string | null
  logoObjectKey?: string | null
}

export interface ActivityTaskSummary {
  id: string
  title: string
  status?: string | null
  parentTaskId?: string | null
  parentTask?: { id: string; title: string } | null
}

export interface ActivityOpportunitySummary {
  id: string
  title: string
  owner?: ActivityUser | null
}

export interface Activity {
  id: string
  targetType?: ActivityTargetType
  taskId?: string | null
  task?: ActivityTaskSummary | null
  companyId?: string | null
  opportunityId?: string | null
  personId?: string | null
  userId?: string | null
  type: ActivityType
  notes?: string | null
  outcome?: string | null
  occurredAt?: string | null
  nextActionDate?: string | null
  completedAt?: string | null
  createdAt?: string
  title?: string | null
  description?: string | null
  status?: ActivityStatus
  activityDate?: string | null
  company?: ActivityCompany | null
  opportunity?: ActivityOpportunitySummary | null
  person?: ActivityPerson | null
  user?: ActivityUser | null
  owner?: ActivityUser | null
  createdBy?: ActivityUser | null
}

export interface ActivityPage {
  data: Activity[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNext?: boolean
    hasPrevious?: boolean
  }
}

export interface ActivityListQuery {
  page: number
  limit: 10 | 20 | 50 | 100
  search?: string
  activityType?: ActivityType
  status?: ActivityStatus
  ownerId?: string
  createdById?: string
  personId?: string
  companyId?: string
  dateFrom?: string
  dateTo?: string
  ownershipScope?: "all" | "mine" | "team" | "unassigned"
  team?: string
  mine?: boolean
  unassigned?: boolean
  sortBy?: "activityDate" | "createdAt"
  sortOrder?: "asc" | "desc"
}

export interface CreateActivityPayload {
  targetType?: ActivityTargetType
  companyId?: string
  taskId?: string
  opportunityId?: string
  personId?: string
  type: ManualActivityType
  notes?: string
  outcome?: string
  occurredAt?: string
  nextActionDate?: string
}

export interface UpdateActivityPayload {
  type?: ManualActivityType
  personId?: string | null
  opportunityId?: string | null
  notes?: string | null
  outcome?: string | null
  occurredAt?: string
}

export interface ActivityOption {
  id: string
  label: string
  secondary?: string
}

export interface ActivityOwnerOption extends ActivityOption {
  team?: string
}
