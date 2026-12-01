import { uiText } from "@/config/uiText"
import { format24Hour, localDayKey, localDayLabel, startOfLocalDay } from "@/lib/date/jalali"

import type {
  Meeting,
  MeetingMode,
  MeetingStatus,
  MeetingTypeOption,
} from "../types/meeting.types"

export function meetingCompanyName(meeting: Meeting) {
  return (
    meeting.company?.brandName ||
    meeting.company?.legalName ||
    uiText.common.notAvailable
  )
}

export function meetingStatusLabel(status: MeetingStatus) {
  return uiText.meetings.statuses[status]
}

export function meetingModeLabel(mode: MeetingMode) {
  return uiText.meetings.modes[mode]
}

export function meetingTypeLabel(type: MeetingTypeOption) {
  return type.label
}

export function meetingTimeRange(meeting: Pick<Meeting, "startAt" | "endAt">) {
  return `${format24Hour(meeting.startAt)}–${format24Hour(meeting.endAt)}`
}

export function meetingStatusTone(status: MeetingStatus) {
  if (status === "COMPLETED") return "success" as const
  if (status === "CANCELLED") return "error" as const
  return "info" as const
}

export function meetingDayKey(value: string) {
  return localDayKey(value)
}

export function meetingDayLabel(value: string) {
  return localDayLabel(value, uiText.common.relativeDays)
}

export function localDayRange(date = new Date()) {
  const from = startOfLocalDay(date)
  const to = new Date(from)
  to.setHours(23, 59, 59, 999)
  return { dateFrom: from.toISOString(), dateTo: to.toISOString() }
}
