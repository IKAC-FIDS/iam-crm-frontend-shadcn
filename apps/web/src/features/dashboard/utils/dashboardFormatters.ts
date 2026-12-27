import { uiText } from "@/config/uiText"
import { format24Hour, formatJalaliDate, localDayKey } from "@/lib/date/jalali"

import type { NumericValue } from "../types/dashboard.types"

const EMPTY = uiText.dashboard.redesign.emptyValue

const faInteger = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 0,
})
const faNumber = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 1,
})
const faCompact = new Intl.NumberFormat("fa-IR", {
  notation: "compact",
  maximumFractionDigits: 1,
})
const faDecimal = "٫"
const faDigits = "۰۱۲۳۴۵۶۷۸۹"

function toPersianDigits(text: string) {
  return text.replace(/[0-9]/g, (digit) => faDigits[Number(digit)])
}

type DecimalParts = {
  negative: boolean
  intPart: string
  fracPart: string
}

function parseDecimal(value: NumericValue | unknown): DecimalParts | null {
  if (value == null) return null
  let text: string
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null
    text = String(value)
    if (/e/i.test(text)) {
      text = value.toFixed(12).replace(/\.?0+$/, "")
    }
  } else if (typeof value === "string") {
    text = value.trim()
  } else {
    return null
  }
  if (!text) return null
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(text)
  if (!match) return null
  return {
    negative:
      match[1] === "-" && /[1-9]/.test(`${match[2]}${match[3] ?? ""}`),
    intPart: match[2].replace(/^0+(?=\d)/, ""),
    fracPart: match[3] ?? "",
  }
}

function unscaledDigits(parts: DecimalParts) {
  const frac = parts.fracPart || ""
  return {
    digits: BigInt(`${parts.intPart}${frac}` || "0"),
    scale: 10n ** BigInt(frac.length),
  }
}

function formatBigInt(value: bigint) {
  return faInteger.format(value)
}

function formatScaledRounded(value: NumericValue, divisor: bigint) {
  const parts = parseDecimal(value)
  if (!parts) return null
  const { digits, scale } = unscaledDigits(parts)
  const denominator = scale * divisor
  const rounded = (digits + denominator / 2n) / denominator
  return parts.negative && rounded !== 0n ? -rounded : rounded
}

export function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value !== "string") return null
  const text = value.trim()
  if (!text) return null
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : null
}

export function parseNonNegativeCount(value: unknown): number {
  const parsed = parseFiniteNumber(value)
  if (parsed === null) return 0
  return Math.max(0, Math.trunc(parsed))
}

export function toFiniteNumber(value: NumericValue) {
  return parseFiniteNumber(value) ?? 0
}

export function formatCount(value: NumericValue): string {
  const parsed = parseFiniteNumber(value)
  if (parsed === null) return EMPTY
  return faInteger.format(parsed)
}

export function formatPercent(value: NumericValue, decimals = 1): string {
  const parsed = parseFiniteNumber(value)
  if (parsed === null) return EMPTY
  const formatted = new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: decimals,
  }).format(parsed)
  return `${formatted}٪`
}

export function formatCompactNumber(value: NumericValue): string {
  const parsed = parseFiniteNumber(value)
  if (parsed === null) return EMPTY
  return faCompact.format(parsed)
}

/** One-decimal billions of IRR without the unit (for chart axes/tables). */
export function formatIrrBillionsValue(value: NumericValue): string {
  const tenths = formatScaledRounded(value, 100_000_000n)
  if (tenths === null) return EMPTY
  const negative = tenths < 0n
  const abs = negative ? -tenths : tenths
  const whole = abs / 10n
  const fraction = Number(abs % 10n)
  return `${negative ? "−" : ""}${formatBigInt(whole)}${faDecimal}${faDigits[fraction]}`
}

export function formatIrrBillions(value: NumericValue): string {
  const formatted = formatIrrBillionsValue(value)
  if (formatted === EMPTY) return EMPTY
  return `${formatted} ${uiText.dashboard.redesign.units.billionRial}`
}

export function formatIrrExact(value: NumericValue): string {
  const parts = parseDecimal(value)
  if (!parts) return EMPTY
  const whole = formatBigInt(BigInt(parts.intPart))
  const fraction = toPersianDigits(parts.fracPart.replace(/0+$/, ""))
  const decimal = fraction ? `${faDecimal}${fraction}` : ""
  return `${parts.negative ? "−" : ""}${whole}${decimal} ${uiText.dashboard.redesign.units.rial}`
}

export function formatPlainDecimal(value: NumericValue): string {
  const parts = parseDecimal(value)
  if (!parts) return EMPTY
  const fraction = toPersianDigits(parts.fracPart.replace(/0+$/, ""))
  const decimal = fraction ? `${faDecimal}${fraction}` : ""
  return `${parts.negative ? "−" : ""}${formatBigInt(BigInt(parts.intPart))}${decimal}`
}

export function formatPersianMonth(value: string | null | undefined): string {
  if (!value) return EMPTY
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return EMPTY
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    month: "long",
    timeZone: "UTC",
  }).format(date)
}

export function formatPersianMonthYear(value: string | null | undefined): string {
  if (!value) return EMPTY
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return EMPTY
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date)
}

export function formatPersianDateTime(value: string | null | undefined): string {
  if (!value) return EMPTY
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return EMPTY
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function formatUpdatedAt(
  value: string | null | undefined,
  now: Date = new Date()
): string {
  if (!value) return EMPTY
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return EMPTY
  const time = format24Hour(date)
  const todayKey = localDayKey(now)
  const valueKey = localDayKey(date)
  if (valueKey === todayKey) {
    return `${uiText.dashboard.redesign.header.updatedToday} ${time}`
  }
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (valueKey === localDayKey(yesterday)) {
    return `${uiText.dashboard.redesign.header.updatedYesterday} ${time}`
  }
  return `${formatJalaliDate(date)} ${time}`
}

export function formatDateRange(
  range: { startDate?: string | null; endDate?: string | null } | null | undefined
) {
  if (!range) return EMPTY
  const from = formatJalaliDate(range.startDate)
  const to = formatJalaliDate(range.endDate)
  if (!from && !to) return EMPTY
  if (!from) return `تا ${to}`
  if (!to) return `از ${from}`
  return `${from} تا ${to}`
}

export function formatNumberFa(value: number) {
  return faNumber.format(value)
}
