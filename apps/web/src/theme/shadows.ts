export const appShadows = {
  card: "0 1px 2px rgba(15, 26, 24, 0.05)",
  cardHover: "0 8px 24px rgba(15, 26, 24, 0.08)",
  popover: "0 12px 32px rgba(15, 26, 24, 0.14)",
  elevated: "0 18px 44px rgba(15, 26, 24, 0.12)",
  brand: "0 16px 38px rgba(11, 79, 74, 0.16)",
  hero: "0 20px 60px rgba(15, 26, 24, 0.12)",
} as const

export type AppShadows = typeof appShadows
