import { LayoutDashboard, LifeBuoy, ListChecks, ShieldCheck, Users } from "lucide-react"

export const portalNavigation = [
  { path: "/portal/home", title: "داشبورد", icon: LayoutDashboard },
  { path: "/portal/services", title: "مرکز خدمات", icon: LifeBuoy },
  { path: "/portal/requests", title: "درخواست‌ها", icon: ListChecks },
  { path: "/portal/users", title: "مدیریت کاربران", icon: Users, admin: true },
  { path: "/portal/account", title: "حساب و امنیت", icon: ShieldCheck },
]
