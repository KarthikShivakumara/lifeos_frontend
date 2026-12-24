"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Activity, ArrowRight, BarChart3, ShieldCheck, Watch } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const pillars = [
  {
    title: "Six-Disease Screening",
    desc: "Evaluates Heart Disease, Diabetes, Hypertension, Obesity, Stroke, and CKD using calibrated XGBoost and LightGBM pipelines.",
    icon: Activity,
  },
  {
    title: "TreeSHAP Explainability",
    desc: "Breaks down each risk estimate into top contributing biomarkers so every assessment score remains transparent and inspectable.",
    icon: BarChart3,
  },
  {
    title: "Wellness & Wearable Sync",
    desc: "Tracks Sleep, Physical Activity, Nutrition, Stress, and Fastrack / Google Fit telemetry via Android Health Connect.",
    icon: Watch,
  },
]

export default function HomePage() {
  const router = useRouter()

  useEffect(() => {
    const token = localStorage.getItem("lifeos_token")
    if (token) {
      router.push("/dashboard")
    }
  }, [router])

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Activity className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">LifeOS</span>
            <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
              Preventive Health Intelligence
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="secondary" className="py-1.5 text-xs">Sign In</Button>
            </Link>
            <Link href="/register">
              <Button className="py-1.5 text-xs">Create Account</Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-8 md:p-12 shadow-xs">
          <div className="max-w-3xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Non-Diagnostic Clinical Decision Support
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Structured multi-disease screening and lifestyle telemetry in one workspace.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              LifeOS combines clinical biomarker assessments, equal-weighted multi-disease Risk Fusion, TreeSHAP feature attribution, and longitudinal wellness tracking.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/login">
                <Button className="gap-2">
                  Enter Workspace <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="secondary">Create Account</Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="grid gap-5 md:grid-cols-3">
          {pillars.map((item) => {
            const Icon = item.icon
            return (
              <Card key={item.title} className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                <p className="text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </Card>
            )
          })}
        </section>
      </div>
    </main>
  )
}
