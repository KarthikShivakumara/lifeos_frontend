"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Activity,
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  LineChart,
  Shield,
  Sliders,
} from "lucide-react"
import { SiteShell } from "@/components/layout/site-shell"
import { adaptiveApi, reportApi } from "@/lib/api"
import type { MonthlyHealthReport, UserBaselineItem, WeeklyHealthReport } from "@/lib/types"

export default function ReportsPortalPage() {
  const [weeklyReport, setWeeklyReport] = useState<WeeklyHealthReport | null>(null)
  const [monthlyReport, setMonthlyReport] = useState<MonthlyHealthReport | null>(null)
  const [baselines, setBaselines] = useState<UserBaselineItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"weekly" | "monthly" | "baselines">("weekly")

  useEffect(() => {
    async function loadReports() {
      try {
        setLoading(true)
        const token = localStorage.getItem("lifeos_token") || undefined
        const [wk, mo, base] = await Promise.all([
          adaptiveApi.getWeeklyReport(token).catch(() => null),
          adaptiveApi.getMonthlyReport(token).catch(() => null),
          adaptiveApi.getBaseline(token).then((res) => res.baselines).catch(() => []),
        ])
        setWeeklyReport(wk)
        setMonthlyReport(mo)
        setBaselines(base)
      } catch (err: any) {
        setError("Failed to load personal health reports.")
      } finally {
        setLoading(false)
      }
    }
    loadReports()
  }, [])

  return (
    <SiteShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-emerald-600">
              <LineChart className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">Health Reports</h1>
              <p className="text-xs text-slate-500 mt-1">
                Weekly summaries, monthly reviews, personal health baselines, and PDF downloads.
              </p>
            </div>
          </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto flex-wrap">
          <button
            onClick={async () => {
              try {
                setDownloadingPdf(true)
                await reportApi.downloadPdf("latest")
              } catch (e) {
                alert("Could not generate PDF. Please ensure your backend is running and an assessment snapshot exists.")
              } finally {
                setDownloadingPdf(false)
              }
            }}
            disabled={downloadingPdf}
            title="Download latest health summary PDF"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-all"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            <span>{downloadingPdf ? "Generating PDF..." : "Download Report (PDF)"}</span>
          </button>
        </div>
      </div>

      {/* Report Sections */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          onClick={() => setActiveTab("weekly")}
          className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-all ${
            activeTab === "weekly"
              ? "border-slate-900 bg-slate-900 text-white shadow-xs"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
          }`}
        >
          <Calendar className="h-4 w-4" />
          <span>Weekly Summary</span>
        </button>

        <button
          onClick={() => setActiveTab("monthly")}
          className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-all ${
            activeTab === "monthly"
              ? "border-slate-900 bg-slate-900 text-white shadow-xs"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>Monthly Review</span>
        </button>

        <button
          onClick={() => setActiveTab("baselines")}
          className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-all ${
            activeTab === "baselines"
              ? "border-slate-900 bg-slate-900 text-white shadow-xs"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
          }`}
        >
          <Activity className="h-4 w-4" />
          <span>Health Baselines</span>
        </button>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center gap-3 text-slate-500 font-medium text-sm">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
            Loading your health reports...
          </div>
        </div>
      ) : activeTab === "weekly" && weeklyReport ? (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  7-Day Summary
                </span>
                <h2 className="mt-2 text-xl font-bold text-slate-900">Weekly Health Summary</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Period: {weeklyReport.period_start} to {weeklyReport.period_end}</p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  onClick={() => window.print()}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Print View
                </button>
              </div>
            </div>

            {/* Wellness Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">7-Day Sleep Avg</div>
                <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{weeklyReport.wellness_summary.sleep_7d_avg_hours} hrs</div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">Trend: <span className="font-semibold text-emerald-600">{weeklyReport.sleep_trend}</span></div>
              </div>

              <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">7-Day Steps Avg</div>
                <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{weeklyReport.wellness_summary.steps_7d_avg.toLocaleString()} steps</div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">Trend: <span className="font-semibold text-emerald-600">{weeklyReport.activity_trend}</span></div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Report Status</div>
                <div className="mt-1 text-2xl font-bold text-emerald-600">Active</div>
                <div className="mt-1 text-xs text-slate-600">Personal Baseline</div>
              </div>
            </div>

            {/* Recommendations List */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Adaptive Lifestyle Guidance</h3>
              <ul className="space-y-2">
                {weeklyReport.personalized_recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5 text-xs text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Non-Diagnostic Disclaimer */}
            <div className="flex items-start gap-3 rounded-xl border border-amber-200/80 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/40 p-4 text-xs text-amber-900 dark:text-amber-200">
              <Shield className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{weeklyReport.disclaimer}</span>
            </div>
          </div>
        </div>
      ) : activeTab === "monthly" && monthlyReport ? (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  30-Day Review
                </span>
                <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">Monthly Health Review - {monthlyReport.month_name}</h2>
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {monthlyReport.summary_text}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Adherence Rate</div>
                <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {monthlyReport.recommendation_adherence_rate !== null && monthlyReport.recommendation_adherence_rate !== undefined
                    ? `${Math.round(monthlyReport.recommendation_adherence_rate * 100)}%`
                    : "No data recorded"}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {monthlyReport.recommendation_adherence_rate !== null && monthlyReport.recommendation_adherence_rate !== undefined
                    ? "30-day recommendation feedback"
                    : "No feedback recorded in past 30 days"}
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Consistency Score</div>
                <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{Math.round(monthlyReport.consistency_score * 100)}%</div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Longitudinal check-in frequency</div>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-amber-200/80 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/40 p-4 text-xs text-amber-900 dark:text-amber-200">
              <Shield className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{monthlyReport.disclaimer}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {baselines.map((b) => (
            <div key={b.metric} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">{b.metric.replace(/_/g, " ").toUpperCase()}</span>
                <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                  b.trend === "IMPROVING" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}>
                  {b.trend}
                </span>
              </div>
              <div className="mt-3 text-2xl font-black text-slate-900 dark:text-slate-100">{b.baseline_value.toFixed(1)}</div>
              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                7d Avg: {b.rolling_7_day_avg ? b.rolling_7_day_avg.toFixed(1) : "N/A"} | 30d Avg: {b.rolling_30_day_avg ? b.rolling_30_day_avg.toFixed(1) : "N/A"}
              </div>
            </div>
          ))}
        </div>
      )}
      </div>
    </SiteShell>
  )
}
