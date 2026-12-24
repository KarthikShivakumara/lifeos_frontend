"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import {
  Moon,
  Sun,
  Clock,
  BatteryCharging,
  Bed,
  ShieldCheck,
  Star,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Save
} from "lucide-react"
import { SiteShell } from "@/components/layout/site-shell"
import { historyApi, sleepApi } from "@/lib/api"
import type { SleepPredictionResponse } from "@/lib/types"

interface SleepLog {
  id: string
  date: string
  durationHours: number
  bedtime: string
  wakeTime: string
  qualityStars: number
  stressLevel: number
}

const DEFAULT_7_DAY_LOGS: SleepLog[] = [
  { id: "1", date: "Mon", durationHours: 7.2, bedtime: "11:15 PM", wakeTime: "06:30 AM", qualityStars: 4, stressLevel: 3 },
  { id: "2", date: "Tue", durationHours: 6.8, bedtime: "11:45 PM", wakeTime: "06:30 AM", qualityStars: 3, stressLevel: 4 },
  { id: "3", date: "Wed", durationHours: 7.5, bedtime: "11:00 PM", wakeTime: "06:30 AM", qualityStars: 4, stressLevel: 3 },
  { id: "4", date: "Thu", durationHours: 6.4, bedtime: "12:10 AM", wakeTime: "06:35 AM", qualityStars: 3, stressLevel: 5 },
  { id: "5", date: "Fri", durationHours: 7.8, bedtime: "11:30 PM", wakeTime: "07:15 AM", qualityStars: 5, stressLevel: 2 },
  { id: "6", date: "Sat", durationHours: 8.2, bedtime: "12:00 AM", wakeTime: "08:15 AM", qualityStars: 5, stressLevel: 2 },
  { id: "7", date: "Sun", durationHours: 7.6, bedtime: "11:15 PM", wakeTime: "06:50 AM", qualityStars: 4, stressLevel: 3 },
]

function parseTimeToMinutes(timeStr: string): number | null {
  const cleaned = timeStr.trim().toUpperCase()
  const m12 = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/)
  if (m12) {
    let h = Number(m12[1])
    const mins = Number(m12[2])
    const mer = m12[3]
    if (h < 1 || h > 12 || mins < 0 || mins > 59) return null
    if (mer === "AM" && h === 12) h = 0
    else if (mer === "PM" && h !== 12) h += 12
    return h * 60 + mins
  }
  const m24 = cleaned.match(/^(\d{1,2}):(\d{2})$/)
  if (m24) {
    const h = Number(m24[1])
    const mins = Number(m24[2])
    if (h < 0 || h > 23 || mins < 0 || mins > 59) return null
    return h * 60 + mins
  }
  return null
}

function formatMinutesTo12h(totalMinutes: number): string {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440
  const h24 = Math.floor(norm / 60)
  const mins = norm % 60
  const mer = h24 >= 12 ? "PM" : "AM"
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${String(h12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${mer}`
}

export default function SleepPage() {
  const [logs, setLogs] = useState<SleepLog[]>(DEFAULT_7_DAY_LOGS)
  const [currentDuration, setCurrentDuration] = useState<number>(7.5)
  const [currentBedtime, setCurrentBedtime] = useState<string>("11:15 PM")
  const [currentWakeTime, setCurrentWakeTime] = useState<string>("06:45 AM")
  const [currentQuality, setCurrentQuality] = useState<number>(4)
  const [currentStress, setCurrentStress] = useState<number>(3)
  const [savedNotice, setSavedNotice] = useState<boolean>(false)

  const [userContext, setUserContext] = useState<{
    gender: "Male" | "Female"
    age: number
    bmi_category: "Normal" | "Overweight" | "Obese"
    systolic_bp: number
    diastolic_bp: number
  }>({
    gender: "Male",
    age: 30,
    bmi_category: "Normal",
    systolic_bp: 120,
    diastolic_bp: 80,
  })

  const [prediction, setPrediction] = useState<SleepPredictionResponse | null>(null)
  const [predicting, setPredicting] = useState<boolean>(false)
  const [predictError, setPredictError] = useState<string>("")

  // Load saved 7-day sleep logs and user clinical baseline context on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("lifeos_sleep_logs_v1")
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLogs(parsed)
          const lastLog = parsed[parsed.length - 1]
          if (lastLog) {
            setCurrentDuration(Number(lastLog.durationHours) || 7.5)
            setCurrentBedtime(lastLog.bedtime || "11:15 PM")
            setCurrentWakeTime(lastLog.wakeTime || "06:45 AM")
            setCurrentQuality(Number(lastLog.qualityStars) || 4)
            setCurrentStress(Number(lastLog.stressLevel) || 3)
          }
        }
      }
    } catch {
      // Ignore storage parse error
    }

    const token = typeof window !== "undefined" ? localStorage.getItem("lifeos_token") : null
    if (token) {
      historyApi
        .list(token)
        .then((res) => {
          const latest = res?.snapshots?.[0]
          const inp = latest?.assessment_input as Record<string, any> | undefined
          if (!inp) return
          const gStr = String(inp.gender ?? inp.sex ?? "Male").toLowerCase()
          const gender: "Male" | "Female" = gStr.includes("female") || gStr === "0" ? "Female" : "Male"
          const age = Math.min(100, Math.max(18, Number(inp.age ?? inp.age_years ?? 30) || 30))
          const sbp = Math.min(220, Math.max(70, Number(inp.systolic_bp ?? inp.systolic_bp_mmHg ?? 120) || 120))
          const dbp = Math.min(140, Math.max(40, Number(inp.diastolic_bp ?? inp.diastolic_bp_mmHg ?? 80) || 80))
          let bmiVal = Number(inp.bmi)
          if ((!bmiVal || isNaN(bmiVal)) && inp.height_cm && inp.weight_kg) {
            bmiVal = Number(inp.weight_kg) / Math.pow(Number(inp.height_cm) / 100, 2)
          }
          const bmi_category: "Normal" | "Overweight" | "Obese" =
            bmiVal >= 30 ? "Obese" : bmiVal >= 25 ? "Overweight" : "Normal"
          setUserContext({ gender, age, bmi_category, systolic_bp: sbp, diastolic_bp: dbp })
        })
        .catch(() => {})
    }
  }, [])

  // Calculate 7-day metrics + live circadian regularity from logs
  const avgDuration = Math.round((logs.reduce((sum, l) => sum + l.durationHours, 0) / logs.length) * 10) / 10
  const totalDebtHours = Math.round(logs.reduce((debt, l) => debt + Math.max(0, 7.5 - l.durationHours), 0) * 10) / 10

  const { regularityPct, varianceMins } = useMemo(() => {
    const minsList = logs
      .map((l) => parseTimeToMinutes(l.bedtime))
      .filter((m): m is number => m !== null)
      .map((m) => (m < 720 ? m + 1440 : m)) // normalize post-midnight (e.g. 12:15 AM -> 24:15)
    if (minsList.length < 2) return { regularityPct: 92, varianceMins: 25 }
    const mean = minsList.reduce((a, b) => a + b, 0) / minsList.length
    const variance = minsList.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / minsList.length
    const stdMins = Math.round(Math.sqrt(variance))
    const pct = Math.max(30, Math.min(100, Math.round(100 - stdMins * 0.35)))
    return { regularityPct: pct, varianceMins: stdMins }
  }, [logs])

  const getDebtStatus = (debt: number) => {
    if (debt <= 1.0) return { label: "Low Sleep Debt", color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60" }
    if (debt <= 3.0) return { label: "Moderate Sleep Debt", color: "text-amber-600 bg-amber-50 dark:bg-amber-950/60" }
    return { label: "Elevated Sleep Debt", color: "text-rose-600 bg-rose-50 dark:bg-rose-950/60" }
  }

  const handleDurationChange = (hours: number) => {
    setCurrentDuration(hours)
    const bedMins = parseTimeToMinutes(currentBedtime)
    if (bedMins !== null) {
      setCurrentWakeTime(formatMinutesTo12h(bedMins + hours * 60))
    }
  }

  const handleBedtimeChange = (val: string) => {
    setCurrentBedtime(val)
    const bedMins = parseTimeToMinutes(val)
    const wakeMins = parseTimeToMinutes(currentWakeTime)
    if (bedMins !== null && wakeMins !== null) {
      let diff = wakeMins - bedMins
      if (diff <= 0) diff += 1440
      const clamped = Math.min(11.0, Math.max(4.0, Math.round((diff / 60) * 4) / 4))
      setCurrentDuration(clamped)
    }
  }

  const handleWakeTimeChange = (val: string) => {
    setCurrentWakeTime(val)
    const bedMins = parseTimeToMinutes(currentBedtime)
    const wakeMins = parseTimeToMinutes(val)
    if (bedMins !== null && wakeMins !== null) {
      let diff = wakeMins - bedMins
      if (diff <= 0) diff += 1440
      const clamped = Math.min(11.0, Math.max(4.0, Math.round((diff / 60) * 4) / 4))
      setCurrentDuration(clamped)
    }
  }

  const handleLogNight = () => {
    const updated = logs.map((entry, idx) =>
      idx === logs.length - 1
        ? {
            ...entry,
            durationHours: currentDuration,
            bedtime: currentBedtime,
            wakeTime: currentWakeTime,
            qualityStars: currentQuality,
            stressLevel: currentStress,
          }
        : entry
    )
    setLogs(updated)
    try {
      localStorage.setItem("lifeos_sleep_logs_v1", JSON.stringify(updated))
    } catch {
      // Ignore quota issues
    }
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 3000)
  }

  useEffect(() => {
    const timer = setTimeout(async () => {
      setPredicting(true)
      setPredictError("")
      try {
        const res = await sleepApi.predict({
          gender: userContext.gender,
          age: userContext.age,
          occupation: "Engineer",
          sleep_duration: currentDuration,
          quality_of_sleep: currentQuality * 2, // 1-10 scale
          physical_activity_level: 60,
          stress_level: currentStress,
          bmi_category: userContext.bmi_category,
          systolic_bp: userContext.systolic_bp,
          diastolic_bp: userContext.diastolic_bp,
          heart_rate: 68,
          daily_steps: 8000,
        })
        setPrediction(res)
      } catch (err: any) {
        console.error("Sleep prediction error", err)
        setPredictError("Unable to refresh sleep screening score right now.")
      } finally {
        setPredicting(false)
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [currentDuration, currentQuality, currentStress, userContext])

  const debtStatus = getDebtStatus(totalDebtHours)
  const riskColorClass =
    prediction?.risk_level === "elevated"
      ? "text-rose-600 dark:text-rose-400"
      : prediction?.risk_level === "moderate"
      ? "text-amber-600 dark:text-amber-400"
      : "text-emerald-600 dark:text-emerald-400"

  return (
    <SiteShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-indigo-600">
              <Moon className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">Sleep Architecture &amp; Circadian Wellness</h1>
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  Layer B Wellness
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Calibrated Logistic Regression (ROC-AUC = 0.9419) tracking circadian alignment, sleep duration boundaries, and 7-day cumulative sleep debt.
              </p>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors self-start sm:self-auto"
          >
            <span>Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>7-Day Average Duration</span>
            <Clock className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-3 text-3xl font-black text-slate-900 dark:text-slate-100">{avgDuration} <span className="text-sm font-normal text-slate-500">hours / night</span></div>
          {avgDuration >= 7.0 && avgDuration <= 9.0 ? (
            <div className="mt-2 text-xs text-emerald-600 font-medium flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Meets 7–9h optimal boundary</span>
            </div>
          ) : (
            <div className="mt-2 text-xs text-amber-600 font-medium flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{avgDuration < 7.0 ? "Below 7h recommended minimum" : "Above 9h typical boundary"}</span>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Cumulative Sleep Debt</span>
            <BatteryCharging className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-3 text-3xl font-black text-slate-900 dark:text-slate-100">{totalDebtHours} <span className="text-sm font-normal text-slate-500">hours</span></div>
          <div className={`mt-2 inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full ${debtStatus.color}`}>
            {debtStatus.label}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Circadian Regularity</span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-3 text-3xl font-black text-slate-900 dark:text-slate-100">{regularityPct}% <span className="text-sm font-normal text-slate-500">consistency</span></div>
          <div className="mt-2 text-xs text-slate-500">
            Bedtime variance: &plusmn;{varianceMins} mins
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Screening Indicator</span>
            <ShieldCheck className="h-4 w-4 text-indigo-500" />
          </div>
          <div className={`mt-3 text-2xl font-black capitalize ${riskColorClass}`}>
            {predicting && !prediction ? "Evaluating..." : `${prediction ? prediction.risk_level : "low"} Risk`}
          </div>
          <div className="mt-2 text-[10px] text-slate-500">
            Score: {prediction ? prediction.risk_score.toFixed(4) : "—"} (Threshold: {prediction ? prediction.threshold : 0.65})
          </div>
        </div>
      </div>

      {/* Main Workspace: Sleep Logger vs. 7-Day Architecture Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Log Last Night's Rest (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Bed className="h-4 w-4 text-indigo-600" />
                <span>Log Last Night&apos;s Rest</span>
              </h2>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Duration Slept</label>
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">{currentDuration} hours</span>
                </div>
                <input
                  type="range"
                  min={4.0}
                  max={11.0}
                  step={0.25}
                  value={currentDuration}
                  onChange={(e) => handleDurationChange(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>&lt;6h Insufficient</span>
                  <span>7–9h Optimal</span>
                  <span>&gt;9h Extended</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Bedtime</label>
                  <input
                    type="text"
                    value={currentBedtime}
                    onChange={(e) => handleBedtimeChange(e.target.value)}
                    placeholder="11:15 PM"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850 px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Wake Time</label>
                  <input
                    type="text"
                    value={currentWakeTime}
                    onChange={(e) => handleWakeTimeChange(e.target.value)}
                    placeholder="06:45 AM"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 dark:text-slate-300">Perceived Sleep Quality</label>
                <div className="flex items-center gap-2 pt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setCurrentQuality(star)}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          star <= currentQuality
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300 dark:text-slate-700"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs text-slate-500 font-medium ml-2">
                    {currentQuality === 5 ? "Deep & Restorative" : currentQuality === 4 ? "Good Rest" : currentQuality === 3 ? "Average" : "Poor / Broken"}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Stress Level Experienced</label>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{currentStress} / 10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={currentStress}
                  onChange={(e) => setCurrentStress(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className="rounded-xl border border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30 p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-950 dark:text-indigo-200">Sleep Disorder Screening Status</span>
                  <span className={`font-bold capitalize ${riskColorClass}`}>
                    {predicting ? "Updating..." : prediction ? `${prediction.risk_level} Risk` : "Low Risk"}
                  </span>
                </div>
                <p className="text-[11px] text-indigo-900/80 dark:text-indigo-300/80">
                  Calibrated probability: {prediction ? prediction.risk_score.toFixed(4) : "—"} against operating threshold {prediction ? prediction.threshold : 0.65}.
                </p>
                {predictError ? (
                  <p className="text-[11px] font-medium text-rose-600">{predictError}</p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleLogNight}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 transition"
              >
                <Save className="h-4 w-4" />
                Save Night&apos;s Log to 7-Day Architecture
              </button>

              {savedNotice ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Updated today&apos;s sleep entry and recalculated 7-day average &amp; sleep debt.</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Right Column: 7-Day Architecture & Sleep Hygiene Recommendations (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">7-Day Sleep Duration Architecture</h2>
              <span className="text-xs text-slate-500">Benchmark: 7.5h</span>
            </div>

            {/* 7-Day Visual Bars */}
            <div className="grid grid-cols-7 gap-2.5 items-end h-48 pt-6">
              {logs.map((l) => {
                const heightPct = Math.min(100, Math.round((l.durationHours / 10.0) * 100))
                const isOptimal = l.durationHours >= 7.0 && l.durationHours <= 9.0
                return (
                  <div key={l.id} className="flex flex-col items-center gap-1.5 h-full justify-end group">
                    <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                      {l.durationHours}h
                    </div>
                    <div className="w-full flex-1 min-h-0 flex items-end">
                      <div
                        className={`w-full rounded-t-xl transition-all ${
                          isOptimal ? "bg-indigo-600 dark:bg-indigo-500" : "bg-amber-500"
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${l.date}: ${l.durationHours}h (${l.bedtime} – ${l.wakeTime})`}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">{l.date}</span>
                  </div>
                )
              })}
            </div>

            {/* Hygiene Recommendations */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Circadian Hygiene Guidance</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40 p-3 space-y-1">
                  <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Sun className="h-3.5 w-3.5 text-amber-500" />
                    <span>Morning Phototherapy</span>
                  </span>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Expose eyes to natural outdoor light within 30 minutes of waking to anchor cortisol awakening response.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40 p-3 space-y-1">
                  <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Moon className="h-3.5 w-3.5 text-indigo-500" />
                    <span>Digital Screen Curfew</span>
                  </span>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Minimize blue-spectrum exposure 60 minutes prior to bedtime to avoid melatonin suppression.
                  </p>
                </div>
              </div>
            </div>

            {/* Non-diagnostic Disclaimer */}
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30 p-3 text-[11px] text-amber-900 dark:text-amber-200">
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                <strong>[Non-diagnostic wellness indicator]</strong> Sleep architecture and disorder screening models are probabilistic lifestyle assessments. Sleep observations are strictly isolated to Layer B and cannot alter Layer A clinical disease probabilities.
              </span>
            </div>
          </div>
        </div>
      </div>
      </div>
    </SiteShell>
  )
}
