/** Typed reference only. Runtime theme values are owned by the CSS token files. */
export const appColors = {
  light: {
    interactive: { primary: "#0B4F4A", hover: "#093F3B", active: "#082F2C", soft: "#E4EFEB" },
    neutral: { heading: "#0F1A18", textSecondary: "#586864", background: "#EEF1EF", surface: "#FFFFFF", surfaceSoft: "#F6F8F7", divider: "#DFE5E2", outline: "#C7D0CC" },
    semantic: { success: "#0B4F4A", warning: "#A67834", error: "#B3402E", info: "#0B4F4A" },
    accent: "#D7E36B",
    focusRing: "#0B4F4A",
  },
  dark: {
    interactive: {
      primary: "#5FC4B2",
      hover: "#7AD2C3",
      active: "#8FDCCF",
      soft: "#17352F",
    },
    neutral: {
      heading: "#E9F0ED",
      textSecondary: "#A6B3AC",
      background: "#0A1412",
      surface: "#101D1A",
      surfaceSoft: "#162522",
      divider: "#22322E",
      outline: "#32443F",
    },
    semantic: {
      success: "#5FC4B2",
      warning: "#D6A24D",
      error: "#C25A4A",
      info: "#5FC4B2",
    },
    accent: "#D7E36B",
    focusRing: "#5FC4B2",
  },
  navigation: {
    light: {
      background: "#0B2421",
      border: "#294640",
      text: "#E9F0ED",
      muted: "#A3B8AF",
      active: "#1B3C34",
      accent: "#B7E368",
    },
    dark: {
      background: "#101D1A",
      border: "#22322E",
      text: "#E9F0ED",
      muted: "#A3B8AF",
      active: "#203A32",
      accent: "#C9EE79",
    },
  },
} as const

export type AppColors = typeof appColors
