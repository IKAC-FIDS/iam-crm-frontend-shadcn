export const appTypography = {
  pageTitle:
    "font-app text-[1.875rem] font-extrabold tracking-tight text-[var(--app-heading)] sm:text-[2rem]",

  sectionTitle:
    "font-app text-base font-bold text-[var(--app-heading)] sm:text-lg",

  cardTitle:
    "font-app text-sm font-bold text-[var(--app-heading)] sm:text-base",

  body: "font-app text-sm leading-[1.7] text-[var(--app-text-secondary)]",

  bodyStrong: "font-app text-sm font-semibold text-[var(--app-heading)]",

  caption: "font-app text-xs leading-[1.6] font-medium text-[var(--app-text-secondary)]",

  label: "font-app text-sm font-medium text-[var(--app-heading)]",

  navigationGroup: "font-app text-sm font-bold text-[var(--app-primary-alt)]",

  navigationItem: "font-app text-[13px] font-medium",
} as const

export type AppTypography = typeof appTypography
