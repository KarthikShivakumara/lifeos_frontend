"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Activity,
  Bell,
  Brain,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Radar,
  Settings,
  ShieldCheck,
  Stethoscope,
  Utensils,
  X,
} from "lucide-react"
import { notificationsApi } from "@/lib/api"
import { cn } from "@/lib/utils"

interface NavGroup {
  group: string
  items: Array<{
    href: string
    label: string
    icon: any
  }>
}

const navGroups: NavGroup[] = [
  {
    group: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/assessments/new", label: "New Assessment", icon: Stethoscope },
    ],
  },
  {
    group: "Clinical Records",
    items: [
      { href: "/history", label: "History & Trends", icon: History },
      { href: "/reports", label: "Reports & Audits", icon: FileText },
      { href: "/notifications", label: "Alerts", icon: Bell },
    ],
  },
  {
    group: "Wellness Labs",
    items: [
      { href: "/nutrition", label: "Nutrition", icon: Utensils },
      { href: "/activity", label: "Activity", icon: Activity },
      { href: "/sleep", label: "Sleep", icon: Moon },
      { href: "/stress", label: "Stress", icon: Brain },
    ],
  },
  {
    group: "Devices & System",
    items: [
      { href: "/sensors", label: "Smartwatch & IoT", icon: Radar },
      { href: "/settings", label: "Settings", icon: Settings },
      { href: "/admin", label: "Admin", icon: ShieldCheck },
    ],
  },
]

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Clinical Dashboard",
  "/assessments/new": "Health Risk Assessment",
  "/history": "Assessment History",
  "/notifications": "Alerts & Reminders",
  "/nutrition": "Nutrition Intelligence",
  "/activity": "Physical Activity & Calorie Lab",
  "/sleep": "Sleep Architecture",
  "/stress": "Stress Wellness Intelligence",
  "/reports": "Reports & Audits",
  "/reports/demo-lab": "7-Day Simulation Lab",
  "/reports/models": "Model Performance Audits",
  "/reports/datasets": "Dataset Specifications",
  "/reports/system": "System Verification",
  "/sensors": "Smartwatch & IoT Telemetry",
  "/settings": "Settings",
  "/admin": "System Administration",
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [unreadCount, setUnreadCount] = useState<number>(0)
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false)

  useEffect(() => {
    notificationsApi
      .unreadCount()
      .then((res) => setUnreadCount(res.unread_count))
      .catch(() => setUnreadCount(0))
  }, [pathname])

  const handleLogout = () => {
    try {
      localStorage.clear()
      sessionStorage.clear()
    } catch (e) {
      console.warn("Storage clear error on logout:", e)
    }
    window.location.href = "/login"
  }

  const pageTitle =
    PAGE_TITLES[pathname] ||
    (pathname?.startsWith("/history/") ? "Snapshot Detail" : "LifeOS Platform")

  const isNavItemActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname?.startsWith(`${href}/`))

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <Link href="/dashboard" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Activity className="h-4 w-4" />
              </span>
              <span className="text-base font-bold tracking-tight text-slate-900">LifeOS</span>
            </Link>

            <span className="hidden h-4 w-px bg-slate-200 sm:inline-block" />
            <span className="hidden text-xs font-medium text-slate-500 sm:inline-block">{pageTitle}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/assessments/new"
              className={cn(
                "hidden sm:inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                pathname === "/assessments/new"
                  ? "bg-slate-900 text-white"
                  : "bg-brand-600 text-white hover:bg-brand-700"
              )}
            >
              <Plus className="h-3.5 w-3.5" />
              New Assessment
            </Link>

            <Link
              href="/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>

            <button
              onClick={handleLogout}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-rose-600"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Grid */}
      <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[236px_1fr] lg:px-8">
        {/* Desktop Sidebar */}
        <aside className="hidden h-fit sticky top-22 space-y-5 rounded-2xl border border-slate-200 bg-white p-3.5 lg:block">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Screening Engine</span>
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-900">6 Models Operational</div>
            <div className="text-[11px] text-slate-500">Heart · DM · HTN · Obesity · Stroke · CKD</div>
          </div>

          <nav className="space-y-4">
            {navGroups.map((group) => (
              <div key={group.group} className="space-y-0.5">
                <div className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  {group.group}
                </div>
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isNavItemActive(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href as any}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className={cn("h-4 w-4", active ? "text-white" : "text-slate-400")} />
                        <span>{item.label}</span>
                      </div>
                      {item.href === "/notifications" && unreadCount > 0 && (
                        <span
                          className={cn(
                            "flex h-4 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold",
                            active ? "bg-white text-slate-900" : "bg-rose-600 text-white"
                          )}
                        >
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
            ))}
          </nav>

          <div className="border-t border-slate-100 pt-3 px-1">
            <p className="text-[10px] leading-relaxed text-slate-400">
              Decision-support screening indicators only. Not a clinical diagnosis.
            </p>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="fixed inset-0 bg-slate-900/35" onClick={() => setMobileMenuOpen(false)} />
            <div className="fixed inset-y-0 left-0 z-50 w-72 bg-white p-5 shadow-xl space-y-5 overflow-y-auto border-r border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <Link href="/dashboard" className="flex items-center gap-2 font-bold text-slate-900" onClick={() => setMobileMenuOpen(false)}>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white">
                    <Activity className="h-4 w-4" />
                  </span>
                  <span className="text-base">LifeOS</span>
                </Link>
                <button onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="space-y-4">
                {navGroups.map((group) => (
                  <div key={group.group} className="space-y-0.5">
                    <div className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      {group.group}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon
                      const active = isNavItemActive(item.href)
                      return (
                        <Link
                          key={item.href}
                          href={item.href as any}
                          onClick={() => setMobileMenuOpen(false)}
                          className={cn(
                            "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                            active ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <Icon className="h-4 w-4" />
                            <span>{item.label}</span>
                          </div>
                        </Link>
                      )
                    })}
                  </div>
                ))}
              </nav>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  )
}
