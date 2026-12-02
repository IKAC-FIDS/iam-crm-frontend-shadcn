const digits = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 })
const compactDigits = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 })
const integer = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 })

/** Short single-unit label for charts; the full amount stays in the tooltip. */
export function compactReportMoney(rials: number | null | undefined) {
  if (rials == null || !Number.isFinite(rials)) return '—'
  const tomans = rials / 10
  const scales: Array<[number, string]> = [
    [1e12, 'هزار میلیارد'], [1e9, 'میلیارد'], [1e6, 'میلیون'], [1e3, 'هزار'],
  ]
  const match = scales.find(([scale]) => Math.abs(tomans) >= scale)
  if (!match) return integer.format(tomans)
  return `${compactDigits.format(tomans / match[0])} ${match[1]}`
}

/** API amounts remain in IRR; this conversion is presentation-only. */
export function exactReportMoney(rials: number | null | undefined) {
  if (rials == null || !Number.isFinite(rials)) return '—'
  return `${digits.format(rials / 10)} تومان (${digits.format(rials)} ریال)`
}

/**
 * Rounds to the two most significant units so the value stays readable without
 * an "approximately" prefix. The dropped remainder is rounded into the second
 * unit, so the printed figure is the nearest value in that unit.
 */
export function formatReportMoney(rials: number | null | undefined) {
  if (rials == null || !Number.isFinite(rials)) return '—'
  const sign = rials < 0 ? 'منفی ' : ''
  const tomans = Math.abs(rials / 10)
  if (tomans < 1000) return `${sign}${digits.format(rials / 10)} تومان`

  const scales: Array<[number, string]> = [
    [1e12, 'هزار میلیارد'],
    [1e9, 'میلیارد'],
    [1e6, 'میلیون'],
    [1e3, 'هزار'],
    [1, ''],
  ]

  let rest = tomans
  const counts = scales.map(([scale]) => {
    const count = Math.floor(rest / scale)
    rest -= count * scale
    return count
  })

  const first = Math.max(0, counts.findIndex((count) => count > 0))
  const units: Array<[number, string]> = [[counts[first], scales[first][1]]]

  if (first + 1 < scales.length) {
    let second = counts[first + 1]
    const remainder =
      tomans -
      counts[first] * scales[first][0] -
      second * scales[first + 1][0]
    if (remainder >= scales[first + 1][0] / 2) second += 1

    if (second >= 1000) {
      units[0] = [units[0][0] + 1, units[0][1]]
    } else if (second > 0) {
      units.push([second, scales[first + 1][1]])
    }
  }

  return `${sign}${units
    .map(([count, label]) => `${integer.format(count)}${label ? ` ${label}` : ''}`)
    .join(' و ')} تومان`
}
