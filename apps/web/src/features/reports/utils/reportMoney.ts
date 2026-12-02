const digits = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 })
const integer = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 })

/** API amounts remain in IRR; this conversion is presentation-only. */
export function exactReportMoney(rials: number | null | undefined) {
  if (rials == null || !Number.isFinite(rials)) return '—'
  return `${digits.format(rials / 10)} تومان (${digits.format(rials)} ریال)`
}

export function formatReportMoney(rials: number | null | undefined) {
  if (rials == null || !Number.isFinite(rials)) return '—'
  const tomans = Math.abs(rials / 10)
  if (tomans < 1000) return `${digits.format(rials / 10)} تومان`

  const scales: Array<[number, string]> = [
    [1e12, 'هزار میلیارد'], [1e9, 'میلیارد'], [1e6, 'میلیون'], [1e3, 'هزار'], [1, ''],
  ]
  const parts: string[] = []
  let remainder = tomans
  for (const [scale, label] of scales) {
    const count = Math.floor(remainder / scale)
    if (!count) continue
    parts.push(`${integer.format(count)}${label ? ` ${label}` : ''}`)
    remainder -= count * scale
    if (parts.length === 2) break
  }
  return `${remainder >= 0.0005 ? 'حدود ' : ''}${rials < 0 ? 'منفی ' : ''}${parts.join(' و ')} تومان`
}
